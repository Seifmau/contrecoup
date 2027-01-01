/* La même progression sur tous tes appareils.
   Tes données sont compressées puis chiffrées ici (AES-GCM, clé de 256 bits tirée au hasard), et rangées dans deux « gists » privés de TON compte GitHub.
   La clé de chiffrement ne quitte jamais tes appareils : GitHub ne garde que du texte illisible.
   Chaque appareil relit la copie en ligne, y ajoute ce qu'il a en plus, et ne remplace jamais ce qu'il n'a pas d'abord repris. */
import{h,toast}from'./ui.js'
import{histOut,histIn,setKey,getKey,prefs,keepPrefs,prefsOut,prefsIn,partOut,partIn,settle,render,route,go,DB}from'./app.js'
import{PZ}from'./puzzles.js'
import{CZ}from'./cases.js'
import{CO}from'./cours.js'
import{REP}from'./rep.js'
import{OP}from'./openings.js'
import{LB}from'./libre.js'
import{js}from'./merge.js'
const GH='https://api.github.com/gists',NEW='https://github.com/settings/personal-access-tokens/new?name=Contrecoup&description=Synchronisation%20de%20Contrecoup&gists=write&expires_in=366',DESC='Contrecoup sync'
/* Les parties sont réparties en 64 petits fichiers : en ajouter une ne renvoie que le sien, même après des milliers de parties. */
const N=64,pad=n=>String(n).padStart(2,'0');export const bucket=id=>{let x=7;for(const c of String(id))x=(x*31+c.charCodeAt(0))>>>0;return'parties-'+pad(x%N)}
const A={reglages:{out:()=>prefsOut(),in:(x,first)=>prefsIn(x,first)},jours:{out:()=>histOut(),in:x=>histIn(x)},...Object.fromEntries(Object.entries({puzzles:PZ,cases:CZ,cours:CO,ouvertures:REP,etudes:OP,libre:LB}).map(([n,o])=>[n,{out:()=>o.out(),in:async x=>{o.join(x);await o.put()}}]))}
const B=Object.fromEntries(Array.from({length:N},(_,i)=>['parties-'+pad(i),{out:()=>partOut('parties-'+pad(i)),in:x=>partIn(x)}]))
const DOC={puzzles:'puzzles',cases:'cases',cours:'cours',rep:'ouvertures',all:'etudes',libre:'libre'}

/* ---------- Chiffrement ---------- */
const te=new TextEncoder,td=new TextDecoder,pack=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const url=s=>s.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),unurl=s=>un(s.replace(/-/g,'+').replace(/_/g,'/'))
const pipe=async(u,T)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer())
const hash=async t=>pack(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(t)))).slice(0,22)
const lock=k=>crypto.subtle.importKey('raw',unurl(k),'AES-GCM',false,['encrypt','decrypt'])
async function seal(name,text){const iv=crypto.getRandomValues(new Uint8Array(12)),z=await pipe(te.encode(text),new CompressionStream('gzip')),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:te.encode(name)},K,z)),o=new Uint8Array(12+c.length);o.set(iv);o.set(c,12);return'c1.'+pack(o)}
async function unseal(name,s){if(!/^c\d\./.test(s))throw fail('lire');if(!s.startsWith('c1.'))throw fail('version');const u=un(s.slice(3).trim());let z;try{z=await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12),additionalData:te.encode(name)},K,u.subarray(12))}catch{throw fail('lire')}return td.decode(await pipe(new Uint8Array(z),new DecompressionStream('gzip')))}

/* ---------- GitHub ---------- */
const SAY={cle:'Ta clé GitHub n’est plus valable : elle a expiré, ou tu l’as supprimée. Crée-en une nouvelle et colle-la ici.',droit:'Cette clé n’a pas le droit d’écrire des gists. Recrée-la avec le bouton « Créer ma clé », sans changer les cases déjà cochées.',
  parti:'La copie en ligne n’existe plus. Délie cet appareil, puis recommence : rien n’est perdu ici.',reseau:'GitHub ne répond pas. La synchronisation reprendra toute seule.',attente:'GitHub demande d’attendre un peu. La synchronisation reprendra toute seule.',
  lire:'La copie en ligne ne s’ouvre pas avec ce code. Copie-le à nouveau depuis ton autre appareil.',version:'Ton autre appareil a une version plus récente de Contrecoup. Mets celle-ci à jour, puis réessaie.',autre:'La synchronisation s’est arrêtée sur une erreur. Recharge la page, puis réessaie.',place:'Cet appareil n’a pas pu enregistrer ce qu’il a reçu. Libère de la place, puis réessaie.'}
