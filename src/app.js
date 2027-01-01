import{splitPgn,parseGame,speed,review,win,matesIn1,pvLine,judge,slope,strength,sanOf,liId,VERSION}from'./core.js'
import{daysBox,buckets}from'./days.js'
import{analyse,resetPool,live,known,rank,rankStop}from'./engine.js'
import{epd}from'./core.js'
import{EN,LANG,NOTE,keep}from'./i18n.js'
import{lineChart,unitChart,evalGraph}from'./charts.js'
import{Chess}from'chess.js'
import{K,$,h,fr,num,evalTxt,badge,day,toast}from'./ui.js'
import{capNodes,capMove}from'./material.js'
import{bd,buildBoard,mini,place,clearMarks,mark,arrow,addArrow}from'./board.js'
import{openingsView,courseView,trainView,importStudy,OP,courseFor,openCourse}from'./openings.js'
import{cleanGame,cleanSet,chessLink,cleanTomb,packGame,mergeGame}from'./clean.js'
import{js}from'./merge.js'
import{LB,libreView,libreKey,loadText,pickPromo}from'./libre.js'
import{SP,liGame,ccGame,gameSecs,timeBox,joinHist,cleanHist}from'./temps.js'
import{bucket,touch,startSync,syncView,syncNote,syncLine,linked,catchUp}from'./sync.js'
import{explain,ouv}from'./explain.js'
import{face,coach as who,setCoach,coachPick,quips,quipFree,opener,greet}from'./coach.js'
import{ending}from'./ending.js'
import{setMine,perf,level,counts,enough,groupOf,twin,blank,rated}from'./level.js'
import{CZ,czCount,casesView,enterCases,leaveCases}from'./cases.js'
import{PZ,puzzlesView,enterPuzzle}from'./puzzles.js'
import{suiviView}from'./suivi.js'
import{CO,coDue,coursView,classeView}from'./cours.js'
import{check,apply,back,watch}from'./maj.js'
import{pullDown}from'./tirer.js'
import{REP,repView,lessonView,sparView,bookView,bookStep,dueCount,deviation,sparring,noSpar}from'./rep.js'
const LOUD=['brilliant','great','inaccuracy','mistake','miss','blunder']
/* ---------- Stockage ---------- */
export let games=[];let db,set={user:'',cc:'',depth:15,auto:false}
const openDb=()=>new Promise((ok,ko)=>{const r=indexedDB.open('contrecoup',2);r.onblocked=()=>toast("Ferme les autres onglets de Contrecoup pour terminer la mise à jour.",true);r.onupgradeneeded=()=>{const d=r.result,has=n=>d.objectStoreNames.contains(n);if(!has('games'))d.createObjectStore('games',{keyPath:'id'});for(const n of['set','train'])if(!has(n))d.createObjectStore(n);if(!has('courses'))d.createObjectStore('courses',{keyPath:'id'})};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)};r.onerror=()=>ko(r.error)})
/* Une opération sur la base. L'iPhone coupe parfois la connexion quand l'app passe en arrière-plan : on rouvre et on recommence une fois.
   Un échec d'écriture est toujours signalé. Si l'historique n'a pas pu être lu au démarrage, sealed interdit d'écrire par-dessus. */
let sealed=false,awake=false,warned=0
const once=(s,m,f)=>new Promise((ok,ko)=>{const t=db.transaction(s,m),r=f(t.objectStore(s));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>ko(t.error||r?.error||new Error('IndexedDB'))})
export async function tx(s,m,f){if(!db)return;const w=m==='readwrite';if(w&&sealed)throw new Error('sealed');let x
  try{try{x=await once(s,m,f)}catch(e){if(!awake||e?.name==='QuotaExceededError')throw e;db=await openDb();x=await once(s,m,f)}}
  catch(e){if(w&&Date.now()-warned>3e4){warned=Date.now();toast(e?.name==='QuotaExceededError'?'Plus assez de place pour enregistrer. Télécharge une copie depuis les réglages, puis libère de l’espace sur ton appareil.':'Le dernier enregistrement a échoué. Télécharge une copie depuis les réglages, puis recharge la page.',true)}throw e}
  if(w&&s!=='set')changed();return x}
/* Enregistre un carnet entier sans jamais écraser plus récent : on relit ce qui est déjà gardé (autre onglet, autre version) et on fusionne. */
export const saveDoc=(k,merge)=>tx('train','readwrite',s=>{const r=s.get(k);r.onsuccess=()=>s.put(merge(r.result),k);return r}).then(x=>{touch(k);return x})
/* Avant chaque nouvelle version, et une fois par jour, une copie intacte de l'entraînement est mise de côté. Elle sert si un carnet devient illisible. */
const BUILD=/sha256-([\w+/]{16})/.exec(document.querySelector('meta[http-equiv]')?.content||'')?.[1]||'',DOCS=['puzzles','cases','rep','all','cours'],getDoc=k=>tx('train','readonly',s=>s.get(k))
async function copies(){const[a,b,...L]=await Promise.all(['copie-1','copie-2',...DOCS].map(getDoc))
  if(L.some(Boolean)&&!(a&&a.v===BUILD&&Date.now()-a.t<864e5))await tx('train','readwrite',s=>{if(a)s.put(a,'copie-2');return s.put({t:Date.now(),v:BUILD,d:Object.fromEntries(DOCS.map((k,i)=>[k,L[i]]))},'copie-1')})
  return[a?.d,b?.d].filter(Boolean)}
const save=async g=>{await tx('games','readwrite',s=>s.put(g));touch(bucket(g.id))},drop=async id=>{await tx('games','readwrite',s=>s.delete(id));touch(bucket(id))}
/* Parties Lichess enregistrées avant que l'app connaisse les liens lichess.org/game/… : on leur rend leur vrai numéro */
async function fixLi(){for(const g of [...games]){const m=!g.lichess&&!g.cc&&liId(g.h);if(!m)continue;const old=g.id,twin=games.find(x=>x!==g&&x.id===m[1])
  try{if(twin&&(twin.evals||!g.evals))games=games.filter(x=>x!==g);else{if(twin)games=games.filter(x=>x!==twin);g.id=m[1];g.lichess=true;await save(g)}
  if(old!==m[1])await drop(old)}catch(e){console.warn(e)}}}
const saveSet=()=>tx('set','readwrite',s=>s.put(set,'set'))

/* ---------- Ce qui voyage entre deux appareils reliés (voir sync.js) ---------- */
export const DB=()=>!!db&&!sealed,prefs=()=>set,keepPrefs=saveSet
// un nom court par appareil, tiré au hasard : il sert seulement à additionner les exercices faits le même jour sur deux appareils
export const devId=()=>{if(!/^[a-z\d]{4}$/.test(set.dev||'')){set.dev=Array.from(crypto.getRandomValues(new Uint8Array(4)),x=>'abcdefghijklmnopqrstuvwxyz234567'[x&31]).join('');saveSet()}return set.dev}
const stamp=()=>{set.at=Date.now();touch('reglages')}
export const gone=id=>!!set.tomb?.[id]&&!set.tomb[id][1],bury=(id,back)=>{if(back&&!gone(id))return;(set.tomb??={})[id]=[Date.now(),back];saveSet();touch('reglages')}
const graves=x=>{const t=set.tomb=cleanTomb(set.tomb);for(const[k,v]of Object.entries(cleanTomb(x)))if(!t[k]||v[0]>t[k][0]||v[0]===t[k][0]&&v[1]>t[k][1])t[k]=v;for(const k of set.gone||[])t[k]??=[1,0];delete set.gone;set.tomb=cleanTomb(t)}
export const prefsOut=()=>{const tomb=cleanTomb(set.tomb),p={user:(set.user||'').trim(),cc:(set.cc||'').trim(),coach:set.coach||'',scale:set.scale||'',auto:!!set.auto,max:set.max||0};return set.at||p.user||p.cc||Object.keys(tomb).length?{v:1,at:set.at||0,...p,tomb}:null}
/* Au premier contact, les réglages de l'autre appareil l'emportent, complétés par ceux d'ici ; ensuite, le dernier changement compte. */
export async function prefsIn(x,first){if(x?.v>1)throw Object.assign(new Error,{k:'version'})
  const p=cleanSet(x),me=prefsOut()||{},at=x.at>0?x.at:0,F=['user','cc','coach','scale','max'],put=(o,b)=>{for(const f of F){const v=o[f]||b?.[f];if(v)set[f]=v;else if(f==='user'||f==='cc')set[f]='';else delete set[f]}set.auto=!!o.auto}
  if(first){const plus=F.some(f=>!p[f]&&me[f]);put(p,me);set.at=plus?Date.now():at}else if(at>(set.at||0)||at===(set.at||0)&&js({...p,tomb:0})>js({...cleanSet(me),tomb:0})){put(p);set.at=at}
  graves(x.tomb);for(const g of games.filter(g=>gone(g.id)))await drop(g.id);games=games.filter(g=>!gone(g.id));for(const c of OP.mine.filter(c=>gone('c:'+c.id)))await tx('courses','readwrite',s=>s.delete(c.id));OP.mine=OP.mine.filter(c=>!gone('c:'+c.id));look();await saveSet()}
export const partOut=n=>{const L=games.filter(g=>bucket(g.id)===n).map(packGame).sort((a,b)=>a.id<b.id?-1:1);return L.length?L:null}
export async function partIn(L){for(const raw of Array.isArray(L)?L.slice(0,1e4):[]){if(!raw||gone(raw.id))continue;const own=games.find(g=>g.id===raw.id),was=own&&packGame(own),m=was?mergeGame(was,raw):raw;if(was&&js(m)===js(was))continue
    const g=cleanGame(m);if(!g)continue;if(!own){if(g.evals)g.rev=review(g,g.evals,book);games.push(g);await save(g);continue}
    const fresh=js(g.evals)!==js(own.evals);for(const k of['out','outAt'])delete own[k];if(g.evals)delete own.err;Object.assign(own,g);if(fresh&&g.evals)own.rev=review(own,own.evals,book);await save(own)}}
/* Des nouveautés sont arrivées : on rafraîchit l'écran, sauf en plein exercice */
export async function settle(){sort();if(route.v==='game'&&!cur())return go('home');if(['home','games','palmares','suivi','cours','openings','library','libre'].includes(route.v)&&!document.querySelector('dialog')&&!document.activeElement?.closest?.('input,select'))render();run()}
export const book=JSON.parse(document.getElementById('book').textContent);book.pos=new Set([...book.pos,...Object.keys(book.names)])

/* ---------- Apparence : thème et coach ---------- */
const osDark=matchMedia('(prefers-color-scheme:dark)'),root=document.documentElement
const isLight=()=>set.theme==='clair'||(set.theme==='auto'&&!osDark.matches)
function look(){const l=isLight();root.dataset.theme=l?'clair':'sombre';setCoach(set.coach);document.querySelector('meta[name=theme-color]')?.setAttribute('content',l?'#ECE5F2':'#211B2B');try{localStorage.setItem('contrecoup-theme',set.theme||'')}catch{}}
try{set.theme=localStorage.getItem('contrecoup-theme')||undefined}catch{}root.lang=LANG;if(EN)document.title='Contrecoup';look();osDark.addEventListener('change',look)
function pickCoach(){let id=who().id;dialog('Choisis ton coach',coachPick(id,x=>id=x),[['Choisir',()=>{set.coach=id;stamp();saveSet();look();render()}]])}

/* ---------- Fichier de sauvegarde sur le Mac, tenu à jour tout seul ---------- */
const canFile='showSaveFilePicker'in window,ftype=[{description:'Sauvegarde Contrecoup',accept:{'application/json':['.json']}}]
let firm=null,bk={h:null,ok:false,at:0,t:0,busy:false,again:false}
/* Les positions et les commentaires se recalculent à la restauration : on n'écrit que les coups et l'analyse, le fichier est trois fois plus léger */
const slim=({rev,moves,...g})=>({...g,moves:moves.map(m=>m.clk!=null?{uci:m.uci,clk:m.clk}:{uci:m.uci})})
const dump=()=>JSON.stringify({app:'contrecoup',set,games:games.map(slim),courses:OP.mine,train:OP.train,rep:REP.d,cases:CZ.d,puzzles:PZ.d,cours:CO.d,libre:LB.now()})
export const setKey=(k,v)=>tx('set','readwrite',s=>s.put(v,k)),getKey=k=>tx('set','readonly',s=>s.get(k))
function changed(){if(!bk.ok)return;clearTimeout(bk.t);bk.t=setTimeout(writeBk,2500)}
async function writeBk(){if(!bk.ok)return;if(bk.busy){bk.again=true;return}bk.busy=true
  try{const w=await bk.h.createWritable();await w.write(dump());await w.close();bk.at=Date.now()}
  catch(e){bk.ok=false;bk.err=true;toast("La sauvegarde automatique n'a pas pu écrire dans son fichier. Réactive-la depuis le tableau de bord.",true);if(atHome())render()}
  bk.busy=false;if(bk.again){bk.again=false;changed()}}
