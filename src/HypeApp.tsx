import { useEffect } from "react";
import { restoreScroll, useHype } from "./store";
import type { Screen } from "./types";
import { Banner, TAB_SCREENS, TabBar } from "./components/ui";
import { Bienvenida, Cuenta, Plataformas } from "./screens/Onboarding";
import { Buscar, Inicio } from "./screens/Home";
import { Detalle } from "./screens/Detalle";
import { QueVemos, Radar } from "./screens/More";
import { Config, Perfil, Tu, Vistos } from "./screens/Tu";
import { Avisos, Calendario } from "./screens/Agenda";
import { Lista, Listas } from "./screens/Listas";
import { Compensa } from "./screens/Compensa";
import { Noche, NocheCrear } from "./screens/Noche";
import { Persona } from "./screens/Descubrir";
import { Usuario } from "./screens/Usuario";
import { Amigos, Match, NamePrompt, Opiniones, Wrapped } from "./screens/Social";

export const SCREENS: Record<Screen, () => JSX.Element | null> = {
  bienvenida: Bienvenida,
  cuenta: Cuenta,
  plataformas: Plataformas,
  inicio: Inicio,
  buscar: Buscar,
  detalle: Detalle,
  quevemos: QueVemos,
  radar: Radar,
  ajustes: Tu,
  config: Config,
  vistos: Vistos,
  perfil: Perfil,
  calendario: Calendario,
  avisos: Avisos,
  listas: Listas,
  lista: Lista,
  compensa: Compensa,
  "noche-crear": NocheCrear,
  noche: Noche,
  persona: Persona,
  opiniones: Opiniones,
  wrapped: Wrapped,
  match: Match,
  amigos: Amigos,
  usuario: Usuario,
};

export function HypeApp({ framed }: { framed: boolean }) {
  const { screen, showcase, authReady, current, listId, personId } = useHype();
  const Current = SCREENS[screen];
  // Al cambiar de pantalla: arriba del todo, o donde estabas si has vuelto atrás
  useEffect(() => { restoreScroll(); }, [screen, current?.id, listId, personId]);
  // Mientras comprobamos si hay sesión: solo el logo (así no asoma la bienvenida)
  if (!authReady) {
    return (
      <div className="app" style={{ alignItems: "center", justifyContent: "center" }}>
        <span className="logo" style={{ fontSize: 44 }}>HYPE<span className="spark" /></span>
      </div>
    );
  }
  return (
    <div className="app" style={{ paddingTop: framed ? 34 : "env(safe-area-inset-top)" }}>
      <main key={screen} style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <Current />
      </main>
      {!showcase && TAB_SCREENS.includes(screen) && <TabBar />}
      <Banner framed={framed} />
      {!showcase && <NamePrompt />}
    </div>
  );
}
