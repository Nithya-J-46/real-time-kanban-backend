const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const defaultTasks = [
  {
    id: "task-1",
    title: "Implement WebSocket Events",
    description: "Connect the frontend and backend with real-time updates.",
    columnId: "todo",
    priority: "High",
    category: "Feature",
    attachments: [],
    createdAt: new Date().toISOString()
  },
  {
    id: "task-2",
    title: "Style Kanban UI",
    description: "Create a modern, sleek glassmorphic dark theme.",
    columnId: "in_progress",
    priority: "Medium",
    category: "Enhancement",
    attachments: [],
    createdAt: new Date().toISOString()
  },
  {
    id: "task-3",
    title: "Configure Projects",
    description: "Fix import paths and Playwright configurations.",
    columnId: "done",
    priority: "Low",
    category: "Bug",
    attachments: [],
    createdAt: new Date().toISOString()
  }
];

let tasks = JSON.parse(JSON.stringify(defaultTasks));

app.post("/api/reset", (req, res) => {
  tasks = JSON.parse(JSON.stringify(defaultTasks));
  io.emit("sync:tasks", tasks);
  res.status(200).json({ success: true });
});

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);

  // Send initial tasks to the newly connected client
  socket.emit("sync:tasks", tasks);

  socket.on("task:create", (taskData) => {
    try {
      if (!taskData || typeof taskData !== "object") {
        throw new Error("Invalid payload: taskData must be an object");
      }
      if (!taskData.title || typeof taskData.title !== "string" || !taskData.title.trim()) {
        throw new Error("Validation Error: Task title is required");
      }

      const newTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        title: taskData.title.trim(),
        description: typeof taskData.description === "string" ? taskData.description.trim() : "",
        columnId: ["todo", "in_progress", "done"].includes(taskData.columnId) ? taskData.columnId : "todo",
        priority: ["Low", "Medium", "High"].includes(taskData.priority) ? taskData.priority : "Medium",
        category: ["Bug", "Feature", "Enhancement"].includes(taskData.category) ? taskData.category : "Feature",
        attachments: Array.isArray(taskData.attachments) ? taskData.attachments : [],
        createdAt: new Date().toISOString()
      };
      
      tasks.push(newTask);
      io.emit("sync:tasks", tasks);
    } catch (error) {
      console.error(`[task:create] Error: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("task:update", (updatedTask) => {
    try {
      if (!updatedTask || typeof updatedTask !== "object" || !updatedTask.id) {
        throw new Error("Invalid payload: updatedTask must be an object with an 'id'");
      }

      const taskIndex = tasks.findIndex((t) => t.id === updatedTask.id);
      if (taskIndex === -1) {
        throw new Error(`Task with ID '${updatedTask.id}' not found`);
      }

      const existingTask = tasks[taskIndex];
      tasks[taskIndex] = {
        ...existingTask,
        title: typeof updatedTask.title === "string" ? updatedTask.title.trim() : existingTask.title,
        description: typeof updatedTask.description === "string" ? updatedTask.description.trim() : existingTask.description,
        columnId: ["todo", "in_progress", "done"].includes(updatedTask.columnId) ? updatedTask.columnId : existingTask.columnId,
        priority: ["Low", "Medium", "High"].includes(updatedTask.priority) ? updatedTask.priority : existingTask.priority,
        category: ["Bug", "Feature", "Enhancement"].includes(updatedTask.category) ? updatedTask.category : existingTask.category,
        attachments: Array.isArray(updatedTask.attachments) ? updatedTask.attachments : existingTask.attachments
      };

      io.emit("sync:tasks", tasks);
    } catch (error) {
      console.error(`[task:update] Error: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("task:move", (moveData) => {
    try {
      if (!moveData || typeof moveData !== "object" || !moveData.id || !moveData.columnId) {
        throw new Error("Invalid payload: moveData must contain 'id' and 'columnId'");
      }
      if (!["todo", "in_progress", "done"].includes(moveData.columnId)) {
        throw new Error(`Invalid columnId: '${moveData.columnId}'`);
      }

      const taskIndex = tasks.findIndex((t) => t.id === moveData.id);
      if (taskIndex === -1) {
        throw new Error(`Task with ID '${moveData.id}' not found`);
      }

      tasks[taskIndex].columnId = moveData.columnId;
      io.emit("sync:tasks", tasks);
    } catch (error) {
      console.error(`[task:move] Error: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("task:delete", (id) => {
    try {
      if (!id || typeof id !== "string") {
        throw new Error("Invalid payload: ID must be a string");
      }

      const taskIndex = tasks.findIndex((t) => t.id === id);
      if (taskIndex === -1) {
        throw new Error(`Task with ID '${id}' not found`);
      }

      tasks = tasks.filter((t) => t.id !== id);
      io.emit("sync:tasks", tasks);
    } catch (error) {
      console.error(`[task:delete] Error: ${error.message}`);
      socket.emit("error", { message: error.message });
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(5000, () => console.log("Server running on port 5000"));
