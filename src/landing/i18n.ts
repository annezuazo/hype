// Textos de la web de presentación de HYPE (castellano y euskera).
// El euskera conviene que lo revise una persona nativa antes de publicarlo en un .eus.

export type Lang = "es" | "eu";

const es = {
  "nav.como": "Cómo funciona",
  "nav.que": "¿Qué vemos?",
  "nav.desc": "Descárgala",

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
};

const eu: typeof es = {
  "nav.como": "Nola dabil",
  "nav.que": "Zer ikusi?",
  "nav.desc": "Deskargatu",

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
};

export const TEXTS: Record<Lang, typeof es> = { es, eu };
export type Key = keyof typeof es;
