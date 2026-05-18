import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import DevicePlayer from "./DevicePlayer";
import "./styles.css";

const path = window.location.pathname;

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {path === "/device-player" ? <DevicePlayer /> : <App />}
  </React.StrictMode>
);