async function useFile(h){bk={...bk,h,ok:true,err:false};await setKey('file',h).catch(()=>{});await writeBk()}
async function pickBk(){try{const h=await showSaveFilePicker({id:'contrecoup',startIn:'documents',suggestedName:'Contrecoup-historique.json',types:ftype});await useFile(h);if(bk.ok)toast('Sauvegarde automatique activée');document.querySelector('dialog')?.close();if(atHome())render()}catch(e){if(e.name!=='AbortError')toast('Chrome n’a pas pu créer ce fichier. Choisis un autre dossier, par exemple Documents.',true)}}
async function wakeBk(){try{if(await bk.h.requestPermission({mode:'readwrite'})==='granted'){bk.ok=true;bk.err=false;await writeBk();if(bk.ok)toast('Sauvegarde automatique réactivée')}}catch{return pickBk()}if(atHome())render()}
async function restoreText(t){const j=JSON.parse(t);if(j.app!=='contrecoup')throw 0;let n=0
  for(const raw of(Array.isArray(j.games)?j.games:[]).slice(0,1e5)){const g=cleanGame(raw);if(!g)continue;bury(g.id,1);const i=games.findIndex(x=>x.id===g.id);if(g.evals)g.rev=review(g,g.evals,book);if(i<0){games.push(g);n++;await save(g)}else if(!games[i].rev&&g.rev&&games[i]!==busy){games[i]=g;await save(g)}}
  await fixLi();await OP.restore(j);await REP.restore(j.rep);await CZ.restore(j.cases);await PZ.restore(j.puzzles);await CO.restore(j.cours);if(!set.user&&!set.cc&&j.set){const old=set.tomb;set={...set,...cleanSet(j.set)};graves(old);look();stamp()}saveSet();sort();document.querySelector('dialog')?.close();render();run();toast(`${n} partie${n>1?'s':''} restaurée${n>1?'s':''}`)}
async function restorePick(){if(!canFile)return rest.click()
  try{const[h]=await showOpenFilePicker({id:'contrecoup',types:ftype});await restoreText(await(await h.getFile()).text());if(!bk.h&&await h.requestPermission({mode:'readwrite'})==='granted')await useFile(h);if(atHome())render()}
  catch(e){if(e?.name!=='AbortError')toast("Ce fichier n'est pas une sauvegarde Contrecoup.",true)}}
const since=()=>games.filter(g=>g.rev&&g.added>(set.copyAt||0)).length,sinceT=()=>Math.max(0,PZ.d.n+czCount()-(set.copyN||0))
export const bkNote=()=>linked()?null:!canFile?linked()||since()<10&&sinceT()<100?null:h('section.panel.note',{},since()?`${since()} partie${since()>1?'s':''} et ${sinceT()} exercice${sinceT()>1?'s':''} ne sont pas encore dans ta copie de secours. `:`${sinceT()} exercices ne sont pas encore dans ta copie de secours. `,h('button.link',{onclick:()=>{backup();render()}},'Télécharger une copie'))
  :bk.h&&!bk.ok?h('section.panel.note',{},'La sauvegarde automatique attend ton accord. ',h('button.link',{onclick:wakeBk},'Réactiver'),h('span.dim',{},' Si Chrome le propose, choisis d’autoriser à chaque visite.'))
  :!bk.h&&!set.noBk?h('section.panel.note',{},'Ton historique est gardé dans ce navigateur. Pour ne jamais le perdre, ajoute un fichier de sauvegarde sur ton ordinateur : il se mettra à jour tout seul. ',h('button.link',{onclick:pickBk},'Choisir où le ranger'),' ',h('button.link.dim',{onclick:()=>{set.noBk=true;saveSet();render()}},'Plus tard')):null

/* ---------- Mes parties ---------- */
const names=g=>(g.cc?[set.cc]:g.lichess?[set.user]:[set.user,set.cc]).map(x=>(x||'').trim().toLowerCase()).filter(Boolean)
export const mine=g=>{const N=names(g),is=p=>N.includes((p||'').toLowerCase());return is(g.h.White)?'w':is(g.h.Black)?'b':null}
const known1=()=>!!(set.user?.trim()||set.cc?.trim()),SITE={li:'Lichess',cc:'chess.com'}
export const outcome=(g,c)=>g.h.Result==='1/2-1/2'?'d':g.h.Result==='1-0'?(c==='w'?'v':'l'):g.h.Result==='0-1'?(c==='b'?'v':'l'):null
const med=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2}
const scale=()=>['cc','site'].includes(set.scale)?set.scale:'li'
/* Échelle de l'Elo affiché : Lichess par défaut, celle du site de la partie, ou celle choisie dans les réglages */
const unit=g=>twin(1000,g).cc?'chess.com':'Lichess',elo2=(v,g)=>Math.round(twin(v,g).v/10)*10
const elo=(g,c)=>{const v=c&&perf(g,c,c===me(g));return v?Math.round(v/10)*10:null}

