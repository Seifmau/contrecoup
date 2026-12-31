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
const heavy={},data=(id,t)=>{const x=`<script type="text/plain" id="${id}">${safe(t)}</script>`;heavy[id]=[x,safe(t)];return x}
const main=safe(r.outputFiles[0].text),sha=t=>`'sha256-${crypto.createHash('sha256').update(t).digest('base64')}'`
const png=f=>`url(data:image/png;base64,${fs.readFileSync(`face/${f}.png`).toString('base64')})`
const csp=x=>`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${sha(x||main)} 'wasm-unsafe-eval' blob:; worker-src blob:${x?" 'self'":''}; style-src 'unsafe-inline'; img-src data:${x?" 'self'":''}; connect-src ${x?"'self' ":''}https://lichess.org https://api.chess.com https://api.github.com; ${x?"manifest-src 'self'; ":''}base-uri 'none'; form-action 'none'">\n<meta name="referrer" content="no-referrer">`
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
// Version à héberger : la même app, avec l'installation sur l'écran d'accueil et l'usage hors connexion.
// La page reste sous 1 Mo : au-delà, un iPhone ne la lit pas jusqu'au bout quand il cherche le nom et le logo. Les données et le moteur sont à côté.
import{execSync}from'child_process'
fs.mkdirSync('docs',{recursive:true})
if(!fs.existsSync('docs/apple-touch-icon.png'))execSync('python3 logo/icones.py')
const U='https://seifmau.github.io/contrecoup/',h8=t=>crypto.createHash('sha1').update(t).digest('hex').slice(0,8)
const wasm=heavy['sf-wasm'][1],donnees=JSON.stringify(Object.fromEntries(Object.entries(heavy).filter(([k])=>!['sf-wasm','pz-bank'].includes(k)).map(([k,[,t]])=>[k,t])))
const D='donnees.json?v='+h8(donnees),M='moteur.txt?v='+h8(wasm)
// L'app démarre quand ses données sont là. Rien d'autre que ce script ne peut s'exécuter (voir la CSP).
const boot=`(()=>{const app=()=>{${main}
};const go=()=>fetch('${D}').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{for(const k in j){const s=document.createElement('script');s.type='text/plain';s.id=k;s.textContent=j[k];document.head.append(s)}return 1},()=>{const f=/^fr/i.test(navigator.language),p=document.createElement('p'),b=document.createElement('button');p.textContent=f?'Contrecoup n’a pas pu se charger. Vérifie ta connexion. Tes parties sont toujours là.':'Contrecoup could not load. Check your connection. Your games are still here.';b.textContent=f?'Réessayer':'Try again';b.className='main';b.onclick=()=>location.reload();document.querySelector('.boot').append(p,b)}).then(x=>x&&app());go()
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{})})()`
const icons=`<link rel="apple-touch-icon" sizes="180x180" href="${U}apple-touch-icon.png"><link rel="apple-touch-icon-precomposed" sizes="180x180" href="${U}apple-touch-icon-precomposed.png"><link rel="icon" type="image/png" sizes="192x192" href="${U}icon-192.png"><link rel="manifest" href="manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="Contrecoup"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">`
let site=html;const swap=(a,b)=>{if(site.split(a).length!==2)throw'site : '+a.slice(0,80);site=site.split(a).join(b)}
for(const k in heavy)swap(heavy[k][0],'')
swap(`<script>${main}</script>`,`<script>${boot}</script>`);swap(csp(''),csp(boot))
swap('<meta charset="utf-8">','<meta charset="utf-8">'+icons)
swap(/<link rel="icon" href="data:[^>]+>\n/.exec(site)[0],'')
swap('<div id="app"></div>','<div id="app"><div class="boot"><span class="mark"></span><b>Contrecoup</b></div></div>')
swap('<title>Contrecoup</title>','<title>Contrecoup : analyse d’échecs gratuite en français</title>')
swap('\n<style>',`
<meta name="description" content="Analyse gratuite de tes parties d’échecs Lichess et chess.com, en français : une coach t’explique pourquoi chaque coup est bon ou mauvais. Sans compte, sans pub."><link rel="canonical" href="${U}"><meta property="og:type" content="website"><meta property="og:locale" content="fr_FR"><meta property="og:url" content="${U}"><meta property="og:title" content="Contrecoup, ta coach d’échecs en français"><meta property="og:description" content="Récupère tes parties Lichess ou chess.com et comprends chaque erreur. Gratuit, sans compte."><meta property="og:image" content="${U}apercu.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#211B2B"><meta name="moteur" content="${M}"><meta name="version" content="@@">
<style>`)
const man=JSON.stringify({name:'Contrecoup',short_name:'Contrecoup',lang:'fr',start_url:'./',scope:'./',display:'standalone',background_color:'#211B2B',theme_color:'#211B2B',icons:[...[192,512].map(n=>({src:`icon-${n}.png`,sizes:`${n}x${n}`,type:'image/png',purpose:'any'})),{src:'icon-masque-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]})
const swSrc=fs.readFileSync('src/sw.txt','utf8'),ver=crypto.createHash('sha1').update(site+man+swSrc).digest('hex').slice(0,10)
swap('content="@@"',`content="${ver}"`);const size=Buffer.byteLength(site);if(size>9e5)throw'La page du site dépasse 0,9 Mo ('+size+')'
fs.writeFileSync('docs/index.html',site);fs.writeFileSync('docs/donnees.json',donnees);fs.writeFileSync('docs/moteur.txt',wasm);fs.copyFileSync('data/puzzles.bin','docs/puzzles-1.bin');fs.copyFileSync('docs/apple-touch-icon.png','docs/apple-touch-icon-precomposed.png')
fs.writeFileSync('docs/manifest.webmanifest',man)
fs.writeFileSync('docs/sw.js',swSrc.replace('@V',ver).replace('@D',D).replace('@M',M))
console.log('site : page '+(size/1e6).toFixed(2)+' Mo, version '+ver)
