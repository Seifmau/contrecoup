import{cleanCourse,cleanTrain,studyLink}from'./clean.js'
import{K,$,h,fr,num,toast}from'./ui.js'
import{bd,buildBoard,mini,place,clearMarks,mark,arrow}from'./board.js'
import{builtin,studyToCourse}from'./tree.js'
import{lessonText}from'./i18n.js'
import{top}from'./merge.js'
import{bury,gone,tx,saveDoc,games,mine,outcome,route,go,render}from'./app.js'
const DAY=864e5,GAP=[1,3,7,16,35,70]
// Études publiques Lichess vérifiées : l'app les télécharge depuis Lichess quand tu les ajoutes.
const CAT=[['vIEKP8t3','Système de Londres','LeninPerez','w'],['vJsZScnC','Partie italienne','LeninPerez','w'],['TJFJHp41','Italienne, répertoire court','martin202016','w'],['ZkCxh0nB','Partie espagnole','LeninPerez','w'],['JkPnQ5g5','Gambit dame','LeninPerez','w'],['emgikEGQ','Partie écossaise','heyucatchthis','w'],['ePMOV5k4','Partie viennoise, cours complet','anomality','w'],['6qTvB7PB','Partie anglaise','LeninPerez','w'],
 ['Sw1lC13A','Défense Caro-Kann','heyucatchthis','b'],['8isfzJc8','Caro-Kann approfondie','NoseKnowsAll','b'],['4wIIAqhD','Défense sicilienne','heyucatchthis','b'],['GZi874Eu','Défense française, cours complet','Shreksify','b'],['pdoTyqq4','Défense slave','heyucatchthis','b'],['QwF7sN3z','Pièges d’ouverture','Wonderous123','b']]
const base=()=>base.c??=builtin(lessonText('courses'))
export const OP={mine:[],train:{},t:0,
  async load(old=[]){this.mine=await tx('courses','readonly',s=>s.getAll())||[];this.train=await tx('train','readonly',s=>s.get('all'))||{};for(const c of old)fuse(c.all)},
  join(x){fuse(cleanTrain(x?.train));for(const raw of(Array.isArray(x?.mine)?x.mine:[]).slice(0,200)){if(gone('c:'+raw?.id)||OP.mine.some(c=>c.id===raw?.id))continue;const c=cleanCourse(raw);if(c)OP.mine.push(c)}},
  async put(){for(const c of OP.mine)await tx('courses','readwrite',s=>s.put(c));await saveDoc('all',x=>{fuse(x);return OP.train})},
  out:()=>OP.mine.length||Object.keys(OP.train).length?{train:cleanTrain(OP.train),mine:OP.mine.map(neat).filter(Boolean).sort((a,b)=>a.id<b.id?-1:1)}:null,
  async restore(j){for(const raw of(Array.isArray(j.courses)?j.courses:[]).slice(0,200)){const c=cleanCourse(raw);if(!c||this.mine.some(x=>x.id===c.id))continue;this.mine.push(c);await tx('courses','readwrite',s=>s.put(c))}
    const T=cleanTrain(j.train);for(const k in T)if(!this.train[k]||this.train[k].lvl<T[k].lvl)this.train[k]=T[k];await saveTrain()}}
const fuse=x=>{for(const k in x||{})OP.train[k]=top(OP.train[k],x[k])}
// la forme nettoyée d'un cours, gardée en mémoire : la refaire rejoue tous ses coups
const NEAT=new WeakMap,neat=c=>{if(!NEAT.has(c))NEAT.set(c,cleanCourse(c));return NEAT.get(c)}
const saveTrain=()=>saveDoc('all',x=>{fuse(x);return OP.train}).catch(()=>{})
const all=()=>[...base(),...OP.mine],rec=(c,l)=>OP.train[c.id+'/'+l.id]
const due=()=>{const n=Date.now(),o=[];for(const c of all())for(const l of c.lines){const r=rec(c,l);if(r&&r.due<=n)o.push([c,l])}return o.sort((a,b)=>rec(...a).due-rec(...b).due)}
const plural=(n,s,p=s+'s')=>`${n} ${n>1?p:s}`

/* ---------- Lien avec les parties ---------- */
const nameOf=g=>(g.rev?.opening||'').split('|')[1]||g.h.Opening||''
export const courseFor=g=>{const s=mine(g)||'w',n=nameOf(g);return n&&base().find(c=>c.side===s&&c.match.some(m=>n.startsWith(m)))}
const record=c=>{const L=games.filter(g=>!g.out&&mine(g)===c.side&&c.match?.some(m=>nameOf(g).startsWith(m))&&courseFor(g)===c);if(!L.length)return null
  return{n:L.length,p:L.reduce((s,g)=>{const o=outcome(g,c.side);return s+(o==='v'?1:o==='d'?.5:0)},0)/L.length*100}}