const fail=k=>Object.assign(new Error(SAY[k]),{k})
async function api(path,o={},etag,tok=S?.t){let r
  try{r=await fetch(GH+path,{...o,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+tok,...(etag?{'If-None-Match':etag}:{}),...(o.body?{'Content-Type':'application/json'}:{})}})}catch{throw fail('reseau')}
  if(r.status===304)return null;if(r.ok)return r
  if(r.status===401)throw fail('cle');if(r.status===429||r.status===403&&(r.headers.get('x-ratelimit-remaining')==='0'||r.headers.get('retry-after')))throw fail('attente')
  if(r.status===403||r.status===404&&o.method)throw fail('droit');if(r.status===404)throw fail('parti');throw fail('reseau')}

/* ---------- Synchronisation ----------
   S = {a, b : les deux gists, k clé de chiffrement, t clé GitHub, e versions lues, c et p empreintes de chaque fichier en ligne (chiffré, en clair), at dernière réussite} */
let S=null,K=null,job=null,tm=0,sent=0,rest=15e3,st={},code=false
const L={},T={},dirty=new Set,M=new Set // empreinte et texte locaux ; à recalculer ; déjà repris pendant cette séance
export const linked=()=>!!S
const look=async(P,n)=>{dirty.delete(n);const t=P[n].out()??(B[n]&&S.p[n]?[]:null);T[n]=t==null?null:js(t);L[n]=T[n]==null?null:await hash(T[n])}
// diff : différent de la copie en ligne, y compris si le carnet d'ici a disparu ; off : à envoyer
const diff=n=>(L[n]||'')!==(S.p[n]||''),off=n=>L[n]!=null&&diff(n),keep=()=>setKey('sync',S)
async function side(g,P){const names=Object.keys(P);let got=0,t=performance.now()
  for(const n of names)if(dirty.has(n)){await look(P,n);if(performance.now()-t>30){await new Promise(r=>setTimeout(r));t=performance.now()}}
  const r=await api('/'+S[g],{},names.some(n=>diff(n)&&!M.has(n))?null:S.e[g])
  if(r){const F=(await r.json()).files||{}
    for(const n of names){const f=F[n];if(!f){S.p[n]=S.c[n]='';M.add(n);continue}
      if(f.truncated||typeof f.content!=='string')throw fail('lire');const c=f.content.slice(0,60)
      if(c!==S.c[n]||diff(n)&&!M.has(n)){const x=await unseal(n,f.content),y=await hash(x);if(y!==L[n]){try{await P[n].in(JSON.parse(x),!S.at)}catch(e){console.warn(e);throw fail(e?.k||'place')}got++;await look(P,n)}S.c[n]=c;S.p[n]=y}
      M.add(n)}
    S.e[g]=r.headers.get('etag')}
  const up=names.filter(off);let F={},size=0
  const push=async()=>{const N=Object.keys(F);if(!N.length)return;const r=await api('/'+S[g],{method:'PATCH',body:JSON.stringify({files:F})});for(const n of N){S.c[n]=F[n].content.slice(0,60);S.p[n]=F[n].y}S.e[g]=r.headers.get('etag');r.body?.cancel?.().catch(()=>{});rest=Math.max(15e3,Math.min(12e4,size*1.5));F={};size=0;sent=Date.now()}
  for(const n of up){const y=L[n],content=await seal(n,T[n]);T[n]=null;F[n]={content};Object.defineProperty(F[n],'y',{value:y});if((size+=content.length)>15e5)await push()}
  await push();for(const n of names)T[n]=null;await keep();return got}
