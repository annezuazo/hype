// Textos de la web de presentación de HYPE (castellano y euskera).
// El euskera conviene que lo revise una persona nativa antes de publicarlo en un .eus.

export type Lang = "es" | "eu" | "en";

const es = {
  "nav.como": "Cómo funciona",
  "nav.que": "¿Qué vemos?",
  "nav.desc": "Descárgala",
  "nav.try": "Pruébala",

  "h.tag": "Que no se te escape ni un estreno.",
  "h.sub": "Guarda las series y pelis que te dan hype. Te decimos dónde verlas y te avisamos en cuanto llegan a tus plataformas.",
  "h.cta": "Descárgala gratis",
  "h.cta2": "Pruébala en el ordenador",
  "h.hint": "Es la app de verdad: tócala.",

  "n1.t": "¡HYPE! Ya está", "n1.d": "«Órbita 9» acaba de llegar a Apple TV+.",
  "n2.t": "Para esta noche", "n2.d": "Una peli de intriga de 1 h 35 en tu Max.",
  "n3.t": "¡HYPE! Ya está", "n3.d": "«Cuadrilla» acaba de llegar a Netflix.",
  "n4.t": "Tu radar", "n4.d": "2 de tus 5 títulos ya se pueden ver.",
  "n.ahora": "ahora",

  "s.titulo": "Cómo funciona",
  "s1": "Elige tus plataformas", "s1d": "Netflix, Prime, Max… las que tengas.",
  "s2": "Guarda lo que te da hype", "s2d": "Esa serie que todo el mundo comenta.",
  "s3": "Te avisamos cuando llega", "s3d": "En cuanto aparece en tus plataformas.",

  "w.titulo": "Dónde está cada serie",
  "w.desc": "Busca cualquier serie o peli y mira al momento en qué plataforma está en España. Si es una de las tuyas, te lo decimos.",
  "w.la": "La tienes",
  "w.alq": "De alquiler",
  "w.nota": "Ejemplo con un título inventado.",
  "w.real": "Datos reales de TMDB y JustWatch.",
  "w.ver": "Ver",

  "q.titulo": "¿Qué vemos esta noche",
  "q.desc": "Dinos cómo te sientes y HYPE te propone algo que puedes ver ya en tus plataformas.",
  "q.m1": "Reírme", "q.m2": "Pasar miedo", "q.m3": "Intriga", "q.m4": "Llorar a gusto", "q.m5": "Flipar",
  "q.otra": "Otra idea",
  "q.nota": "Ideas de ejemplo con títulos inventados.",
  "q.real": "Pelis reales, con datos de TMDB y JustWatch.",
  "q.peli": "Peli", "q.serie": "Serie", "q.temp": "temporadas", "q.temp1": "temporada",

  "d.titulo": "Descárgala",
  "d.qr": "Escanéalo con la cámara del móvil",
  "d1.t": "iPhone", "d1.d": "Ábrela en Safari → Compartir → Añadir a pantalla de inicio.",
  "d2.t": "Android", "d2.d": "Ábrela en Chrome → menú ⋮ → Instalar aplicación.",
  "d3.t": "Sin tienda de apps", "d3.d": "Nada que descargar de la App Store. Casi no ocupa y se actualiza sola.",

  "f.titulo": "Dale al play.",
  "pie.txt": "HYPE · series y pelis",
  "pie.datos": "Datos de pelis y series: TMDB · Disponibilidad: JustWatch",
  "nav.cat": "Categorías", "nav.tienda": "Tienda",
  "c.titulo": "Todas las categorías",
  "c.desc": "Thriller, suspense, terror, comedia, anime… Elige una y mira lo que más se ve ahora mismo.",
  "c.series": "Series", "c.pelis": "Pelis",
  "t.kicker": "HYPE STORE · DROP 01",
  "t.titulo": "Ropa para maratones",
  "t.desc": "Camisetas, sudaderas y gorras con el fuego de HYPE. Primera edición, muy limitada.",
  "t.ver": "Ver la tienda",
  "s.heroT": "Ropa para maratones",
  "s.heroD": "Diseñada para el sofá, el bus y la cola del cine. Sale muy pronto: apúntate y te avisamos los primeros.",
  "s.todo": "Todo", "s.camis": "Camisetas", "s.sudas": "Sudaderas", "s.acc": "Accesorios",
  "s.pronto": "Próximamente", "s.avisame": "Avísame cuando salga", "s.color": "Color", "s.talla": "Talla",
  "s.email": "Tu correo", "s.ok": "¡Hecho! Te avisaremos en cuanto salga.", "s.err": "No se ha podido guardar. Prueba otra vez.",
  "s.mal": "Revisa el correo.", "s.cerrar": "Cerrar", "s.precio": "Precio previsto",
  "s.cinta": "EDICIÓN LIMITADA · DROP 01 · PRÓXIMAMENTE · HECHO PARA MARATONES",
  "s.legal": "Al apuntarte aceptas que guardemos tu correo solo para avisarte de la tienda. Puedes pedir que lo borremos cuando quieras.",
  "s.volver": "Volver a HYPE",
};

