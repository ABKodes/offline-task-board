"use client";

import { useState, useEffect } from 'react';
import { openDB } from 'idb';

// --- Types ---
type TaskStatus = 'todo' | 'in-progress' | 'done';
type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  updatedAt: string;
};

// --- IndexedDB Helpers ---
const dbPromise = typeof window !== 'undefined' ? openDB('task-db', 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains('tasks')) {
      db.createObjectStore('tasks', { keyPath: 'id' });
    }
    if (!db.objectStoreNames.contains('sync-queue')) {
      db.createObjectStore('sync-queue', { keyPath: 'id' });
    }
  },
}) : Promise.resolve(null);

export default function KanbanBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  // 1. Initial Load
  useEffect(() => {
    setIsOnline(navigator.onLine);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', () => setIsOnline(false));

    loadTasks();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', () => setIsOnline(false));
    };
  }, []);

  const loadTasks = async () => {
    try {
      const res = await fetch('http://localhost:4000/tasks');
      if (res.ok) {
        const remoteTasks = await res.json();
        setTasks(remoteTasks);
        const db = await dbPromise;
        if (db) {
            const tx = db.transaction('tasks', 'readwrite');
            await Promise.all(remoteTasks.map((t: Task) => tx.store.put(t)));
            await tx.done;
        }
        return;
      }
    } catch (e) {
      console.warn("Network fail, loading local DB");
    }

    const db = await dbPromise;
    if (db) {
        const localTasks = await db.getAll('tasks');
        setTasks(localTasks);
    }
  };

  // 2. Sync Logic (FIXED)
  const handleOnline = async () => {
    setIsOnline(true);
    console.log("🟢 Back online! Syncing...");
    const db = await dbPromise;
    if (!db) return;
    
    const queue = await db.getAll('sync-queue');
    
    for (const item of queue) {
        try {
            // FIX: Logic to choose the correct URL based on action type
            let url = 'http://localhost:4000/tasks';
            let method = 'POST';

            if (item.type === 'UPDATE') {
                url = `http://localhost:4000/tasks/${item.payload.id}`;
                method = 'PATCH';
            }

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(item.payload)
            });

            // Only remove from queue if server actually accepted it (200/201)
            if (res.ok) {
                console.log(`✅ Synced ${item.type}: ${item.payload.title}`);
                await db.delete('sync-queue', item.id);
            } else {
                console.error(`❌ Sync rejected for ${item.id}: ${res.status}`);
            }
        } catch (e) {
            console.error("Sync failed due to network error", item.id);
        }
    }
    // Refresh UI with latest server state
    loadTasks();
  };

  // 3. Actions
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const newTask: Task = {
        id: Date.now().toString(),
        title: newTaskTitle,
        status: 'todo',
        updatedAt: new Date().toISOString()
    };

    setTasks([...tasks, newTask]);
    setNewTaskTitle("");
    setIsModalOpen(false);

    const db = await dbPromise;
    if(db) await db.put('tasks', newTask);

    // If online, try send. If fails, queue it.
    if (navigator.onLine) {
        try {
            const res = await fetch('http://localhost:4000/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newTask)
            });
            if(!res.ok) throw new Error("Server error");
        } catch (e) {
            // If immediate fetch fails, queue it for later
            if(db) await db.put('sync-queue', { id: newTask.id, type: 'CREATE', payload: newTask });
        }
    } else {
        if(db) await db.put('sync-queue', { id: newTask.id, type: 'CREATE', payload: newTask });
    }
  };

  const updateTask = async (task: Task, newStatus: TaskStatus) => {
    const updatedTask = { ...task, status: newStatus, updatedAt: new Date().toISOString() };
    setTasks(prev => prev.map(t => t.id === task.id ? updatedTask : t));
    
    const db = await dbPromise;
    if(db) await db.put('tasks', updatedTask);

    if (navigator.onLine) {
        try {
             await fetch(`http://localhost:4000/tasks/${task.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedTask)
            });
        } catch(e) {
            if(db) await db.put('sync-queue', { id: task.id, type: 'UPDATE', payload: updatedTask });
        }
    } else {
        if(db) await db.put('sync-queue', { id: task.id, type: 'UPDATE', payload: updatedTask });
    }
  };

  // --- Render ---
  const columns: TaskStatus[] = ['todo', 'in-progress', 'done'];

  return (
    <div className="min-h-screen bg-slate-100 p-10 font-sans text-slate-900">
        <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-bold text-slate-800">📋 Task Board</h1>
            <div className="flex items-center gap-4">
                <span className={`px-3 py-1 rounded-full text-sm font-bold ${isOnline ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {isOnline ? '🟢 Online' : '🔴 Offline Mode'}
                </span>
                <button 
                    onClick={() => setIsModalOpen(true)} 
                    className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700 transition"
                >
                    + New Task
                </button>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {columns.map(col => (
                <div key={col} className="bg-slate-200 rounded-lg p-4 min-h-[200px]">
                    <h2 className="text-lg font-bold mb-4 uppercase text-slate-600 border-b border-slate-300 pb-2">
                        {col.replace('-', ' ')}
                    </h2>
                    <div className="space-y-3">
                        {tasks.filter(t => t.status === col).map(task => (
                            <div key={task.id} className="bg-white p-4 rounded shadow cursor-pointer group hover:shadow-md transition">
                                <h3 className="font-medium text-slate-800 text-lg">{task.title}</h3>
                                <div className="mt-3 flex flex-wrap gap-2 opacity-20 group-hover:opacity-100 transition-opacity">
                                    {col !== 'todo' && <button onClick={() => updateTask(task, 'todo')} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 px-2 py-1 rounded border">Move to Todo</button>}
                                    {col !== 'in-progress' && <button onClick={() => updateTask(task, 'in-progress')} className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-600 px-2 py-1 rounded border border-blue-200">Doing</button>}
                                    {col !== 'done' && <button onClick={() => updateTask(task, 'done')} className="text-xs bg-green-50 hover:bg-green-100 text-green-600 px-2 py-1 rounded border border-green-200">Done</button>}
                                </div>
                            </div>
                        ))}
                        {tasks.filter(t => t.status === col).length === 0 && (
                            <div className="text-slate-400 text-sm text-center italic py-4">No tasks</div>
                        )}
                    </div>
                </div>
            ))}
        </div>

        {/* --- New Task Modal --- */}
        {isModalOpen && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
                    <h2 className="text-xl font-bold mb-4">Create New Task</h2>
                    <form onSubmit={handleCreateTask}>
                        <input
                            type="text"
                            autoFocus
                            placeholder="What needs to be done?"
                            className="w-full border border-gray-300 p-3 rounded mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                        />
                        <div className="flex justify-end gap-2">
                            <button 
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
                            >
                                Cancel
                            </button>
                            <button 
                                type="submit"
                                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                            >
                                Create Task
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        )}
    </div>
  );
}