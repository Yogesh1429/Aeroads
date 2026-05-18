import { Router } from "express";
import {
  getRegisteredDeviceByUsername,
  loginDevice,
  updateDeviceHeartbeat,
  getDeviceById,
  getAllActiveDevices,
  getDeviceStats,
  assignContentToDevice,
  getScheduleForDevice,
  refreshScheduledContent,
  removeContentFromDevice
} from "../services/deviceStore.js";
import { addProofLog } from "../services/proofOfPlayStore.js";
import { pushContentToDevice } from "../server.js";

const router = Router();

router.get("/stats", (req, res) => {
  res.json({ success: true, data: getDeviceStats() });
});

router.get("/", (req, res) => {
  res.json({ success: true, data: getAllActiveDevices() });
});

router.post("/login", (req, res) => {
  const { username, password } = req.body;

  const registered = getRegisteredDeviceByUsername(username);

  if (!registered || registered.password !== password) {
    return res.status(401).json({
      success: false,
      message: "Invalid device credentials"
    });
  }

  const loggedInDevice = loginDevice(username);

  res.json({
    success: true,
    message: "Device login successful",
    data: loggedInDevice
  });
});

router.post("/heartbeat", (req, res) => {
  const { deviceId } = req.body;

  const ipAddress =
    req.headers["x-forwarded-for"] ||
    req.socket.remoteAddress ||
    null;

  const updated = updateDeviceHeartbeat(deviceId, ipAddress);

  if (!updated) {
    return res.status(404).json({
      success: false,
      message: "Device not logged in"
    });
  }

  refreshScheduledContent();

  res.json({
    success: true,
    message: "Heartbeat received",
    data: updated
  });
});

router.get("/content/:deviceId", (req, res) => {
  refreshScheduledContent();

  const device = getDeviceById(req.params.deviceId);
  const schedule = getScheduleForDevice(req.params.deviceId);

  if (!device) {
    return res.status(404).json({
      success: false,
      message: "Device not logged in"
    });
  }

  res.json({
    success: true,
    data: {
      deviceId: device.deviceId,
      deviceName: device.deviceName,
      screenCode: device.screenCode,
      zoneCode: device.zoneCode,
      currentCampaignId: device.currentCampaignId,
      mediaUrl: device.currentMediaUrl,
      startTime: schedule?.startTime || null,
      endTime: schedule?.endTime || null
    }
  });
});

router.post("/assign-content", (req, res) => {
  const {
    deviceId,
    currentCampaignId,
    currentMediaUrl,
    startTime,
    endTime
  } = req.body;

  if (!deviceId) {
    return res.status(400).json({
      success: false,
      message: "deviceId is required"
    });
  }

  if (!currentCampaignId) {
    return res.status(400).json({
      success: false,
      message: "currentCampaignId is required"
    });
  }

  if (!currentMediaUrl || currentMediaUrl.includes("yourfile")) {
    return res.status(400).json({
      success: false,
      message: "A valid media URL is required"
    });
  }

  const updated = assignContentToDevice(deviceId, {
    currentCampaignId,
    currentMediaUrl,
    startTime,
    endTime
  });

  if (!updated) {
    return res.status(404).json({
      success: false,
      message: "Device not logged in"
    });
  }

  pushContentToDevice(deviceId);

  res.json({
    success: true,
    message: "Content assigned successfully",
    data: updated
  });
});

router.delete("/assign-content/:deviceId", (req, res) => {
  const updated = removeContentFromDevice(req.params.deviceId);

  if (!updated) {
    return res.status(404).json({
      success: false,
      message: "Device not logged in"
    });
  }

  pushContentToDevice(req.params.deviceId);

  res.json({
    success: true,
    message: "Content removed successfully",
    data: updated
  });
});

router.post("/proof-of-play", (req, res) => {
  const { campaignId, screenCode, durationSeconds, status } = req.body;

  if (!campaignId || !screenCode) {
    return res.status(400).json({
      success: false,
      message: "campaignId and screenCode are required"
    });
  }

  const item = addProofLog({
    campaignId,
    screenCode,
    durationSeconds,
    status
  });

  res.json({
    success: true,
    message: "Proof of play recorded",
    data: item
  });
});

export default router;