/* ---------- Import ---------- */
export async function importText(text,quiet,pulled){
  if(/^\[StudyName /m.test(text)){try{await importStudy(text)}catch(e){toast(e.message,true)}return[]}
  const parts=splitPgn(text);let add=0,dup=0;const bad=[],fresh=[]
  for(const p of parts){try{const g=parseGame(p);if(games.some(x=>x.id===g.id)){dup++;continue}if(gone(g.id)){if(pulled)continue;bury(g.id,1)}g.added=Date.now();games.push(g);fresh.push(g);add++;await save(g)}catch(e){bad.push(e.message)}}
  if(!known1()&&fresh.length>=2){const cc=fresh[0].cc,n={};for(const g of games)if(!!g.cc===!!cc)for(const p of[g.h.White,g.h.Black])if(p&&p!=='?')n[p]=(n[p]||0)+1
    const top=Object.entries(n).sort((a,b)=>b[1]-a[1]);if(top[0]&&top[0][1]>(top[1]?.[1]||0)){set[cc?'cc':'user']=top[0][0];stamp();saveSet()}}
  sort();if(add||!quiet){let m=add?`${add} partie${add>1?'s':''} ajoutée${add>1?'s':''}`:parts.length&&dup?'Ces parties sont déjà dans ton historique':pulled?'Pas de nouvelle partie':'Aucune partie trouvée dans ce fichier'
    if(add&&dup)m+=`, ${dup} déjà présente${dup>1?'s':''}`;if(bad.length)m+=`, ${bad.length} ignorée${bad.length>1?'s':''} (${bad[0]})`;toast(m,!add&&!dup&&!pulled)}
  if(atHome())render();run();return fresh}
const sort=()=>games.sort((a,b)=>b.date-a.date||b.added-a.added)
async function importFiles(fs){let t='';for(const f of fs)t+=await f.text()+'\n\n';const fresh=await importText(t);if(fresh.length===1)go('game',fresh[0].id)}
let fetching=false
const ask=async(url,site,name,o)=>{let r;try{r=await fetch(url,o)}catch{throw new Error(`Impossible de joindre ${site}. Vérifie ta connexion, ou dépose un fichier PGN.`)}
  if(r.status===404)throw new Error(`${site} ne connaît pas le pseudo « ${name} ». Vérifie-le dans les réglages.`)
  if(r.status===429)throw new Error(`${site} limite les demandes. Réessaie dans une minute.`)
  if(!r.ok)throw new Error(`${site} a répondu avec une erreur ${r.status}. Réessaie plus tard.`);return r}
async function pullLi(max,since){const u=set.user.trim(),last=Math.max(0,...games.filter(g=>g.lichess&&mine(g)).map(g=>g.date)),q=new URLSearchParams({max,clocks:'true',opening:'true',perfType:'ultraBullet,bullet,blitz,rapid,classical,correspondence'})
  if(since&&last)q.set('since',last+1000)
  const t=await(await ask(`https://lichess.org/api/games/user/${encodeURIComponent(u)}?${q}`,'Lichess',u,{headers:{Accept:'application/x-chess-pgn'}})).text()
  return splitPgn(t).slice(0,max).map(p=>p.tags+'\n\n'+p.body).join('\n\n\n')} // Lichess en renvoie parfois plus que demandé
async function pullCc(max,fresh){const u=set.cc.trim(),since=fresh&&set.ccFor===u.toLowerCase()&&set.ccAt||0,out=[];let top=0 // chess.com range les parties par mois
  const{archives=[]}=await(await ask(`https://api.chess.com/pub/player/${encodeURIComponent(u.toLowerCase())}/games/archives`,'chess.com',u)).json()
  for(const a of archives.reverse()){if(!a.startsWith('https://api.chess.com/pub/player/'))continue
    const L=((await(await ask(a,'chess.com',u)).json()).games||[]).filter(g=>g.rules==='chess'&&g.pgn&&g.end_time>since).sort((x,y)=>y.end_time-x.end_time)
    for(const g of L){if(out.length>=max)break;top=Math.max(top,g.end_time);out.push(g.pgn)}
    const m=/(\d{4})\/(\d\d)$/.exec(a);if(out.length>=max||(since&&m&&Date.UTC(+m[1],m[2]-1,1)/1000<=since))break}
  if(top){set.ccAt=top;set.ccFor=u.toLowerCase();saveSet()}return out.join('\n\n\n')}
/* fresh : seulement les parties jouées depuis la dernière connue */
async function pull(max,quiet,fresh=quiet){
  if(!known1())return settings();if(fetching)return;fetching=true;render();await catchUp();const bad=[];let t=''
  for(const[k,f]of[['user',pullLi],['cc',pullCc]])if(set[k]?.trim())try{t+=(await f(max,fresh)).trim()+'\n\n\n'}catch(e){bad.push(e.message)}
  fetching=false;if(t.trim())await importText(t,quiet,true);else if(!quiet&&!bad.length)toast(fresh?'Pas de nouvelle partie':'Pas de partie trouvée pour '+[set.user,set.cc].filter(x=>x?.trim()).join(' et '))
  if(bad.length&&!quiet)toast(bad.join(' '),true);if(atHome())render();if(!bad.length)pullHist()}

export async function addGame(pgn,side){const g=parseGame(splitPgn(pgn)[0]);g.added=Date.now();g.side=side;if(!games.some(x=>x.id===g.id)){games.push(g);await save(g);sort()}go('game',g.id)}

/* Nouvelle version des règles : les parties déjà analysées sont reclassées en arrière-plan, sans relancer Stockfish et sans bloquer l'écran */
async function regrade(){let t=performance.now(),n=0;for(const g of[...games])if(g.evals&&g.rev?.v!==VERSION){try{g.rev=review(g,g.evals,book);n++;await save(g)}catch(e){console.warn(e)}
    if(performance.now()-t>40){await new Promise(r=>setTimeout(r));t=performance.now()}}
  if(n&&['home','games','palmares'].includes(route.v))render()}
/* ---------- File d'analyse ---------- */
let busy=null,prog=0,paused=false
async function run(){if(busy||paused)return
  const g=(route.v==='game'&&games.find(x=>x.id===route.id&&!x.rev&&!x.err))||games.find(x=>!x.rev&&!x.err);if(!g)return
  busy=g;prog=0;paintProg()
  try{const ev=await analyse(g,set.depth,p=>{prog=p;paintProg()});if(games.includes(g)){g.evals=ev;g.depth=set.depth;g.rev=review(g,ev,book);await save(g)}}
  catch(e){g.err=String(e.message||e);resetPool();toast("L'analyse s'est arrêtée : "+g.err,true)}
  busy=null;if(atHome()||route.id===g.id)render();run()}
function paintProg(){document.querySelectorAll('[data-prog]').forEach(e=>{if(e.dataset.prog===busy?.id){e.style.setProperty('--p',prog);e.querySelector('b').textContent=Math.round(prog*100)+' %'}})
  const n=games.filter(g=>!g.rev&&!g.err).length,q=$('#queue');if(q){q.hidden=!n;$('#qt').textContent=paused?`Analyse en pause, ${n} partie${n>1?'s':''} en attente`:`Analyse en cours, encore ${n} partie${n>1?'s':''}`}}

/* ---------- Navigation ---------- */
export let route={v:'home'};const atHome=()=>route.v==='home'||route.v==='games';let from='games',listY=0;let ply=0,tab='bilan',line=null,filt='Tous',shown=40
export function go(v,id,at){clearTimeout(OP.t);clearTimeout(REP.t);live(null);rankStop();const was=route.v;if(was==='cases'&&v!=='cases')leaveCases();if(v==='puzzles'||v==='cases')jeu=v;if(was==='games')listY=scrollY;if(v==='game'&&was!=='game')from=['home','palmares'].includes(was)?was:'games';route={v,id};line=null;ply=0;tab='bilan';if(v==='game'){const g=cur();bd.flip=mine(g)==='b'||g.side==='b';if(at){ply=at;tab='coups'}}render();scrollTo(0,v==='games'&&was==='game'?listY:0);if(v==='game')run()}
const leave=()=>go(route.v==='game'?from:'home')
const cur=()=>games.find(g=>g.id===route.id)
const picker=h('input',{type:'file',accept:'.pgn,.txt',multiple:true,hidden:true,onchange:e=>{importFiles(e.target.files);e.target.value=''}})
export function render(){setMine(games.filter(g=>mine(g)&&!g.out).map(g=>[g,mine(g)]),!!set.cc?.trim()||!set.user?.trim(),scale());document.body.dataset.v=route.v;const root=$('#app'),y=scrollY,ml=$('.moves')?.scrollTop
  root.replaceChildren(header(),subnav(),({home,games:home,game:gameView,palmares,openings:repView,library:openingsView,lesson:lessonView,spar:sparView,book:bookView,course:courseView,train:trainView,cases:casesView,puzzles:puzzlesView,suivi:suiviView,cours:coursView,classe:classeView,sync:syncView,libre:libreView}[route.v])());for(const e of document.querySelectorAll('.seg')){const b=e.querySelector('[aria-pressed=true]');if(b&&e.scrollWidth>e.clientWidth+2)e.scrollLeft=b.offsetLeft-e.offsetLeft-40}paintProg();if(route.v==='game'){sync();if(ml)$('.moves')&&($('.moves').scrollTop=ml)}else scrollTo(0,y)}
/* Quatre rubriques, chacune avec ses pages */
let jeu='puzzles'
const SECT=()=>[['home','Progrès','bilan',['home','suivi','palmares'],[['home','Parties en ligne'],['suivi','Entraînement'],['palmares','Coups brillants']]],
  ['games',narrow()?'Parties':'Mes parties','parties',['games','game','libre'],[['games','Mes parties'],['libre','Analyse libre']]],
  ['cours','Cours','cours',['cours','classe']],
  ['openings','Ouvertures','livre',['openings','library','lesson','spar','book','course','train'],[['openings','Mon parcours'],['spar','Adversaire'],['book','Le livre'],['library','Autres ouvertures']]],
  [jeu,'Jeux','jeux',['puzzles','cases'],[['puzzles','Puzzles'],['cases','Cases']]]]
const narrow=()=>matchMedia('(max-width:760px)').matches
function subnav(){const S=SECT().find(x=>x[4]?.some(([v])=>v===route.v));if(!S||route.v==='spar'&&sparring())return''
  return h('div.subw',{},h('div.seg.sub',{role:'navigation','aria-label':S[1]},S[4].map(([v,l])=>h('button',{'aria-pressed':String(v===route.v),'aria-current':v===route.v?'page':null,onclick:()=>{if(v==='spar')noSpar();go(v)}},l))))}
function header(){const tab=(v,l,on)=>h('button',{'aria-current':on.includes(route.v)?'page':null,onclick:()=>go(v)},l)
  return h('header',{},h('button.logo',{onclick:leave,title:route.v==='game'?'Retour':'Tableau de bord'},h('span.mark'),'Contrecoup'),
  h('nav',{'aria-label':'Rubriques'},SECT().map(([to,l,ic,on])=>tab(to,[h('i.ic.ic-'+ic,{'aria-hidden':'true'}),h('span',{},l),to==='cours'&&coDue()>0&&h('span.cnt',{title:'Positions à revoir'},String(coDue())),to==='openings'&&dueCount()>0&&h('span.cnt',{title:'Coups à revoir'},String(dueCount()))],on))),
  h('div.acts',{},games.length>0&&atHome()&&[h('button.hide-s',{onclick:()=>picker.click()},'Importer un PGN'),h('button.main',{title:'Récupérer mes parties. Tu peux aussi tirer la page vers le bas, depuis le haut.',onclick:()=>pull(set.max||30),disabled:fetching},fetching?'Recherche…':'Récupérer')],h('button.th.hide-s',{title:isLight()?'Passer au thème sombre':'Passer au thème clair','aria-label':isLight()?'Passer au thème sombre':'Passer au thème clair',onclick:()=>{set.theme=isLight()?'sombre':'clair';saveSet();look();render()}},h('i.ic.ic-'+(isLight()?'lune':'soleil'))),h('button',{onclick:settings},'Réglages')))}

/* ---------- Palmarès ---------- */
let pal={k:'brilliant',scope:'all'}
function palmares(){
  const all=games.filter(g=>g.rev&&mine(g)&&!g.out),src=pal.scope==='last'?all.slice(0,1):all,L=[]
  for(const g of src){const c=mine(g);g.rev.moves.forEach((m,i)=>{if(m.k===pal.k&&g.moves[i].color===c)L.push([g,i])})}
  const seg=(key,o)=>h('div.seg',{role:'group'},o.map(([v,l])=>h('button',{'aria-pressed':String(pal[key]===v),onclick:()=>{pal[key]=v;palN=24;render()}},l)))
  const what=pal.k==='brilliant'?'coup brillant':'très fort coup',pl=pal.k==='brilliant'?'coups brillants':'très forts coups'
  return h('main',{},h('div.head',{},h('h1',{},L.length?`${L.length} ${L.length>1?pl:what}`:'Ton palmarès'),h('div.row',{},seg('k',[['brilliant','Brillants'],['great','Très forts']]),seg('scope',[['last','Dernière partie'],['all','Toutes mes parties']]))),
    !all.length?h('section.panel.note',{},known1()?'Tes plus beaux coups apparaîtront ici après l’analyse de tes parties.':'Indique ton pseudo pour retrouver tes coups.',' ',!known1()&&h('button.link',{onclick:settings},'Ajouter mon pseudo'))
    :!L.length?h('section.panel.note',{},pal.scope==='last'?`Pas de ${what} dans ta dernière partie, contre ${opp(all[0])}. `:`Pas encore de ${what} dans tes parties. `,pal.k==='brilliant'&&'Un coup brillant est un sacrifice qui marche : c’est rare, même à haut niveau.')
    :h('div.pal',{},L.slice(0,palN).map(([g,i])=>h('button.trophy',{onclick:()=>{go('game',g.id);ply=i+1;tab='coups';render()}},mini(g.moves[i].fen,mine(g)==='b',g.moves[i].uci,pal.k),
      h('span',{},h('b',{},fr(g.moves[i].san)),h('span.dim',{},`contre ${opp(g)}, ${day(g.date)}`)),))),
    L.length>palN&&h('button',{onclick:()=>{palN+=24;render()}},`Afficher plus (${L.length-palN})`))}
let palN=24

/* ---------- Accueil ---------- */
const SAMPLE=`[Event "Partie d'exemple : la partie de l'Opéra"]\n[White "Paul Morphy"]\n[Black "Duc de Brunswick et comte Isouard"]\n[Date "1858.11.02"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`
let wSite='li'
function welcome(){const seg=h('div.seg',{role:'group','aria-label':'Où joues-tu ?'},Object.entries(SITE).map(([k,l])=>h('button',{type:'button','aria-pressed':String(wSite===k),onclick:()=>{const v=$('#u').value;wSite=k;render();$('#u').value=v;$('#u').focus()}},l)))
  return h('main.empty',{},h('div.mona.big',{},face('smile'),h('div.bub',{},h('h1',{},who().hi),h('p',{},'Donne-moi ton pseudo : je récupère tes parties, Stockfish les analyse ici, sur ton ordinateur, et je t’explique chaque coup.'),
      h('form.who',{onsubmit:e=>{e.preventDefault();set[wSite==='cc'?'cc':'user']=e.target.u.value.trim();set.fresh=true;saveSet();pull(30)}},seg,
        h('div.row',{},h('input',{id:'u',name:'u',value:(wSite==='cc'?set.cc:set.user)||'','aria-label':'Ton pseudo '+SITE[wSite],placeholder:'Ton pseudo '+SITE[wSite],autocomplete:'off',autocapitalize:'off',spellcheck:'false',required:true}),h('button.main',{disabled:fetching},fetching?'Recherche…':'C’est parti'))))),
    h('section.panel.note',{},'Tu as déjà Contrecoup sur un autre appareil ? Retrouve ici tes parties, déjà analysées. ',h('button.link',{onclick:()=>go('sync','neuf')},'Relier cet appareil')),
    h('section.panel.pickw',{},h('h2',{},'Choisis ton coach'),coachPick(who().id,id=>{set.coach=id;stamp();saveSet();look();$('.mona.big .face').replaceWith(face('smile'));$('.mona.big h1').textContent=who().hi})),
    h('button.dropbig',{onclick:()=>picker.click()},h('b',{},'Ou dépose un fichier PGN ici'),h('span.dim',{},'De Lichess, de chess.com ou d’ailleurs, avec une ou plusieurs parties.')),
    h('div.row',{},h('button.link',{onclick:async()=>{const f=await importText(SAMPLE,true);if(f[0])go('game',f[0].id)}},"Essayer avec une partie d'exemple"),h('button.link.dim',{onclick:restorePick},'Restaurer une sauvegarde')))}
const favNote=()=>!set.fresh?null:h('section.panel.note',{},h('b',{},'Garde cette page sous la main. '),`${matchMedia('(pointer:coarse)').matches?'Ajoute-la à ton écran d’accueil depuis le menu de ton navigateur':`Ajoute-la à tes favoris (${/Mac/.test(navigator.platform)?'Cmd':'Ctrl'} + D)`} : tes parties et leurs analyses t’y attendront.`,location.protocol==='file:'&&' Laisse aussi le fichier Contrecoup à sa place : si tu le déplaces ou le renommes, l’historique ne suit pas.',' ',h('button.link',{onclick:()=>{delete set.fresh;saveSet();render()}},'C’est fait'))
let plat='all'
/* Période du tableau de bord. o : 0 = en cours, -1 = la précédente… */
export let per={k:'all',o:0}
const D0=(y,m,d)=>new Date(y,m,d),capi=t=>t[0].toUpperCase()+t.slice(1)
export function range(p){const n=new Date,y=n.getFullYear(),m=n.getMonth(),d=n.getDate(),o=p.o||0
  if(p.k==='day')return[+D0(y,m,d+o),+D0(y,m,d+o+1)]
  if(p.k==='week'){const w=d-(n.getDay()+6)%7+7*o;return[+D0(y,m,w),+D0(y,m,w+7)]}
  if(p.k==='month')return[+D0(y,m+o,1),+D0(y,m+o+1,1)]
  if(p.k==='year')return[+D0(y+o,0,1),+D0(y+o+1,0,1)]
  return p.k==='own'?[p.a,p.b]:[-Infinity,Infinity]}
const inR=(g,[a,b])=>g.date>=a&&g.date<b,before1=p=>p.k==='own'?[2*p.a-p.b,p.a]:range({...p,o:p.o-1})
function perName(p){const[a,b]=range(p),A=new Date(a),l=x=>new Date(x).toLocaleDateString('fr-FR',{day:'numeric',month:'long',...(new Date(x).getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})}).replace(/^1 (?=[a-zéû]+( \d{4})?$)/,EN?'1 ':'1er ')
  return p.k==='day'?p.o===0?'Aujourd’hui':p.o===-1?'Hier':capi(A.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})):p.k==='month'?capi(A.toLocaleDateString('fr-FR',{month:'long',year:'numeric'})):p.k==='year'?String(A.getFullYear()):(z=>A.getMonth()===z.getMonth()&&A.getFullYear()===z.getFullYear()?`Du ${A.getDate()===1&&!EN?'1er':A.getDate()} au ${l(b-36e5*12)}`:`Du ${l(a)} au ${l(b-36e5*12)}`)(new Date(b-36e5*12))}
function pickDates(){const iso=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},[a,b]=per.k==='all'?range({k:'month',o:0}):range(per),day0=v=>{const[y,m,d]=v.split('-').map(Number);return y>1900&&y<3000?D0(y,m-1,d):null}
  const A=h('input',{type:'date',value:iso(a),max:iso(Date.now())}),B=h('input',{type:'date',value:iso(Math.min(b-1,Date.now())),max:iso(Date.now())})
  dialog('Choisir les dates',h('div.form',{},h('label',{},'Du',A),h('label',{},'Au',B)),[['Afficher',()=>{let x=day0(A.value),y=day0(B.value);if(!x||!y){toast('Indique les deux dates.',true);return false}if(x>y)[x,y]=[y,x];per={k:'own',o:0,a:+x,b:+D0(y.getFullYear(),y.getMonth(),y.getDate()+1)};render()}]])}
/* first : date la plus ancienne ; note : ce que contient la période */
export const perBar=(first,note)=>perCtl(per,p=>{per=p;render()},first,note,true)
function perCtl(per,to,first,note,own){const R=range(per),set1=k=>to({k,o:0}),mv=d=>to({...per,o:per.o+d}),nav=!['all','own'].includes(per.k)
  return h('div.per',{},h('div.seg',{role:'group','aria-label':'Période'},[['all','Tout'],['day','Jour'],['week','Semaine'],['month','Mois'],['year','Année']].map(([k,l])=>h('button',{'aria-pressed':String(per.k===k),'data-z':k,onclick:()=>set1(k)},l)),own&&h('button',{'aria-pressed':String(per.k==='own'),onclick:pickDates},'Dates')),
    per.k!=='all'&&h('div.pern',{},nav&&h('button.pa',{'aria-label':'Période précédente',title:'Période précédente',disabled:!(R[0]>first),onclick:()=>mv(-1)},'‹'),h('b',{},perName(per)),nav&&h('button.pa',{'aria-label':'Période suivante',title:'Période suivante',disabled:per.o>=0,onclick:()=>mv(1)},'›'),
      note&&h('span.dim',{},note)))}
