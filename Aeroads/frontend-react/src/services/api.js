const API_BASE_URL = "/api";
const FILE_BASE_URL = "";

const WS_BASE_URL = (() => {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}`;
})();

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, { ...options });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return response.json();
}

export const api = {
  fileBaseUrl: FILE_BASE_URL,
  wsBaseUrl: WS_BASE_URL,

  getAllData: () => request("/data/all"),
  getPeakSlots: () => request("/recommendations/peak-slots"),
  getTopSlots: (payload) =>
    request("/recommendations/top-slots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }),

  getUploadedCampaigns: () => request("/uploads/campaigns"),
  uploadCampaign: (formData) =>
    request("/uploads/campaigns", {
      method: "POST",
      body: formData
    }),
  deleteUploadedCampaign: (uploadedCampaignId) =>
    request(`/uploads/campaigns/${uploadedCampaignId}`, {
      method: "DELETE"
    }),

  getDeviceStats: () => request("/device/stats"),
  getDevices: () => request("/device"),
  deviceLogin: (payload) =>
    request("/device/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }),
  sendHeartbeat: (payload) =>
    request("/device/heartbeat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }),
  getDeviceContent: (deviceId) => request(`/device/content/${deviceId}`),
  assignDeviceContent: (payload) =>
    request("/device/assign-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }),
  removeDeviceContent: (deviceId) =>
    request(`/device/assign-content/${deviceId}`, {
      method: "DELETE"
    }),

  getProofOfPlay: () => request("/data/proof-of-play"),
  sendProofOfPlay: (payload) =>
    request("/device/proof-of-play", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
};