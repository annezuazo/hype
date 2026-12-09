import { lazy, Suspense, useEffect, useState } from "react";
import { HypeProvider } from "./store";
import { HypeApp } from "./HypeApp";

// La web de presentación solo se descarga en el ordenador
const Landing = lazy(() => import("./landing/Landing").then(m => ({ default: m.Landing })));
const Tienda = lazy(() => import("./landing/Tienda").then(m => ({ default: m.Tienda })));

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
  const path = window.location.pathname.replace(/\/+$/, "");
  // La tienda se ve en cualquier pantalla (también en el móvil)
  if (path === "/tienda") {
    return (
      <Suspense fallback={<div style={{ minHeight: "100vh", background: "var(--bg)" }} />}>
        <Tienda />
      </Suspense>
    );
  }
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
  return (
    <HypeProvider>
      <a href="/" style={{ position: "fixed", top: 22, left: 26, color: "var(--mid)", font: "700 14px var(--sans)", textDecoration: "none", zIndex: 5 }}>← HYPE</a>
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "32px 20px",
        background: "radial-gradient(900px 600px at 70% 10%, rgba(255,90,31,.25), transparent 60%), #120c0a" }}>
        <div style={{ height: "min(780px, calc(100vh - 80px))", aspectRatio: "380 / 780", background: "#000", borderRadius: 54, padding: 10, boxShadow: "0 0 0 1px rgba(255,243,236,.08), 0 50px 100px rgba(0,0,0,.6), 0 0 120px rgba(255,90,31,.2)", flexShrink: 0 }}>
          <div style={{ width: "100%", height: "100%", borderRadius: 44, overflow: "hidden", position: "relative" }}>
            <HypeApp framed />
          </div>
        </div>
        <div style={{ font: "600 13px var(--sans)", color: "var(--low)", marginTop: 18 }}>Ábrela en el móvil para instalarla</div>
      </div>
    </HypeProvider>
  );
}
