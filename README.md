# HYPE · series y pelis

Guarda las series y pelis que te dan hype. HYPE te dice **dónde verlas en España** y te avisa **cuando llegan a tus plataformas**.

- **Inicio:** tu radar, lo que hay en tus plataformas y las tendencias de la semana.
- **Buscar:** cualquier serie o peli, con su ficha y dónde verla (y si "la tienes").
- **¿Qué vemos?:** serie o peli, estado de ánimo, tiempo disponible y solo en tus plataformas.
- **Radar:** lo que has guardado, ordenado por lo que ya se puede ver. Al abrir la app comprueba si algo ha llegado a una plataforma y te avisa: "¡HYPE! Ya está".
- **Tú:** tus plataformas, instalar la app y créditos de datos.

App web instalable (PWA) con React + Vite, con su web de presentación:

- **En el móvil** (o instalada), el enlace abre directamente la app.
- **En el ordenador**, `/` es la web de presentación (ES/EUS/EN) y `/app` abre la app en un marco de móvil.

 Los datos vienen de **TMDB** y la disponibilidad en plataformas, de **JustWatch** (a través de TMDB).

> Sin clave de TMDB la app funciona en **modo demo**, con títulos inventados y un aviso arriba.

---

## Publicarla en Vercel con tu clave de TMDB

1. **GitHub:** crea un repositorio `hype` y sube todo el contenido de esta carpeta (menos `node_modules` y `dist`).
2. **Vercel:** *Add New → Project* → importa `hype`. **Antes de pulsar Deploy**, abre **Environment Variables** y añade:
   - **Key:** `TMDB_TOKEN`
   - **Value:** tu *API Read Access Token* de TMDB (el largo, empieza por `eyJ`)
   - **Tipo:** déjalo en **Secret**. Esta clave NO lleva `VITE_` delante: así no llega nunca al navegador.
3. Pulsa **Deploy**. Si ya la habías publicado sin la clave: añade la variable y haz **Deployments → ⋯ → Redeploy**.

### Cómo funciona la clave

La app nunca ve la clave. Pide los datos a `/api/tmdb` (archivo `api/tmdb.js`), que es una función de Vercel. Esa función añade la clave, llama a TMDB y devuelve el resultado. Además:
- Solo deja pasar consultas de pelis y series (lista en `ALLOWED`).
- Guarda las respuestas una hora en la caché de Vercel: va más rápido y hace menos llamadas a TMDB.

## Probarla en tu ordenador

```bash
npm install
npm run dev        # http://localhost:5173 (en modo demo: /api solo existe en Vercel)
```

Para probar en local con datos reales: `npx vercel dev` (con la variable `TMDB_TOKEN` en un archivo `.env.local`).

## Qué hay en el código

```
api/tmdb.js            función de Vercel: guarda la clave y hace de intermediaria con TMDB
src/api.ts             consultas (tendencias, buscar, ficha, dónde ver, descubrir, plataformas)
src/demo.ts            datos de ejemplo inventados (modo demo)
src/store.tsx          estado: plataformas, radar, navegación, avisos, comprobar llegadas
src/screens/           Onboarding, Home (Inicio y Buscar), Detalle, More (¿Qué vemos?, Radar, Tú)
src/components/ui.tsx  logo, pósters, plataformas, pestañas, avisos
src/lib/embers.ts      brasas de fondo (bienvenida y web)
src/landing/           web de presentación: Landing.tsx, landing.css, i18n.ts (ES/EUS/EN), effects.ts
```

## La web de presentación (solo ordenador)

- Fondo con un **muro de portadas reales** (tendencias de TMDB) que se desliza despacio.
- En "Dónde está cada serie", un título real con un botón **Ver ↗**: Netflix, Prime Video y Apple TV se abren con el título ya buscado; el resto, en la página de TMDB "dónde ver".
- Todo esto es **solo de la web**: la app no cambia.

## Créditos obligatorios (ya incluidos en la pantalla "Tú")

