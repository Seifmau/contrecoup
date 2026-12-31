/* Contrecoup hors connexion, et toujours à jour : chaque ouverture demande d'abord la page en ligne ; sans réseau, ou s'il traîne, la dernière version gardée s'affiche. */
const V='d4d7811e37',C='contrecoup-'+V,F=['./','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','donnees.json?v=cb68a1a8','moteur.txt?v=5a5a269b'],ROOT=new URL('./',location.href).pathname
const online=f=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok||r.redirected)throw new Error(f+' '+r.status);return r})
/* Un fichier numéroté (?v=…) ne change jamais : s'il est déjà là, il n'est pas retéléchargé. */
const get=async f=>f.includes('?v=')&&await caches.match(f)||online(f)
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(C)
  await Promise.all(F.map(async f=>{const r=await get(f);if(f==='./'&&!(await r.clone().text()).includes('name="version" content="'+V+'"'))throw new Error('page et version différentes');await c.put(f,r)}))
  try{const p=await caches.open('puzzles-1');if(!await p.match('puzzles-1.bin'))await p.add('puzzles-1.bin')}catch{}
  await self.skipWaiting()})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('contrecoup-')&&k!==C)await caches.delete(k)
  await self.clients.claim();for(const c of await self.clients.matchAll())c.postMessage({maj:V})})()))
/* La page n'est retéléchargée que si elle a changé (304 sinon) */
async function fresh(c,old){const t=old?.headers.get('etag'),r=await fetch('./',{cache:'no-store',headers:t?{'If-None-Match':t}:{}});if(r.status===304&&old)return old
  if(!r.ok||r.redirected)throw new Error('page '+r.status);await c.put('./',r.clone());return r}
async function page(e){const c=await caches.open(C),old=await c.match('./'),net=fresh(c,old)
  e.waitUntil(net.catch(()=>{}));if(!old)return net
  return Promise.race([net.catch(()=>old),new Promise(ok=>setTimeout(ok,3000,old))])}
async function file(q){const r=await caches.match(q);if(r)return r
  try{const n=await fetch(q);if(n.ok&&q.url.includes('?v=')){const c=await caches.open(C);await c.put(q,n.clone())}return n}
  catch(e){const r=await caches.match(q,{ignoreSearch:true});if(r)return r;throw e}}
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET'||u.origin!==location.origin)return
  if(q.mode==='navigate')return(u.pathname===ROOT||u.pathname===ROOT+'index.html')&&e.respondWith(page(e))
  e.respondWith(file(q))})