const eu: typeof es = {
  "nav.como": "Nola dabil",
  "nav.que": "Zer ikusi?",
  "nav.desc": "Deskargatu",
  "nav.try": "Probatu",

  "h.tag": "Estreinaldirik ez zaizu ihes egingo.",
  "h.sub": "Gorde hype ematen dizuten telesailak eta filmak. Non ikusi esango dizugu, eta zure plataformetara iristen direnean abisatuko dizugu.",
  "h.cta": "Deskargatu doan",
  "h.cta2": "Probatu ordenagailuan",
  "h.hint": "Benetako aplikazioa da: ukitu.",

  "n1.t": "HYPE! Iritsi da", "n1.d": "«Órbita 9» Apple TV+-era iritsi berri da.",
  "n2.t": "Gaur gauerako", "n2.d": "Intrigazko film bat, ordu bat eta 35 minutukoa, zure Max-en.",
  "n3.t": "HYPE! Iritsi da", "n3.d": "«Cuadrilla» Netflix-era iritsi berri da.",
  "n4.t": "Zure radarra", "n4.d": "Zure 5 tituluetatik 2 ikus daitezke jada.",
  "n.ahora": "orain",

  "s.titulo": "Nola dabil",
  "s1": "Aukeratu zure plataformak", "s1d": "Netflix, Prime, Max… dituzunak.",
  "s2": "Gorde hype ematen dizuna", "s2d": "Denek aipatzen duten telesail hori.",
  "s3": "Iristen denean abisatuko dizugu", "s3d": "Zure plataformetan agertu bezain laster.",

  "w.titulo": "Non dago telesail bakoitza",
  "w.desc": "Bilatu edozein telesail edo film eta ikusi berehala Espainiako zein plataformatan dagoen. Zureetako batean badago, esango dizugu.",
  "w.la": "Baduzu",
  "w.alq": "Alokairuan",
  "w.nota": "Asmatutako titulu batekin egindako adibidea.",
  "w.real": "TMDBren eta JustWatch-en benetako datuak.",
  "w.ver": "Ikusi",

  "q.titulo": "Zer ikusiko dugu gaur gauean",
  "q.desc": "Esan nola sentitzen zaren, eta HYPEk zure plataformetan orain bertan ikus dezakezun zerbait proposatuko dizu.",
  "q.m1": "Barre egin", "q.m2": "Beldurra pasa", "q.m3": "Intriga", "q.m4": "Negar egin gogotik", "q.m5": "Txundituta geratu",
  "q.otra": "Beste ideia bat",
  "q.nota": "Asmatutako tituluekin egindako adibideak.",
  "q.real": "Benetako filmak, TMDBren eta JustWatch-en datuekin.",
  "q.peli": "Filma", "q.serie": "Telesaila", "q.temp": "denboraldi", "q.temp1": "denboraldi",

  "d.titulo": "Deskargatu",
  "d.qr": "Eskaneatu mugikorreko kamerarekin",
  "d1.t": "iPhone", "d1.d": "Ireki Safarin → Partekatu → Gehitu hasierako pantailan.",
  "d2.t": "Android", "d2.d": "Ireki Chromen → ⋮ menua → Instalatu aplikazioa.",
  "d3.t": "Aplikazio-dendarik gabe", "d3.d": "Ez dago App Storetik ezer deskargatu beharrik. Ia ez du lekurik hartzen eta bere kabuz eguneratzen da.",

  "f.titulo": "Eman play-ari.",
  "pie.txt": "HYPE · telesailak eta filmak",
  "pie.datos": "Filmen eta telesailen datuak: TMDB · Erabilgarritasuna: JustWatch",
  "nav.cat": "Kategoriak", "nav.tienda": "Denda",
  "c.titulo": "Kategoria guztiak",
  "c.desc": "Thrillerra, suspensea, beldurra, komedia, animea… Aukeratu bat eta ikusi zer den ikusiena orain.",
  "c.series": "Telesailak", "c.pelis": "Filmak",
  "t.kicker": "HYPE STORE · DROP 01",
  "t.titulo": "Maratoietarako arropa",
  "t.desc": "Kamisetak, izerdiak eta txapelak HYPEren suarekin. Lehen edizioa, oso mugatua.",
  "t.ver": "Ikusi denda",
  "s.heroT": "Maratoietarako arropa",
  "s.heroD": "Sofarako, autobuserako eta zinemako ilararako diseinatua. Laster aterako da: eman izena eta lehenengo abisatuko dizugu.",
  "s.todo": "Dena", "s.camis": "Kamisetak", "s.sudas": "Izerdiak", "s.acc": "Osagarriak",
  "s.pronto": "Laster", "s.avisame": "Abisatu ateratzean", "s.color": "Kolorea", "s.talla": "Neurria",
  "s.email": "Zure posta", "s.ok": "Eginda! Ateratzen denean abisatuko dizugu.", "s.err": "Ezin izan da gorde. Saiatu berriro.",
  "s.mal": "Begiratu helbidea.", "s.cerrar": "Itxi", "s.precio": "Aurreikusitako prezioa",
  "s.cinta": "EDIZIO MUGATUA · DROP 01 · LASTER · MARATOIETARAKO EGINA",
  "s.legal": "Izena emanez, zure posta gordetzea onartzen duzu dendaren berri emateko soilik. Nahi duzunean ezabatzeko eska dezakezu.",
  "s.volver": "Itzuli HYPEra",
};

