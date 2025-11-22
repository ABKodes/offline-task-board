const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = 4000;

// In-memory store
let tasks = [
    { id: '1', title: 'Setup Project', status: 'done', updatedAt: new Date().toISOString() },
    { id: '2', title: 'Build Offline Mode', status: 'todo', updatedAt: new Date().toISOString() }
];

// --- API ---

// GET /tasks
app.get('/tasks', (req, res) => {
    res.json(tasks);
});

// POST /tasks
app.post('/tasks', (req, res) => {
    const newTask = {
        id: req.body.id || Date.now().toString(),
        title: req.body.title,
        status: req.body.status || 'todo',
        updatedAt: new Date().toISOString()
    };
    tasks.push(newTask);
    console.log(`Created: ${newTask.title}`);
    res.status(201).json(newTask);
});

// PATCH /tasks/:id (Sync Endpoint)
app.patch('/tasks/:id', (req, res) => {
    const { id } = req.params;
    const { title, status, updatedAt } = req.body;
    
    const taskIndex = tasks.findIndex(t => t.id === id);
    
    if (taskIndex > -1) {
        const currentTask = tasks[taskIndex];
        const incomingDate = new Date(updatedAt);
        const currentDate = new Date(currentTask.updatedAt);

        // Conflict Resolution: Latest update wins
        if (incomingDate > currentDate) {
            tasks[taskIndex] = { ...currentTask, title, status, updatedAt };
            console.log(`Updated: ${id} (Newer version accepted)`);
        } else {
            console.log(`Ignored update for ${id}: Incoming data is older.`);
        }
    } else {
        // If task doesn't exist (maybe created offline), create it
        tasks.push({ id, title, status, updatedAt });
    }
    
    res.json(tasks.find(t => t.id === id));
});

// DELETE /tasks/:id
app.delete('/tasks/:id', (req, res) => {
    const { id } = req.params;
    tasks = tasks.filter(t => t.id !== id);
    res.status(204).send();
});

app.listen(PORT, () => {
    console.log(`Task Server running on http://localhost:${PORT}`);
});