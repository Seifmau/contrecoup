const C='contrecoup-75fb7ebfa1',F=['./','manifest.webmanifest','icon-192.png','icon-512.png','icone-iphone-180.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>caches.open('puzzles-1').then(c=>c.match('puzzles-1.bin').then(r=>r||c.add('puzzles-1.bin'))).catch(()=>{})).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('contrecoup-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))})