export function syncNow(){if(!S||!DB())return Promise.resolve(false);clearTimeout(tm);tm=0;return job??=(async()=>{let ok=false,got=0;st={...st,busy:true};paint()
    try{got+=await side('a',A);got+=await side('b',B);S.at=Date.now();await keep();st={};ok=true}catch(e){console.warn(e);if(!e.k)e=fail('autre');st={k:e.k,msg:e.message}}
    if(got)await settle();return ok})().finally(()=>{job=null;paint();if(dirty.size&&!st.k)plan(2e4)})}
/* Après un exercice, envoi au bout de 8 secondes. Plus le dernier envoi était lourd, plus on espace les suivants : de 15 secondes à 2 minutes. */
const plan=ms=>{if(!S||tm||document.hidden)return;tm=setTimeout(()=>{tm=0;syncNow()},Math.max(ms,sent+rest-Date.now()))}
export function touch(n){if(DOC[n])n=DOC[n];if(!A[n]&&!B[n])return;dirty.add(n);plan(8e3)}
const all=()=>{for(const n in{...A,...B})dirty.add(n);M.clear()}
const soon=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(r,ms))])
/* Avant de chercher ou d'analyser des parties : reprendre ce qu'un autre appareil a déjà fait, sans attendre plus de quelques secondes */
export const catchUp=()=>S&&Date.now()-(S.at||0)>2e4?soon(syncNow(),6e3):null
export async function startSync(){let p=null;const x=await getKey('sync').catch(()=>null);if(x?.a&&x.k&&x.t)try{K=await lock(x.k);S={e:{},c:{},p:{},...x};all();p=syncNow()}catch(e){console.warn(e)}
  setInterval(()=>{if(S&&!document.hidden&&!['cle','droit','parti','lire','version'].includes(st.k))syncNow()},3e4)
  document.addEventListener('visibilitychange',()=>{if(S&&(!document.hidden||dirty.size))syncNow()});addEventListener('online',()=>S&&syncNow());if(p)await soon(p,1e4)}

/* ---------- Relier les appareils ---------- */
const TOK=/^(github_pat_\w{20,250}|gh[a-z]_\w{20,250})$/,CODE=/^CTC1\.([0-9a-f]{20,40})\.([0-9a-f]{20,40})\.([\w-]{43})\.(\w{20,260})$/
const secret=()=>`CTC1.${S.a}.${S.b}.${S.k}.${S.t}`
let pairing=false
async function open(x){pairing=true;let ok;try{K=await lock(x.k);S={e:{},c:{},p:{},...x};all();ok=await syncNow()}finally{pairing=false}if(!ok){const m=st;S=K=null;st={};throw new Error(m.msg||SAY.reseau)}}
async function link(v,force){v=v.replace(/\s+/g,'');const m=CODE.exec(v)
  if(typeof CompressionStream==='undefined'||!crypto.subtle)throw new Error('Ce navigateur est trop ancien pour la synchronisation. Mets-le à jour, puis réessaie.')
  if(m)return open({a:m[1],b:m[2],k:m[3],t:m[4]})
  if(!TOK.test(v))throw new Error('Ce n’est ni une clé GitHub ni un code Contrecoup. Une clé commence par « github_pat_ », un code par « CTC1 ».')
  if(S){const old=S.t;S.t=v;if(!await syncNow()){S.t=old;throw new Error(st.msg)}await keep();return}
  if(!force){const r=await api('?per_page=100',{},null,v),L=await r.json();if(Array.isArray(L)&&L.some(g=>g.description===DESC))throw Object.assign(new Error('Tu as déjà relié un appareil avec ce compte. Colle plutôt ici le code affiché sur cet appareil, dans la même page.'),{twin:true})}
  const s=prefs();s.at||=Date.now();await keepPrefs()
  const make=async t=>(await(await api('',{method:'POST',body:JSON.stringify({description:DESC,public:false,files:{'LISEZ-MOI.txt':{content:t}}})},null,v)).json()).id
  const a=await make('Progression de Contrecoup, chiffrée. Seuls tes appareils reliés peuvent la lire. Ne modifie pas ces fichiers.'),b=await make('Parties analysées par Contrecoup, chiffrées. Seuls tes appareils reliés peuvent les lire. Ne modifie pas ces fichiers.')
  try{return await open({a,b,k:url(pack(crypto.getRandomValues(new Uint8Array(32)))),t:v})}catch(e){for(const g of[a,b])await api('/'+g,{method:'DELETE'},null,v).catch(()=>{});throw e}}
