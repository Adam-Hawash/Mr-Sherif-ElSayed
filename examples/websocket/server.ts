import { createServer } from "http";
import { Server } from "socket.io";
const httpServer = createServer();
const io = new Server(httpServer, {
  // DO NOT change the path, it is used by Caddy to forward the request to the correct port
  path: "/",
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  pingTimeout: 6e4,
  pingInterval: 25e3
});
const users = /* @__PURE__ */ new Map();
const generateMessageId = () => Math.random().toString(36).substr(2, 9);
const createSystemMessage = (content) => ({
  id: generateMessageId(),
  username: "System",
  content,
  timestamp: /* @__PURE__ */ new Date(),
  type: "system"
});
const createUserMessage = (username, content) => ({
  id: generateMessageId(),
  username,
  content,
  timestamp: /* @__PURE__ */ new Date(),
  type: "user"
});
io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);
  socket.on("test", (data) => {
    console.log("Received test message:", data);
    socket.emit("test-response", {
      message: "Server received test message",
      data,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  socket.on("join", (data) => {
    const { username } = data;
    const user = {
      id: socket.id,
      username
    };
    users.set(socket.id, user);
    const joinMessage = createSystemMessage(`${username} joined the chat room`);
    io.emit("user-joined", { user, message: joinMessage });
    const usersList = Array.from(users.values());
    socket.emit("users-list", { users: usersList });
    console.log(`${username} joined the chat room, current online users: ${users.size}`);
  });
  socket.on("message", (data) => {
    const { content, username } = data;
    const user = users.get(socket.id);
    if (user && user.username === username) {
      const message = createUserMessage(username, content);
      io.emit("message", message);
      console.log(`${username}: ${content}`);
    }
  });
  socket.on("disconnect", () => {
    const user = users.get(socket.id);
    if (user) {
      users.delete(socket.id);
      const leaveMessage = createSystemMessage(`${user.username} left the chat room`);
      io.emit("user-left", { user: { id: socket.id, username: user.username }, message: leaveMessage });
      console.log(`${user.username} left the chat room, current online users: ${users.size}`);
    } else {
      console.log(`User disconnected: ${socket.id}`);
    }
  });
  socket.on("error", (error) => {
    console.error(`Socket error (${socket.id}):`, error);
  });
});
const PORT = 3003;
httpServer.listen(PORT, () => {
  console.log(`WebSocket server running on port ${PORT}`);
});
process.on("SIGTERM", () => {
  console.log("Received SIGTERM signal, shutting down server...");
  httpServer.close(() => {
    console.log("WebSocket server closed");
    process.exit(0);
  });
});
process.on("SIGINT", () => {
  console.log("Received SIGINT signal, shutting down server...");
  httpServer.close(() => {
    console.log("WebSocket server closed");
    process.exit(0);
  });
});
