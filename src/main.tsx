import React from "react";
import ReactDOM from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import "./index.css";
import "./notify"; // escucha el evento de "instalar app" desde el arranque

if ("serviceWorker" in navigator) {
  try {
    registerSW({ immediate: true, onRegisterError: () => {} });
  } catch {
    /* sin service worker: la app funciona igual */
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
