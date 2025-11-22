# Collaborative Task Board (Offline-First)

**Author:** ABKodes  
**Date:** 2025-11-21  
**Status:** Completed

## 📖 Project Overview

A Trello-like Kanban board that allows users to manage tasks across "Todo", "In Progress", and "Done" states. The key feature is its **Offline-First** architecture: users can continue working without internet access, and changes automatically sync when the connection is restored.

---

## 🛠️ Tech Stack

| Component | Technology | Reason for Choice |
|-----------|------------|-------------------|
| **Backend** | Node.js, Express | Lightweight REST API handling JSON efficiently. |
| **Frontend** | Next.js (React) | Modern UI framework with built-in state management. |
| **Database** | In-Memory (Backend) | Fast prototyping as per requirements. |
| **Offline** | IndexedDB (idb) | Robust browser storage for queuing offline actions. |

---

## 🏗️ Architecture & Sync Strategy

**Data Flow Diagram:**

```mermaid
graph TD
    User[User Action] --> UI[React UI]
    UI --> LocalDB[(IndexedDB)]
    
    subgraph "Sync Logic"
        LocalDB -- If Online --> API[Node.js API]
        LocalDB -- If Offline --> Queue[Sync Queue]
        Queue -- Connection Restored --> API
    end
    
    API --> Memory[(Server Storage)]
```

**Conflict Resolution Strategy:**
- **"Last Write Wins"**: The backend compares the `updatedAt` timestamp of the incoming request with the stored task.
- If `incoming.updatedAt > current.updatedAt`, the update is accepted.
- If `incoming.updatedAt < current.updatedAt`, the update is ignored (stale data).

---

## 🚀 Setup & Run Instructions

### 1. Backend Setup (Node.js)

Navigate to the backend folder:
```bash
cd task-backend
```

Install dependencies:
```bash
npm install
```

Run the server:
```bash
node server.js
```
*Server runs at `http://localhost:4000`*

### 2. Frontend Setup (Next.js)

Open a new terminal and navigate to the frontend folder:
```bash
cd task-frontend
```

Install dependencies:
```bash
npm install
```

Run the app:
```bash
npm run dev
```
*App runs at `http://localhost:3000`*

---

## 🧪 How to Test Offline Mode

To verify the "Offline-First" capabilities:

1.  **Open the App**: Go to `http://localhost:3000`.
2.  **Simulate Offline**: 
    - Open Browser DevTools (`F12`).
    - Go to the **Network** tab.
    - In the throttling dropdown (usually says "No throttling"), select **Offline**.
    - *Check*: The UI badge should change to **🔴 Offline Mode**.
3.  **Create a Task**: 
    - Click "+ New Task", enter a title, and submit.
    - *Check*: The task appears immediately in the UI (it is saved locally).
4.  **Go Online & Sync**: 
    - Switch Network throttling back to **No throttling**.
    - *Check*: The UI badge changes to **🟢 Online**.
    - *Check*: The backend terminal logs `Created: [Task Name]`.
    - *Check*: Refresh the page; the task remains (proving it synced to the server).