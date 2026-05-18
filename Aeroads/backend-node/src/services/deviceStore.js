const registeredDevices = [
  {
    deviceId: 1,
    deviceName: "Gate Display PC 01",
    deviceCode: "DEV-G01",
    username: "yogesh",
    password: "123456",
    zoneCode: "GATE",
    screenCode: "SCR-GATE-01"
  },
  {
    deviceId: 2,
    deviceName: "Security Display PC 01",
    deviceCode: "DEV-S01",
    username: "ram",
    password: "123456",
    zoneCode: "SECURITY",
    screenCode: "SCR-SEC-01"
  }
];

const activeDevices = new Map();
const deviceSchedules = new Map();

export function getRegisteredDeviceByUsername(username) {
  return registeredDevices.find((d) => d.username === username);
}

export function loginDevice(username) {
  const registered = getRegisteredDeviceByUsername(username);
  if (!registered) return null;

  const existingSchedule = deviceSchedules.get(registered.deviceId);

  const connectedDevice = {
    ...registered,
    status: "online",
    lastHeartbeat: new Date().toISOString(),
    currentCampaignId: existingSchedule?.currentCampaignId || null,
    currentMediaUrl: existingSchedule?.currentMediaUrl || null,
    ipAddress: null
  };

  activeDevices.set(registered.deviceId, connectedDevice);
  refreshScheduledContent();
  return activeDevices.get(registered.deviceId);
}

export function updateDeviceHeartbeat(deviceId, ipAddress = null) {
  const device = activeDevices.get(Number(deviceId));
  if (!device) return null;

  device.status = "online";
  device.lastHeartbeat = new Date().toISOString();

  if (ipAddress) {
    device.ipAddress = ipAddress;
  }

  activeDevices.set(Number(deviceId), device);
  refreshScheduledContent();
  return activeDevices.get(Number(deviceId));
}

export function assignContentToDevice(deviceId, content) {
  const numericId = Number(deviceId);
  const device = activeDevices.get(numericId);
  if (!device) return null;

  const scheduledItem = {
    deviceId: numericId,
    currentCampaignId: content.currentCampaignId || null,
    currentMediaUrl: content.currentMediaUrl || null,
    startTime: content.startTime || null,
    endTime: content.endTime || null
  };

  deviceSchedules.set(numericId, scheduledItem);
  refreshScheduledContent();

  return {
    ...activeDevices.get(numericId),
    startTime: scheduledItem.startTime,
    endTime: scheduledItem.endTime
  };
}

export function removeContentFromDevice(deviceId) {
  const numericId = Number(deviceId);
  const device = activeDevices.get(numericId);
  if (!device) return null;

  deviceSchedules.delete(numericId);
  device.currentCampaignId = null;
  device.currentMediaUrl = null;

  activeDevices.set(numericId, device);
  return activeDevices.get(numericId);
}

export function refreshScheduledContent() {
  const now = new Date();

  for (const [deviceId, device] of activeDevices.entries()) {
    const schedule = deviceSchedules.get(deviceId);

    if (!schedule) {
      device.currentCampaignId = null;
      device.currentMediaUrl = null;
      activeDevices.set(deviceId, device);
      continue;
    }

    const startOk =
      !schedule.startTime || new Date(schedule.startTime) <= now;
    const endOk =
      !schedule.endTime || new Date(schedule.endTime) >= now;

    if (startOk && endOk) {
      device.currentCampaignId = schedule.currentCampaignId;
      device.currentMediaUrl = schedule.currentMediaUrl;
    } else {
      device.currentCampaignId = null;
      device.currentMediaUrl = null;
    }

    activeDevices.set(deviceId, device);
  }
}

export function getScheduleForDevice(deviceId) {
  return deviceSchedules.get(Number(deviceId)) || null;
}

export function getDeviceById(deviceId) {
  return activeDevices.get(Number(deviceId)) || null;
}

export function getAllActiveDevices() {
  markOfflineDevices();
  refreshScheduledContent();

  return Array.from(activeDevices.values()).map((device) => {
    const schedule = deviceSchedules.get(device.deviceId);
    return {
      ...device,
      assignedCampaignId: schedule?.currentCampaignId || null,
      assignedMediaUrl: schedule?.currentMediaUrl || null,
      startTime: schedule?.startTime || null,
      endTime: schedule?.endTime || null
    };
  });
}

export function markOfflineDevices() {
  const now = Date.now();

  for (const [deviceId, device] of activeDevices.entries()) {
    if (!device.lastHeartbeat) {
      device.status = "offline";
      activeDevices.set(deviceId, device);
      continue;
    }

    const diffSeconds =
      (now - new Date(device.lastHeartbeat).getTime()) / 1000;

    device.status = diffSeconds > 60 ? "offline" : "online";
    activeDevices.set(deviceId, device);
  }
}

export function getDeviceStats() {
  markOfflineDevices();
  refreshScheduledContent();

  const devices = Array.from(activeDevices.values());
  const onlineDevices = devices.filter((d) => d.status === "online").length;

  return {
    totalDevices: registeredDevices.length,
    onlineDevices,
    offlineDevices: registeredDevices.length - onlineDevices,
    playingDevices: devices.filter((d) => d.currentCampaignId).length
  };
}