/* n : parties analysées dans la période ; more : jouées mais pas dans l'app */
const perNote=(n,more)=>[n?`${n} partie${n>1?'s':''} analysée${n>1?'s':''}`:'aucune partie analysée',more>0&&[`, ${more} jouée${more>1?'s':''} en plus. `,h('button.link',{onclick:settings},'En récupérer plus')]]
function home(){
  if(!games.length)return welcome()
  const speeds=['Tous',...['Bullet','Blitz','Rapide','Classique','Correspondance','Autre'].filter(s=>games.some(g=>speed(g.h)===s))];if(!speeds.includes(filt))filt='Tous'
  const two=games.some(g=>g.cc)&&games.some(g=>g.lichess);if(!two)plat='all'
  const list=games.filter(g=>(filt==='Tous'||speed(g.h)===filt)&&(plat==='all'||(plat==='cc')===!!g.cc)),done=list.filter(g=>g.rev&&mine(g)&&!g.out),aside=list.filter(g=>g.out).length,me=done.filter(g=>enough(g,mine(g))).reverse()
  return h('main',{},
    h('div#queue.queue',{hidden:true},h('span#qt'),h('button.link',{onclick:()=>{paused=!paused;render();run()}},paused?'Reprendre':'Mettre en pause après cette partie')),
    route.v==='home'&&(favNote()||syncNote()||bkNote()),
    route.v==='home'&&me.length>0&&perBar(Math.min(...list.map(g=>g.date).filter(Boolean),histNow()?Object.keys(hist.g).reduce((m,t)=>Math.min(m,+t),1/0):1/0),perNote(me.filter(g=>inR(g,range(per))).length,per.k!=='all'&&filt==='Tous'&&plat==='all'&&hist?.who===histWho()?(T=>Object.keys(hist.g).filter(t=>inR({date:+t},range(per))&&!T.has(+t)).length)(new Set(games.map(g=>g.date))):0)),
    (two||speeds.length>2)&&h('div.filters',{},two&&h('div.seg',{role:'group','aria-label':'Site'},[['all','Tous les sites'],['li','Lichess'],['cc','chess.com']].map(([k,l])=>h('button',{'aria-pressed':String(k===plat),onclick:()=>{plat=k;shown=40;render()}},l))),
      speeds.length>2&&h('div.seg',{role:'group','aria-label':'Cadence'},speeds.map(s=>h('button',{'aria-pressed':String(s===filt),onclick:()=>{filt=s;shown=40;render()}},s==='Tous'?'Toutes':spd(s))))),
    route.v==='games'?h('section',{},h('h2.lh',{},`${list.length} partie${list.length>1?'s':''} jouée${list.length>1?'s':''}`,aside>0&&h('small',{},`dont ${aside} non comptée${aside>1?'s':''}`)),h('div.list',{},list.slice(0,shown).map(row)),list.length>shown&&h('button',{onclick:()=>{shown+=60;render()}},`Afficher plus (${list.length-shown})`)):
    me.length?progress(me,done.filter(g=>inR(g,range(per))&&!enough(g,mine(g))).length,list.filter(g=>!g.out)):h('section.panel.note',{},known1()?`Ta progression s'affichera ici après l'analyse de tes parties. Pseudo suivi : ${[set.user,set.cc].filter(Boolean).join(' et ')}.`:'Indique ton pseudo pour suivre ta progression.',' ',h('button.link',{onclick:settings},known1()?'Changer de pseudo':'Ajouter mon pseudo')))}
/* Combien de parties, et comment elles se finissent */
function tally(L){const N={v:0,d:0,l:0},E={v:{},l:{}};let k=0;for(const g of L){const c=mine(g),r=c&&outcome(g,c);if(!r)continue;k++;N[r]++;const e=ending(g);if(E[r]&&e?.p)E[r][e.p]=(E[r][e.p]||0)+1}
  if(!k)return null;const NUL=EN?String.raw`draw`:String.raw`nulle`,pl=(n,w)=>`${n} ${w}${n>1?(w.endsWith('s')?'es':'s'):''}`,how=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([p,n])=>`${n} ${p}`).join(', ')
  return box('tour','Tes résultats','.six',h('div.lead2',{},h('b.big-n',{},Math.round((N.v+N.d/2)/k*100)+' %'),h('span.dim',{},`des points gagnés, sur ${pl(k,'partie')}`)),
    h('div.vdl',{role:'img','aria-label':[pl(N.v,'victoire'),pl(N.d,NUL),pl(N.l,'défaite')].join(', ')},[['v',N.v],['d',N.d],['l',N.l]].map(([c,n])=>n>0&&h('i.'+c,{style:`flex:${n}`}))),
    h('div.how',{},[['v',N.v,'victoire',how(E.v)],['d',N.d,NUL,''],['l',N.l,'défaite',how(E.l)]].map(([c,n,w,t])=>n>0&&h('div',{},h('i.tp.sm.tp-'+c,{'aria-hidden':'true'}),h('b',{},pl(n,w)),h('span.dim',{},t)))))}
/* Décompte léger de toutes les parties : date, résultat, durée et cadence, sans les coups.
   On part des plus récentes, puis on remonte par paquets jusqu'à la première ; si l'app se ferme en route, la suite reprend la fois d'après. */
let hist=null,histBusy=false
const histWho=()=>[set.user,set.cc].map(x=>(x||'').trim().toLowerCase()).join('|'),histNow=()=>hist?.who===histWho()?hist:null
async function pullHist(loud){if(histBusy||!known1())return;histBusy=true;if(atHome())render()
  const who=histWho(),old=histNow(),H=old?.v===2?{...old,g:{...old.g},s:{...old.s}}:{v:2,who,g:{...old?.g},s:{},from:old?.from??Date.now(),li:0,lo:0,la:0,cc:0,cm:0,ca:0},t0=Date.now(),u=set.user?.trim().toLowerCase(),c=set.cc?.trim().toLowerCase(),safe=36e5*6
  const put=(x,cc)=>{if(x){H.g[x[0]]=x[1];H.s[x[0]]=[x[2],x[3],cc]}},ym=t=>new Date(t).getUTCFullYear()*100+new Date(t).getUTCMonth()+1
  const keep=async()=>{const f=Math.max(u&&!H.la?H.lo||t0:0,c&&!H.ca?H.cm?Date.UTC(Math.floor(H.cm/100),H.cm%100-1,1):t0:0);H.from=Math.min(H.from,f);if(who===histWho()){const first=!hist?.s||hist.who!==who;hist=structuredClone(H);await setKey('hist',hist);touch('jours');if(first&&atHome())render()}}
  try{if(u){const page=async o=>{const q=new URLSearchParams({moves:'false',tags:'false',perfType:'ultraBullet,bullet,blitz,rapid,classical,correspondence',...o}),L=(await(await ask(`https://lichess.org/api/games/user/${encodeURIComponent(u)}?${q}`,'Lichess',u,{headers:{Accept:'application/x-ndjson'}})).text()).split('\n').filter(x=>x.trim()).map(x=>{try{return JSON.parse(x)}catch{return null}}).filter(x=>x?.createdAt);for(const j of L)put(liGame(j,u),0);return L}
      if(H.li){await page({max:3000,since:H.li-safe});H.li=t0;await keep()}
      for(let k=0;k<12&&!H.la;k++){const L=await page({max:500,...(H.li?{until:H.lo-1}:{})});if(!H.li)H.li=t0;if(L.length)H.lo=Math.min(H.lo||1/0,...L.map(x=>x.createdAt));if(L.length<500)H.la=1;await keep()}}
    if(c){const A=((await(await ask(`https://api.chess.com/pub/player/${encodeURIComponent(c)}/games/archives`,'chess.com',c)).json()).archives||[]).filter(a=>a.startsWith('https://api.chess.com/pub/player/')).map(a=>[/\/(\d{4})\/(\d\d)$/.exec(a),a]).filter(x=>x[0]).map(([m,a])=>[+m[1]*100+ +m[2],a]).sort((x,y)=>y[0]-x[0])
      const month=async([m,a])=>{for(const g of(await(await ask(a,'chess.com',c)).json()).games||[])if(g.rules==='chess'&&g.pgn)put(ccGame(g,c),1);H.cm=Math.min(H.cm||1/0,m)}
      if(H.cc){const lim=ym(H.cc-safe);for(const x of A.filter(x=>x[0]>=lim))await month(x);H.cc=t0;await keep()}
      if(!H.ca){const L=A.filter(x=>!H.cm||x[0]<H.cm).slice(0,36);for(const x of L){await month(x);if(!H.cc)H.cc=t0;await keep()}if(!A.some(x=>x[0]<H.cm)||!A.length){H.ca=1;if(!H.cc)H.cc=t0;await keep()}}}}
  catch(e){console.warn(e);if(loud)toast(e.message,true)}
  histBusy=false;if(atHome())render()}
export const histOut=()=>{const H=histNow();return H?.v===2?cleanHist(H):null}
export async function histIn(x){x=cleanHist(x);if(!x||x.who!==histWho())return;hist=joinHist(histNow(),x);await setKey('hist',hist)}
/* Toutes les parties connues, importées ou seulement comptées : [heure, secondes, cadence, site] */
function played(){const H=histNow(),E=[],seen=new Set;for(const g of games)if(g.date&&mine(g)){seen.add(g.date);const x=H?.s?.[g.date];E.push([g.date,x?.[0]??gameSecs(g),SP.indexOf(speed(g.h)),g.cc?1:0])}
  for(const t in H?.g)if(!seen.has(+t)){const x=H.s?.[t];E.push([+t,x?.[0]??null,x?.[1]??5,x?.[2]??0])}return E}
const byDay=()=>known1()&&(()=>pullHist(true)),regular=()=>daysBox(box,games.filter(mine).map(g=>[g.date,outcome(g,mine(g)),histNow()?.s?.[g.date]?.[0]??gameSecs(g)]),histNow(),{busy:histBusy,count:byDay()})
/* Le zoom du temps de jeu est à part : il suit la période du haut, jusqu'à ce qu'on en choisisse une autre dans l'encadré */
let tz=null,tzOf=null,tBox=null;const tUnit={}
const spent=()=>{if(tzOf!==per){tz=null;tzOf=per}const p=tz||per,redo=()=>{const k=document.activeElement?.dataset?.z,old=tBox,n=spent();old.replaceWith(n);if(k)n.querySelector(`[data-z=${k}]`)?.focus({preventScroll:true})},to=x=>{tz=x;redo()},H=histNow(),E=played().filter(x=>(filt==='Tous'||SP[x[2]]===filt)&&(plat==='all'||(plat==='cc')===!!x[3]));return tBox=timeBox(box,E,range(p),{k:p.k,nav:E.length>0&&perCtl(p,to,E.reduce((m,x)=>Math.min(m,x[0]),1/0)),unit:tUnit[p.k],setUnit:u=>{tUnit[p.k]=u;redo()},busy:histBusy,count:byDay(),own:H?.v!==2,from:H?.v===2?H.from:Math.min(...E.map(x=>x[0])),prev:p.k==='all'||p.k==='own'?null:before1(p),split:filt==='Tous'?spd:null,zoom:to})}
/* Un encadré du tableau de bord, avec sa petite pièce en pixels */
export const box=(piece,title,cls,...k)=>h('div.panel.box'+cls,{},h('div.ph',{},h('h2',{},title),h('i.px.px-'+piece,{'aria-hidden':'true'})),...k)
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null
const spd=s=>EN?{Rapide:String.raw`Rapid`,Classique:String.raw`Classical`,Correspondance:String.raw`Correspondence`,Autre:String.raw`Other`}[s]||s:s
const RAP={Bullet:'en bullet',Blitz:'en blitz',Rapide:'en rapide',Classique:'en classique',Correspondance:'par correspondance',Autre:''}
/* Victoires (+) ou défaites (−) d'affilée, en partant de la dernière partie */
function runOf(L){let n=0;for(const g of L){const c=mine(g),r=c&&outcome(g,c);if(!r)continue;const s=r==='v'?1:r==='l'?-1:0;if(!s||n*s<0)break;n+=s}return n}
/* Jusqu'à 150 parties, un carré par partie. Au-delà, un point par jour, semaine ou mois, à sa vraie place dans le temps ; un clic ouvre cette période. */
export const zoom=(a,b)=>{per={k:'own',o:0,a,b};render();scrollTo(0,0)}
function long(L,lab,pick,round){const t0=L[0].g.date,B=L.length>150&&t0?buckets(t0,L.at(-1).g.date):null
  if(!B||B.length<12)return{labels:L.map(x=>lab(x.g)),dots:{name:'Une partie',v:L.map(x=>x.dot)},v0:L.map(x=>x.v),onpick:pick}
  let i=0,v=null;const D=[],V=[],T=[];for(const b of B){const G=[];while(i<L.length&&L[i].g.date<b.e){const x=L[i++];if(x.dot!=null)G.push(x.dot);v=x.v??v}
    D.push(G.length?round(avg(G)):null);V.push(v);T.push({t:`${b.t}, ${G.length?`${G.length} partie${G.length>1?'s':''}`:'aucune partie'}`,d:day(b.s),id:[b.s,b.e]})}
  return{labels:T,dots:{name:B.u==='d'?'Moyenne du jour':B.u==='w'?'Moyenne de la semaine':'Moyenne du mois',v:D},v0:V,onpick:([a,b])=>zoom(a,b)}}