async function unlink(del){if(del)for(const g of['a','b'])await api('/'+S[g],{method:'DELETE'}).catch(e=>{if(e.k!=='droit')throw e});await job;S=K=null;st={};code=false;clearTimeout(tm);tm=0;await setKey('sync',null);render()}

/* ---------- La page ---------- */
let box=null,near=null
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?'à l’instant':m<60?`il y a ${m} min`:m<1440?`il y a ${Math.round(m/60)} h`:`le ${new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}`}
const status=()=>st.busy?'Synchronisation en cours…':st.k?st.msg:S.at?`À jour, ${ago(S.at)}.`:'Pas encore synchronisé.'
function paint(){if(pairing)return;if(route.v==='sync'&&box?.isConnected&&!box.contains(document.activeElement?.closest?.('input')))box.replaceChildren(...body().filter(Boolean));const e=document.getElementById('sync-st');if(e&&S)e.textContent=status()}
/* Une clé expirée ou une copie effacée doit se voir sans ouvrir les réglages */
export const syncNote=()=>S?['cle','droit','parti','lire','version'].includes(st.k)?h('section.panel.note',{},h('b',{},'La synchronisation est arrêtée. '),st.msg,' ',h('button.link',{onclick:()=>go('sync')},'Régler ça')):null
  :!prefs().noSync&&typeof CompressionStream!=='undefined'?h('section.panel.note',{},'Tu joues sur ton ordinateur et sur ton téléphone ? Relie-les pour retrouver partout tes puzzles, tes cours et tes parties. ',h('button.link',{onclick:()=>go('sync')},'Relier mes appareils'),' ',h('button.link.dim',{onclick:()=>{prefs().noSync=true;keepPrefs();render()}},'Plus tard')):null
export const syncLine=()=>S?h('p.dim.small',{},'Synchronisation : ',h('span',{id:'sync-st'},status())):null
const ext=(u,l,m)=>h('a.btn'+(m?'.main':''),{href:u,target:'_blank',rel:'noreferrer noopener'},l)
function form(label,hint){let force=false;const i=h('input',{type:'text',id:'sy-k','aria-label':label,placeholder:hint,autocomplete:'off',autocapitalize:'off',autocorrect:'off',spellcheck:'false'}),m=h('p.wrong',{role:'alert'}),b=h('button.main',{},'Relier'),z=h('button.link',{hidden:true},'Repartir de zéro avec cette clé')
  const run=async()=>{if(b.disabled||!i.value.trim())return;m.textContent='';b.disabled=true;b.textContent='Connexion…';z.hidden=true
    try{await link(i.value,force);i.value='';i.blur();code=false;toast('Appareil relié. Tout est synchronisé.');route.id==='neuf'?go('home'):render()}catch(e){m.textContent=e.message;z.hidden=!e.twin;force=false}b.disabled=false;b.textContent='Relier'}
  b.addEventListener('click',run);z.addEventListener('click',()=>{force=true;run()});i.addEventListener('keydown',e=>{if(e.key==='Enter')run()});return h('div.sy-f',{},h('div.row',{},i,b),m,z)}
