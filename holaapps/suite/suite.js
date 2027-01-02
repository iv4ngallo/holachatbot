/* Hola Apps · menú de la suite (PrecIA, AgendIA, Organic, Hábitos Atómicos, PlatIA, Numérica, Palabritas) y acceso compartido con Supabase.
   Uso:  Suite.init({ app:'habitos', gate:true, onUser:function(user, sb){}, onLogout:function(){} })
   Sin gate solo se muestra el menú superior (PrecIA y Organic ya traen su propio acceso); esas apps avisan
   el usuario con Suite.setUser(user, sb) y la salida con Suite.setUser(null).
   Suite.addMenuItems([{ label, onClick }]) agrega opciones propias de la app al menú de usuario. */
(function () {
  'use strict';
  var SCRIPT_SRC = document.currentScript && document.currentScript.src;
  var ICONS = {
    precia: '<path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    agendia: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M8.5 15l2.2 2.2 4.3-4.4"/>',
    organic: '<path d="M12 21v-8"/><path d="M12 13c0-4 2.6-6.4 7-6.4 0 4.2-2.7 6.4-7 6.4Z"/><path d="M12 15.5c0-3-2-4.9-5.5-4.9 0 3.2 2.1 4.9 5.5 4.9Z"/>',
    platia: '<path d="M19 7V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v3"/><path d="M3 6v12a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3"/><path d="M21 12v4h-4a2 2 0 0 1 0-4Z"/>',
    numerica: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 16V9l8 7V9"/>',
    readyflipgo: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4"/><path d="M8 12h8M8 16h5"/>',
    gamers: '<path d="M6 8h12a4 4 0 0 1 4 4v2a3 3 0 0 1-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 0 1 2 14v-2a4 4 0 0 1 4-4z"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="15.5" cy="11.5" r=".6"/><circle cx="18" cy="13" r=".6"/>',
    palabritas: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10l-4 3.5V17H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path d="M8 10h8M8 13h5"/>',
    admin: '<path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.2 7.5 9.5 4.4-1.3 7.5-5.1 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    habitos: '<circle cx="12" cy="12" r="1.7"/><ellipse cx="12" cy="12" rx="9" ry="3.8"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)"/>'
  };
  /* Lista de respaldo (sin conexión o si apps.json falla). La fuente única es /holaapps/apps.json: al cargar, reemplaza estas listas. */
  var APPS = [
    { id: 'precia', nombre: 'PrecIA', color: '#4B3FC4' },
    { id: 'agendia', nombre: 'AgendIA', color: '#7B3FC4' },
    { id: 'organic', nombre: 'Organic', color: '#2c8447' },
    { id: 'habitos', nombre: 'Hábitos Atómicos', color: '#d97b2e' },
    { id: 'platia', nombre: 'PlatIA', color: '#3D3A86' },
    { id: 'numerica', nombre: 'Numérica', color: '#C0398B' },
    { id: 'palabritas', nombre: 'Palabritas', color: '#1D8FD1' },
    { id: 'gamers', nombre: 'Hola Gamers', color: '#d62b26' },
    { id: 'readyflipgo', nombre: 'ReadyFlipGo', color: '#ffc800' },
    { id: 'admin', nombre: 'Administración', color: '#1f2937', soloSuper: true }
  ];
  var svg = function (inner, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + inner + '</svg>'; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var Suite = window.Suite = { user: null, sb: null, opts: {}, APPS: APPS, ICONS: ICONS, svg: svg };
  /* Librería universal de íconos para avatares: Lucide (https://lucide.dev), licencia ISC. [id, nombre, trazos SVG 24×24]. */
  var AV_ICONOS = [["smile","Cara feliz","<path d=\"M15 10V9\"/><path d=\"M16.472 15a6 6 0 0 1-8.943 0\"/><path d=\"M9 10V9\"/><circle cx=\"12\" cy=\"12\" r=\"10\"/>"],["user","Persona","<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>"],["cat","Gato","<path d=\"M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7s4.72.23 6.5 2.23A9 9 0 0 1 12 5\"/><path d=\"M8 14v.5\"/><path d=\"M16 14v.5\"/><path d=\"M11.25 16.25h1.5L12 17z\"/>"],["dog","Perro","<path d=\"M11.25 16.25h1.5L12 17z\"/><path d=\"M16 14v.5\"/><path d=\"M4.42 11.247A13.2 13.2 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444a11.7 11.7 0 0 0-.493-3.309\"/><path d=\"M8 14v.5\"/><path d=\"M8.5 8.5c-.384 1.05-1.083 2.028-2.344 2.5-1.931.722-3.576-.297-3.656-1-.113-.994 1.177-6.53 4-7 1.923-.321 3.651.845 3.651 2.235A7.5 7.5 0 0 1 14 5.277c0-1.39 1.844-2.598 3.767-2.277 2.823.47 4.113 6.006 4 7-.08.703-1.725 1.722-3.656 1-1.261-.472-1.855-1.45-2.239-2.5\"/>"],["rabbit","Conejo","<path d=\"M13 16a3 3 0 0 1 2.24 5\"/><path d=\"M18 12h.01\"/><path d=\"M18 21h-8a4 4 0 0 1-4-4 7 7 0 0 1 7-7h.2L9.6 6.4a1 1 0 1 1 2.8-2.8L15.8 7h.2c3.3 0 6 2.7 6 6v1a2 2 0 0 1-2 2h-1a3 3 0 0 0-3 3\"/><path d=\"M20 8.54V4a2 2 0 1 0-4 0v3\"/><path d=\"M7.612 12.524a3 3 0 1 0-1.6 4.3\"/>"],["bird","Pájaro","<path d=\"M16 7h.01\"/><path d=\"M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20\"/><path d=\"m20 7 2 .5-2 .5\"/><path d=\"M10 18v3\"/><path d=\"M14 17.75V21\"/><path d=\"M7 18a6 6 0 0 0 3.84-10.61\"/>"],["fish","Pez","<path d=\"M6.5 12c.94-3.46 4.94-6 8.5-6s6.06 2.54 7 6c-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6\"/><path d=\"M18 12v.5\"/><path d=\"M16 17.93a9.77 9.77 0 0 1 0-11.86\"/><path d=\"M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33\"/><path d=\"M10.46 7.26C10.2 5.88 9.17 4.24 8 3h5.8a2 2 0 0 1 1.98 1.67l.23 1.4\"/><path d=\"m16.01 17.93-.23 1.4A2 2 0 0 1 13.8 21H9.5a5.96 5.96 0 0 0 1.49-3.98\"/>"],["turtle","Tortuga","<path d=\"m12 10 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a8 8 0 1 0-16 0v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3l2-4z\"/><path d=\"M4.82 7.9 8 10\"/><path d=\"M15.18 7.9 12 10\"/><path d=\"M16.93 10H20a2 2 0 0 1 0 4H2\"/>"],["squirrel","Ardilla","<path d=\"M15.236 22a3 3 0 0 0-2.2-5\"/><path d=\"M16 20a3 3 0 0 1 3-3h1a2 2 0 0 0 2-2v-2a4 4 0 0 0-4-4V4\"/><path d=\"M18 13h.01\"/><path d=\"M18 6a4 4 0 0 0-4 4 7 7 0 0 0-7 7c0-5 4-5 4-10.5a4.5 4.5 0 1 0-9 0 2.5 2.5 0 0 0 5 0C7 10 3 11 3 17c0 2.8 2.2 5 5 5h10\"/>"],["panda","Panda","<path d=\"M11.25 17.25h1.5L12 18z\"/><path d=\"m15 12 2 2\"/><path d=\"M17.902 6.599a8 8 0 0 0-.5-.5\"/><path d=\"M2 14.5C2 19.47 6.48 22 12 22s10-2.53 10-7.5a10 10 0 0 0-1.3-4.83 4.5 4.5 0 1 0-7.05-5.5 8 8 0 0 0-3.3 0 4.5 4.5 0 1 0-7.04 5.5A10 10 0 0 0 2 14.5\"/><path d=\"M6.099 6.599a8 8 0 0 1 .5-.5\"/><path d=\"m9 12-2 2\"/>"],["rocket","Cohete","<path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\"/><path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09\"/><path d=\"M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z\"/><path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05\"/>"],["star","Estrella","<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z\"/>"],["heart","Corazón","<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/>"],["sun","Sol","<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>"],["moon","Luna","<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>"],["cloud","Nube","<path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9\"/>"],["flower","Flor","<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 16.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 1 1 4.5 4.5 4.5 4.5 0 1 1-4.5 4.5\"/><path d=\"M12 7.5V9\"/><path d=\"M7.5 12H9\"/><path d=\"M16.5 12H15\"/><path d=\"M12 16.5V15\"/><path d=\"m8 8 1.88 1.88\"/><path d=\"M14.12 9.88 16 8\"/><path d=\"m8 16 1.88-1.88\"/><path d=\"M14.12 14.12 16 16\"/>"],["leaf","Hoja","<path d=\"M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20\"/><path d=\"M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13\"/>"],["trees","Árboles","<path d=\"M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0\"/><path d=\"M7 16v6\"/><path d=\"M13 19v3\"/><path d=\"M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5\"/>"],["mountain","Montaña","<path d=\"m8 3 4 8 5-5 5 15H2z\"/>"],["gamepad-2","Control de juego","<line x1=\"6\" x2=\"10\" y1=\"11\" y2=\"11\"/><line x1=\"8\" x2=\"8\" y1=\"9\" y2=\"13\"/><line x1=\"15\" x2=\"15.01\" y1=\"12\" y2=\"12\"/><line x1=\"18\" x2=\"18.01\" y1=\"10\" y2=\"10\"/><path d=\"M17.32 5H6.68a4 4 0 0 0-3.978 3.59l-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258q-.01-.075-.017-.151A4 4 0 0 0 17.32 5\"/>"],["music","Música","<path d=\"M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/><circle cx=\"6\" cy=\"19\" r=\"3\"/>"],["headphones","Audífonos","<path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\"/>"],["camera","Cámara","<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>"],["palette","Paleta","<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>"],["brush","Pincel","<path d=\"m11 10 3 3\"/><path d=\"M6.5 21A3.5 3.5 0 1 0 3 17.5a2.62 2.62 0 0 1-.708 1.792A1 1 0 0 0 3 21z\"/><path d=\"M9.969 17.031 21.378 5.624a1 1 0 0 0-3.002-3.002L6.967 14.031\"/>"],["book-open","Libro","<path d=\"M12 5v16\"/><path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"/>"],["graduation-cap","Birrete","<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>"],["coffee","Café","<path d=\"M10 2v2\"/><path d=\"M14 2v2\"/><path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\"/><path d=\"M6 2v2\"/>"],["pizza","Pizza","<path d=\"m12 14-1 1\"/><path d=\"m13.75 18.25-1.25 1.42\"/><path d=\"M17.775 5.654a15.68 15.68 0 0 0-12.121 12.12\"/><path d=\"M18.8 9.3a1 1 0 0 0 2.1 7.7\"/><path d=\"M21.964 20.732a1 1 0 0 1-1.232 1.232l-18-5a1 1 0 0 1-.695-1.232A19.68 19.68 0 0 1 15.732 2.037a1 1 0 0 1 1.232.695z\"/>"],["bike","Bicicleta","<path d=\"M12 17.5v-2.672a2 2 0 0 0-.586-1.414l-2.006-2.006a.5.5 0 0 1 .053-.754l3.116-2.337a.5.5 0 0 1 .716.123l1.113 1.67a2 2 0 0 0 1.664.89H17\"/><circle cx=\"16\" cy=\"5\" r=\"1\" fill=\"currentColor\"/><circle cx=\"18.5\" cy=\"17.5\" r=\"3.5\"/><circle cx=\"5.5\" cy=\"17.5\" r=\"3.5\"/>"],["car","Carro","<path d=\"M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2\"/><circle cx=\"7\" cy=\"17\" r=\"2\"/><path d=\"M9 17h6\"/><circle cx=\"17\" cy=\"17\" r=\"2\"/>"],["plane","Avión","<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2\"/>"],["anchor","Ancla","<path d=\"M12 6v16\"/><path d=\"m19 13 2-1a9 9 0 0 1-18 0l2 1\"/><path d=\"M9 11h6\"/><circle cx=\"12\" cy=\"4\" r=\"2\"/>"],["trophy","Trofeo","<path d=\"M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2\"/><path d=\"M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2\"/><path d=\"M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3\"/><path d=\"M4 22h16\"/><path d=\"M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z\"/><path d=\"M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3\"/>"],["crown","Corona","<path d=\"M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z\"/><path d=\"M5 21h14\"/>"],["zap","Rayo","<path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\"/>"],["flame","Llama","<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\"/>"],["gem","Gema","<path d=\"M10.5 3 8 9l4 13 4-13-2.5-6\"/><path d=\"M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z\"/><path d=\"M2 9h20\"/>"],["ghost","Fantasma","<path d=\"M15 10v1\"/><path d=\"M7.528 20.472a1.6 1.6 0 0 1 2.277 0l1.057 1.056a1.6 1.6 0 0 0 2.276 0l1.057-1.056a1.6 1.6 0 0 1 2.277 0l1.114 1.114a1.4 1.4 0 0 0 2.414-1V10a8 8 0 0 0-16 0v10.586a1.4 1.4 0 0 0 2.414 1z\"/><path d=\"M9 10v1\"/>"],["bot","Robot","<path d=\"M12 8V4H8\"/><rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\"/><path d=\"M2 14h2\"/><path d=\"M20 14h2\"/><path d=\"M15 13v2\"/><path d=\"M9 13v2\"/>"]];
  /* Colores de fondo del avatar: todos con contraste de al menos 4.5:1 con el ícono blanco. [hex, nombre]. */
  var AV_COLORES = [['#3D3A86', 'Índigo'], ['#4B3FC4', 'Violeta'], ['#7B3FC4', 'Morado'], ['#8C3F71', 'Ciruela'], ['#B4235A', 'Frambuesa'], ['#B91C1C', 'Rojo'], ['#C2410C', 'Naranja'], ['#8A5A00', 'Mostaza'], ['#15803D', 'Verde'], ['#0F766E', 'Verde azulado'], ['#0369A1', 'Azul'], ['#374151', 'Grafito']];
  Suite.AV_ICONOS = AV_ICONOS; Suite.AV_COLORES = AV_COLORES;
  var iconoAv = function (id) { for (var i = 0; i < AV_ICONOS.length; i++) if (AV_ICONOS[i][0] === id) return AV_ICONOS[i]; return null; };
  var colorAv = function (c) { for (var i = 0; i < AV_COLORES.length; i++) if (AV_COLORES[i][0] === c) return c; return ''; };
  /* Pinta un avatar en el elemento: foto si hay; si no, el ícono y el color elegidos; si no, la inicial. meta = user_metadata (o un objeto con avatar_url, avatar_icono, avatar_color). */
  Suite.pintarAvatar = function (el, meta, nombre) {
    if (!el) return;
    meta = meta || {};
    var url = typeof meta.avatar_url === 'string' && /^https:\/\//.test(meta.avatar_url) ? meta.avatar_url : '';
    var ic = iconoAv(meta.avatar_icono), col = colorAv(meta.avatar_color);
    var ini = String(nombre || 'U').trim().charAt(0).toUpperCase() || 'U';
    var base = function () { if (ic) el.innerHTML = svg(ic[2], ' class="suite-av-ico"'); else el.textContent = ini; };
    el.textContent = ''; el.style.background = col; el.style.color = col ? '#fff' : '';
    if (url) { var img = document.createElement('img'); img.src = url; img.alt = ''; img.referrerPolicy = 'no-referrer'; img.onerror = function () { el.textContent = ''; base(); }; el.appendChild(img); }
    else base();
  };
  /* Selector de ícono y color (perfil y panel de administración). Devuelve { valor() }; alCambiar recibe { icono, color }. */
  var selN = 0;
  Suite.selectorAvatar = function (cont, o) {
    o = o || {}; var n = 'suite-avsel-' + (++selN), val = { icono: iconoAv(o.icono) ? o.icono : '', color: colorAv(o.color) || '' };
    var bg = function () { return val.color || '#3D3A86'; };
    cont.innerHTML = '<div class="suite-avsel">' +
      '<fieldset><legend>Color de fondo</legend><div class="suite-avsel-colores">' + AV_COLORES.map(function (c) {
        return '<label class="suite-avsel-op" title="' + c[1] + '"><input type="radio" name="' + n + '-c" value="' + c[0] + '"' + (val.color === c[0] ? ' checked' : '') + '><span class="suite-avsel-color" style="background:' + c[0] + '"></span><span class="suite-sr">' + c[1] + '</span></label>';
      }).join('') + '</div></fieldset>' +
      '<fieldset><legend>Ícono</legend><div class="suite-avsel-iconos">' + AV_ICONOS.map(function (i) {
        return '<label class="suite-avsel-op" title="' + i[1] + '"><input type="radio" name="' + n + '-i" value="' + i[0] + '"' + (val.icono === i[0] ? ' checked' : '') + '><span class="suite-avsel-ico" style="background:' + bg() + '">' + svg(i[2]) + '</span><span class="suite-sr">' + i[1] + '</span></label>';
      }).join('') + '</div></fieldset></div>';
    cont.addEventListener('change', function (e) {
      var t = e.target; if (!t || t.type !== 'radio') return;
      if (t.name === n + '-c') { val.color = t.value; [].forEach.call(cont.querySelectorAll('.suite-avsel-ico'), function (s) { s.style.background = bg(); }); }
      else if (t.name === n + '-i') val.icono = t.value;
      if (o.alCambiar) o.alCambiar({ icono: val.icono, color: val.color });
    });
    return { valor: function () { return { icono: val.icono, color: val.color }; } };
  };
  /* Lee /holaapps/apps.json (fuente única de las apps) y actualiza APPS e ICONS en su lugar, para que quienes ya tienen la referencia (p. ej. el perfil) vean la lista nueva. */
  function cargarApps(listo) {
    var fin = false, hecho = function () { if (!fin) { fin = true; listo(); } };
    setTimeout(hecho, 1500);
    var url; try { url = new URL('../apps.json', SCRIPT_SRC).href; } catch (e) { url = '/holaapps/apps.json'; }
    fetch(url, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (j) {
      var l = j && j.apps; if (!Array.isArray(l) || !l.length || fin) return;
      APPS.length = 0;
      l.forEach(function (a) {
        if (!a || !a.id || !a.nombre) return;
        APPS.push({ id: a.id, nombre: a.nombre, color: a.color || '#3D3A86', ruta: a.ruta, categoria: a.categoria, tagline: a.tagline, tablas: a.tablas, alias: a.alias });
        if (a.icono) ICONS[a.id] = a.icono;
      });
      /* El panel de administración no va en apps.json (no es una app pública): se agrega siempre y solo lo ve el superadmin. */
      if (!APPS.some(function (a) { return a.id === 'admin'; })) APPS.push({ id: 'admin', nombre: 'Administración', color: '#1f2937', ruta: '/holaapps/admin/', soloSuper: true });
      if (!ICONS.admin) ICONS.admin = '<path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.2 7.5 9.5 4.4-1.3 7.5-5.1 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>';
    }).catch(function () {}).then(hecho);
  }
  /* Apps que el usuario deshabilitó desde su perfil (user_metadata.apps_deshabilitadas). */
  function appsOff(u) { var m = (u && u.user_metadata) || {}; return Array.isArray(m.apps_deshabilitadas) ? m.apps_deshabilitadas.filter(function (x) { return typeof x === 'string'; }) : []; }
  Suite.appsOff = function () { return appsOff(Suite.user); };
  /* Apps que el administrador bloqueó (app_metadata no la puede editar el usuario) y rol de superadmin. */
  function appsBloq(u) { var m = (u && u.app_metadata) || {}; return Array.isArray(m.apps_bloqueadas) ? m.apps_bloqueadas.filter(function (x) { return typeof x === 'string'; }) : []; }
  function esSuper(u) { return !!(u && u.app_metadata && u.app_metadata.superadmin === true); }
  Suite.appsBloq = function () { return appsBloq(Suite.user); };
  Suite.esSuper = function () { return esSuper(Suite.user); };
  var rutaPerfil = function (hash) { return '/holaapps/perfil/' + (hash ? '#' + hash : ''); };
  var SIN_SERVICIO = 'No se pudo cargar el servicio de acceso. Recarga la página.';

  function msgError(e) {
    var c = (e && e.code) || '', m = String((e && e.message) || '').toLowerCase();
    if (c === 'invalid_credentials') return 'Correo o contraseña incorrectos.';
    if (c === 'email_not_confirmed') return 'Confirma tu correo: te enviamos un enlace de verificación.';
    if (c === 'user_already_exists' || c === 'email_exists') return 'Ya existe una cuenta con ese correo. Inicia sesión.';
    if (c === 'weak_password') return 'La contraseña es muy débil. Usa al menos 8 caracteres, con letras y números.';
    if (c === 'same_password') return 'La contraseña nueva debe ser distinta de la anterior.';
    if (c === 'over_email_send_rate_limit' || c === 'over_request_rate_limit') return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    if (/fetch|network/.test(m)) return 'No hay conexión con el servicio. Revisa tu internet.';
    return 'No se pudo completar la acción. Inténtalo de nuevo.';
  }

  /* ---------- menú superior ---------- */
  function montarBarra(app) {
    if ($('.suite-bar')) return;
    /* Tipografía del sistema de diseño (Work Sans y Climate Crisis): se carga solo si la página aún no la trae. */
    if (!document.querySelector('link[href*="Work+Sans"]')) { var f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Climate+Crisis&family=Work+Sans:wght@400;500;600;700&display=swap'; document.head.appendChild(f); }
    var actual = APPS.filter(function (a) { return a.id === app; })[0] || (app === 'perfil' ? { nombre: 'Mi perfil' } : null);
    var bar = document.createElement('div');
    bar.className = 'suite-bar';
    bar.setAttribute('role', 'navigation');
    bar.setAttribute('aria-label', 'Herramientas de Hola Apps');
    bar.innerHTML =
      '<button class="suite-btn" type="button" id="suite-abrir" aria-haspopup="true" aria-expanded="false" aria-controls="suite-pop" aria-label="Herramientas">' +
        svg('<circle cx="5" cy="5" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="19" cy="5" r="1.6"/><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/><circle cx="5" cy="19" r="1.6"/><circle cx="12" cy="19" r="1.6"/><circle cx="19" cy="19" r="1.6"/>', ' fill="currentColor" stroke="none"') +
      '</button>' +
      '<a class="suite-marca" href="/holaapps/" title="Ir a la página de Hola Apps">Hola Apps</a>' + (actual ? '<span class="suite-actual">· ' + actual.nombre + '</span>' : '') +
      '<span class="suite-sp"></span>' +
      '<a class="suite-btn suite-sky" id="suite-sky" href="/skyport/" title="Ir a Sky Port" hidden><span class="suite-sky-dot" aria-hidden="true"></span>Sky Port</a>' +
      '<span class="suite-user" id="suite-user" hidden>' +
        '<button class="suite-av-btn" type="button" id="suite-av-btn" aria-haspopup="true" aria-expanded="false" aria-controls="suite-um" aria-label="Menú de usuario"><span class="suite-av" id="suite-av-mini"></span><span class="suite-mail" id="suite-mail"></span></button>' +
      '</span>' +
      '<div class="suite-um" id="suite-um" role="menu" hidden>' +
        '<div class="suite-um-quien"><span class="suite-av suite-av-grande" id="suite-av-grande" aria-hidden="true"></span><div class="suite-um-txt"><strong id="suite-um-nombre"></strong><small id="suite-um-correo"></small></div></div>' +
        '<a class="suite-um-op" role="menuitem" id="suite-perfil" href="' + rutaPerfil('') + '">Mi perfil</a>' +
        '<a class="suite-um-op" role="menuitem" id="suite-admin" href="/holaapps/admin/" hidden>Administrar</a>' +
        '<div class="suite-um-sep" role="separator"></div>' +
        '<button type="button" class="suite-um-op suite-um-instalar" role="menuitem" id="suite-instalar">Instalar app</button>' +
        '<p class="suite-um-ayuda" id="suite-instalar-ayuda" role="status" hidden></p>' +
        '<div class="suite-um-sep" role="separator"></div>' +
        '<button type="button" class="suite-um-op suite-um-salir" role="menuitem" id="suite-salir">Cerrar sesión</button>' +
      '</div>' +
      '<div class="suite-pop" id="suite-pop" role="menu" hidden></div>';
    /* opts.host: contenedor propio donde va la barra (p. ej. PlatIA la une con su encabezado en un solo bloque fijo); por defecto, el inicio del body. */
    var host = (Suite.opts.host && document.querySelector(Suite.opts.host)) || document.body;
    host.insertBefore(bar, host.firstChild);
    document.body.classList.add('suite-on');
    var btn = $('#suite-abrir'), pop = $('#suite-pop');
    var cerrar = function (foco) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (foco) btn.focus(); };
    btn.addEventListener('click', function () {
      var abre = pop.hidden; pop.hidden = !abre; btn.setAttribute('aria-expanded', String(abre));
      if (abre) { var a = $('.suite-app[aria-current="page"]', pop) || $('.suite-app', pop); if (a) a.focus(); }
    });
    document.addEventListener('click', function (e) { if (!pop.hidden && !e.target.closest('.suite-pop') && !e.target.closest('#suite-abrir')) cerrar(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); cerrar(true); } }, true);
    pintarApps();
    montarMenuUsuario();
    pintarUsuario();
    var fit = Suite.opts.fit;
    if (fit) { var st = document.createElement('style'); st.textContent = 'body.suite-on ' + fit + '{height:calc(100% - 44px) !important}'; document.head.appendChild(st); }
  }
  function pintarApps() {
    var pop = $('#suite-pop'); if (!pop) return;
    var off = appsOff(Suite.user).concat(appsBloq(Suite.user)), app = Suite.opts.app;
    pop.innerHTML = APPS.filter(function (a) { return off.indexOf(a.id) < 0 && (!a.soloSuper || esSuper(Suite.user)); }).map(function (a) {
      return '<a class="suite-app" role="menuitem" href="' + (a.ruta || '/holaapps/' + a.id + '/') + '"' + (a.id === app ? ' aria-current="page"' : '') + '>' +
        '<span class="suite-ico" style="background:' + a.color + '">' + svg(ICONS[a.id]) + '</span>' + a.nombre + '</a>';
    }).join('') + '<a class="suite-pop-mas" role="menuitem" href="' + rutaPerfil('') + '">' + (Suite.user ? 'Administrar mis apps' : 'Mi perfil') + '</a>';
  }
  /* App deshabilitada: se cubre con un aviso y se explica cómo volver a habilitarla. */
  function bloqueada() { var a = Suite.opts.app; return !!(Suite.user && a && (appsOff(Suite.user).indexOf(a) >= 0 || appsBloq(Suite.user).indexOf(a) >= 0)); }
  function porAdmin() { var a = Suite.opts.app; return !!(Suite.user && a && appsBloq(Suite.user).indexOf(a) >= 0); }
  function pintarBloqueo() {
    var b = $('#suite-bloqueo'), app = Suite.opts.app;
    if (!bloqueada()) { if (b) { b.remove(); if (Suite.user) location.reload(); } return; }
    if (b) return;
    var a = APPS.filter(function (x) { return x.id === app; })[0] || { nombre: 'Esta app' };
    b = document.createElement('div'); b.id = 'suite-bloqueo'; b.className = 'suite-bloqueo'; b.setAttribute('role', 'region'); b.setAttribute('aria-labelledby', 'sb-titulo');
    b.innerHTML = '<div class="suite-card"><h1>Hola Apps</h1><h2 id="sb-titulo"></h2>' +
      (porAdmin()
        ? '<p class="suite-ayuda">Tu cuenta no tiene acceso a esta app. Tus datos siguen guardados. Si crees que es un error, escríbele a quien administra Hola Apps.</p>'
        : '<p class="suite-ayuda">La deshabilitaste desde tu perfil. Tus datos siguen guardados y vuelven a estar disponibles apenas la habilites.</p>' +
          '<a class="suite-ok" href="' + rutaPerfil(app) + '">Habilitar en mi perfil</a>') +
      '<div class="suite-pie"><a class="suite-link" href="' + rutaPerfil('') + '">Ver todas mis apps</a></div></div>';
    $('#sb-titulo', b).textContent = a.nombre + (porAdmin() ? ' no está disponible para tu cuenta' : ' está deshabilitada');
    document.body.appendChild(b);
  }
  /* ---------- menú de usuario y avatar ---------- */
  function nombreDe(u) { var m = (u && u.user_metadata) || {}; return m.nombre || (u && u.email ? u.email.split('@')[0] : 'Usuario'); }
  function avatarDe(u) { var m = (u && u.user_metadata) || {}; return typeof m.avatar_url === 'string' && /^https:\/\//.test(m.avatar_url) ? m.avatar_url : ''; }
  function pintarAvatar(el, u) { Suite.pintarAvatar(el, (u && u.user_metadata) || {}, nombreDe(u)); }
  function pintarUsuario() {
    var u = Suite.user, box = $('#suite-user');
    pintarBloqueo();
    /* Sky Port solo lo ve el superadmin. */
    var sky = $('#suite-sky'); if (sky) sky.hidden = !esSuper(u);
    if (!box) return;
    box.hidden = !u;
    pintarApps();
    if (!u) { cerrarMenu(false); if (Suite.onUserChange) Suite.onUserChange(null); return; }
    $('#suite-mail').textContent = nombreDe(u);
    $('#suite-um-nombre').textContent = nombreDe(u); $('#suite-um-correo').textContent = u.email || '';
    pintarAvatar($('#suite-av-mini'), u); pintarAvatar($('#suite-av-grande'), u);
    var adm = $('#suite-admin'); if (adm) { adm.hidden = !esSuper(u); if (Suite.opts.app === 'admin') adm.setAttribute('aria-current', 'page'); }
    if (Suite.onUserChange) Suite.onUserChange(u);
  }
  /* El menú de usuario solo tiene Mi perfil y Cerrar sesión; las opciones propias de cada app viven en su pestaña del perfil. Se conserva por compatibilidad. */
  Suite.addMenuItems = function () {};
  Suite.setUser = function (u, sb) { if (sb) Suite.sb = sb; Suite.user = u || null; pintarUsuario(); };
  var opsMenu = function () { return [].slice.call(document.querySelectorAll('#suite-um .suite-um-op')).filter(function (b) { return !b.hidden && !b.disabled; }); };
  /* Instalación como app (PWA): usa window.HolaPWA (/pwa.js) o, en Hola Gamers y Administración, su propio GamersPWA / AdminPWA (misma interfaz). */
  var pwaApi = function () { return window.HolaPWA || window.GamersPWA || window.AdminPWA || respaldoPWA; };
  /* Respaldo: si la página no trajo /pwa.js (o el navegador guardó una versión vieja), el ítem se muestra igual con los pasos manuales. */
  var diferidoPWA = null, oyentesPWA = [];
  var enStandalone = function () { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; };
  var avisarPWA = function () { oyentesPWA.forEach(function (f) { try { f(); } catch (e) {} }); };
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); diferidoPWA = e; avisarPWA(); });
  window.addEventListener('appinstalled', function () { diferidoPWA = null; avisarPWA(); });
  var respaldoPWA = {
    estado: function () { return enStandalone() ? 'instalada' : diferidoPWA ? 'lista' : 'manual'; },
    pasos: function () {
      var ua = navigator.userAgent;
      if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'En iPhone o iPad abre esta página en Safari, toca Compartir y elige «Agregar a pantalla de inicio».';
      if (/firefox/i.test(ua) && !/android/i.test(ua)) return 'Firefox de escritorio no permite instalar esta app. Ábrela en Chrome o Edge para instalarla.';
      if (/android/i.test(ua)) return 'En el menú del navegador (los tres puntos) elige «Instalar app» o «Agregar a la pantalla de inicio».';
      return 'Busca el ícono de instalar al final de la barra de direcciones, o en el menú del navegador elige «Instalar app».';
    },
    alCambiar: function (f) { oyentesPWA.push(f); },
    instalar: function () {
      if (!diferidoPWA) return Promise.resolve('manual');
      var d = diferidoPWA; diferidoPWA = null; avisarPWA(); d.prompt();
      return d.userChoice.then(function (r) { return r.outcome; }).catch(function () { return 'manual'; });
    }
  };
  /* Cada app se instala por separado. Si el usuario abre una app instalada (por ejemplo Hola Apps) y navega a otra desde adentro, la ventana sigue en modo app
     y el navegador dice "standalone" aunque esta app no esté instalada. Se guarda la carpeta con la que arrancó la ventana y solo se cuenta como instalada si coincide. */
  var carpetaApp = function () { var m = /^\/holaapps\/([^\/]+)/.exec(location.pathname); return m ? m[1] : ''; };
  var ORIGEN = (function () {
    try { var o = sessionStorage.getItem('suite.origen'); if (o === null) { o = carpetaApp(); sessionStorage.setItem('suite.origen', o); } return o; } catch (e) { return carpetaApp(); }
  })();
  var dentroDeOtra = function () { return enStandalone() && ORIGEN !== carpetaApp(); };
  var estadoPWA = function (P) { var st = P.estado(); return st === 'instalada' && dentroDeOtra() ? 'manual' : st; };
  var pasosPWA = function (P) { return dentroDeOtra() ? 'Estás dentro de otra app instalada. Para instalar esta por separado, ábrela desde Chrome en holaibague.co/holaapps y usa el menú del navegador.' : P.pasos(); };
  function pintarInstalar() {
    var b = $('#suite-instalar'), ay = $('#suite-instalar-ayuda'), P = pwaApi(); if (!b) return;
    var inst = estadoPWA(P) === 'instalada';
    b.hidden = false; b.disabled = inst; b.setAttribute('aria-disabled', String(inst));
    b.textContent = inst ? 'Ya instalada' : 'Instalar app';
    if (inst) ay.hidden = true;
  }
  function instalarApp() {
    var P = pwaApi(), ay = $('#suite-instalar-ayuda'); if (!P) return;
    var st = estadoPWA(P);
    if (st === 'instalada') return;
    if (st === 'lista' && !dentroDeOtra()) { P.instalar().then(function (r) { pintarInstalar(); if (r === 'accepted') cerrarMenu(true); }); return; }
    ay.textContent = pasosPWA(P); ay.hidden = !ay.hidden;
  }
  function abrirMenu(foco) { var m = $('#suite-um'); if (!m) return; pintarInstalar(); m.hidden = false; $('#suite-av-btn').setAttribute('aria-expanded', 'true'); msg(''); if (foco) { var o = opsMenu()[0]; if (o) o.focus(); } }
  function cerrarMenu(devolver) { var m = $('#suite-um'); if (!m || m.hidden) return; m.hidden = true; $('#suite-av-btn').setAttribute('aria-expanded', 'false'); if (devolver) $('#suite-av-btn').focus(); }
  function msg(t, error) { if (Suite.onMsg) Suite.onMsg(t, !!error); var p = $('#suite-um-msg'); if (!p) return; p.textContent = t; p.hidden = !t; p.classList.toggle('error', !!error); }
  function montarMenuUsuario() {
    var btn = $('#suite-av-btn'), m = $('#suite-um');
    btn.addEventListener('click', function () { if (m.hidden) abrirMenu(false); else cerrarMenu(false); });
    btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); abrirMenu(true); } });
    m.addEventListener('keydown', function (e) {
      var ops = opsMenu(), i = ops.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarMenu(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); ops[(i + 1) % ops.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); ops[(i - 1 + ops.length) % ops.length].focus(); }
      else if (e.key === 'Tab') cerrarMenu(false);
    });
    document.addEventListener('click', function (e) { if (!m.hidden && !e.target.closest('#suite-um') && !e.target.closest('#suite-av-btn')) cerrarMenu(false); });
    $('#suite-salir').addEventListener('click', function () { cerrarMenu(false); Suite.signOut(); });
    $('#suite-instalar').addEventListener('click', instalarApp);
    var enlazar = function () { var P = pwaApi(); if (P && P.alCambiar) P.alCambiar(pintarInstalar); pintarInstalar(); };
    if (document.readyState === 'complete') enlazar(); else window.addEventListener('load', enlazar);
  }
  /* Recorta al centro y reduce a 256×256 JPEG para que pese poco. */
  function reducir(f) {
    return new Promise(function (ok, mal) {
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () {
        var s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 256;
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
        x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 256, 256);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (b) ok(b); else mal(new Error('canvas')); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(new Error('imagen')); };
      img.src = url;
    });
  }
  var rutaEnBucket = function (url) { var k = '/storage/v1/object/public/avatars/'; var i = (url || '').indexOf(k); return i < 0 ? '' : decodeURIComponent(url.slice(i + k.length).split('?')[0]); };
  function guardarAvatar(nueva, okMsg) {
    var sb = Suite.sb, u = Suite.user; if (!sb || !u) return Promise.resolve();
    var vieja = rutaEnBucket(avatarDe(u));
    msg('Guardando…');
    return sb.auth.updateUser({ data: { avatar_url: nueva } }).then(function (r) {
      if (r.error) throw r.error;
      Suite.user = r.data.user; pintarUsuario(); msg(okMsg);
      if (vieja && vieja.indexOf(u.id + '/') === 0) sb.storage.from('avatars').remove([vieja]).catch(function () {});
    }).catch(function (e) { console.warn('Hola Apps: no se pudo guardar el avatar', e); msg('No se pudo guardar el avatar. Inténtalo de nuevo.', true); });
  }
  function subirAvatar(f) {
    var sb = Suite.sb, u = Suite.user; if (!sb || !u) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { msg('Usa una imagen JPG, PNG o WebP.', true); return; }
    if (f.size > 10 * 1024 * 1024) { msg('La imagen pesa más de 10 MB.', true); return; }
    msg('Subiendo…');
    return reducir(f).then(function (blob) {
      var ruta = u.id + '/avatar-' + Date.now() + '.jpg';
      return sb.storage.from('avatars').upload(ruta, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false }).then(function (r) {
        if (r.error) throw r.error;
        var pub = sb.storage.from('avatars').getPublicUrl(ruta).data.publicUrl;
        return guardarAvatar(pub, 'Avatar actualizado.');
      });
    }).catch(function (e) { console.warn('Hola Apps: no se pudo subir el avatar', e); msg('No se pudo subir la imagen. Inténtalo de nuevo.', true); });
  }

  Suite.subirAvatar = function (f) { return subirAvatar(f); };
  Suite.quitarAvatar = function () { return guardarAvatar('', 'Avatar quitado.'); };

  /* ---------- acceso ---------- */
  var AM = {
    login: { t: 'Iniciar sesión', ayuda: 'Entra para ver tus datos en cualquier dispositivo.', ok: 'Entrar', nombre: 0, correo: 1, clave: 1, cp: 'current-password' },
    registro: { t: 'Crear cuenta', ayuda: 'Una sola cuenta para todas las herramientas. Tus datos solo los ves tú.', ok: 'Crear cuenta', nombre: 1, correo: 1, clave: 1, cp: 'new-password' },
    olvide: { t: 'Recuperar contraseña', ayuda: 'Escribe tu correo y te enviamos un enlace para crear una contraseña nueva.', ok: 'Enviar enlace', nombre: 0, correo: 1, clave: 0 },
    nueva: { t: 'Nueva contraseña', ayuda: 'Escribe la contraseña nueva para tu cuenta.', ok: 'Guardar contraseña', nombre: 0, correo: 0, clave: 1, cp: 'new-password' }
  };
  var PIE = { login: [['registro', 'Crear cuenta'], ['olvide', 'Olvidé mi contraseña']], registro: [['login', 'Ya tengo cuenta']], olvide: [['login', 'Volver']], nueva: [['cancelar', 'Cancelar']] };
  var modo = 'login', recuperando = false;

  function montarAcceso() {
    var d = document.createElement('div');
    d.className = 'suite-auth'; d.id = 'suite-auth'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'sa-titulo');
    d.innerHTML =
      '<form class="suite-card" id="sa-form" novalidate>' +
        '<h1>Hola Apps</h1><h2 id="sa-titulo">Iniciar sesión</h2><p class="suite-ayuda" id="sa-ayuda"></p>' +
        '<input id="sa-nombre" type="text" autocomplete="name" placeholder="Nombre (opcional)" aria-label="Nombre" hidden>' +
        '<input id="sa-correo" type="email" autocomplete="email" inputmode="email" placeholder="Correo" aria-label="Correo">' +
        '<input id="sa-clave" type="password" autocomplete="current-password" placeholder="Contraseña" aria-label="Contraseña">' +
        '<p class="suite-err" id="sa-err" role="alert" hidden></p><p class="suite-info" id="sa-info" role="status" hidden></p>' +
        '<button class="suite-ok" type="submit" id="sa-ok">Entrar</button><div class="suite-pie" id="sa-pie"></div>' +
      '</form>';
    document.body.appendChild(d);
    $('#sa-pie').addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return; var m = b.getAttribute('data-m');
      if (m === 'cancelar') { recuperando = false; if (Suite.sb) Suite.sb.auth.signOut({ scope: 'local' }).catch(function () {}); mostrar('login'); return; }
      mostrar(m);
    });
    $('#sa-form').addEventListener('submit', enviar);
  }
  function mostrar(m) {
    var c = AM[m] || AM.login; modo = m;
    $('#sa-titulo').textContent = c.t; $('#sa-ayuda').textContent = c.ayuda; $('#sa-ok').textContent = c.ok;
    $('#sa-nombre').hidden = !c.nombre; $('#sa-correo').hidden = !c.correo; $('#sa-clave').hidden = !c.clave;
    if (c.cp) $('#sa-clave').setAttribute('autocomplete', c.cp);
    $('#sa-clave').placeholder = (m === 'registro' || m === 'nueva') ? 'Contraseña (mínimo 8 caracteres)' : 'Contraseña';
    ['#sa-correo', '#sa-clave'].forEach(function (s) { $(s).removeAttribute('aria-invalid'); });
    $('#sa-err').hidden = true; $('#sa-info').hidden = true;
    $('#sa-pie').innerHTML = PIE[m].map(function (x) { return '<button type="button" class="suite-link" data-m="' + x[0] + '">' + x[1] + '</button>'; }).join('');
    $('#suite-auth').classList.add('on');
    setTimeout(function () { var f = c.correo ? $('#sa-correo') : $('#sa-clave'); if (f) f.focus(); }, 30);
  }
  var ocultar = function () { $('#suite-auth').classList.remove('on'); };
  function falla(msg, foco, campo) { var e = $('#sa-err'); e.textContent = msg; e.hidden = false; if (campo) campo.setAttribute('aria-invalid', 'true'); if (foco) foco.focus(); }

  function enviar(ev) {
    ev.preventDefault();
    var m = modo, correo = $('#sa-correo'), clave = $('#sa-clave'), mail = correo.value.trim(), pw = clave.value, ok = $('#sa-ok'), etiqueta = AM[m].ok;
    $('#sa-err').hidden = true; $('#sa-info').hidden = true; correo.removeAttribute('aria-invalid'); clave.removeAttribute('aria-invalid');
    if (AM[m].correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { falla('Escribe un correo válido, por ejemplo tucorreo@ejemplo.com.', correo, correo); return; }
    if (AM[m].clave) {
      if (m === 'login' && !pw) { falla('Escribe tu contraseña.', clave, clave); return; }
      if (m !== 'login' && pw.length < 8) { falla('La contraseña debe tener al menos 8 caracteres.', clave, clave); return; }
    }
    if (!Suite.sb) { falla(SIN_SERVICIO); return; }
    ok.disabled = true; ok.textContent = 'Un momento…';
    var auth = Suite.sb.auth, base = location.origin + location.pathname, p;
    var info = function (t) { var i = $('#sa-info'); i.textContent = t; i.hidden = false; };
    if (m === 'login') p = auth.signInWithPassword({ email: mail, password: pw }).then(function (r) {
      if (r.error) { falla(msgError(r.error), clave, clave); return; }
      recuperando = false; $('#sa-form').reset(); entrar(r.data.session.user);
    });
    else if (m === 'registro') p = auth.signUp({ email: mail, password: pw, options: { data: { nombre: $('#sa-nombre').value.trim(), app_registro: Suite.opts.app || '' }, emailRedirectTo: base } }).then(function (r) {
      if (r.error) { falla(msgError(r.error)); return; }
      if (r.data.session) { recuperando = false; $('#sa-form').reset(); entrar(r.data.session.user); }
      else { $('#sa-form').reset(); info('Cuenta creada. Te enviamos un correo para confirmarla: ábrelo y luego inicia sesión.'); }
    });
    else if (m === 'olvide') p = auth.resetPasswordForEmail(mail, { redirectTo: base }).then(function (r) {
      if (r.error) { falla(msgError(r.error)); return; }
      info('Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva.');
    });
    else p = auth.updateUser({ password: pw }).then(function (r) {
      if (r.error) { falla(msgError(r.error)); return; }
      recuperando = false; $('#sa-form').reset();
      return auth.getSession().then(function (s) { if (s.data && s.data.session) entrar(s.data.session.user); });
    });
    Promise.resolve(p).catch(function (x) { falla(msgError(x)); }).then(function () { ok.disabled = false; ok.textContent = etiqueta; });
  }

  function entrar(u) {
    if (!u) return;
    if (Suite.user && Suite.user.id === u.id) { Suite.user = u; pintarUsuario(); return; }
    if (recuperando) return;
    Suite.user = u; pintarUsuario(); ocultar();
    refrescarPermisos();
    if (bloqueada()) return;
    if (Suite.opts.onUser) Suite.opts.onUser(u, Suite.sb);
  }
  /* La sesión guardada puede traer permisos viejos (app_metadata). Se piden una vez al servidor para que, por ejemplo, el superadmin vea "Administrar" sin volver a iniciar sesión. */
  var permisosPedidos = false;
  function refrescarPermisos() {
    if (permisosPedidos || !Suite.sb) return; permisosPedidos = true;
    Suite.sb.auth.getUser().then(function (r) {
      var n = r && r.data && r.data.user; if (!n || !Suite.user || n.id !== Suite.user.id) return;
      if (JSON.stringify(n.app_metadata || {}) === JSON.stringify(Suite.user.app_metadata || {})) return;
      Suite.user = n; pintarUsuario();
      if (Suite.opts.onPermisos) Suite.opts.onPermisos(n);
    }).catch(function () {});
  }
  function salir() {
    if (!Suite.user) return;
    Suite.user = null; pintarUsuario();
    if (Suite.opts.onLogout) Suite.opts.onLogout();
    mostrar('login');
  }
  Suite.signOut = function () {
    if (!Suite.opts.gate) { if (Suite.opts.onSignOut) Suite.opts.onSignOut(); else if (Suite.sb) Suite.sb.auth.signOut({ scope: 'local' }).catch(function () {}); return; }
    var fin = function () { salir(); };
    if (!Suite.sb) { fin(); return; }
    Promise.resolve(Suite.sb.auth.signOut({ scope: 'local' })).catch(function () {}).then(fin);
  };

  Suite.init = function (opts) {
    opts = opts || {}; Suite.opts = opts;
    var arrancar = function () { cargarApps(iniciar); };
    var iniciar = function () {
      montarBarra(opts.app);
      if (!opts.gate) return;
      var cfg = window.SUITE_CFG || {};
      recuperando = /(^|[#&?])type=recovery/.test(location.hash + location.search);
      if (window.supabase && window.supabase.createClient && cfg.url && cfg.anon) {
        Suite.sb = window.supabase.createClient(cfg.url, cfg.anon, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      }
      montarAcceso();
      if (!Suite.sb) { mostrar('login'); falla(SIN_SERVICIO); return; }
      var hint = false; try { hint = !!localStorage.getItem('sb-' + new URL(cfg.url).hostname.split('.')[0] + '-auth-token'); } catch (e) {}
      if (!hint || recuperando) mostrar(recuperando ? 'nueva' : 'login');
      /* Dentro del callback no se llama a Supabase directamente: se difiere con setTimeout. */
      Suite.sb.auth.onAuthStateChange(function (ev, session) {
        if (ev === 'PASSWORD_RECOVERY') { recuperando = true; setTimeout(function () { mostrar('nueva'); }, 0); return; }
        if (ev === 'SIGNED_OUT') { setTimeout(salir, 0); return; }
        if (session) setTimeout(function () { entrar(session.user); }, 0);
        else if (ev === 'INITIAL_SESSION') setTimeout(function () { if (!Suite.user) mostrar(recuperando ? 'nueva' : 'login'); }, 0);
      });
    };
    if (document.body) arrancar(); else document.addEventListener('DOMContentLoaded', arrancar);
  };
})();
