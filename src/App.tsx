import { useEffect, useState } from "react";
import { HypeProvider } from "./store";
import { HypeApp } from "./HypeApp";

// En el móvil (o instalada) ocupa toda la pantalla; en el ordenador, dentro de un marco de móvil.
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
  return (
    <HypeProvider>
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "32px 20px",
        background: "radial-gradient(900px 600px at 70% 10%, rgba(255,90,31,.25), transparent 60%), #120c0a" }}>
        <div style={{ width: 380, height: 780, background: "#000", borderRadius: 54, padding: 10, boxShadow: "0 0 0 1px rgba(255,243,236,.08), 0 50px 100px rgba(0,0,0,.6), 0 0 120px rgba(255,90,31,.2)", flexShrink: 0 }}>
          <div style={{ width: "100%", height: "100%", borderRadius: 44, overflow: "hidden", position: "relative" }}>
            <HypeApp framed />
          </div>
        </div>
        <div style={{ font: "600 13px var(--sans)", color: "var(--low)", marginTop: 18 }}>Ábrela en el móvil para instalarla</div>
      </div>
    </HypeProvider>
  );
}