const en: typeof es = {
  "nav.como": "How it works",
  "nav.que": "What to watch?",
  "nav.desc": "Get it",
  "nav.try": "Try it",

  "h.tag": "Never miss a release again.",
  "h.sub": "Save the shows and movies you're hyped about. We'll tell you where to watch them and let you know the moment they land on your platforms.",
  "h.cta": "Get it free",
  "h.cta2": "Try it on your computer",
  "h.hint": "It's the real app: tap it.",

  "n1.t": "HYPE! It's here", "n1.d": "«Órbita 9» just landed on Apple TV+.",
  "n2.t": "For tonight", "n2.d": "A 1 h 35 thriller on your Max.",
  "n3.t": "HYPE! It's here", "n3.d": "«Cuadrilla» just landed on Netflix.",
  "n4.t": "Your radar", "n4.d": "2 of your 5 titles are ready to watch.",
  "n.ahora": "now",

  "s.titulo": "How it works",
  "s1": "Pick your platforms", "s1d": "Netflix, Prime, Max… whatever you have.",
  "s2": "Save what hypes you", "s2d": "That show everyone's talking about.",
  "s3": "We'll tell you when it lands", "s3d": "As soon as it shows up on your platforms.",

  "w.titulo": "Where every show is",
  "w.desc": "Search any show or movie and see right away which platform has it in Spain. If it's one of yours, we'll tell you.",
  "w.la": "You have it",
  "w.alq": "To rent",
  "w.nota": "Example with a made-up title.",
  "w.real": "Real data from TMDB and JustWatch.",
  "w.ver": "Watch",

  "q.titulo": "What should we watch tonight",
  "q.desc": "Tell us how you feel and HYPE suggests something you can watch right now on your platforms.",
  "q.m1": "Laugh", "q.m2": "Get scared", "q.m3": "Suspense", "q.m4": "A good cry", "q.m5": "Be amazed",
  "q.otra": "Another idea",
  "q.nota": "Example ideas with made-up titles.",
  "q.real": "Real movies, with data from TMDB and JustWatch.",
  "q.peli": "Movie", "q.serie": "Series", "q.temp": "seasons", "q.temp1": "season",

  "d.titulo": "Get it",
  "d.qr": "Scan it with your phone's camera",
  "d1.t": "iPhone", "d1.d": "Open it in Safari → Share → Add to Home Screen.",
  "d2.t": "Android", "d2.d": "Open it in Chrome → ⋮ menu → Install app.",
  "d3.t": "No app store", "d3.d": "Nothing to download from the App Store. It takes up almost no space and updates itself.",

  "f.titulo": "Press play.",
  "pie.txt": "HYPE · shows and movies",
  "pie.datos": "Movie and show data: TMDB · Availability: JustWatch",
  "nav.cat": "Genres", "nav.tienda": "Shop",
  "c.titulo": "Every genre",
  "c.desc": "Thriller, suspense, horror, comedy, anime… Pick one and see what everyone is watching right now.",
  "c.series": "Series", "c.pelis": "Movies",
  "t.kicker": "HYPE STORE · DROP 01",
  "t.titulo": "Binge-watching gear",
  "t.desc": "Tees, hoodies and caps with the HYPE fire. First edition, very limited.",
  "t.ver": "See the shop",
  "s.heroT": "Binge-watching gear",
  "s.heroD": "Made for the couch, the bus and the cinema queue. Dropping very soon: sign up and be the first to know.",
  "s.todo": "All", "s.camis": "Tees", "s.sudas": "Hoodies", "s.acc": "Accessories",
  "s.pronto": "Coming soon", "s.avisame": "Notify me", "s.color": "Colour", "s.talla": "Size",
  "s.email": "Your email", "s.ok": "Done! We'll let you know as soon as it drops.", "s.err": "Couldn't save that. Try again.",
  "s.mal": "Check your email.", "s.cerrar": "Close", "s.precio": "Expected price",
  "s.cinta": "LIMITED EDITION · DROP 01 · COMING SOON · MADE FOR BINGEING",
  "s.legal": "By signing up you agree we keep your email only to tell you about the shop. Ask us to delete it anytime.",
  "s.volver": "Back to HYPE",
};

export const TEXTS: Record<Lang, typeof es> = { es, eu, en };
export type Key = keyof typeof es;

export function initialLang(): Lang {
  try {
    const s = localStorage.getItem("hype:lang");
    if (s === "es" || s === "eu" || s === "en") return s;
  } catch { /* nada */ }
  const nav = navigator.language?.toLowerCase() ?? "";
  if (nav.startsWith("eu")) return "eu";
  if (nav.startsWith("es") || nav.startsWith("ca") || nav.startsWith("gl")) return "es";
  return nav ? "en" : "es";
}