function progress(full,short,list){
  const R=range(per),all=per.k==='all',me=full.filter(g=>inR(g,R)),past1=all?[]:full.filter(g=>inR(g,before1(per))),SF=full.map(g=>g.rev[mine(g)]),S=me.map(g=>g.rev[mine(g)]),N=10,last=all?S.slice(-N):S,before=all?S.slice(-2*N,-N):past1.map(g=>g.rev[mine(g)]),cmp=before.length>=(all?5:3)
  if(!me.length)return h('section.dash',{},h('section.panel.note.six2',{},'Aucune partie analysée sur cette période. ',h('button.link',{onclick:()=>{per={k:'all',o:0};render()}},'Tout afficher')),spent(),regular())
  const A=avg(last.map(s=>s.acc)),A0=cmp?avg(before.map(s=>s.acc)):null,okF=full.filter(g=>counts(g,mine(g))&&!(g.date>=R[1])).map(g=>[g,mine(g)]),okP=okF.filter(x=>inR(x[0],R)),ok=okP.length?okP:okF,grp={}
  for(const x of ok.slice(-30))(grp[groupOf(x[0])]??=[]).push(x)
  const main=Object.keys(grp).sort((a,b)=>grp[b].length-grp[a].length)[0],GF=okF.filter(x=>groupOf(x[0])===main),LF=GF.map((_,i)=>level(GF.slice(Math.max(0,i-19),i+1))),k0=all?0:GF.findIndex(x=>x[0].date>=R[0]),GM=k0<0?[]:GF.slice(k0),LV=k0<0?[]:LF.slice(k0),now=LF.at(-1),past=all?(GF.length>=25?LF[GF.length-21]:null):(k0>0?LF[k0-1]:null),r10=v=>Math.round(v/10)*10
  const nm1=k=>RAP[k.slice(2)]+(new Set(Object.keys(grp).map(x=>x.slice(0,2))).size>1?` sur ${SITE[k.slice(0,2)]}`:''),others=Object.keys(grp).filter(k=>k!==main).map(k=>[k,level(okF.filter(x=>groupOf(x[0])===k))]).filter(x=>x[1]),nul=me.length-okP.length
  const delta=(a,b,d,u)=>b==null?null:h('span.delta',{},Math.abs(a-b)<.05?all?'comme avant':'comme la période d’avant':`${a-b>=0?'+':'−'}${num(Math.abs(a-b),d)}${u} `+(all?`par rapport aux ${before.length} précédentes`:'par rapport à la période d’avant'))
  const errs=s=>['mistake','miss','blunder'].reduce((n,k)=>n+(s.counts[k]||0),0),ER=avg(last.map(errs)),ER0=cmp?avg(before.map(errs)):null
  const at0=full.indexOf(me[0]),roll=f=>S.map((_,q)=>{const i=q+at0;return SF.length>=10&&i<4?null:avg(SF.slice(Math.max(0,i-9),i+1).map(f))}),lab=g=>({t:`${day(g.date)}, contre ${opp(g)}`,d:day(g.date),id:g.id}),labels=me.map(lab)
  const tot={};for(const s of S)for(const k in s.counts)tot[k]=(tot[k]||0)+s.counts[k]
  const nm=S.reduce((n,s)=>n+s.n,0),ph=[['ouv','Ouverture'],['milieu','Milieu de jeu'],['fin','Finale']].map(([k,l])=>{let w=0,n=0;for(const s of S){const p=s.phases[k];if(p){w+=p.acc*p.n;n+=p.n}}return{k,l,a:n?w/n:null,n}}).filter(p=>p.n)
  const weak=ph.filter(p=>p.n>=15).sort((a,b)=>a.a-b.a)[0]
  const op={};for(const g of me){const n=/London System/.test(g.rev.opening)?'London System':(g.rev.opening||'').split('|')[1]?.split(':')[0]||g.h.Opening?.split(':')[0];if(!n)continue;const c=mine(g),o=op[n+c]??={n:ouvName('|'+n),c,k:0,p:0,a:[]};o.k++;const r=outcome(g,c);o.p+=r==='v'?1:r==='d'?.5:0;o.a.push(g.rev[c].acc)}
  const ops=Object.values(op).sort((a,b)=>b.k-a.k).slice(0,8),max=Math.max(...Object.keys(K).map(k=>tot[k]||0)),few=!all?`${last.length} partie${last.length>1?'s':''}`:last.length<N?`tes ${last.length} parties analysées`:'tes 10 dernières parties'
  let lastBad=null;for(const g of[...me].reverse()){const c=mine(g),i=g.rev.moves.findIndex((m,i)=>m.k==='blunder'&&g.moves[i].color===c);if(i>=0){lastBad=[g,i];break}}
  const comp=now?[['Classement',now.rating],['Résultats',now.results],['Coups',now.moves]].filter(x=>x[1]):[]
  const word=weak&&ph.length>1?(all?`En ce moment, c’est ${{ouv:'l’ouverture',milieu:'le milieu de jeu',fin:'la finale'}[weak.k]} qui te coûte le plus : ${num(weak.a)} % de précision.`:`Sur cette période, c’est ${{ouv:'l’ouverture',milieu:'le milieu de jeu',fin:'la finale'}[weak.k]} qui te coûte le plus : ${num(weak.a)} % de précision.`):all?'Joue encore quelques parties, et je te dirai où tu perds le plus de points.':'Trop peu de coups sur cette période pour dire où tu perds le plus de points.'
  const L20=me.slice(-20),pick=id=>go('game',id),cn=(...k)=>L20.map(g=>k.reduce((n,x)=>n+(g.rev[mine(g)].counts[x]||0),0))
  return h('section.dash',{},
    h('div.panel.word',{},face('smile'),h('div.wt',{},h('span.dim',{},greet(runOf(list))),h('b',{},word)),h('div.row',{},lastBad&&h('button.main',{onclick:()=>go('game',lastBad[0].id,lastBad[1]+1)},'Revoir ma dernière gaffe'),h('button',{onclick:pickCoach},'Changer de coach'))),
    box('roi',(R[1]>Date.now()?'Niveau actuel ':'Niveau à la fin de la période ')+(main?nm1(main):''),'.lvl',h('div.lv',{},h('div.lvn',{},h('b.big-n.xl',{},now?'≈ '+r10(now.v):'–'),
        now?h('span.dim',{},past&&(r10(now.v)===r10(past.v)?(all?'stable en 20 parties, ':'stable sur la période, '):`${now.v-past.v>=0?'+':'−'}${Math.abs(r10(now.v)-r10(past.v))} `+(all?'en 20 parties, ':'sur la période, ')),`entre ${Math.max(now.inCc?100:400,r10(now.v-1.3*now.sd))} et ${r10(now.v+1.3*now.sd)}`):h('span.dim',{},'Il faut au moins 3 parties gagnées ou perdues.'),
        now&&h('span.dim',{},now.inCc?`Échelle chess.com, soit ≈ ${r10(now.li)} sur Lichess.`:`Échelle Lichess, soit ≈ ${r10(now.cc)} sur chess.com.`),
        comp.length>1&&h('div.comp',{},comp.map(([l,v])=>h('div',{},h('span.dim',{},l),h('b',{},String(r10(v)))))),
        (others.length>0||nul>0||short>0)&&h('p.dim.small',{},others.length>0&&`Ailleurs : ${others.map(([k,l])=>`≈ ${r10(l.v)} ${nm1(k)}`).join(', ')}. `,(nul>0||short>0)&&`Non comptées : ${[nul>0&&`${nul} nulle${nul>1?'s':''}`,short>0&&`${short} trop courte${short>1?'s':''}`].filter(Boolean).join(' et ')}.`),
        h('details.why',{},h('summary',{},'Comment c’est calculé'),h('p.dim.small',{},'Trois mesures combinées selon leur fiabilité : ton classement, tes résultats face au niveau de tes adversaires, et la qualité de tes coups comparée à celle de vrais joueurs à la même cadence. Une partie seule (les carrés) fait bouger l’estimation autour de ton niveau : un peu vers le haut si elle est propre, nettement vers le bas si les erreurs s’accumulent. Sur un compte récent, le classement de départ est peu fiable : l’app attend qu’il se stabilise. Lichess affiche 1500 aux comptes sans partie classée : ce chiffre est ignoré.'))),
      GM.length>(all?2:1)?lineChart({height:250,...long(GM.map(([g,c],i)=>({g,dot:elo(g,c),v:LV[i]&&r10(LV[i].v)})),lab,pick,x=>Math.round(x)),lines0:{name:'Ton niveau',c:'var(--s1)'}}):h('p.dim.well',{},all?'La courbe apparaît à partir de trois parties gagnées ou perdues.':'Pas assez de parties gagnées ou perdues sur cette période pour tracer la courbe.'))),
    regular(),spent(),
    box('fou','Précision','.six',h('div.lead2',{},h('b.big-n',{},num(A)+' %'),h('span.dim',{},`sur ${few}`,delta(A,A0,1,' pt'))),
      me.length>1?lineChart({height:180,min:0,max:100,unit:' %',...long(((V)=>me.map((g,i)=>({g,dot:S[i].acc,v:V[i]})))(roll(s=>s.acc)),lab,pick,x=>x),lines0:{name:'Moyenne sur 10 parties',c:'var(--s2)'}}):h('p.dim.well',{},'La courbe apparaît à partir de deux parties analysées.')),
    box('couche','Erreurs et gaffes','.six',h('div.lead2',{},h('b.big-n',{},num(ER)),h('span.dim',{},'par partie',delta(ER,ER0,1,''))),
      me.length>20&&!all&&h('span.dim.small',{},'Les 20 dernières parties de la période'),unitChart({height:180,labels:L20.map(lab),series:[{name:'Gaffes',v:cn('blunder'),c:'var(--u1)'},{name:'Erreurs et occasions ratées',v:cn('mistake','miss'),c:'var(--u2)'}],onpick:pick})),
    tally(list.filter(g=>inR(g,R))),
    box('pion','Précision par phase','.six',h('div.phs',{},ph.map(p=>h('div'+(p===weak&&ph.length>1?'.low':''),{},h('span',{},p.l),h('b',{},num(p.a)+' %'),h('i',{},h('span',{style:`width:${p.a}%`})))))),
    box('cavalier','Tes coups','.six',h('table.bars',{},Object.keys(K).filter(k=>k!=='forced').map(k=>h('tr',{},h('td',{},badge(k)),h('th',{scope:'row'},all&&['brilliant','great'].includes(k)&&tot[k]?h('button.link',{title:'Voir ces coups',onclick:()=>{pal={k,scope:'all'};go('palmares')}},K[k][1]):K[k][1]),h('td.bar',{},h('span',{style:`width:${(tot[k]||0)/max*100}%;background:var(--${k})`})),h('td.n',{},String(tot[k]||0)),h('td.n.dim',{},num((tot[k]||0)/nm*100)+' %')))),
      h('details.why',{},h('summary',{},'Comment les coups sont classés'),h('p.dim.small',{},'Avec les seuils publiés par chess.com. On regarde combien de chances de gain chaque coup fait perdre, selon l’avantage et le niveau du joueur : jusqu’à 2 %, excellent ; 5 %, bon ; 10 %, imprécision ; 20 %, erreur ; au-delà, gaffe. Brillant : un bon sacrifice de pièce. Très fort : le seul coup qui sauve ou qui gagne. Occasion ratée : l’adversaire s’était trompé et le gain est passé. Chess.com garde une partie de sa formule secrète, donc un coup peut être classé autrement chez lui.'))),
    ops.length>0&&box('dame','Tes ouvertures','.six',h('table.ops',{},h('tr',{},['Ouverture','Parties','Score','Précision'].map(x=>h('th',{scope:'col'},x))),ops.map(o=>h('tr',{},h('td',{},h('i.side.'+o.c,{title:o.c==='w'?'Avec les blancs':'Avec les noirs'}),o.n),h('td.n',{},String(o.k)),h('td.n',{},Math.round(o.p/o.k*100)+' %'),h('td.n',{},num(avg(o.a))+' %'))))))}