- TMDB: "This product uses the TMDB API but is not endorsed or certified by TMDB." Conviene poner además su **logo oficial**, que se descarga desde themoviedb.org/about/logos-attribution.
- JustWatch como fuente de la disponibilidad en plataformas (también aparece en cada ficha).
- El uso gratuito de la API de TMDB es **solo para proyectos no comerciales**. Si algún día HYPE gana dinero (anuncios, pagos…), hay que pedir a TMDB una licencia comercial.

## Cuentas y avisos del iPhone

- **Base de datos:** `supabase/schema.sql` (pégalo en Supabase → SQL Editor → Run). Incluye seguridad (cada persona solo ve lo suyo) y los permisos que exige Supabase.
- **Cuentas:** pantalla "Crea tu cuenta / Entrar". Con sesión, la app entra directa al inicio. Radar y plataformas se guardan en la nube.
- **Avisos:** en "Tú" → "Avisarme cuando llegue algo". En iPhone hace falta iOS 16.4+ y abrir HYPE desde el icono de la pantalla de inicio.
- **Revisión diaria:** `api/check-radar.js`, lanzada por Vercel Cron cada día hacia las 18:00–19:00 (hora de España). El plan gratis de Vercel permite una vez al día.
- **Aviso de prueba:** `api/push-test.js`.

Variables en Vercel (Settings → Environment Variables):

| Nombre | Tipo | Qué es |
|---|---|---|
| `TMDB_TOKEN` | Secret | ya la tienes |
| `VITE_SUPABASE_URL` | Config | Project URL de Supabase |
| `VITE_SUPABASE_ANON_KEY` | Config | clave anon / publishable |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | clave service_role / secret (¡nunca en la app!) |
| `VITE_VAPID_PUBLIC_KEY` | Config | clave pública de avisos |
| `VAPID_PRIVATE_KEY` | Secret | clave privada de avisos |
| `VAPID_SUBJECT` | Config | `mailto:` + tu correo |
| `CRON_SECRET` | Secret | contraseña larga inventada |

Sin las variables de Supabase, la app sigue funcionando como antes (sin cuentas, todo en el móvil).

## Social: vistos, opiniones, Wrapped, match y amigos

- **SQL:** ejecuta `supabase/social.sql` en Supabase (después de `schema.sql`).
- **La he visto:** botón en cada ficha. Con llamas (1-5), reacciones, comentario y aviso de spoilers.
- **Opiniones:** pantalla con nota media, filtros (todas, sin spoilers, amigos) y me gusta.
- **Wrapped:** en «Tú». Horas, títulos, género del año, top 5 y personalidad, calculado con lo que marcas como visto este año.
- **Tu match:** gente con gustos parecidos (lo que os ha gustado a los dos y lo que tenéis a la vez en el radar).
- **Amigos:** a quién sigues, lo último que han opinado y planes (lo que tenéis a la vez en el radar).
- **Privacidad:** lo visto sin nota solo lo ves tú; las opiniones con llamas y tu nombre los ve la gente con cuenta.
- **Nota HYPE y Top 10:** ejecuta `supabase/ranking.sql`. En cada ficha sale la nota media de la gente (sobre 10) junto a la de TMDB, y en el inicio el Top 10 de pelis y series.
- **Borrar mi cuenta:** en «Tú». Usa `api/delete-account.js` y borra todo (cascada en la base de datos).

## Categorías y tienda

- **Categorías:** todas las de TMDB en `src/genres.ts` (ES/EUS/EN). En la app: "¿Qué vemos?" y Buscar. En la web: sección "Todas las categorías".
- **Tienda (escaparate):** `/tienda`. Productos y precios en `src/landing/merch.tsx`. Los correos de "Avísame" se guardan en la tabla `merch_waitlist` (ejecuta `supabase/tienda.sql`). Para verlos: Supabase → Table Editor → merch_waitlist.

## Siguientes pasos

1. **Cuentas** (Supabase, como en PILLA): el radar se guarda en la nube y se ve en todos tus dispositivos.
2. **Avisos con la app cerrada:** un proceso diario en el servidor que revisa los radares y manda notificaciones push.
3. **Modo pareja o cuadrilla:** cada uno vota y sale lo que os gusta a todos.
