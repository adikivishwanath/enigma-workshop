/* Offline copy. Own files: newest from the network, saved copy when offline. Fixed-version libraries and fonts: saved copy first. */
const V='enigma-78966b47bd',CORE=["./", "style.css", "app.js", "lesson.js", "weight.js", "cipher.js", "machine.js", "model.json", "tex/ao.jpg", "tex/braid.jpg", "tex/crackle_n.jpg", "tex/oak.jpg", "tex/oak_n.jpg", "tex/poster.jpg", "install.js", "manifest.webmanifest", "icons/icon-192.png", "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js", "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js"];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('enigma-')&&n!==V).map(n=>caches.delete(n)))).then(()=>clients.claim())));
const keep=(q,r)=>{if(r.ok){const c=r.clone();caches.open(V).then(s=>s.put(q,c))}return r};
addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  if(u.origin===location.origin)e.respondWith(fetch(q).then(r=>keep(q,r)).catch(()=>caches.match(q,{ignoreSearch:true}).then(r=>r||caches.match('./'))));
  else if(/^(cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com)$/.test(u.hostname))e.respondWith(caches.match(q).then(r=>r||fetch(q).then(r=>keep(q,r))))});