const opp=g=>{const c=mine(g);return(c==='w'?g.h.Black:c==='b'?g.h.White:`${g.h.White} – ${g.h.Black}`)||'?'}
function row(g){const c=mine(g),r=c&&outcome(g,c),s=c&&g.rev?.[c],o=g.rev?.opening?ouvName(g.rev.opening):g.h.Opening||'',e=ending(g),n=Math.ceil(g.moves.length/2),el=c&&rated(g,c==='w'?'b':'w')
  const how=!e?.t?'Terminée':e.k==='temps'?(r==='v'?'Gagné au temps':r==='l'?'Perdu au temps':'Au temps'):e.t,ic={mat:'mat',abandon:'abandon',temps:'temps',tempsnul:'temps',rep:'rep',quit:'quit'}[e?.k]||(r==='d'?String.raw`nulle`:null)
  return h('div.game'+(g.out?'.out':''),{},h('button.open',{onclick:()=>go('game',g.id)},h('i.tp.tp-'+(r||'x'),{role:'img','aria-label':{v:'Victoire',l:'Défaite',d:'Nulle'}[r]||g.h.Result||'',title:{v:'Victoire',l:'Défaite',d:'Nulle'}[r]||''}),
    h('span.g2.g-op',{},h('b',{},c&&h('i.side.'+c,{title:c==='w'?'Tu avais les blancs':'Tu avais les noirs'}),opp(g),el&&h('small',{title:el.raw},el.t)),h('span.dim',{},o||'Ouverture non reconnue')),
    h('span.g2.g-end',{},h('b',{},ic&&h('i.ic.ic-'+ic),how),h('span.dim',{},`${n} coup${n>1?'s':''}`)),
    h('span.g2.g-when',{},h('b',{},day(g.date)),h('span.dim',{},[speed(g.h)!=='Autre'&&spd(speed(g.h)),games.some(x=>x.cc)&&(g.cc?'chess.com':g.lichess&&'Lichess')].filter(Boolean).join(', '))),
    g.rev?[h('span.ks',{},['brilliant','great','mistake','miss','blunder'].map(k=>{const n=c?s.counts[k]:(g.rev.w.counts[k]||0)+(g.rev.b.counts[k]||0);return n?h('span',{},badge(k),String(n)):null})),
      h('span.nums',{},s?.acc!=null?[h('b',{},num(s.acc)+' %'),h('span.dim',{},g.out?'Non comptée':!enough(g,c)?'Partie courte':'≈ '+elo(g,c)+' '+unit(g))]:h('span.dim',{},'Analysée'))]
     :g.err?h('span.dim.st',{},'Analyse échouée'):busy===g?h('span.pbar.st',{'data-prog':g.id},h('b',{},'0 %')):h('span.dim.st',{},'En attente')),
    h('button.x',{title:'Ne plus compter ou supprimer','aria-label':'Ne plus compter ou supprimer la partie contre '+opp(g),onclick:()=>del(g)},'×'))}
async function aside(g){g.out=!g.out;g.outAt=Date.now();await save(g);toast(g.out?'Cette partie ne compte plus dans ta progression':'Cette partie compte à nouveau');render()}
function del(g){dialog('Que faire de cette partie ?',h('p',{},mine(g)?(g.out?`La partie contre ${opp(g)} n’est pas comptée. Tu peux la compter à nouveau, ou l’effacer avec son analyse.`:`Contre ${opp(g)}. Si tu ne la comptes plus, elle reste dans ta liste avec son analyse, mais ne joue plus sur ton niveau ni sur tes graphiques. Si tu la supprimes, elle disparaît.`):`La partie contre ${opp(g)} et son analyse seront effacées de ton historique.`),
  [['Supprimer',async()=>{games=games.filter(x=>x!==g);bury(g.id,0);await drop(g.id);render()},mine(g)?'.danger':'.main'],mine(g)&&[g.out?'Compter à nouveau':'Ne plus compter',()=>aside(g)]].filter(Boolean))}

/* ---------- Analyse d'une partie ---------- */
function gameView(){if(tab==='bilan'&&cur().rev&&line){line=null;live(null)}const g=cur(),top=bd.flip?'w':'b',R=g.rev
  const strip=c=>h('div.strip',{},h('i.side.'+c),h('b',{},g.h[c==='w'?'White':'Black']||'?'),(r=>h('span.dim',blank(g,c)?{title:'Compte sans partie classée'}:{title:r?.raw},blank(g,c)?'non classé':r?.t||''))(rated(g,c)),h('span.cap',{'data-cap':c}),h('span.clk',{'data-clk':c}))
  const board=buildBoard();bd.can=()=>true;bd.onmove=free;bd.pick=pickPromo
  const panel=!R?h('aside.side-p.wait',{},g.err?[h('h2',{},"L'analyse n'a pas abouti"),h('p',{},g.err),h('button.main',{onclick:()=>{delete g.err;render();run()}},'Relancer l’analyse')]:[h('h2',{},'Stockfish analyse la partie'),h('div.pbar.big',{'data-prog':g.id},h('b',{},busy===g?Math.round(prog*100)+' %':'En attente')),h('p.dim',{},'Tu peux déjà parcourir les coups. Les notes arrivent à la fin.'),h('div#coach'),paused&&!busy&&h('button',{onclick:()=>{paused=false;render();run()}},'Reprendre les analyses')])
   :h('aside.side-p',{},h('div.seg',{role:'group'},[['bilan','Bilan'],['coups','Coup par coup']].map(([k,l])=>h('button',{'aria-pressed':String(tab===k),onclick:()=>{tab=k;render()}},l))),
     tab==='bilan'?bilan(g):[h('div#coach'),h('div.moves',{},pairs(g))],h('div#graph',{},evalGraph(g,R.moves,p=>{line=null;live(null);tab='coups';ply=p;render()})))
  return h('main.review',{},h('div.left',{},h('div.bw',{},h('div.ebar'+(bd.flip?'.flip':''),{},h('span'),h('em')),h('div.bcol',{},strip(top),board,strip(top==='w'?'b':'w')))
     ,h('div.nav',{},[['⏮','Début',()=>step(-1e4)],['◀','Coup précédent',()=>step(-1)],['▶','Coup suivant',()=>step(1)],['⏭','Fin',()=>step(1e4)]].map(([t,l,f])=>h('button',{'aria-label':l,title:l,onclick:f},t)),
      h('button#back.main',{hidden:true,onclick:exitLine}),h('button.nx-h',{onclick:()=>{bd.flip=!bd.flip;render()}},'Retourner'),(g.lichess||g.link)&&h('a.nx-h',{href:chessLink(g.link)||'https://lichess.org/'+encodeURIComponent(g.id),target:'_blank',rel:'noreferrer'},g.link?'Voir sur chess.com':'Voir sur Lichess'))),panel)}
function bilan(g){const R=g.rev,cols=['w','b'],nm=c=>g.h[c==='w'?'White':'Black']||'?',key=g.moves.map((m,i)=>i).filter(i=>LOUD.includes(R.moves[i].k)&&(R.moves[i].k!=='inaccuracy'))
  const jump=(k,c)=>{const l=g.moves.map((m,i)=>i).filter(i=>g.moves[i].color===c&&R.moves[i].k===k);if(!l.length)return;line=null;ply=(l.find(i=>i+1>ply)??l[0])+1;tab='coups';render()}
  return h('div.bilan',{},h('table',{},h('tr',{},h('td'),cols.map(c=>h('th',{scope:'col'},h('i.side.'+c),nm(c)))),
    h('tr.bigr',{},h('th',{scope:'row'},'Précision'),cols.map(c=>h('td',{},R[c].acc==null?'–':num(R[c].acc)+' %'))),h('tr.bigr',{},h('th',{scope:'row',title:'Ton niveau de jeu sur cette seule partie, à prendre comme un ordre de grandeur'},unit(g)==='Lichess'?'Elo Lichess estimé':'Elo chess.com estimé'),cols.map(c=>h('td',{},elo(g,c)?'≈ '+elo(g,c):'–'))),
    h('tr.eqr',{},h('th',{scope:'row'},unit(g)==='Lichess'?'Soit sur chess.com':'Soit sur Lichess'),cols.map(c=>h('td',{},elo(g,c)?'≈ '+elo2(elo(g,c),g):'–'))),
    h('tr.capr',{},h('th',{scope:'row'},'Pièces mangées'),cols.map(c=>h('td',{},h('span.cap',{},capNodes(g.start,g.moves.at(-1).fen,c))))),
    Object.keys(K).filter(k=>k!=='forced').map(k=>h('tr',{},h('th',{scope:'row'},badge(k),K[k][1]),cols.map(c=>h('td',{},R[c].counts[k]?h('button.link',{title:'Aller au coup',onclick:()=>jump(k,c)},String(R[c].counts[k])):h('span.dim',{},'0')))))),
    endLine(g),theory(g),key.length>0&&h('button.main',{onclick:()=>{line=null;ply=key[0]+1;tab='coups';render()}},'Revoir les moments clés'),mine(g)&&h('p.dim',{},g.out&&'Cette partie n’est pas comptée dans ta progression. ',h('button.link',{onclick:()=>aside(g)},g.out?'Compter à nouveau':'Ne pas compter cette partie')))}
const ouvName=o=>{const n=o.split('|')[1];if(/London System/.test(n))return'Système de Londres';const[f,...v]=n.split(':');return ouv(n).replace(/^(la|le|l’) ?/,'').replace(/^./,c=>c.toUpperCase())+(v.length?` (${v.join(':').trim()})`:'')}
function endLine(g){const e=ending(g),r=g.h.Result,l=r==='1-0'?'Black':r==='0-1'?'White':null,w=l&&g.h[l==='White'?'Black':'White'],n=e&&`${e.n} coup${e.n>1?'s':''}`;if(!e?.t)return null
  const L=l&&(g.h[l]||'?');return h('p',{},{mat:`${w} gagne par échec et mat en ${n}.`,abandon:`${L} a abandonné après ${n}.`,temps:`${L} a perdu au temps après ${n}.`,quit:`${L} a quitté la partie après ${n}.`}[e.k]||`${e.t}, après ${n}.`)}
function theory(g){const dv=deviation(g),R=g.rev,n=R.moves.findIndex(m=>m.k!=='book'),c=courseFor(g);if(!R.opening&&!c)return null
  return h('p.dim',{},R.opening&&`Ouverture : ${ouvName(R.opening)}. `,n>0&&`Théorie suivie pendant ${Math.ceil(n/2)} coup${n>2?'s':''}. `,c&&h('button.link',{onclick:()=>openCourse(c)},'Travailler cette ouverture'),dv?.t==='me'&&` Ton répertoire jouait ${fr(dv.exp)} au coup ${Math.floor(dv.i/2)+1}.`)}
function pairs(g){const o=[];g.moves.forEach((m,i)=>{const no=+g.start.split(' ')[5]+Math.floor((i+(g.start.split(' ')[1]==='b'?1:0))/2)
  if(m.color==='w'||i===0){o.push(h('span.no',{},no+'.'));if(m.color==='b')o.push(h('span.mv.gap',{},'…'))}
  const k=g.rev.moves[i].k;o.push(h('button.mv',{'data-p':i+1,onclick:()=>{line=null;live(null);ply=i+1;sync()}},LOUD.includes(k)||k==='book'||k==='best'?badge(k):h('i.bd.none'),fr(m.san),capMove(i?g.moves[i-1].fen:g.start,m.fen,m.color)))});return o}
const fenAt=(g,p)=>p?g.moves[p-1].fen:g.start
const here=()=>{const g=cur();return line?line.i>=0?line.m[line.i].fen:fenAt(g,line.base):fenAt(g,ply)}
const evAt=(g,f)=>{const l=known(f);if(l)return l;if(g.evals)for(let p=0;p<=g.moves.length;p++)if(fenAt(g,p)===f)return g.evals[p]}
function step(d){const g=cur();if(line){const n=line.i+d;line.auto=false;if(n<-1||(n<0&&!line.quiz&&!line.say)||(line.say&&d===1&&n>=line.m.length)){exitLine();return}if(d===1&&n>=line.m.length){const b=$('#back');b?.classList.remove('nudge');void b?.offsetWidth;b?.classList.add('nudge')}line.i=Math.max(-1,Math.min(line.m.length-1,n));return sync()}
  const p=Math.max(0,Math.min(g.moves.length,ply+d));if(p===ply)return;ply=p;if(g.rev&&tab!=='coups'){tab='coups';render()}else sync()}
function exitLine(){line=null;live(null);sync()}
function openLine(m,i,base){line={m,i,base};if(tab!=='coups'&&cur().rev){tab='coups';render()}else sync()}
/* Coup libre joué à la souris */
function free(m){const g=cur()
  if(!line&&g.moves[ply]?.uci===m.uci)return step(1)
  if(line){line.m=[...line.m.slice(0,line.i+1),m];line.i++;line.free=true;line.say=null;line.auto=false;if(line.quiz)line.tried=true;sync()}else openLine([m],0,ply),line.free=true}
function hint(){const e=evAt(cur(),here());if(!e?.best)return;const v=pvLine(here(),[e.best])[0];if(v)free(v)}
function nextKey(){const g=cur(),i=g.rev.moves.findIndex((r,i)=>i+1>ply&&LOUD.includes(r.k)&&r.k!=='inaccuracy');if(i<0)return toast('C’était le dernier moment clé de la partie');line=null;live(null);ply=i+1;sync()}
function judgeFree(g){if(!line||line.i<0)return null;const before=line.i?line.m[line.i-1].fen:fenAt(g,line.base),m=line.m[line.i],e0=evAt(g,before),e1=evAt(g,m.fen);if(!e0||m.fen===undefined)return null
  if(e0.best===m.uci||m.san?.endsWith('#'))return'best';if(!e1)return null;const w=m.color==='w';return judge(e0,e1,w,slope(strength(g,m.color)))}
