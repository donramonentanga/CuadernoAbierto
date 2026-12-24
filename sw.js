/* Mi Cuaderno Abierto · trabajador de servicio: guarda la aplicación para abrirla sin internet.
   Solo guarda archivos propios del sitio. Nunca guarda datos de Supabase ni de otros sitios. */
const V='cuaderno-v6';
const BASE=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-180.png','./icons/logo.svg','./icons/favicon.svg',
  './vendor/supabase-2.119.2.js','./vendor/jspdf-2.5.1.umd.min.js','./vendor/jspdf-autotable-3.8.2.min.js','./vendor/fflate-0.8.2.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  const pagina=r.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('/index.html');
  if(pagina){ // primero la red (para recibir actualizaciones); si no hay conexión, la copia guardada
    e.respondWith((async()=>{try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),6000);const res=await fetch(r.url,{signal:ctl.signal,cache:'no-cache',credentials:'same-origin'});clearTimeout(t);
      if(res.ok){const c=await caches.open(V);c.put('./index.html',res.clone())}return res}
      catch(_){return (await caches.match('./index.html'))||Response.error()}})());return}
  // librerías e íconos: primero la copia guardada
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok&&/\/(vendor|icons)\//.test(u.pathname)){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res})))});
