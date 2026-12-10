import { lazy, Suspense, useEffect, useState } from "react";
import { HypeProvider } from "./store";
import { HypeApp } from "./HypeApp";

// La web de presentación solo se descarga en el ordenador
// Si tras subir una versión nueva el navegador pide un archivo que ya no existe, recargamos una vez
function load<T>(f: () => Promise<T>): () => Promise<T> {
  return () => f().catch(err => {
    const k = "hype:recarga";
    if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, "1"); location.reload(); return new Promise<T>(() => {}); }
    throw err;
  }).then(r => { sessionStorage.removeItem("hype:recarga"); return r; });
}
const DesktopApp = lazy(load(() => import("./desktop/DesktopApp").then(m => ({ default: m.DesktopApp }))));
const Landing = lazy(load(() => import("./landing/Landing").then(m => ({ default: m.Landing }))));

// En el móvil (o instalada) la app ocupa toda la pantalla.
// En el ordenador: "/" es la web de presentación y "/app" la app dentro de un marco de móvil.
function useIsPhone() {
  const query = "(max-width: 520px), (display-mode: standalone)";
  const [phone, setPhone] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setPhone(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

export default function App() {
  const phone = useIsPhone();
  if (phone) {
    return (
      <HypeProvider>
        <div style={{ height: "100dvh" }}><HypeApp framed={false} /></div>
      </HypeProvider>
    );
  }
  const isApp = window.location.pathname.replace(/\/+$/, "") === "/app";
  if (!isApp) {
    return (
      <Suspense fallback={<div style={{ minHeight: "100vh", background: "var(--bg)" }} />}>
        <Landing />
      </Suspense>
    );
  }
  // En el ordenador, /app es la versión de escritorio de la app (con tu cuenta)
  return (
    <HypeProvider>
      <Suspense fallback={<div style={{ minHeight: "100vh", background: "var(--bg)" }} />}>
        <DesktopApp />
      </Suspense>
    </HypeProvider>
  );
}
