import crypto from 'crypto';import fs from 'fs';import{build}from'esbuild'
const cache='data/book.json' // positions et noms tirés de lichess-org/chess-openings (CC0)
const r=await build({entryPoints:['src/app.js'],bundle:true,minify:true,write:false,format:'iife',target:'safari15',charset:'utf8'})
const css0=fs.readFileSync('node_modules/chessground/assets/chessground.cburnett.css','utf8')
const L={pawn:'p',knight:'n',bishop:'b',rook:'r',queen:'q',king:'k'}
const pcs=[...css0.matchAll(/piece\.(\w+)\.(\w+)\s*\{\s*background-image:\s*(url\('[^']+'\))/g)].map(m=>`.pc.${m[2][0]}${L[m[1]]}{background-image:${m[3]}}`)
if(pcs.length!==12)throw 'pieces '+pcs.length
const B='node_modules/stockfish/bin/stockfish-19-lite-single',safe=s=>s.replace(/<\/script/gi,'<\\/script')
const data=(id,t)=>`<script type="text/plain" id="${id}">${safe(t)}</script>`
const main=safe(r.outputFiles[0].text),sha=t=>`'sha256-${crypto.createHash('sha256').update(t).digest('base64')}'`
const png=f=>`url(data:image/png;base64,${fs.readFileSync(`face/${f}.png`).toString('base64')})`
const csp=x=>`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${sha(main)}${x} 'wasm-unsafe-eval' blob:; worker-src blob:${x?" 'self'":''}; style-src 'unsafe-inline'; img-src data:${x?" 'self'":''}; connect-src https://lichess.org https://api.chess.com; ${x?"manifest-src 'self'; ":''}base-uri 'none'; form-action 'none'">\n<meta name="referrer" content="no-referrer">`
const html=`<!DOCTYPE html>
<!-- Contrecoup. Moteur : Stockfish 19 (stockfish.js, GPLv3). Pièces : Colin M.L. Burnett (GPLv2+). Règles : chess.js (BSD). Ouvertures : lichess-org/chess-openings (CC0). -->
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${csp('')}
<title>Contrecoup</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(fs.readFileSync('logo/tight.svg','utf8'))}">
<style>:root{--mona:${png('coachs')};--pieces:${png('pieces')};--tp:${png('tampons')};--ic:${png('fins')}}:root[data-theme=clair]{--pieces:${png('pieces-clair')}}${fs.readFileSync('src/style.css','utf8')}${pcs.join('')}.mark{width:32px;height:32px;background:url("data:image/svg+xml,${encodeURIComponent(fs.readFileSync('logo/tight.svg','utf8'))}") center/contain}</style></head><body><div id="app"></div>
${data('sf-js',fs.readFileSync(B+'.js','utf8'))}${data('sf-wasm',fs.readFileSync(B+'.wasm').toString('base64'))}${data('courses',fs.readFileSync('src/courses.txt','utf8'))}${data('rep',fs.readFileSync('src/repertoire.txt','utf8'))}${data('repx',fs.readFileSync('data/repx.json','utf8'))}${data('book',fs.readFileSync(cache,'utf8'))}
<script>${main}</script></body></html>`
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/Contrecoup.html',html);console.log((html.length/1e6).toFixed(2)+' Mo')
// Version à héberger : même page, plus l'installation sur l'écran d'accueil et l'usage hors connexion
import{execSync}from'child_process'
fs.mkdirSync('docs',{recursive:true})
if(!fs.existsSync('docs/icon-512.png'))execSync(`python3 -c "
from PIL import Image
i=Image.open('logo/Contrecoup-logo.png').convert('RGBA')
for n in(192,512):i.resize((n,n),Image.LANCZOS).save(f'docs/icon-{n}.png')
b=Image.new('RGB',(180,180),'#211B2B');j=i.resize((180,180),Image.LANCZOS);b.paste(j,(0,0),j);b.save('docs/apple-touch-icon.png')"`)
const swReg="if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})"
const site=html.replace(csp(''),csp(' '+sha(swReg))).replace('<style>','<meta name="description" content="Analyse gratuite de tes parties d’échecs Lichess et chess.com, en français : une coach t’explique pourquoi chaque coup est bon ou mauvais. Sans compte, sans pub."><link rel="canonical" href="https://seifmau.github.io/contrecoup/"><meta property="og:type" content="website"><meta property="og:locale" content="fr_FR"><meta property="og:url" content="https://seifmau.github.io/contrecoup/"><meta property="og:title" content="Contrecoup, ta coach d’échecs en français"><meta property="og:description" content="Récupère tes parties Lichess ou chess.com et comprends chaque erreur. Gratuit, sans compte."><meta property="og:image" content="https://seifmau.github.io/contrecoup/apercu.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#211B2B"><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png">\n<style>').replace('<title>Contrecoup</title>','<title>Contrecoup : analyse d’échecs gratuite en français</title>').replace('</body></html>','<script>'+swReg+'</script></body></html>')
if(!site.includes('sw.js')||!site.includes('manifest.webmanifest'))throw 'site'
const ver=crypto.createHash('sha1').update(site).digest('hex').slice(0,10)
fs.writeFileSync('docs/index.html',site)
fs.writeFileSync('docs/manifest.webmanifest',JSON.stringify({name:'Contrecoup',short_name:'Contrecoup',lang:'fr',start_url:'./',scope:'./',display:'standalone',background_color:'#211B2B',theme_color:'#211B2B',icons:[192,512].map(n=>({src:`icon-${n}.png`,sizes:`${n}x${n}`,type:'image/png'}))}))
fs.writeFileSync('docs/sw.js',`const C='contrecoup-${ver}',F=['./','manifest.webmanifest','icon-192.png','icon-512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('contrecoup-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))})
`)
