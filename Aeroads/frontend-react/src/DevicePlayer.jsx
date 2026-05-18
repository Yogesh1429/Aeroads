import { useEffect, useRef, useState } from "react";
import { api } from "./services/api";
import "./styles.css";

const DEVICE_SESSION_KEY = "deviceSession";
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function saveDeviceSession(device, credentials) {
  const payload = {
    device,
    credentials: {
      username: credentials.username,
      password: credentials.password
    },
    expiresAt: Date.now() + ONE_WEEK_MS
  };

  localStorage.setItem(DEVICE_SESSION_KEY, JSON.stringify(payload));
}

function getSavedDeviceSession() {
  try {
    const raw = localStorage.getItem(DEVICE_SESSION_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);

    if (!parsed?.expiresAt || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(DEVICE_SESSION_KEY);
      return null;
    }

    return parsed;
  } catch {
    localStorage.removeItem(DEVICE_SESSION_KEY);
    return null;
  }
}

function clearDeviceSession() {
  localStorage.removeItem(DEVICE_SESSION_KEY);
}

function isVideoFile(url) {
  return /\.(mp4|webm|ogg)$/i.test(url || "");
}

function getFullMediaUrl(url) {
  return `${api.fileBaseUrl}${url}`;
}

function waitForMediaReady(url) {
  return new Promise((resolve, reject) => {
    if (!url) {
      resolve();
      return;
    }

    const fullUrl = getFullMediaUrl(url);

    if (isVideoFile(url)) {
      const video = document.createElement("video");
      video.preload = "auto";
      video.muted = true;
      video.playsInline = true;

      const cleanup = () => {
        video.onloadeddata = null;
        video.oncanplay = null;
        video.onerror = null;
      };

      video.onloadeddata = () => {
        cleanup();
        resolve();
      };

      video.oncanplay = () => {
        cleanup();
        resolve();
      };

      video.onerror = () => {
        cleanup();
        reject(new Error("Video preload failed"));
      };

      video.src = fullUrl;
      video.load();
    } else {
      const img = new Image();

      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Image preload failed"));
      img.src = fullUrl;
    }
  });
}