const moveNo=(g,i)=>{const f=g.start.split(' '),k=i+(f[1]==='b'?1:0);return+f[5]+Math.floor(k/2)+(g.moves[i].color==='w'?'. ':'… ')}
/* Si la variante retombe sur la partie jouée, on revient dans la partie */
function rejoin(g){if(!line||line.i<0||line.say||line.quiz)return;const q=line.base+line.i+1;if(q<=g.moves.length&&epd(line.m[line.i].fen)===epd(fenAt(g,q))){ply=q;line=null;live(null)}}
function sync(){rejoin(cur());const g=cur(),R=g.rev,mv=line?line.m[line.i]:g.moves[ply-1],fen=here(),r=!line&&ply&&R?R.moves[ply-1]:null
  place(fen);clearMarks()
  if(mv&&r)mark(mv.uci,`var(--${r.k})`,r.k)
  if(r&&g.evals[ply-1].best&&!['best','great','brilliant','forced','book'].includes(r.k)){arrow(g.evals[ply-1].best);const x=talk(g,ply-1);if(x?.arrow)addArrow(x.arrow,'bad')}
  if(!R&&!line&&mv)mark(mv.uci,'var(--s2)')
  const setBar=e=>{const eb=$('.ebar');eb.classList.toggle('off',!e);if(!e)return;const w=win(e),em=$('em',eb);eb.style.setProperty('--w',w);em.textContent=e.over?'#':evalTxt(e).replace(',0','');em.className=w>=50?'w':'b'}
  for(const c of['w','b'])$(`[data-cap=${c}]`).replaceChildren(...capNodes(g.start,fen,c))
  const bk=$('#back');bk.hidden=!line||(!line.say&&line.i<0&&!line.quiz);document.querySelectorAll('.nx-h').forEach(e=>e.hidden=!!line);if(line)bk.textContent=ply?'Revenir à '+moveNo(g,ply-1)+fr(g.moves[ply-1].san):'Revenir au début'
  if(!line){const e=R?{...g.evals[ply],over:g.end==='mate'&&ply===g.moves.length}:null;setBar(e)}
  for(const c of['w','b']){let t=null;for(let i=0;i<ply;i++)if(g.moves[i].color===c&&g.moves[i].clk!=null)t=g.moves[i].clk;const e=$(`[data-clk=${c}]`);e.textContent=t==null?'':`${t>=3600?Math.floor(t/3600)+':':''}${String(Math.floor(t%3600/60)).padStart(t>=3600?2:1,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`}
  document.querySelectorAll('.mv.cur').forEach(e=>e.classList.remove('cur'));const m=$(`.mv[data-p="${line?line.base:ply}"]`);if(m){m.classList.add('cur');const p=m.parentNode;if(m.offsetTop<p.scrollTop+30||m.offsetTop>p.scrollTop+p.clientHeight-60)p.scrollTop=m.offsetTop-p.clientHeight/2}
  $('#graph line.now')?.setAttribute('x1',ply);$('#graph line.now')?.setAttribute('x2',ply)
  const co=$('#coach');if(!line){if(co&&R)co.replaceChildren(...coach(g,r));return}
  // Variante : évaluation en direct
  const key=line,at=line.i,paint=e=>{if(line!==key||line.i!==at||route.v!=='game')return
    const k=judgeFree(g),mv=line.m[line.i];clearMarks();if(mv)mark(mv.uci,k?`var(--${k})`:'var(--s2)',k)
    const hide=line.quiz&&!line.tried;const se=hide?evAt(g,fenAt(g,line.base)):e;setBar(se||evAt(g,fenAt(g,line.base)))
    if(e?.best&&arrows&&!hide&&!line.say)arrow(e.best);const co=$('#coach');if(co)co.replaceChildren(...lineCoach(g,k,e))}
  let done=null;try{done=overState(fen)}catch{}
  if(done){live(null);paint(done);return}
  paint(evAt(g,fen));live(fen,paint)}
let arrows=true
/* Ton niveau du moment, pour juger les coups de l'analyse libre comme ceux de tes parties */
export const myForce=()=>{const g=games.find(g=>g.rev&&mine(g));return g?Math.round(strength(g,mine(g))):800}
export function overState(fen){const c=new Chess(fen);if(c.isCheckmate())return{mate:fen.split(' ')[1]==='w'?-1:1,over:'Échec et mat'};if(c.isDraw())return{cp:0,over:'Partie nulle'};return null}
function chips(g){const n0=g.start.split(' '),f=p=>{const w=fenAt(g,p).split(' ');return[+w[5],w[1]]};const[no,tc]=f(line.base);let n=no,t=tc
  return line.m.map((v,i)=>{const pre=t==='w'?n+'. ':i===0?n+'… ':'';if(t==='b')n++;t=t==='w'?'b':'w';return h('button.link',{'aria-pressed':String(line.i===i),onclick:()=>{line.i=i;line.auto=false;sync()}},pre+fr(v.san))})}
/* Ce que Mona dit d'un coup */
const me=g=>mine(g)||g.side||null
export const capOf=m=>m?{captured:/x/.test(m.san),to:m.uci.slice(2,4)}:null
const memoX=new Map
function talk(g,i){const id=g.id+i+(me(g)||'');if(memoX.has(id))return memoX.get(id);const m=g.moves[i],f=fenAt(g,i)
  let x=null;try{x=explain({f0:f,uci:m.uci,prev:capOf(g.moves[i-1]),e0:g.evals[i],e1:g.evals[i+1],k:g.rev.moves[i].k,me:me(g),kk:slope(strength(g,m.color)),name:book.names[epd(m.fen)]?.split('|')[1],ply:i})}catch(e){console.warn(e)}
  if(memoX.size>400)memoX.clear();memoX.set(id,x);return x}
function talkFree(g,k,e){const i=line.i,m=line.m[i],prev=i?line.m[i-1]:g.moves[line.base-1],f=i?line.m[i-1].fen:fenAt(g,line.base),e0=evAt(g,f);if(!k||!e0||!e||(e.d&&e.d<11))return null
  try{return explain({f0:f,uci:m.uci,prev:capOf(prev),e0,e1:e,k,me:me(g),kk:slope(strength(g,m.color)),ply:line.base+i})}catch(e){console.warn(e);return null}}
export const bubble=(mood,k,...kids)=>h('div.mona',{},face(mood,k),h('div.bub',{},...kids))
export const head=(k,san,ev)=>h('div.verdict',{},k?badge(k):h('i.bd.k-forced',{},'…'),h('p',{},h('b',{},fr(san)),k?` est ${K[k][2]}.`:' : calcul en cours…'),ev&&h('span.ev',{},ev))
export const phrases=(x,q)=>[q&&h('p.quip',{},q),x?.t.length>0&&h('p',{},x.t.join(' ')),x?.tip&&h('p.tipm',{},h('b',{},'À retenir : '),x.tip)]
/* Combien de coups faisaient mieux, ou aussi bien ? r = tous les coups classés ; best = meilleur coup selon l'analyse */
function tallyMoves(r,uci,k,best){const me=r.find(x=>x.u===uci),top=['best','great','brilliant'].includes(k);if(!me||r.length<2)return null
  let L=r.filter(x=>x.u!==uci&&(top?x.w>=me.w-1.5:x.w>me.w+1));if(!top&&best&&best!==uci&&!L.some(x=>x.u===best)){const b=r.find(x=>x.u===best);if(b)L.unshift(b)}
  if(!top&&best)L.sort((a,b)=>(b.u===best)-(a.u===best));return{n:L.length,t:r.length,l:L.slice(0,4).map(x=>x.u),top}}
export function rankLine(fen,uci,k,best,open,saved,keep){if(!k||k==='book'||k==='forced')return null
  const p=h('p.rank',{},h('span.dim',{},'Je compare avec tous les autres coups…')),fill=o=>{if(!o)return p.remove();const names=o.l.map(u=>pvLine(fen,[u])[0]).filter(Boolean),s=o.n>1,few=o.n<=4
    const t=o.top?(o.n?`${o.n===1?'Un autre coup était':o.n+' autres coups étaient'} aussi bon${s?'s':''}`:'Aucun autre coup ne valait celui-là'):k==='excellent'?`${o.n===1?'Un seul coup faisait':o.n+' coups faisaient'} un peu mieux`:`${o.n===1?'Un seul coup était':o.n+' coups étaient'} meilleur${s?'s':''}`
    p.replaceChildren(...[h('b',{},t),`, sur ${o.t} possibles`,o.n?[few?' : ':', dont ',names.map((v,i)=>[i?i===names.length-1?' et ':', ':'',h('button.link',{title:'Voir ce coup',onclick:()=>open(v)},fr(v.san))])]:'','.'].flat(9))}
  if(pvLine(fen,[uci])[0]?.san.endsWith('#')){const m=matesIn1(fen),l=m.l.filter(u=>u!==uci);if(m.t<2)return null;fill({n:l.length,t:m.t,l:l.slice(0,4),top:true})}
  else if(saved)fill(saved);else rank(fen,r=>{const o=tallyMoves(r,uci,k,best);keep?.(o);fill(o)});return p}
let rkT;const saveSoon=g=>{clearTimeout(rkT);rkT=setTimeout(()=>save(g),1500)}
/* Joue une suite toute seule sur l'échiquier */
let demoT
function demo(g,x){clearTimeout(demoT);const b=ply-1+x.demo.at,m=pvLine(fenAt(g,b),x.demo.pv);if(!m.length)return
  line={m,i:-1,base:b,say:x,k:g.rev.moves[ply-1].k,san:g.moves[ply-1].san,quiz:false,auto:true};const L=line;sync()
  const nx=()=>{if(line!==L||!L.auto||route.v!=='game')return;if(L.i>=m.length-1){L.auto=false;sync();return}L.i++;sync();demoT=setTimeout(nx,1100)};demoT=setTimeout(nx,650)}
function freeRank(g,uci,k){const i=line.i,f=i?line.m[i-1].fen:fenAt(g,line.base),b=evAt(g,f)?.best;return rankLine(f,uci,k,b,v=>{line.m=[...line.m.slice(0,i),v];line.i=i;line.free=true;line.say=null;sync()})}
function lineCoach(g,k,e){const out=[],mv=line.m[line.i],hide=line.quiz&&!line.tried
  if(line.say)out.push(bubble(line.say.mood,line.k,head(line.k,line.san),...phrases(line.say)))
  else if(hide)out.push(bubble('calm',null,h('p',{},h('b',{},`À toi : trouve mieux que ${fr(g.moves[line.base].san)}.`),' Joue ton coup sur l’échiquier.')))
  else if(mv){const x=talkFree(g,k,e),ok=line.quiz&&!line.given&&line.i===0,good=k==='best'||k==='excellent'
    out.push(bubble(x?.mood||'calm',k,head(k,mv.san,e&&(e.over||evalTxt(e))),ok&&good&&h('p',{},h('b',{},'Bien trouvé !')),...phrases(x,x&&!(ok&&good)&&quipFree(k,!me(g)||mv.color===me(g),line.base+line.i)),x&&freeRank(g,mv.uci,k),ok&&k&&!good&&h('p',{},'Tu peux revenir en arrière et réessayer.')))}
  else out.push(bubble('calm',null,h('p',{},'Joue un coup sur l’échiquier, je te dirai ce que j’en pense.')))
  if(line.m.length)out.push(h('p.pv',{},h('span.dim',{},line.say?'La suite : ':'Ta variante : '),chips(g)))
  if(!hide&&!e?.over&&!line.say)out.push(h('p.pv',{},h('span.dim',{},'Stockfish jouerait : '),e?.pv?pvLine(here(),e.pv).slice(0,6).map((v,i,a)=>h('button.link',{onclick:()=>{line.m=[...line.m.slice(0,line.i+1),...a.slice(0,i+1)];line.i+=i+1;line.free=true;sync()}},fr(v.san))):h('span.dim',{},'calcul…')))
  out.push(h('div.row',{},hide?h('button',{onclick:()=>{line.tried=line.given=true;sync()}},'Voir la solution'):line.say?h('button',{onclick:()=>{const x=line.say;line=null;demo(g,x)},disabled:!!line.auto},line.auto?'Je te montre…':'Rejouer la suite'):[!e?.over&&h('button',{onclick:hint},'Jouer le meilleur coup'),h('button',{'aria-pressed':String(arrows),onclick:()=>{arrows=!arrows;sync()}},arrows?'Masquer la flèche':'Montrer la flèche')]))
  return out}
