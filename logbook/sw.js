// Keeps Logbook working with no signal: every file is stored on the phone,
// served from there first, and refreshed in the background when online.
const V='logbook-f97b6a19b6';
const FILES=["./", "app.js", "bodymap.js", "data.js", "extras.js", "fonts.css", "fonts/LICENSE-Inter.txt", "fonts/LICENSE-RussoOne.txt", "fonts/inter-latin-400-normal.woff2", "fonts/inter-latin-500-normal.woff2", "fonts/inter-latin-600-normal.woff2", "fonts/inter-latin-700-normal.woff2", "fonts/russo-one-latin-400-normal.woff2", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest", "solo.js", "style.css"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('logbook-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url),base=new URL('./',self.location);
  if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return;
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'?await c.match('./'):null);
    const net=fetch(r).then(res=>{if(res&&res.ok&&res.type==='basic')c.put(r,res.clone());return res}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit}const res=await net;return res||Response.error()}))});
