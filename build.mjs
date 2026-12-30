import crypto from 'crypto';import fs from 'fs';import{build}from'esbuild'
import{scan,rewrite}from'./i18n/scan.mjs'
const cache='data/book.json' // positions et noms tirés de lichess-org/chess-openings (CC0)
// Traduction : chaque phrase connue devient $t(…) ; une phrase française oubliée arrête la compilation
const EN=JSON.parse(fs.readFileSync('i18n/en.json','utf8')),used={'':new Set,explain:new Set},lost=[]
const SAME=/^(×$|abandonné$|\{0\}: \{1\} contre|\[Event|Mona|Marcel|Zoé|Naïm|Enzo|Tous$|Français|la |le |l’|une $|un $|zéro|[st](a|on) $|Tu$|Il$|les (Blancs|Noirs)|menaçait|créait|attaquait|clouait|( : )?(derrière|devant)|Autre|Rapide|Classique|Corr|Système)/
const i18n={name:'i18n',setup(b){b.onResolve({filter:/^i18n-en$/},()=>({path:'en',namespace:'i18n'}));b.onLoad({filter:/.*/,namespace:'i18n'},()=>({contents:JSON.stringify(EN),loader:'json'}))
  b.onLoad({filter:/\/src\/\w+\.js$/},a=>{const f=a.path.split('/').pop(),src=fs.readFileSync(a.path,'utf8');if(f==='i18n.js')return{contents:src,loader:'js'}
    const sec=f==='explain.js'?'explain':'',has=k=>{const s=sec&&k in EN[sec]?sec:k in EN['']?'':null;if(s!=null)used[s].add(k);return s!=null}
    if(f!=='tree.js')for(const{key}of scan(src))if(!has(key)&&/[À-ÿ’]| (de|et|la|le|les|des|est|pas|sur|ton|tes|avec|contre) /.test(key)&&!SAME.test(key)&&!SAME.test(key.trim()))lost.push(f+' : '+key)
    const t=rewrite(src,has,sec);return{contents:(t!==src?"import{$t,$f}from'./i18n.js'\n":'')+t,loader:'js',resolveDir:'src'}})}}
const r=await build({plugins:[i18n],entryPoints:['src/app.js'],loader:{'.txt':'text'},bundle:true,minify:true,write:false,format:'iife',target:'safari15',charset:'utf8'})
if(lost.length){console.error('Phrases sans traduction :\n'+lost.join('\n'));process.exit(1)}
const css0=fs.readFileSync('node_modules/chessground/assets/chessground.cburnett.css','utf8')
const L={pawn:'p',knight:'n',bishop:'b',rook:'r',queen:'q',king:'k'}
const pcs=[...css0.matchAll(/piece\.(\w+)\.(\w+)\s*\{\s*background-image:\s*(url\('[^']+'\))/g)].map(m=>`.pc.${m[2][0]}${L[m[1]]}{background-image:${m[3]}}`)
if(pcs.length!==12)throw 'pieces '+pcs.length
const B='node_modules/stockfish/bin/stockfish-19-lite-single',safe=s=>s.replace(/<\/script/gi,'<\\/script')
const data=(id,t)=>`<script type="text/plain" id="${id}">${safe(t)}</script>`
const main=safe(r.outputFiles[0].text),sha=t=>`'sha256-${crypto.createHash('sha256').update(t).digest('base64')}'`
const png=f=>`url(data:image/png;base64,${fs.readFileSync(`face/${f}.png`).toString('base64')})`
const csp=x=>`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${sha(main)}${x} 'wasm-unsafe-eval' blob:; worker-src blob:${x?" 'self'":''}; style-src 'unsafe-inline'; img-src data:${x?" 'self'":''}; connect-src ${x?"'self' ":''}https://lichess.org https://api.chess.com https://api.github.com; ${x?"manifest-src 'self'; ":''}base-uri 'none'; form-action 'none'">\n<meta name="referrer" content="no-referrer">`
const PZ=data('pz-bank',fs.readFileSync('data/puzzles.bin').toString('base64')) // dans le fichier autonome ; le site charge puzzles-1.bin à part
const html=`<!DOCTYPE html>
<!-- Contrecoup. Moteur : Stockfish 19 (stockfish.js, GPLv3). Pièces : Colin M.L. Burnett (GPLv2+). Règles : chess.js (BSD). Ouvertures et puzzles : Lichess (CC0). -->
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${csp('')}
<title>Contrecoup</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(fs.readFileSync('logo/tight.svg','utf8'))}">
<style>:root{--mona:${png('coachs')};--pieces:${png('pieces')};--tp:${png('tampons')};--ic:${png('fins')}}:root[data-theme=clair]{--pieces:${png('pieces-clair')}}${fs.readFileSync('src/style.css','utf8')}${pcs.join('')}.mark{width:32px;height:32px;background:url("data:image/svg+xml,${encodeURIComponent(fs.readFileSync('logo/tight.svg','utf8'))}") center/contain}</style></head><body><div id="app"></div>
${data('sf-js',fs.readFileSync(B+'.js','utf8'))}${data('sf-wasm',fs.readFileSync(B+'.wasm').toString('base64'))}${data('courses',fs.readFileSync('src/courses.txt','utf8'))}${data('rep',fs.readFileSync('src/repertoire.txt','utf8'))}${data('cours',fs.readFileSync('src/cours.txt','utf8'))}${data('cours-en',fs.readFileSync('i18n/cours.en.txt','utf8'))}${data('courses-en',fs.readFileSync('i18n/courses.en.txt','utf8'))}${data('rep-en',fs.readFileSync('i18n/repertoire.en.txt','utf8'))}${data('repx',fs.readFileSync('data/repx.json','utf8'))}${PZ}${data('book',fs.readFileSync(cache,'utf8'))}
<script>${main}</script></body></html>`
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/Contrecoup.html',html);console.log((html.length/1e6).toFixed(2)+' Mo')
// Version à héberger : même page, plus l'installation sur l'écran d'accueil et l'usage hors connexion
import{execSync}from'child_process'
fs.mkdirSync('docs',{recursive:true})
if(!fs.existsSync('docs/icone-iphone-180.png'))execSync('python3 logo/icones.py')
const swReg="if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})"
const U='https://seifmau.github.io/contrecoup/',icons=`<link rel="apple-touch-icon" sizes="180x180" href="${U}icone-iphone-180.png"><link rel="apple-touch-icon" sizes="167x167" href="${U}icone-iphone-167.png"><link rel="apple-touch-icon" sizes="152x152" href="${U}icone-iphone-152.png"><link rel="icon" type="image/png" sizes="192x192" href="icon-192.png"><link rel="manifest" href="manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="Contrecoup"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">\n`
const site=html.replace(PZ,'').replace(csp(''),csp(' '+sha(swReg))).replace('<title>',icons+'<title>').replace('<style>','<meta name="description" content="Analyse gratuite de tes parties d’échecs Lichess et chess.com, en français : une coach t’explique pourquoi chaque coup est bon ou mauvais. Sans compte, sans pub."><link rel="canonical" href="https://seifmau.github.io/contrecoup/"><meta property="og:type" content="website"><meta property="og:locale" content="fr_FR"><meta property="og:url" content="https://seifmau.github.io/contrecoup/"><meta property="og:title" content="Contrecoup, ta coach d’échecs en français"><meta property="og:description" content="Récupère tes parties Lichess ou chess.com et comprends chaque erreur. Gratuit, sans compte."><meta property="og:image" content="https://seifmau.github.io/contrecoup/apercu.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#211B2B">\n<style>').replace('<title>Contrecoup</title>','<title>Contrecoup : analyse d’échecs gratuite en français</title>').replace('</body></html>','<script>'+swReg+'</script></body></html>')
if(!site.includes('sw.js')||!site.includes('manifest.webmanifest'))throw 'site'
const ver=crypto.createHash('sha1').update(site).digest('hex').slice(0,10)
fs.writeFileSync('docs/index.html',site);fs.copyFileSync('data/puzzles.bin','docs/puzzles-1.bin')
fs.writeFileSync('docs/manifest.webmanifest',JSON.stringify({name:'Contrecoup',short_name:'Contrecoup',lang:'fr',start_url:'./',scope:'./',display:'standalone',background_color:'#211B2B',theme_color:'#211B2B',icons:[...[192,512].map(n=>({src:`icon-${n}.png`,sizes:`${n}x${n}`,type:'image/png',purpose:'any'})),{src:'icon-masque-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]}))
fs.writeFileSync('docs/sw.js',`const C='contrecoup-${ver}',F=['./','manifest.webmanifest','icon-192.png','icon-512.png','icone-iphone-180.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>caches.open('puzzles-1').then(c=>c.match('puzzles-1.bin').then(r=>r||c.add('puzzles-1.bin'))).catch(()=>{})).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('contrecoup-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))})
`)
