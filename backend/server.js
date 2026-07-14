require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");
const connectDB = require("./config/db");

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO with CORS
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

connectDB();

app.use(cors());
app.use(express.json());

app.use("/api/auth", require("./routes/authRoutes"));

const portalRoutes = require("./routes/portalRoutes");
const Portal = require("./models/Portal");
app.use("/api/portals", portalRoutes);

app.post("/api/monitor/log", (req, res) => {
  console.log("Legacy monitor log received:", req.body);
  res.json({ success: true });
});

// Initialize Real-Time Monitoring Engine
const monitorEngine = require("./services/monitorEngine")(io);

// Socket.IO connection handling
io.on("connection", async (socket) => {
  console.log("✅ Client connected:", socket.id);

  try {
    const portals = await Portal.find();
    socket.emit("portals-sync", portals);
  } catch (error) {
    console.error("Failed to sync portals:", error.message);
  }

  socket.on("disconnect", () => {
    console.log("❌ Client disconnected:", socket.id);
  });
});

portalRoutes.setMonitorEngine(monitorEngine);

app.use(express.static(path.join(__dirname, "../frontend")));
app.get("/", (req, res) => {
  res.redirect("/pages/home.html");
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🌐 Frontend available at http://localhost:${PORT}/pages/home.html`);
  console.log("🔍 Real-time monitoring engine active");
});
