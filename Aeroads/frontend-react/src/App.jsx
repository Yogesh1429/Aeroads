import { useEffect, useMemo, useState } from "react";
import SummaryCard from "./components/SummaryCard";
import DataTable from "./components/DataTable";
import UploadCampaignForm from "./components/UploadCampaignForm";
import { api } from "./services/api";

const THEME_STORAGE_KEY = "portalTheme";

const initialForm = {
  campaignName: "TSI Campaign",
  targetZone: "SECURITY",
  budget: 3000,
  mediaType: "image",
  preferredHours: "8,10,14"
};

function UploadedCampaigns({ campaigns, onUseFile, onDeleteFile }) {
  function handleDelete(item) {
    const confirmed = window.confirm(
      `Do you want to delete "${item.campaignName}"?`
    );

    if (confirmed) {
      onDeleteFile(item.uploadedCampaignId);
    }
  }

  return (
    <div className="card">
      <h2>Uploaded Media Campaigns</h2>
      <div className="upload-grid">
        {campaigns.length === 0 ? (
          <div className="empty-state">No uploaded campaigns yet.</div>
        ) : (
          campaigns.map((item) => (
            <div className="uploaded-card" key={item.uploadedCampaignId}>
              <div className="uploaded-card-header">
                <h3>{item.campaignName}</h3>

                <div className="uploaded-actions">
                  <span className="badge">{item.targetZone}</span>
                  <button
                    type="button"
                    className="delete-icon-button"
                    title="Delete uploaded file"
                    onClick={() => handleDelete(item)}
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="small-text">Type: {item.mediaType}</div>
              <div className="small-text">Budget: {item.budget}</div>
              <div className="small-text">File: {item.originalFileName}</div>
              <div className="small-text">Path: {item.fileUrl}</div>

              {item.mimeType?.startsWith("image/") ? (
                <img
                  src={`${api.fileBaseUrl}${item.fileUrl}`}
                  alt={item.campaignName}
                  className="media-preview"
                />
              ) : null}

              {item.mimeType?.startsWith("video/") ? (
                <video
                  src={`${api.fileBaseUrl}${item.fileUrl}`}
                  controls
                  className="media-preview"
                />
              ) : null}

              <button
                className="primary-button"
                type="button"
                onClick={() =>
                  onUseFile({
                    campaignId: item.uploadedCampaignId,
                    mediaUrl: item.fileUrl
                  })
                }
              >
                Use This File
              </button>

              <div className="small-text">
                Uploaded: {new Date(item.uploadedAt).toLocaleString()}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function LoginScreen({ onLogin, theme, onToggleTheme }) {
  const [credentials, setCredentials] = useState({
    username: "",
    password: ""
  });
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();

    const username = credentials.username.trim();
    const password = credentials.password.trim();

    if (!username || !password) {
      setError("Please enter username and password.");
      return;
    }

    if (username === "admin" && password === "admin123") {
      localStorage.setItem("authToken", "loggedin");
      localStorage.setItem("authUser", username);
      onLogin();
      return;
    }

    setError("Invalid username or password.");
  }

  return (
    <div className="page">
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: "16px"
        }}
      >
        <button
          className="secondary-button theme-toggle-button"
          type="button"
          onClick={onToggleTheme}
        >
          {theme === "dark" ? "Light Mode" : "Dark Mode"}
        </button>
      </div>

      <div
        className="card"
        style={{ maxWidth: "420px", margin: "80px auto", padding: "24px" }}
      >
        <h2>Sign In</h2>
        <p className="small-text">Please sign in to open the dashboard.</p>

        <form className="form" onSubmit={handleSubmit}>
          <label>
            Username
            <input
              value={credentials.username}
              onChange={(e) =>
                setCredentials((prev) => ({
                  ...prev,
                  username: e.target.value
                }))
              }
              placeholder="Enter username"
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={credentials.password}
              onChange={(e) =>
                setCredentials((prev) => ({
                  ...prev,
                  password: e.target.value
                }))
              }
              placeholder="Enter password"
            />
          </label>

          <button className="primary-button" type="submit">
            Sign In
          </button>

          {error ? <div className="error-banner">{error}</div> : null}
        </form>
      </div>
    </div>
  );
}

function Dashboard({ onLogout, theme, onToggleTheme }) {
  const [allData, setAllData] = useState(null);
  const [peakSlots, setPeakSlots] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [uploadedCampaigns, setUploadedCampaigns] = useState([]);
  const [devices, setDevices] = useState([]);
  const [proofLogs, setProofLogs] = useState([]);
  const [deviceStats, setDeviceStats] = useState({
    totalDevices: 0,
    onlineDevices: 0,
    offlineDevices: 0,
    playingDevices: 0
  });

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [recommendLoading, setRecommendLoading] = useState(false);
  const [error, setError] = useState("");

  const [assignForm, setAssignForm] = useState({
    deviceId: "",
    currentCampaignId: "",
    currentMediaUrl: "",
    startTime: "",
    endTime: ""
  });
  const [assignMessage, setAssignMessage] = useState("");

  async function loadDevicesOnly() {
    try {
      const [deviceStatsRes, devicesRes] = await Promise.all([
        api.getDeviceStats(),
        api.getDevices()
      ]);

      setDeviceStats(deviceStatsRes.data || {});
      setDevices(devicesRes.data || []);
    } catch (err) {
      console.error("Failed to load devices", err);
    }
  }

  async function loadProofOnly() {
    try {
      const proofRes = await api.getProofOfPlay();
      setProofLogs(proofRes.data || []);
    } catch (err) {
      console.error("Failed to load proof logs", err);
    }
  }

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");

      const [dataRes, peakRes, uploadsRes, deviceStatsRes, devicesRes, proofRes] =
        await Promise.all([
          api.getAllData(),
          api.getPeakSlots(),
          api.getUploadedCampaigns(),
          api.getDeviceStats(),
          api.getDevices(),
          api.getProofOfPlay()
        ]);

      setAllData(dataRes.data || null);
      setPeakSlots(peakRes.data || []);
      setUploadedCampaigns(uploadsRes.data || []);
      setDeviceStats(deviceStatsRes.data || {});
      setDevices(devicesRes.data || []);
      setProofLogs(proofRes.data || []);
    } catch (err) {
      setError(err.message || "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }

  async function refreshUploads() {
    try {
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to refresh dashboard");
    }
  }

  async function handleDeleteUploadedFile(uploadedCampaignId) {
    try {
      setError("");
      await api.deleteUploadedCampaign(uploadedCampaignId);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to delete uploaded file");
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      loadDevicesOnly();
    }, 2000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      loadProofOnly();
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  async function handleRecommend(event) {
    event.preventDefault();

    try {
      setRecommendLoading(true);
      setError("");

      const payload = {
        campaignName: form.campaignName,
        targetZone: form.targetZone,
        budget: Number(form.budget),
        mediaType: form.mediaType,
        preferredHours: form.preferredHours
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
          .map(Number)
      };

      const result = await api.getTopSlots(payload);
      setRecommendations(result.data || []);
    } catch (err) {
      setError(err.message || "Failed to get recommendations");
    } finally {
      setRecommendLoading(false);
    }
  }

  function handleUseUploadedFile(item) {
    setAssignForm((prev) => ({
      ...prev,
      currentCampaignId: String(item.campaignId || item.uploadedCampaignId),
      currentMediaUrl: item.mediaUrl || item.fileUrl
    }));
    setAssignMessage("");
  }

  async function handleAssignContent(e) {
    e.preventDefault();

    try {
      setAssignMessage("");

      if (!assignForm.deviceId) {
        setAssignMessage("Please select a device.");
        return;
      }

      if (!assignForm.currentCampaignId) {
        setAssignMessage("Please enter a campaign ID.");
        return;
      }

      if (
        !assignForm.currentMediaUrl ||
        assignForm.currentMediaUrl.includes("yourfile")
      ) {
        setAssignMessage("Please provide a real uploaded media path.");
        return;
      }

      await api.assignDeviceContent({
        deviceId: Number(assignForm.deviceId),
        currentCampaignId: Number(assignForm.currentCampaignId),
        currentMediaUrl: assignForm.currentMediaUrl,
        startTime: assignForm.startTime || null,
        endTime: assignForm.endTime || null
      });

      setAssignMessage("Content assigned successfully.");
      await loadDevicesOnly();
    } catch (err) {
      setAssignMessage(err.message || "Failed to assign content");
    }
  }

  async function handleRemoveContent(deviceId) {
    try {
      setAssignMessage("");
      await api.removeDeviceContent(deviceId);
      setAssignMessage("Content removed successfully.");
      await loadDevicesOnly();

      if (String(assignForm.deviceId) === String(deviceId)) {
        setAssignForm((prev) => ({
          ...prev,
          currentCampaignId: "",
          currentMediaUrl: "",
          startTime: "",
          endTime: ""
        }));
      }
    } catch (err) {
      setAssignMessage(err.message || "Failed to remove content");
    }
  }

  const summary = useMemo(() => {
    if (!allData) {
      return {
        zones: 0,
        screens: 0,
        campaigns: 0,
        slots: 0
      };
    }

    return {
      zones: allData.zones?.length || 0,
      screens: allData.screens?.length || 0,
      campaigns: (allData.campaigns?.length || 0),
      slots: allData.slots?.length || 0
    };
  }, [allData, uploadedCampaigns]);

  if (loading) {
    return (
      <div className="page">
        <h2>Loading dashboard...</h2>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="hero">
        <div>
          <h1>AeroAds</h1>
          
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            className="secondary-button theme-toggle-button"
            onClick={onToggleTheme}
            type="button"
          >
            {theme === "dark" ? "Light Mode" : "Dark Mode"}
          </button>
          <button
            className="secondary-button"
            onClick={loadDashboard}
            type="button"
          >
            Refresh
          </button>
          <button
            className="secondary-button"
            onClick={onLogout}
            type="button"
          >
            Logout
          </button>
        </div>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      <section className="summary-grid">
        <SummaryCard title="Zones" value={summary.zones} subtitle="Airport zones" />
        <SummaryCard title="Screens" value={summary.screens} subtitle="FIDS displays" />
        <SummaryCard title="Campaigns" value={summary.campaigns} subtitle="Vendor campaigns" />
        <SummaryCard title="Ad Slots" value={summary.slots} subtitle="Available inventory" />
      </section>

      <section className="summary-grid">
        <SummaryCard title="Total Devices" value={deviceStats.totalDevices || 0} subtitle="Registered devices" />
        <SummaryCard title="Online Devices" value={deviceStats.onlineDevices || 0} subtitle="Currently connected" />
        <SummaryCard title="Offline Devices" value={deviceStats.offlineDevices || 0} subtitle="Not sending heartbeat" />
        <SummaryCard title="Playing Devices" value={deviceStats.playingDevices || 0} subtitle="Assigned content" />
      </section>

      <section className="grid-2">
        <UploadCampaignForm onUploaded={refreshUploads} />

        <DataTable
          title="Peak Slots"
          columns={[
            { key: "slotId", label: "Slot ID" },
            { key: "zoneCode", label: "Zone" },
            { key: "screenCode", label: "Screen" },
            { key: "slotHour", label: "Hour" },
            { key: "throughput", label: "Throughput" }
          ]}
          rows={peakSlots}
        />
      </section>

      <section className="grid-2">
        <div className="card">
          <h2>Recommendation Form</h2>

          <form className="form" onSubmit={handleRecommend}>
            <label>
              Campaign Name
              <input
                value={form.campaignName}
                onChange={(e) =>
                  setForm({ ...form, campaignName: e.target.value })
                }
              />
            </label>

            <label>
              Target Zone
              <select
                value={form.targetZone}
                onChange={(e) =>
                  setForm({ ...form, targetZone: e.target.value })
                }
              >
                <option value="SECURITY">SECURITY</option>
                <option value="GATE">GATE</option>
                <option value="CHECKIN">CHECKIN</option>
                <option value="BAGGAGE">BAGGAGE</option>
              </select>
            </label>

            <label>
              Budget
              <input
                type="number"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
              />
            </label>

            <label>
              Media Type
              <select
                value={form.mediaType}
                onChange={(e) =>
                  setForm({ ...form, mediaType: e.target.value })
                }
              >
                <option value="image">image</option>
                <option value="video">video</option>
              </select>
            </label>

            <label>
              Preferred Hours
              <input
                value={form.preferredHours}
                onChange={(e) =>
                  setForm({ ...form, preferredHours: e.target.value })
                }
                placeholder="8,10,14"
              />
            </label>

            <button
              className="primary-button"
              type="submit"
              disabled={recommendLoading}
            >
              {recommendLoading ? "Finding slots..." : "Get Recommendations"}
            </button>
          </form>
        </div>

        <DataTable
          title="Recommended Slots"
          columns={[
            { key: "slotId", label: "Slot ID" },
            { key: "zoneCode", label: "Zone" },
            { key: "screenCode", label: "Screen" },
            { key: "availableMinutes", label: "Available Min" },
            { key: "finalScore", label: "Score" },
            { key: "reason", label: "Reason" }
          ]}
          rows={recommendations}
        />
      </section>

      <section>
        <div className="card">
          <h2>Connected Devices</h2>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Device ID</th>
                  <th>Device Name</th>
                  <th>Device Code</th>
                  <th>Zone</th>
                  <th>Screen</th>
                  <th>Status</th>
                  <th>Last Heartbeat</th>
                  <th>Assigned Campaign</th>
                  <th>Assigned Media</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Remove</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((device) => {
                  const isOnline =
                    String(device.status).toLowerCase() === "online";

                  return (
                    <tr key={device.deviceId}>
                      <td>{device.deviceId}</td>
                      <td>{device.deviceName}</td>
                      <td>{device.deviceCode}</td>
                      <td>{device.zoneCode}</td>
                      <td>{device.screenCode}</td>
                      <td>
                        <span
                          className={`status-badge ${
                            isOnline ? "status-online" : "status-offline"
                          }`}
                        >
                          {isOnline ? "Online" : "Offline"}
                        </span>
                      </td>
                      <td>{device.lastHeartbeat || "-"}</td>
                      <td>{device.assignedCampaignId || "-"}</td>
                      <td>{device.assignedMediaUrl || "-"}</td>
                      <td>{device.startTime || "-"}</td>
                      <td>{device.endTime || "-"}</td>
                      <td>
                        {device.assignedMediaUrl ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveContent(device.deviceId)}
                            style={{
                              background: "#d32f2f",
                              color: "#fff",
                              border: "none",
                              borderRadius: "50%",
                              width: "28px",
                              height: "28px",
                              cursor: "pointer",
                              fontWeight: "bold"
                            }}
                            title="Remove assigned ad"
                          >
                            -
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section>
        <div className="card assign-card">
          <h2>Assign Ad to Device</h2>

          <form className="form form-spacious" onSubmit={handleAssignContent}>
            <label>
              Select Device
              <select
                value={assignForm.deviceId}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, deviceId: e.target.value })
                }
              >
                <option value="">Select device</option>
                {devices.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.deviceName} ({device.screenCode})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Campaign ID
              <input
                value={assignForm.currentCampaignId}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    currentCampaignId: e.target.value
                  })
                }
                placeholder="1001"
              />
            </label>

            <label>
              Media URL
              <input
                value={assignForm.currentMediaUrl}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    currentMediaUrl: e.target.value
                  })
                }
                placeholder="/uploads/images/your-real-file.jpg"
              />
            </label>

            <label>
              Start Time
              <input
                type="datetime-local"
                value={assignForm.startTime}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    startTime: e.target.value
                  })
                }
              />
            </label>

            <label>
              End Time
              <input
                type="datetime-local"
                value={assignForm.endTime}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    endTime: e.target.value
                  })
                }
              />
            </label>

            <button className="primary-button" type="submit">
              Assign Content
            </button>

            {assignMessage ? <div className="info-text">{assignMessage}</div> : null}
          </form>
        </div>
      </section>

      <section>
        <UploadedCampaigns
          campaigns={uploadedCampaigns}
          onUseFile={handleUseUploadedFile}
          onDeleteFile={handleDeleteUploadedFile}
        />
      </section>

      <section className="grid-2">
        <DataTable
          title="Campaigns"
          columns={[
            { key: "campaignId", label: "Campaign ID" },
            { key: "campaignName", label: "Campaign" },
            { key: "targetZone", label: "Target Zone" },
            { key: "mediaType", label: "Media Type" },
            { key: "budget", label: "Budget" },
            { key: "status", label: "Status" }
          ]}
          rows={allData?.campaigns || []}
        />

        <DataTable
          title="Proof of Play"
          columns={[
            { key: "proofId", label: "Proof ID" },
            { key: "campaignId", label: "Campaign ID" },
            { key: "screenCode", label: "Screen" },
            { key: "playedAt", label: "Played At" },
            { key: "durationSeconds", label: "Seconds" },
            { key: "status", label: "Status" }
          ]}
          rows={proofLogs}
        />
      </section>
    </div>
  );
}

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(
    Boolean(localStorage.getItem("authToken"))
  );
  const [theme, setTheme] = useState(
    localStorage.getItem(THEME_STORAGE_KEY) || "light"
  );

  useEffect(() => {
    document.body.classList.toggle("dark-theme", theme === "dark");
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  function handleLoginSuccess() {
    setIsLoggedIn(true);
  }

  function handleLogout() {
    localStorage.removeItem("authToken");
    localStorage.removeItem("authUser");
    setIsLoggedIn(false);
  }

  function handleToggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  if (!isLoggedIn) {
    return (
      <LoginScreen
        onLogin={handleLoginSuccess}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  return (
    <Dashboard
      onLogout={handleLogout}
      theme={theme}
      onToggleTheme={handleToggleTheme}
    />
  );
}