/* ---------- Études ---------- */
export async function importStudy(text,meta){const c=studyToCourse(text,meta),i=OP.mine.findIndex(x=>x.id===c.id);if(i<0)OP.mine.push(c);else OP.mine[i]=c
  await tx('courses','readwrite',s=>s.put(c));bury('c:'+c.id,1);toast(`Cours ajouté : ${plural(c.lines.length,'ligne')}`);openCourse(c)}
let loading=null
async function fetchStudy(id,name){if(loading)return;loading=id;render()
  try{const r=await fetch(`https://lichess.org/api/study/${id}.pgn`)
    if(r.status===403||r.status===401)throw new Error("L'auteur de cette étude n'autorise pas son téléchargement.")
    if(r.status===404)throw new Error("Lichess ne trouve pas cette étude. Elle est peut-être privée.")
    if(r.status===429)throw new Error('Lichess limite les demandes. Réessaie dans une minute.')
    if(!r.ok)throw new Error('Lichess a répondu avec une erreur '+r.status+'.')
    const t=await r.text();loading=null;await importStudy(t,{id:'s'+id,name,url:'https://lichess.org/study/'+id})
  }catch(e){toast(e instanceof TypeError?'Impossible de joindre Lichess. Vérifie ta connexion.':e.message,true)}
  if(loading){loading=null;render()}}

/* ---------- Liste des ouvertures ---------- */
const at=(l,n)=>l.moves[Math.min(n,l.moves.length)-1]
function card(c){const known=c.lines.filter(l=>rec(c,l)?.lvl>0).length,r=record(c),l=c.lines.find(l=>l.side===c.side&&l.start.startsWith('rnbqkbnr/pppppppp'))||c.lines[0],m=at(l,c.study?5:c.id==='pieges'?13:c.side==='w'?5:4)
  return h('button.card',{onclick:()=>openCourse(c)},mini(m.fen,c.side==='b'),h('span.ct',{},h('b',{},c.name),h('span.dim',{},known?`${known} sur ${plural(c.lines.length,'ligne')} en mémoire`:plural(c.lines.length,'ligne')),
    r&&h('span.dim',{},`Jouée ${r.n} fois, ${Math.round(r.p)} % des points`),c.author&&h('span.dim',{},'par '+c.author)))}
export function openingsView(){
  const d=due(),B=base(),worst=B.map(c=>[c,record(c)]).filter(([,r])=>r&&r.n>=3).sort((a,b)=>a[1].p-b[1].p)[0]
  const grp=(t,L)=>L.length>0&&h('section',{},h('h2',{},t),h('div.cards',{},L.map(card)))
  const have=id=>OP.mine.some(c=>c.id==='s'+id)
  return h('main',{},
    h('div.head',{},h('h1',{},'Autres ouvertures'),d.length>0&&h('button.main',{onclick:()=>review(d)},`Réviser ${plural(d.length,'ligne')}`)),
    worst&&h('section.panel.note',{},`À travailler en priorité : ${worst[0].name}. Tu y marques ${Math.round(worst[1].p)} % des points sur ${worst[1].n} parties. `,h('button.link',{onclick:()=>openCourse(worst[0])},'Ouvrir le cours')),
    grp('Avec les blancs',B.filter(c=>c.side==='w')),grp('Avec les noirs',B.filter(c=>c.side==='b')),grp('Mes cours ajoutés',OP.mine),
    h('section',{},h('h2',{},'Cours gratuits de la communauté Lichess'),h('p.dim',{},'Des études publiques écrites par des joueurs, souvent en anglais. Elles se téléchargent depuis Lichess, puis restent sur ton ordinateur.'),
      h('div.cat',{},CAT.map(([id,n,a,s])=>h('div.catr',{},h('i.side.'+s,{title:s==='w'?'Avec les blancs':'Avec les noirs'}),h('span',{},h('b',{},n),h('span.dim',{},' par '+a)),
        have(id)?h('button',{onclick:()=>openCourse(OP.mine.find(c=>c.id==='s'+id))},'Ouvrir'):h('button',{disabled:!!loading,onclick:()=>fetchStudy(id,n)},loading===id?'Ajout…':'Ajouter')))),
      h('form.row.paste',{onsubmit:e=>{e.preventDefault();const m=/study\/(\w{8})/.exec(e.target.s.value)||/^\s*(\w{8})\s*$/.exec(e.target.s.value);m?fetchStudy(m[1]):toast("Colle le lien d'une étude, par exemple lichess.org/study/vIEKP8t3",true)}},
        h('input',{name:'s',placeholder:"Lien d'une autre étude Lichess",'aria-label':"Lien d'une étude Lichess",autocomplete:'off'}),h('button',{disabled:!!loading},'Ajouter'))))}