function coach(g,r){if(!ply)return[bubble('smile',null,h('p',{},opener(g,me(g))+' ','Avance avec les boutons sous l’échiquier'+(matchMedia('(pointer:coarse)').matches?'':' ou la flèche droite du clavier')+' : je commente chaque coup.')),h('div.row',{},h('button.main',{onclick:nextKey},'Premier moment clé'))]
  if(!r&&!line)return[]
  r=g.rev.moves[ply-1];const m=g.moves[ply-1],e0=g.evals[ply-1],e1=g.evals[ply],bad=['inaccuracy','mistake','miss','blunder'].includes(r.k),x=talk(g,ply-1)
  const m0=ply,base=ply>1?g.moves[ply-2].fen:g.start,pv=e0.pv?.length?pvLine(base,e0.pv).slice(0,8):[]
  return[bubble(x?.mood||'calm',r.k,head(r.k,m.san,g.end==='mate'&&ply===g.moves.length?'Mat':evalTxt(e1)),...phrases(x,quips(g,me(g))[ply-1]),rankLine(base,m.uci,r.k,e0.best,v=>openLine([v],0,ply-1),g.rk?.[ply],o=>{if(o){(g.rk??={})[m0]=o;saveSoon(g)}}),bad&&h('p.dim.small.tight',{},`Chances de gain : de ${Math.round(r.before)} à ${Math.round(r.after)}&nbsp;%.`.replace("&nbsp;","\u00a0"))),
    pv.length>1&&r.k!=='book'&&h('p.pv',{},h('span.dim',{},'Suite conseillée : '),pv.map((v,i)=>h('button.link',{onclick:()=>openLine(pv,i,ply-1)},fr(v.san)))),
    h('div.row',{},x?.demo?.pv.length>0&&h('button.main',{onclick:()=>demo(g,x)},x.demo.l),bad&&h('button'+(x?.demo?'':'.main'),{onclick:()=>{line={m:[],i:-1,base:ply-1,quiz:true};sync()}},'Chercher mieux'),h('button',{onclick:nextKey},'Moment clé suivant'))].filter(Boolean)}
/* ---------- Fenêtres ---------- */
export function dialog(title,body,acts){const d=h('dialog',{onclose:()=>d.remove()},h('h2',{},title),body,h('div.row.end',{},h('button',{onclick:()=>d.close()},'Annuler'),acts.map(([l,f,k])=>h('button'+(k||'.main'),{onclick:async()=>{if(await f(d)!==false)d.close()}},l))));document.body.append(d);d.showModal();return d}
const lk=(u,t)=>h('a',{href:u,target:'_blank',rel:'noreferrer'},t)
function settings(){let cid=who().id;const f=h('div.form',{},
  h('label',{},'Pseudo Lichess',h('input',{id:'s-u',value:set.user,autocomplete:'off',autocapitalize:'off',spellcheck:'false'})),h('label',{},'Pseudo chess.com',h('input',{id:'s-c',value:set.cc||'',autocomplete:'off',autocapitalize:'off',spellcheck:'false'})),
  h('label',{},'Parties à récupérer',h('select',{id:'s-m'},[10,30,100,300].map(n=>h('option',{value:String(n),selected:(set.max||30)===n},`Les ${n} dernières`)))),
  h('label',{},"Précision de l'analyse",h('select',{id:'s-d'},[[12,'Rapide'],[15,'Normale'],[18,'Profonde, plus lente']].map(([n,l])=>h('option',{value:String(n),selected:set.depth===n},l)))),
  h('label.chk',{},h('input',{type:'checkbox',id:'s-a',checked:!!set.auto}),"Chercher mes nouvelles parties à chaque ouverture"),
  h('label',{},'Langue',h('select',{id:'s-l'},[['fr','Français'],['en','English']].map(([v,l])=>h('option',{value:v,selected:LANG===v},l)))),
  h('label',{},'Elo affiché',h('select',{id:'s-e'},[['li','Échelle Lichess'],['cc','Échelle chess.com'],['site','Celle du site de chaque partie']].map(([v,l])=>h('option',{value:v,selected:scale()===v},l)))),
  h('label',{},'Notation des coups',h('select',{id:'s-n'},[['fr','Française (Cf3, Dd4)'],['en','Anglaise (Nf3, Qd4)']].map(([v,l])=>h('option',{value:v,selected:NOTE===v},String(l))))),
  h('label',{},'Thème',h('select',{id:'s-t'},[['sombre','Sombre'],['clair','Clair'],['auto','Comme mon appareil']].map(([v,l])=>h('option',{value:v,selected:(set.theme||'sombre')===v},l)))),
  h('div.fs',{},h('span',{},'Ton coach'),coachPick(cid,x=>cid=x)),
  h('div.row',{},canFile&&h('button',{onclick:pickBk},bk.h?'Changer le fichier de sauvegarde':'Activer la sauvegarde automatique'),h('button',{onclick:e=>{e.target.closest('dialog').close();go('sync')}},linked()?'Synchronisation':'Relier mes appareils'),h('button',{onclick:backup},'Télécharger une copie'),h('button',{onclick:restorePick},'Restaurer une sauvegarde')),syncLine(),h('p.dim.small',{},bk.ok?`Sauvegarde automatique dans « ${bk.h.name} »${bk.at?', dernière à '+new Date(bk.at).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):''}.`:canFile?'Chaque partie analysée est gardée dans ce navigateur. Un fichier de sauvegarde la protège si tu effaces ses données.':location.protocol==='file:'?'Chaque partie analysée est gardée dans ce navigateur, pour ce fichier à cet emplacement. Ne le déplace pas et ne le renomme pas : pour changer de dossier, télécharge une copie puis restaure-la.':'Tes parties et ton entraînement sont gardés dans ce navigateur. Pour les retrouver ailleurs, télécharge une copie puis restaure-la.',' ',firm===true?'Il s’est engagé à ne pas les effacer de lui-même. Les mises à jour de l’app n’y touchent pas.':firm===false&&'Il pourrait les effacer s’il manque de place ou si tu vides ses données : garde une copie.',location.protocol==='file:'&&[' Ce fichier ne se met pas à jour tout seul. ',lk('https://seifmau.github.io/contrecoup/','La version en ligne'),' le fait à chaque ouverture.']),
  h('details',{},h('summary',{},'Crédits et licences'),h('p.dim.small',{},'Analyse : ',lk('https://github.com/nmrugg/stockfish.js','Stockfish 19 (GPLv3)'),'. Pièces : Colin M.L. Burnett (GPLv2+), via ',lk('https://github.com/lichess-org/chessground','Chessground'),'. Règles : ',lk('https://github.com/jhlywa/chess.js','chess.js'),'. Noms d’ouvertures : ',lk('https://github.com/lichess-org/chess-openings','lichess-org'),'. Équivalences de classement : ',lk('https://chessgoals.com/rating-comparison/','ChessGoals'),'. Contrecoup n’est lié ni à Lichess ni à chess.com.')))
  dialog('Réglages',f,[['Enregistrer',()=>{const was=js(prefsOut());set.user=$('#s-u').value.trim();set.cc=$('#s-c').value.trim();set.max=+$('#s-m').value;set.depth=+$('#s-d').value;set.auto=$('#s-a').checked;set.theme=$('#s-t').value;set.coach=cid;set.lang=$('#s-l').value;set.note=$('#s-n').value;set.scale=$('#s-e').value;if(js(prefsOut())!==was)stamp();saveSet().then(relang);look();render()}]])}
function relang(){if(!set.lang&&!set.note)return false;if(!keep(set.lang||LANG,set.note||NOTE))return false;location.reload();return true}
function backup(){set.copyAt=Date.now();set.copyN=PZ.d.n+czCount();saveSet();const a=h('a',{href:URL.createObjectURL(new Blob([dump()],{type:'application/json'})),download:`contrecoup-${new Date().toISOString().slice(0,10)}.json`});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
const rest=h('input',{type:'file',accept:'.json',hidden:true,onchange:async e=>{try{await restoreText(await e.target.files[0].text())}catch(e){console.warn(e);toast("Ce fichier n'est pas une sauvegarde Contrecoup.",true)}e.target.value=''}})

/* ---------- Actualiser ---------- */
const CALM=['home','games','palmares','suivi','cours','openings','library'],BACK=[...CALM,'libre','puzzles','cases','book','sync','game']
watch({calm:()=>awake&&CALM.includes(route.v)&&!busy&&!fetching&&!histBusy&&!document.querySelector('dialog')&&!document.activeElement?.closest?.('input,select'),
  where:()=>({v:route.v==='classe'?'cours':route.v==='lesson'?'openings':route.v,id:route.id})})
pullDown({can:()=>['home','games','palmares','suivi'].includes(route.v)&&known1()&&games.length>0&&!fetching,run:async()=>{check();await pull(set.max||30,false,true);apply()}})

/* ---------- Démarrage ---------- */
/* De retour sur l'app : si un autre onglet a fait avancer l'entraînement, on reprend de là */
document.addEventListener('visibilitychange',async()=>{if(document.hidden||!awake)return;const a=await PZ.wake(),b=await CZ.wake();if((a||b)&&['suivi','puzzles'].includes(route.v))render()})
addEventListener('keydown',e=>{if(!e.target.closest('input,select,dialog,button')&&!e.metaKey&&!e.ctrlKey){if(route.v==='cases'&&e.key==='Enter'){e.preventDefault();return enterCases()}if(route.v==='puzzles'&&e.key==='Enter'){e.preventDefault();return enterPuzzle()}if(route.v==='libre'&&!e.altKey&&libreKey(e.key))return e.preventDefault();if(route.v==='book'&&/^Arrow(Left|Right)$/.test(e.key)){e.preventDefault();return bookStep(e.key==='ArrowLeft'?-1:1)}if((route.v==='lesson'||route.v==='classe')&&e.key==='Enter'){const b=$('#say .main');if(b){e.preventDefault();b.click()}return}}
  if(route.v!=='game'||e.target.closest('input,select,dialog')||e.metaKey||e.ctrlKey||e.altKey)return
  const f={ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),ArrowUp:()=>step(-1e4),ArrowDown:()=>step(1e4),f:()=>{bd.flip=!bd.flip;render()},Escape:()=>line?exitLine():leave()}[e.key];if(f){e.preventDefault();f()}})
let dg=0;addEventListener('dragenter',e=>{e.preventDefault();dg++;document.body.classList.add('drag')});addEventListener('dragleave',()=>{if(--dg<=0){dg=0;document.body.classList.remove('drag')}})
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();dg=0;document.body.classList.remove('drag');if(e.dataTransfer.files.length)importFiles(e.dataTransfer.files);else{const t=e.dataTransfer.getData('text');if(t)importText(t)}})
addEventListener('paste',e=>{if(e.target.closest?.('input'))return;const t=e.clipboardData.getData('text');if(route.v==='libre')return void(t.trim()&&loadText(t));if(/\d\.\s*\S/.test(t))importText(t).then(f=>f.length===1&&go('game',f[0].id))})
;(async()=>{document.body.append(picker,rest,h('div#toast',{role:'status'}),h('div.veil',{},'Lâche le fichier pour ajouter tes parties'))
  let heal=[];const read=async()=>{db??=await openDb();games=await tx('games','readonly',s=>s.getAll())||[];set={...set,...await tx('set','readonly',s=>s.get('set'))};hist=await tx('set','readonly',s=>s.get('hist'))||null;const old=await copies();for(const x of[OP,REP,CO])await x.load(old);await LB.load();heal=[await CZ.load(old)&&CZ,await PZ.load(old)&&PZ].filter(Boolean)}
  for(let k=1;;k++)try{await read();awake=true;for(const x of heal)await x.save();break}catch(e){console.warn(e);if(k<3){await new Promise(r=>setTimeout(r,500*k));continue}if(db){sealed=true;look();$('#app').replaceChildren(h('main',{},h('section.panel.note',{},h('b',{},'Ton historique n’a pas pu s’ouvrir. '),'Rien n’est effacé, et l’app n’y touchera pas. Ferme les autres onglets de Contrecoup, puis réessaie. ',h('button.link',{onclick:()=>location.reload()},'Recharger la page'))));return}break}
  try{if(!db)throw 0;const f=await tx('set','readonly',s=>s.get('file'));if(f&&canFile){bk.h=f;bk.ok=await f.queryPermission({mode:'readwrite'}).catch(()=>'prompt')==='granted'}navigator.storage?.persist?.().then(x=>{firm=x},()=>{})}catch{toast("Ce navigateur refuse d'enregistrer l'historique. Ouvre l'app dans une fenêtre normale, pas en navigation privée.",true)}
  graves();await fixLi();
  if(relang())return;look();sort();const m=back();if(m&&BACK.includes(m.r.v)&&(m.r.v!=='game'||games.some(g=>g.id===m.r.id))){go(m.r.v,m.r.id);scrollTo(0,+m.y||0)}else render();regrade();
  // d'abord ce que les autres appareils ont déjà analysé, ensuite seulement le reste
  await startSync();run();if(hist&&histNow()&&(hist.v!==2||set.user?.trim()&&!hist.la||set.cc?.trim()&&!hist.ca))pullHist();// actualiser la page, c'est aussi demander les nouvelles parties
  if(known1()&&(set.auto||games.length&&performance.getEntriesByType('navigation')[0]?.type==='reload'))pull(set.max||30,true)})()
