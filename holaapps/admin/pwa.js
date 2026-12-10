/* Administración · instalación como app (PWA). Se carga en la landing y en la app.
   AdminPWA.estado() devuelve 'instalada', 'lista' (el navegador permite instalar con un clic) o 'manual' (hay que seguir pasos).
   AdminPWA.instalar() abre el aviso del navegador o, si no existe, las instrucciones del dispositivo. */
(function () {
  'use strict';
  var base = (document.currentScript && document.currentScript.src || '').replace(/pwa\.js.*$/, '');
  var diferido = null, avisar = [];
  var standalone = function () { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; };
  var esIOS = function () { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); };
  var cambio = function () { avisar.forEach(function (f) { try { f(); } catch (e) {} }); };

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); diferido = e; cambio(); });
  window.addEventListener('appinstalled', function () { diferido = null; cambio(); });

  if ('serviceWorker' in navigator && base && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register(base + 'sw.js').catch(function () {}); });
  }

  function pasos() {
    var ua = navigator.userAgent;
    if (esIOS()) return 'En iPhone o iPad abre esta página en Safari, toca el botón Compartir y elige «Agregar a inicio».';
    if (/firefox/i.test(ua) && !/android/i.test(ua)) return 'Firefox de escritorio no permite instalar esta app. Ábrela en Chrome o Edge para instalarla.';
    if (/android/i.test(ua)) return 'En el menú del navegador (los tres puntos) elige «Instalar app» o «Agregar a la pantalla de inicio».';
    return 'Busca el ícono de instalar al final de la barra de direcciones, o en el menú del navegador elige «Instalar Administración».';
  }

  window.AdminPWA = {
    estado: function () { return standalone() ? 'instalada' : diferido ? 'lista' : 'manual'; },
    pasos: pasos,
    alCambiar: function (f) { avisar.push(f); },
    instalar: function () {
      if (standalone()) return Promise.resolve('instalada');
      if (!diferido) return Promise.resolve('manual');
      var d = diferido; diferido = null; cambio();
      d.prompt();
      return d.userChoice.then(function (r) { return r.outcome; }).catch(function () { return 'manual'; });
    }
  };
})();
