/* Service worker del Mapa de Counters: permite instalarlo como app y abrirlo sin conexión. */
var PRE='counters-', V=PRE+'v2';
var FUENTES='https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@1,600;1,700;1,800&family=Barlow:wght@400;500;600&display=swap';
var SHELL=['mapa-counters.html','counters.webmanifest','counters-heroes.js','counters-192.png','counters-512.png','/pwa.js','https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(V).then(function(c){
    var fuentes=fetch(FUENTES).then(function(r){
      var copia=r.clone();
      return r.text().then(function(css){
        return c.put(FUENTES,copia).then(function(){return c.addAll(css.match(/https:\/\/fonts\.gstatic\.com[^)]+/g)||[])});
      });
    }).catch(function(){});
    var piezas=SHELL.map(function(u){var p=c.add(u); return u.indexOf('https:')===0?p.catch(function(){}):p});
    return Promise.all(piezas.concat(fuentes));
  }).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(k){
    return Promise.all(k.filter(function(n){return n.indexOf(PRE)===0&&n!==V}).map(function(n){return caches.delete(n)}));
  }).then(function(){return self.clients.claim()}));
});
/* Red primero, para ver siempre la versión más nueva; sin conexión responde con lo guardado. */
self.addEventListener('fetch',function(e){
  var r=e.request; if(r.method!=='GET') return;
  e.respondWith(fetch(r).then(function(res){
    if(res&&(res.ok||res.type==='opaque')){var cp=res.clone(); e.waitUntil(caches.open(V).then(function(c){return c.put(r,cp)}))}
    return res;
  }).catch(function(){
    return caches.match(r,{ignoreSearch:r.mode==='navigate'}).then(function(m){return m||Response.error()});
  }));
});