/* ---------- Un cours ---------- */
let C=null
export function openCourse(c){C=c;go('course',c.id)}
function state(c,l){const r=rec(c,l);if(!r)return'';if(r.due<=Date.now())return r.lvl?'À réviser':'À jouer de mémoire';const j=Math.max(1,Math.ceil((r.due-Date.now())/DAY));return`En mémoire, à revoir dans ${plural(j,'jour')}`}
export function courseView(){const c=C,next=c.lines.find(l=>!rec(c,l)),G=new Map;for(const l of c.lines){const n=l.name.replace(/ \(\d+\)$/,'');G.has(n)?G.get(n).push(l):G.set(n,[l])}
  const line=(l,t)=>h('div.lrow',{},h('span',{},h('b',{},t),h('span.dim',{},state(c,l))),h('span.dim.pvt',{},l.from?preview(l):''),h('button',{onclick:()=>start(c,l,'learn')},'Apprendre'),h('button',{onclick:()=>start(c,l,'train')},"S'entraîner"))
  return h('main.course',{},h('button.link',{onclick:()=>go('library')},'Toutes les ouvertures'),
    h('div.head',{},h('div',{},h('h1',{},c.name),c.intro&&h('p.dim',{},c.intro),c.study&&h('p.dim',{},c.author&&`Étude de ${c.author}. `,studyLink(c.url)&&h('a',{href:studyLink(c.url),target:'_blank',rel:'noreferrer'},'Voir sur Lichess'),' ',h('button.link',{onclick:async()=>{OP.mine=OP.mine.filter(x=>x!==c);await tx('courses','readwrite',s=>s.delete(c.id));bury('c:'+c.id,0);toast('Cours retiré');go('library')}},'Retirer ce cours'))),
      next&&h('button.main',{onclick:()=>start(c,next,'learn')},c.lines.some(l=>rec(c,l))?'Continuer':'Commencer')),
    h('div.lines',{},[...G].map(([n,L])=>L.length===1?line(L[0],n):h('details',{open:G.size===1},h('summary',{},h('b',{},n),h('span.dim',{},` ${L.length} variantes, ${L.filter(l=>rec(c,l)?.lvl>0).length} en mémoire`)),L.map((l,i)=>line(l,'Variante '+(i+1)))))))}
const label=(l,i)=>{const m=l.moves[i],f=l.start.split(' '),k=i+(f[1]==='b'?1:0),n=+f[5]+Math.floor(k/2);return(m.color==='w'?n+'. ':n+'… ')+fr(m.san)}
const preview=l=>l.moves.slice(l.from.ply,l.from.ply+3).map((m,i)=>i&&m.color==='b'?fr(m.san):label(l,l.from.ply+i)).join(' ')

/* ---------- Entraînement ---------- */
let T=null
function review(q){start(q[0][0],q[0][1],'train',q.slice(1))}
function start(c,l,mode,queue){C=c
  T={c,l,mode,queue,i:0,err:0,view:null,msg:null,help:mode==='learn'?2:0,done:false}
  if(l.from)T.i=Math.max(0,l.from.ply-1) // le tronc commun est déjà joué
  go('train');tick(700)}
const exp=()=>T.l.moves[T.i]
function tick(d=600){clearTimeout(OP.t);const t=T;if(T.i>=T.l.moves.length)return finish()
  if(exp().color!==T.l.side)OP.t=setTimeout(()=>{if(T!==t||route.v!=='train')return;t.i++;t.view=null;paint();tick()},d);else paint()}
function finish(){if(T.done)return;T.done=true;const k=T.c.id+'/'+T.l.id,o=OP.train[k]||{lvl:0,n:0}
  if(T.mode==='learn'){if(!OP.train[k])OP.train[k]={...o,due:Date.now()}}
  else{o.n=(o.n||0)+1;if(!T.err){o.due=Date.now()+GAP[Math.min(o.lvl,5)]*DAY;o.lvl=Math.min(6,o.lvl+1)}else{o.lvl=Math.max(0,o.lvl-1);o.due=Date.now()}OP.train[k]=o}
  saveTrain();paint()}