export default function DevicePlayer() {
  const [form, setForm] = useState({
    username: "",
    password: ""
  });
  const [device, setDevice] = useState(null);
  const [content, setContent] = useState(null);
  const [error, setError] = useState("");
  const [restoring, setRestoring] = useState(true);

  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const lastLoggedRef = useRef(null);
  const updatingRef = useRef(false);

  async function loginAndSetDevice(credentials, remember = true) {
    const res = await api.deviceLogin(credentials);
    setDevice(res.data);
    setError("");

    if (remember) {
      saveDeviceSession(res.data, credentials);
    }

    return res.data;
  }

  async function handleLogin(e) {
    e.preventDefault();

    try {
      await loginAndSetDevice(form, true);
    } catch (err) {
      setError(err.message || "Login failed");
    }
  }

  function handleLogout() {
    clearDeviceSession();
    setDevice(null);
    setContent(null);
    setError("");
    lastLoggedRef.current = null;

    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }

  async function sendProofLog(currentContent, currentDevice) {
    try {
      if (!currentContent?.currentCampaignId || !currentDevice?.screenCode) {
        return;
      }

      const logKey = `${currentDevice.deviceId}-${currentContent.currentCampaignId}-${currentContent.mediaUrl}`;
      if (lastLoggedRef.current === logKey) return;

      lastLoggedRef.current = logKey;

      await api.sendProofOfPlay({
        campaignId: currentContent.currentCampaignId,
        screenCode: currentDevice.screenCode,
        durationSeconds: 15,
        status: "Played"
      });
    } catch (err) {
      console.error("Proof of play failed", err);
    }
  }

  async function reloginIfNeeded(err) {
    if (!String(err.message || "").includes("404")) return false;

    const saved = getSavedDeviceSession();
    const creds = saved?.credentials || form;

    try {
      const loggedIn = await loginAndSetDevice(creds, true);
      return !!loggedIn;
    } catch {
      clearDeviceSession();
      setDevice(null);
      setContent(null);
      setError("Device session expired. Please login again.");
      return false;
    }
  }

  async function applyContentUpdate(newContent, currentDevice) {
    if (!newContent) {
      setContent(null);
      lastLoggedRef.current = null;
      return;
    }

    const oldUrl = content?.mediaUrl || null;
    const newUrl = newContent?.mediaUrl || null;

    try {
      if (newUrl && oldUrl !== newUrl) {
        await waitForMediaReady(newUrl);
      }

      setContent((prev) => {
        const prevUrl = prev?.mediaUrl || null;

        if (
          prevUrl === newContent?.mediaUrl &&
          prev?.currentCampaignId === newContent?.currentCampaignId &&
          prev?.startTime === newContent?.startTime &&
          prev?.endTime === newContent?.endTime
        ) {
          return prev;
        }

        return newContent;
      });

      if (newContent?.mediaUrl) {
        await sendProofLog(newContent, currentDevice);
      } else {
        lastLoggedRef.current = null;
      }
    } catch (err) {
      console.error("Media preload failed", err);
      setContent(newContent);
    }
  }

  useEffect(() => {
    async function restoreSession() {
      const saved = getSavedDeviceSession();

      if (!saved?.credentials) {
        setRestoring(false);
        return;
      }

      try {
        setForm(saved.credentials);
        await loginAndSetDevice(saved.credentials, true);
      } catch {
        clearDeviceSession();
      } finally {
        setRestoring(false);
      }
    }

    restoreSession();
  }, []);

  useEffect(() => {
    if (!device?.deviceId) return;

    let heartbeatTimer;
    let fallbackTimer;
    let isUnmounted = false;

    async function sendHeartbeat() {
      try {
        await api.sendHeartbeat({ deviceId: device.deviceId });
      } catch (err) {
        console.error("Heartbeat failed", err);
        await reloginIfNeeded(err);
      }
    }

    async function loadContent() {
      if (updatingRef.current) return;

      try {
        updatingRef.current = true;
        const res = await api.getDeviceContent(device.deviceId);
        await applyContentUpdate(res.data, device);
      } catch (err) {
        console.error("Content load failed", err);
        await reloginIfNeeded(err);
      } finally {
        updatingRef.current = false;
      }
    }

    function connectSocket() {
      try {
        if (wsRef.current) {
          wsRef.current.close();
          wsRef.current = null;
        }

        const ws = new WebSocket(api.wsBaseUrl);

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: "register-device",
              deviceId: device.deviceId
            })
          );
        };

        ws.onmessage = async (event) => {
          try {
            const message = JSON.parse(event.data);

            if (message.type === "content-update") {
              await applyContentUpdate(message.data, device);
            }
          } catch (socketError) {
            console.error("WebSocket parse failed", socketError);
          }
        };

        ws.onerror = (err) => {
          console.error("WebSocket error", err);
        };

        ws.onclose = () => {
          if (isUnmounted) return;

          reconnectTimerRef.current = setTimeout(() => {
            connectSocket();
          }, 1000);
        };

        wsRef.current = ws;
      } catch (err) {
        console.error("WebSocket connection failed", err);
      }
    }

    sendHeartbeat();
    loadContent();
    connectSocket();

    heartbeatTimer = setInterval(sendHeartbeat, 15000);
    fallbackTimer = setInterval(loadContent, 3000);

    return () => {
      isUnmounted = true;

      clearInterval(heartbeatTimer);
      clearInterval(fallbackTimer);

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [device]);

  if (restoring) {
    return (
      <div className="page">
        <div className="card" style={{ maxWidth: "500px", margin: "80px auto" }}>
          <h2>Restoring device session...</h2>
        </div>
      </div>
    );
  }

  if (!device) {
    return (
      <div className="page">
        <div className="card" style={{ maxWidth: "500px", margin: "80px auto" }}>
          <h2>Device Login</h2>

          <form className="form" onSubmit={handleLogin}>
            <label>
              Username
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>

            <button className="primary-button" type="submit">
              Login Device
            </button>

            {error ? <div className="error-banner">{error}</div> : null}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="device-player-shell">
      <div className="device-player-header">
        <div>
          <h2 style={{ margin: 0 }}>{device.deviceName}</h2>
          <p style={{ margin: "6px 0 0" }}>
            {device.zoneCode} | {device.screenCode}
          </p>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={handleLogout}
        >
          Logout
        </button>
      </div>

      {content?.mediaUrl ? (
        isVideoFile(content.mediaUrl) ? (
          <video
            src={getFullMediaUrl(content.mediaUrl)}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            style={{ width: "100%", maxHeight: "80vh" }}
          />
        ) : (
          <img
            src={getFullMediaUrl(content.mediaUrl)}
            alt="ad"
            style={{ width: "100%", maxHeight: "80vh", objectFit: "contain" }}
          />
        )
      ) : (
        <h3>No assigned content</h3>
      )}
    </div>
  );
}