const copy=async(b,t)=>{try{await navigator.clipboard.writeText(t);b.textContent='Copié';setTimeout(()=>{b.textContent='Copier le code'},2500)}catch{toast('La copie n’a pas marché. Sélectionne le code à la main.',true)}}
function body(){
  if(!S)return[near===false&&h('section.panel.note',{},'GitHub n’est pas joignable depuis ce réseau ou ce navigateur. Essaie une autre connexion, ou désactive ton bloqueur pour cette page.'),
    ...(x=>route.id==='neuf'?x.reverse():x)([h('section.panel',{},h('h2',{},'Premier appareil'),h('ol.sy',{},
      h('li',{},h('p',{},h('b',{},'Crée ta clé GitHub. '),'La page s’ouvre déjà remplie. Descends tout en bas, appuie sur « Generate token », puis copie la clé.'),ext(NEW,'Créer ma clé',true)),
      h('li',{},h('p',{},h('b',{},'Colle-la ici.')),form('Ta clé GitHub','github_pat_…')))),
    h('section.panel',{},h('h2',{},'Deuxième appareil'),h('p',{},'Sur l’appareil déjà relié, ouvre cette page et copie le code. Colle-le ici.'),form('Le code de ton autre appareil','CTC1.…'))]),
    h('section.panel',{},h('h2',{},'Ce qu’il faut savoir'),h('ul.sy',{},h('li',{},'Tes données sont chiffrées ici avant de partir. GitHub, ou quelqu’un qui tomberait dessus, n’y verrait que du texte illisible.'),h('li',{},'La clé ne permet que de lire et d’écrire tes gists, des petits fichiers texte. Elle ne donne accès ni à ton mot de passe, ni à tes projets privés.'),h('li',{},'Elle dure un an. Tu peux la supprimer à tout moment sur GitHub.'),h('li',{},'Une fois collées, la clé et tes données restent dans ce navigateur : ne relie pas un ordinateur partagé.')))]
  const bad=['cle','droit'].includes(st.k)
  return[h('section.panel',{},h('h2',{},'Cet appareil est relié'),h('p'+(st.k?'.wrong':''),{role:'status'},status()),bad&&h('div.row',{},ext(NEW,'Créer ma clé',true)),bad&&form('Ta nouvelle clé GitHub','github_pat_…'),
      h('p.dim',{},'Puzzles, cases, cours, ouvertures, parties analysées et pseudos se mettent à jour tout seuls, à l’ouverture puis pendant que tu joues.'),h('div.row',{},h('button'+(bad?'':'.main'),{onclick:()=>syncNow().then(ok=>ok&&toast('Tout est à jour.')),disabled:!!st.busy},'Synchroniser maintenant'))),
    h('section.panel',{},h('h2',{},'Relier un autre appareil'),h('ol.sy',{},h('li',{},'Copie le code ci-dessous.'),h('li',{},'Sur l’autre appareil, ouvre Contrecoup, puis « Réglages » et « Relier mes appareils ».'),h('li',{},'Colle-le dans « Deuxième appareil ».')),
      h('div.row',{},h('button',{onclick:e=>copy(e.target,secret())},'Copier le code'),h('button.link',{onclick:()=>{code=!code;box.replaceChildren(...body().filter(Boolean))}},code?'Masquer le code':'Afficher le code')),code&&h('p.sy-c',{},secret()),
      h('p.dim.small',{},'Entre un Mac et un iPhone du même compte Apple, ce que tu copies sur l’un se colle sur l’autre. N’envoie ce code à personne : il ouvre ta progression et tes gists.'),/iPhone|iPad/.test(navigator.userAgent)&&h('p.dim.small',{},'Sur iPhone, l’app de l’écran d’accueil compte comme un autre appareil que le navigateur : colle aussi le code là-bas.')),
    h('section.panel',{},h('h2',{},'Arrêter'),h('p.dim',{},'Délier garde tout ce qui est sur cet appareil. Effacer la copie en ligne arrête aussi tes autres appareils, sans rien y effacer.'),h('div.row',{},h('button',{onclick:()=>unlink(false)},'Délier cet appareil'),h('button.link.dim',{onclick:e=>{const b=e.target;if(!b.dataset.ok){b.dataset.ok='1';b.textContent='Effacer vraiment la copie en ligne ?';return}unlink(true).then(()=>toast('Copie en ligne effacée.'),x=>toast(x.message,true))}},'Effacer la copie en ligne')))]}
export function syncView(){if(!S&&near===null){near=undefined;fetch('https://api.github.com/rate_limit',{cache:'no-store',headers:{'If-None-Match':'"0"'}}).then(()=>true,()=>false).then(x=>{near=x;paint()})}
  box=h('div.sy-b',{},body());return h('main.sync',{},h('div.head',{},h('div',{},h('h1',{},'Relier mes appareils'),h('p.dim',{},'Commence un puzzle sur ton téléphone, retrouve ton Elo sur ton ordinateur.'))),box)}
