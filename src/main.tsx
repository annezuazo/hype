import React from "react";
import ReactDOM from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import "./index.css";
import "./notify"; // escucha el evento de "instalar app" desde el arranque

if ("serviceWorker" in navigator) {
  try {
    registerSW({ immediate: true, onRegisterError: () => {} });
    // Cuando hay una versión nueva, la app se recarga sola (una vez)
    let reloading = false;
    const hadController = !!navigator.serviceWorker.controller; // la primera instalación no recarga
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading || !hadController) return;
      reloading = true;
      location.reload();
    });
    // Al volver a la app, mira si hay versión nueva
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {});
    });
  } catch {
    /* sin service worker: la app funciona igual */
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
