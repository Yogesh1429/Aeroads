import express from "express";
import cors from "cors";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import dataRoutes from "./routes/dataRoutes.js";
import recommendationRoutes from "./routes/recommendationRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import deviceRoutes from "./routes/deviceRoutes.js";
import {
  getAllActiveDevices,
  getDeviceById,
  getScheduleForDevice,
  refreshScheduledContent
} from "./services/deviceStore.js";

const app = express();
const PORT = process.env.PORT || 4000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsPath = path.join(__dirname, "..", "uploads");

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));
app.use("/uploads", express.static(uploadsPath));

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Aeroads backend is running",
    service: "backend-node"
  });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const deviceSockets = new Map();

function buildDeviceContentPayload(deviceId) {
  refreshScheduledContent();

  const device = getDeviceById(Number(deviceId));
  if (!device) return null;

  const schedule = getScheduleForDevice(Number(deviceId));

  return {
    deviceId: device.deviceId,
    deviceName: device.deviceName,
    screenCode: device.screenCode,
    zoneCode: device.zoneCode,
    currentCampaignId: device.currentCampaignId,
    mediaUrl: device.currentMediaUrl,
    startTime: schedule?.startTime || null,
    endTime: schedule?.endTime || null
  };
}

export function pushContentToDevice(deviceId) {
  const socket = deviceSockets.get(Number(deviceId));
  const payload = buildDeviceContentPayload(Number(deviceId));

  if (!socket || !payload) return false;
  if (socket.readyState !== WebSocket.OPEN) return false;

  socket.send(
    JSON.stringify({
      type: "content-update",
      data: payload
    })
  );

  return true;
}

export function broadcastAllDevices() {
  const devices = getAllActiveDevices();

  for (const device of devices) {
    pushContentToDevice(device.deviceId);
  }
}

wss.on("connection", (ws) => {
  ws.on("message", (message) => {
    try {
      const data = JSON.parse(message.toString());

      if (data.type === "register-device" && data.deviceId) {
        const deviceId = Number(data.deviceId);
        deviceSockets.set(deviceId, ws);

        console.log(`Device ${deviceId} registered via WebSocket`);
        pushContentToDevice(deviceId);
      }
    } catch (error) {
      console.error("WebSocket parse error:", error);
    }
  });

  ws.on("close", () => {
    for (const [deviceId, socket] of deviceSockets.entries()) {
      if (socket === ws) {
        console.log(`Device ${deviceId} disconnected from WebSocket`);
        deviceSockets.delete(deviceId);
      }
    }
  });

  ws.on("error", (error) => {
    console.error("WebSocket connection error:", error);
  });
});

let lastState = JSON.stringify([]);

setInterval(() => {
  refreshScheduledContent();

  const snapshot = JSON.stringify(
    getAllActiveDevices().map((d) => {
      const schedule = getScheduleForDevice(d.deviceId);

      return {
        deviceId: d.deviceId,
        currentCampaignId: d.currentCampaignId,
        currentMediaUrl: d.currentMediaUrl,
        startTime: schedule?.startTime || null,
        endTime: schedule?.endTime || null,
        status: d.status
      };
    })
  );

  if (snapshot !== lastState) {
    lastState = snapshot;
    broadcastAllDevices();
  }
}, 500); // reduced from 1000 to 500 for faster backup sync

app.use("/api/data", dataRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/device", deviceRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found"
  });
});

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({
    success: false,
    message: err.message || "Internal server error"
  });
});

server.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});