function played(m){const e=exp();if(!e||T.done)return
  if(m.uci===e.uci||(e.san.includes('#')&&m.san.includes('#'))){T.msg=null;T.i++;T.view=null;T.help=T.mode==='learn'?2:0;paint();tick();return}
  const alt=T.c.lines.some(l=>l!==T.l&&l.side===T.l.side&&l.moves.some((x,i)=>x.uci===m.uci&&(i?l.moves[i-1].fen:l.start)===cur()))
  if(alt)T.msg=[`${fr(m.san)} se joue aussi, dans une autre variante du cours. Ici, cherche un autre coup.`,0]
  else{T.err++;T.msg=[`${fr(m.san)} n’est pas le coup de cette ligne.${e.no?.[m.uci]?' '+e.no[m.uci]:''}`,1];if(T.mode==='train')T.help=Math.min(2,T.help+1)}
  place(m.fen);setTimeout(()=>route.v==='train'&&paint(),280)}
const cur=()=>{const i=T.view??T.i;return i?T.l.moves[i-1].fen:T.l.start}
export function trainView(){if(!T)return openingsView();const{c,l}=T;bd.flip=l.side==='b'
  const b=buildBoard();bd.can=s=>T.view==null&&!T.done&&s===l.side&&exp()?.color===s;bd.promo=()=>exp()?.uci[4];bd.onmove=played
  queueMicrotask(paint)
  return h('main.review.train',{},h('div.left',{},b,h('div.nav.t',{},h('button',{onclick:()=>start(c,l,T.mode,T.queue)},'Recommencer'),h('button',{onclick:()=>openCourse(c)},'Quitter la ligne'))),
    h('aside.side-p',{},h('div',{},h('button.link.dim',{onclick:()=>openCourse(c)},c.name),h('h2.lt',{},l.name)),h('div#say',{role:'status'}),h('div.log')))}
function paint(){if(route.v!=='train'||!bd.el?.isConnected)return;const{l}=T,i=T.view??T.i,m=i?l.moves[i-1]:null,e=T.view==null&&!T.done?exp():null,my=e?.color===l.side
  place(cur());clearMarks();if(m)mark(m.uci,'var(--s2)')
  if(my&&T.help>=2)arrow(e.uci);else if(my&&T.help===1)bd.el.querySelector(`[data-sq=${e.uci.slice(0,2)}]`).classList.add('hint')
  if(!(my&&T.help===1))bd.el.querySelectorAll('.hint').forEach(x=>x.classList.remove('hint'))
  const say=[]
  if(T.done){const r=rec(T.c,l),ix=T.c.lines.indexOf(l),nx=T.c.lines.slice(ix+1).find(x=>!rec(T.c,x))
    say.push(h('p.big',{},T.mode==='learn'?'Ligne terminée. Essaie maintenant de la rejouer de mémoire.':T.err?`Ligne terminée avec ${plural(T.err,'erreur')}. Rejoue-la pour la fixer.`:`Sans faute ! À revoir dans ${plural(Math.round((r.due-Date.now())/DAY),'jour')}.`),
      h('div.row',{},(T.mode==='learn'||T.err>0)&&h('button.main',{onclick:()=>start(T.c,l,'train',T.queue)},'Jouer de mémoire'),
        T.queue?.length?h('button.main',{onclick:()=>review(T.queue)},`Ligne suivante (${T.queue.length})`):T.queue?h('button',{onclick:()=>go('library')},'Révision terminée'):nx&&h('button',{onclick:()=>start(T.c,nx,'learn')},'Apprendre la ligne suivante')))
  }else if(my){say.push(h('p.big',{},T.help>=2?['À toi : joue ',h('b',{},fr(e.san)),'.']:'À toi de jouer.'))
    if(T.msg)say.push(h('p'+(T.msg[1]?'.wrong':''),{},T.msg[0]));if(T.help<2)say.push(h('div.row',{},h('button',{onclick:()=>{if(!T.help)T.err++;T.help++;paint()}},T.help?'Montrer le coup':'Un indice')))
  }else if(T.view!=null)say.push(h('div.row',{},h('button.main',{onclick:()=>{T.view=null;paint();}},'Reprendre la ligne')));else say.push(h('p.big.dim',{},l.side==='w'?'Les noirs répondent…':'Les blancs jouent…'))
  $('#say').replaceChildren(...say)
  const log=$('.log'),from=l.from?Math.max(0,l.from.ply-1):0,L=[];if(l.intro)L.push(h('p.intro',{},l.intro));if(from)L.push(h('p.dim',{},'Début commun : '+l.moves.slice(0,from).map((x,j)=>j&&x.color==='b'?fr(x.san):label(l,j)).join(' ')))
  for(let j=from;j<T.i;j++){const x=l.moves[j];L.push(h('div.entry'+(j===i-1?'.on':''),{},h('button.link',{onclick:()=>{T.view=j+1===T.i?null:j+1;paint()}},label(l,j)),x.note&&h('p',{},x.note)))}
  log.replaceChildren(...L);if(T.view==null)log.scrollTop=log.scrollHeight}
