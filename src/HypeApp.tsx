import { useHype } from "./store";
import type { Screen } from "./types";
import { Banner, TAB_SCREENS, TabBar } from "./components/ui";
import { Bienvenida, Plataformas } from "./screens/Onboarding";
import { Buscar, Inicio } from "./screens/Home";
import { Detalle } from "./screens/Detalle";
import { Ajustes, QueVemos, Radar } from "./screens/More";

const SCREENS: Record<Screen, () => JSX.Element | null> = {
  bienvenida: Bienvenida,
  plataformas: Plataformas,
  inicio: Inicio,
  buscar: Buscar,
  detalle: Detalle,
  quevemos: QueVemos,
  radar: Radar,
  ajustes: Ajustes,
};

export function HypeApp({ framed }: { framed: boolean }) {
  const { screen, showcase } = useHype();
  const Current = SCREENS[screen];
  return (
    <div className="app" style={{ paddingTop: framed ? 34 : "env(safe-area-inset-top)" }}>
      <main key={screen} style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <Current />
      </main>
      {!showcase && TAB_SCREENS.includes(screen) && <TabBar />}
      <Banner framed={framed} />
    </div>
  );
}
