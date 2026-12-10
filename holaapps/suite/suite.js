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
        APPS.push({ id: a.id, nombre: a.nombre, color: a.color || '#3D3A86', ruta: a.ruta });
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
    var actual = APPS.filter(function (a) { return a.id === app; })[0] || (app === 'perfil' ? { nombre: 'Mi perfil' } : null);
    var bar = document.createElement('div');
    bar.className = 'suite-bar';
    bar.setAttribute('role', 'navigation');
    bar.setAttribute('aria-label', 'Herramientas de Hola Apps');
    bar.innerHTML =
      '<button class="suite-btn" type="button" id="suite-abrir" aria-haspopup="true" aria-expanded="false" aria-controls="suite-pop" aria-label="Herramientas">' +
        svg('<circle cx="5" cy="5" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="19" cy="5" r="1.6"/><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/><circle cx="5" cy="19" r="1.6"/><circle cx="12" cy="19" r="1.6"/><circle cx="19" cy="19" r="1.6"/>', ' fill="currentColor" stroke="none"') +
      '</button>' +
      '<span class="suite-marca">Hola Apps</span>' + (actual ? '<span class="suite-actual">· ' + actual.nombre + '</span>' : '') +
      '<span class="suite-sp"></span>' +
      '<a class="suite-btn suite-sky" href="/skyport/" title="Ir a Sky Port"><span class="suite-sky-dot" aria-hidden="true"></span>Sky Port</a>' +
      '<span class="suite-user" id="suite-user" hidden>' +
        '<button class="suite-av-btn" type="button" id="suite-av-btn" aria-haspopup="true" aria-expanded="false" aria-controls="suite-um" aria-label="Menú de usuario"><span class="suite-av" id="suite-av-mini"></span><span class="suite-mail" id="suite-mail"></span></button>' +
      '</span>' +
      '<div class="suite-um" id="suite-um" role="menu" hidden>' +
        '<div class="suite-um-quien"><span class="suite-av suite-av-grande" id="suite-av-grande" aria-hidden="true"></span><div class="suite-um-txt"><strong id="suite-um-nombre"></strong><small id="suite-um-correo"></small></div></div>' +
        '<a class="suite-um-op" role="menuitem" id="suite-perfil" href="' + rutaPerfil('') + '">Mi perfil</a>' +
        '<a class="suite-um-op" role="menuitem" id="suite-admin" href="/holaapps/admin/" hidden>Administrar</a>' +
        '<div class="suite-um-sep" role="separator"></div>' +
        '<button type="button" class="suite-um-op suite-um-salir" role="menuitem" id="suite-salir">Cerrar sesión</button>' +
      '</div>' +
      '<div class="suite-pop" id="suite-pop" role="menu" hidden></div>';
    document.body.insertBefore(bar, document.body.firstChild);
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
  function pintarAvatar(el, u) {
    if (!el) return;
    var url = avatarDe(u), ini = nombreDe(u).trim().charAt(0).toUpperCase() || 'U';
    el.textContent = '';
    if (url) { var img = document.createElement('img'); img.src = url; img.alt = ''; img.onerror = function () { el.textContent = ini; }; el.appendChild(img); }
    else el.textContent = ini;
  }
  function pintarUsuario() {
    var u = Suite.user, box = $('#suite-user');
    pintarBloqueo();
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
  var opsMenu = function () { return [].slice.call(document.querySelectorAll('#suite-um .suite-um-op')).filter(function (b) { return !b.hidden; }); };
  function abrirMenu(foco) { var m = $('#suite-um'); if (!m) return; m.hidden = false; $('#suite-av-btn').setAttribute('aria-expanded', 'true'); msg(''); if (foco) { var o = opsMenu()[0]; if (o) o.focus(); } }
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
    else if (m === 'registro') p = auth.signUp({ email: mail, password: pw, options: { data: { nombre: $('#sa-nombre').value.trim() }, emailRedirectTo: base } }).then(function (r) {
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
