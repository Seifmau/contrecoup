import{cleanRep}from'./clean.js'
import{js,top}from'./merge.js'
import{face}from'./coach.js'
import{lessonText}from'./i18n.js'
import{Chess}from'chess.js'
import{$,h,fr,num,toast,badge}from'./ui.js'
import{bd,buildBoard,mini,place,clearMarks,mark,arrow,addArrow,ghosts}from'./board.js'
import{parseRep}from'./repdata.js'
import{capNodes}from'./material.js'
import{START,epd,win,sanOf}from'./core.js'
import{live,spar as sparMove}from'./engine.js'
import{tx,saveDoc,games,mine,route,go,render,addGame}from'./app.js'
const DAY=864e5,GAP=[1,3,7,16,35,70,120,240]
const txt=id=>document.getElementById(id).textContent
const plural=(n,s,p=s+'s')=>`${n} ${n>1?p:s}`
const opp=s=>s==='w'?'b':'w'
const flipTurn=(fen,s)=>{const f=fen.split(' ');f[1]=s;f[3]='-';return f.join(' ')}

/* ---------- Données ---------- */
let R0,X0
const R=()=>{if(!R0){R0=parseRep(lessonText('rep'));for(const o of Object.values(REP.d.own))graft(o)}return R0}
const X=()=>X0??=JSON.parse(txt('repx')) // {f: fréquences, e: évaluations, p: exercices}
export const REP={d:{cards:{},steps:{},own:{},best:0},t:0,
  async load(old=[]){const x=await tx('train','readonly',s=>s.get('rep'));if(x)this.d={...this.d,...x};for(const c of old)fuse(c.rep)},
  join(x){fuse(cleanRep(x))},put(){return saveDoc('rep',x=>{fuse(x);return REP.d})},
  out(){const d=cleanRep(REP.d);return d&&(d.best||['cards','steps','own','puz'].some(k=>Object.keys(d[k]).length))?d:null},
  save(){return REP.put().catch(()=>{})},
  async restore(raw){const x=cleanRep(raw);if(!x)return;for(const k in x.cards||{})if(!this.d.cards[k]||this.d.cards[k].l<x.cards[k].l)this.d.cards[k]=x.cards[k];Object.assign(this.d.steps,x.steps,{...this.d.steps});for(const k in x.own||{})this.d.own[k]??=x.own[k];this.d.best=Math.max(this.d.best,x.best||0);R0=null;await this.save()}}
/* Réunit deux carnets de révision : pour chaque coup, la fiche la plus travaillée l'emporte */
function fuse(x){if(!x||typeof x!=='object')return;const D=REP.d;for(const k in x.cards||{})D.cards[k]=top(D.cards[k],x.cards[k])
  for(const p of['steps','own','puz'])for(const k in x[p]||{}){const o=D[p]??={};if(!(k in o)||js(x[p][k])<js(o[k])){o[k]=x[p][k];if(p==='own')R0=null}}D.best=Math.max(D.best||0,x.best||0)}
function graft(o){const M=R0.map[o.side],n=M[o.key]??={fen:o.fen,side:o.side,kids:{},own:true};if(n.mv)return;n.mv=o.uci;n.kids[o.uci]={san:o.san,uci:o.uci,fen:o.after,note:o.note};n.own=true
  const p=M[o.pkey];if(p&&!p.kids[o.puci])p.kids[o.puci]={san:o.psan,uci:o.puci,fen:o.fen,note:''}}
const cid=(s,k)=>s+' '+k,card=(s,k)=>REP.d.cards[cid(s,k)]
const nextMorning=n=>{const d=new Date;if(d.getHours()<4)d.setDate(d.getDate()-1);d.setHours(4,0,0,0);return d.getTime()+n*DAY}
function grade(s,k,ok,learn){const id=cid(s,k),c=REP.d.cards[id]??={l:0,d:0,n:0,f:0,t:Date.now()};c.n++
  if(!ok){c.l=Math.max(1,c.l-2);c.f++;c.d=nextMorning(1)}else if(learn&&c.l){if(c.d<=Date.now())c.d=nextMorning(1)}else{c.l=Math.min(8,c.l+1);c.d=nextMorning(GAP[c.l-1])}REP.save()}
const steps=()=>Object.fromEntries(R().tracks.flatMap(t=>t.steps.map(s=>[s.id,{...s,side:t.side,track:t}])))
const PATH=[['Les bases','De quoi jouer tes premières parties avec les deux couleurs.',['bw','l1','l2','bb','c1','s1']],
 ['Les réponses fréquentes','Ce que tu croiseras presque chaque jour.',['l3','c1b','c2','l4','c3','l5','s2','c5','tw']],
 ['Le répertoire complet','Pour ne plus jamais être surpris.',['l6','s3','l7','c4','s3b','c5b','s2b','l7b','s4','s4b','tb']]]
const SPECIAL={bw:{name:'Construis ta maison : la pyramide',side:'w',idea:'Toute la londonienne tient dans un seul dessin. Tu vas poser les pièces toi-même, avec puis sans modèle.',n:'4 minutes'},
 bb:{name:'La même maison, avec les noirs',side:'b',idea:'Tu n’as aucune défense ? Bonne nouvelle : tu en connais déjà une. C’est ta pyramide, vue de l’autre côté.',n:'4 minutes'},
 tw:{name:'Les coups qui gagnent, avec les blancs',side:'w',idea:'De vraies parties en londonienne, au moment où il y avait quelque chose à gagner.'},
 tb:{name:'Les coups qui gagnent, avec les noirs',side:'b',idea:'De vraies parties en Caro-Kann et en slave. À toi de trouver ce qui a fait basculer la partie.'}}
const step=id=>SPECIAL[id]?{id,...SPECIAL[id],lines:[]}:steps()[id]
const ORDER=PATH.flatMap(p=>p[2])
const cardsOf=()=>{const o=[];for(const s of'wb')for(const k in R().map[s]){const n=R().map[s][k];if(n.mv)o.push([s,k,n])}return o}
/* Chemin menant à chaque position : sert au contexte et à trier les révisions */
let paths
function pathTo(s,k){if(!paths||paths.r!==R()){paths={r:R(),w:{},b:{}};for(const c of'wb'){const M=R().map[c],q=[[epd(START),[]]];paths[c][epd(START)]=[];while(q.length){const[a,p]=q.shift(),n=M[a];if(!n)continue;for(const m of Object.values(n.kids)){const b=epd(m.fen);if(paths[c][b])continue;paths[c][b]=[...p,m];q.push([b,paths[c][b]])}}}}return paths[s][k]||[]}
const item=(s,k)=>{const n=R().map[s][k],p=pathTo(s,k),o=REP.d.own[cid(s,k)];return{s,k,from:n.fen,mv:n.kids[n.mv],path:p,prev:p.at(-1)?{uci:p.at(-1).uci,fen:p.at(-2)?.fen||START}:o?{uci:o.puci,fen:o.pfen}:null}}
export const dueCards=()=>{const n=Date.now();return cardsOf().filter(([s,k])=>{const c=card(s,k);return c&&c.d<=n}).map(([s,k])=>item(s,k)).sort((a,b)=>a.s===b.s?(a.path.map(m=>m.uci).join()<b.path.map(m=>m.uci).join()?-1:1):a.s<b.s?1:-1)}
export const dueCount=()=>{try{return Object.keys(REP.d.cards).length?dueCards().length:0}catch{return 0}}
const nextStep=()=>ORDER.find(id=>!REP.d.steps[id])
const no=(p,i)=>{const m=p[i];return Math.floor(i/2)+1+(m.color==='w'||i%2===0?'. ':'… ')}
const line=(p,a=0,b=p.length)=>p.slice(a,b).map((m,i)=>((a+i)%2===0?no(p,a+i):i===0?Math.floor((a+i)/2)+1+'… ':'')+fr(m.san)).join(' ')

/* ---------- Page du parcours ---------- */
export const sparring=()=>!!SP,noSpar=()=>{SP=null}
/* Pour le suivi : coups appris, bien ancrés, à revoir */
export const repState=()=>{try{const all=cardsOf(),got=all.filter(([s,k])=>card(s,k));return{all:all.length,got:got.length,firm:got.filter(([s,k])=>card(s,k).l>=4).length,due:dueCards().length}}catch{return null}}
export function repView(){const all=cardsOf(),got=all.filter(([s,k])=>card(s,k)),firm=got.filter(([s,k])=>card(s,k).l>=4),due=dueCards(),nx=nextStep(),N=nx&&step(nx)
  const key=N&&(N.lines[0]?{fen:N.lines[0].moves.at(-1).fen,uci:null}:{fen:HOUSE[N.side].fen})
  const next=N&&h('div.hero',{},h('div.hb',{},mini(key.fen,N.side==='b')),h('div.ht',{},h('span.dim',{},`Étape ${ORDER.indexOf(nx)+1} sur ${ORDER.length}`,h('i.side.'+N.side,{style:'margin:0 0 0 10px'})),h('h1',{},N.name),h('p',{},N.idea),h('div.row',{},h('button.main.lg',{onclick:()=>startStep(nx)},'Commencer'),nx==='bw'&&h('button.link.dim',{onclick:()=>go('book')},'Voir tout le répertoire'))))
  const rev=due.length>0&&h('section.panel.due',{},h('div',{},h('b',{},`${plural(due.length,'coup')} à revoir aujourd’hui`),h('p.dim',{},`Environ ${plural(Math.max(1,Math.round(due.length*6/60)),'minute')}. Revoir au bon moment, c’est ce qui fait retenir par cœur.`)),h('button.main',{onclick:()=>startReview(due)},'Réviser'))
  return h('main',{},rev,next||h('div.head',{},h('h1',{},'Parcours terminé')),
    got.length>0&&h('section.mem',{},h('div.membar',{role:'img','aria-label':`${got.length} coups appris sur ${all.length}, ${firm.length} bien ancrés`},h('span.firm',{style:`width:${firm.length/all.length*100}%`}),h('span.got',{style:`width:${(got.length-firm.length)/all.length*100}%`})),
      h('p',{},h('b',{},plural(got.length,'coup appris','coups appris')),` sur ${all.length}${firm.length?`, dont ${plural(firm.length,'bien ancré','bien ancrés')}`:''}.`,h('span.dim',{},' Un coup est ancré quand tu l’as retrouvé plusieurs fois, à des semaines d’écart.')),
      h('div.row',{},got.length>=6&&h('button',{onclick:startClock},`2 minutes chrono${REP.d.best?`, record ${REP.d.best}`:''}`),h('button',{onclick:()=>{SP=null;go('spar')}},'Jouer contre un adversaire'))),
    real(),
    PATH.map(([t,d,ids])=>h('section',{},h('h2.pt',{},t),h('p.dim',{},d),h('div.path',{},ids.map(id=>{const s=step(id),done=REP.d.steps[id],K=stepCards(s),k=K.filter(([a,b])=>card(a,b)).length
      return h('button.ps'+(done?'.done':id===nx?'.nx':''),{onclick:()=>startStep(id)},h('span.pn',{},done?'✓':String(ORDER.indexOf(id)+1)),h('i.side.'+s.side,{title:s.side==='w'?'Avec les blancs':'Avec les noirs'}),h('span.pl',{},h('b',{},s.name),h('span.dim',{},s.track?s.track.sub+', '+plural(s.lines.length,'variante'):s.n||plural(puz(s.side).length,'exercice'))),
        h('span.dim',{},K.length?k?`${k} sur ${K.length} coups`:'':''))})))))}
const stepCards=s=>{const o=new Map;for(const l of s.lines||[])for(const m of l.moves)if(m.color===s.side)o.set(m.key,[s.side,m.key]);return[...o.values()]}

/* ---------- Tes vraies parties ---------- */
export function deviation(g){const s=mine(g);if(!s)return null;const M=R().map[s];let seen=0
  for(let i=0;i<g.moves.length;i++){const f=i?g.moves[i-1].fen:g.start,k=epd(f),n=M[k],m=g.moves[i]
    if(m.color===s){if(!n?.mv)return null;const c=card(s,k);if(!c||c.t>g.date+DAY)return null;if(n.mv!==m.uci)return{t:'me',g,i,s,k,san:m.san,exp:n.kids[n.mv].san,seen};seen++}
    else if(n&&!M[epd(m.fen)]?.mv&&seen){const e=g.evals?.[i+1];return e?.best&&g.moves[i+1]&&i<16?{t:'opp',g,i,s,k,san:m.san,best:sanOf(m.fen,e.best),uci:e.best,seen}:null}}
  return null}
function real(){if(!Object.keys(REP.d.cards).length)return null
  const D=games.slice(0,80).map(deviation).filter(Boolean),me=D.filter(d=>d.t==='me'),op=D.filter(d=>d.t==='opp').slice(0,3),G=new Map;for(const d of me){const k=d.s+d.k+d.san;G.has(k)?G.get(k).n++:G.set(k,{...d,n:1})}
  const L=[...G.values()].sort((a,b)=>b.n-a.n).slice(0,4);if(!L.length&&!op.length)return h('p.dim.hint',{},'Joue quelques parties avec ce que tu apprends, puis récupère-les : je te montrerai ici à quel coup tu t’es écarté de ton répertoire.')
  const who=d=>d.s==='w'?d.g.h.Black:d.g.h.White,mv=(d,san)=>no(d.g.moves,d.i)+fr(san)
  return h('section',{},h('h2',{},'Dans tes vraies parties'),h('div.lines',{},L.map(d=>h('div.lrow',{},h('span',{},h('b',{},`Tu as joué ${mv(d,d.san)}. Ton répertoire joue ${fr(d.exp)}.`),h('span.dim',{},d.n>1?`${d.n} fois, la dernière contre ${who(d)}`:`Contre ${who(d)}`)),h('button',{onclick:()=>go('game',d.g.id,d.i+1)},'Voir la partie'),h('button.main',{onclick:()=>startReview([item(d.s,d.k)],'Revois ce coup')},'M’entraîner'))),
    op.map(d=>h('div.lrow',{},h('span',{},h('b',{},`${who(d)} t’a surpris avec ${mv(d,d.san)}`),h('span.dim',{},`Ce coup n’est pas dans ton répertoire. Stockfish conseille ${fr(d.best)}.`)),h('button',{onclick:()=>go('game',d.g.id,d.i+1)},'Voir la partie'),h('button',{onclick:()=>adopt(d)},'Ajouter à mon répertoire')))))}
function adopt(d){const m=d.g.moves[d.i],k=epd(m.fen),c=new Chess(m.fen),v=c.move({from:d.uci.slice(0,2),to:d.uci.slice(2,4),promotion:d.uci[4]}),o={side:d.s,key:k,fen:m.fen,uci:d.uci,san:v.san,after:c.fen(),note:`Réponse conseillée par Stockfish après ta partie contre ${d.s==='w'?d.g.h.Black:d.g.h.White}.`,pkey:epd(d.i?d.g.moves[d.i-1].fen:d.g.start),pfen:d.i?d.g.moves[d.i-1].fen:d.g.start,puci:m.uci,psan:m.san}
  REP.d.own[cid(d.s,k)]=o;R();graft(o);paths=null;grade(d.s,k,true);REP.d.cards[cid(d.s,k)].d=Date.now();REP.save();toast(`${fr(v.san)} ajouté à ton répertoire et à tes révisions`);render()}

/* ---------- Séance : une suite d'exercices sur le même échiquier ---------- */
let S=null
function session(o){clearTimeout(REP.t);live(null);S={a:-1,met:new Set,ok:0,ko:0,...o};go('lesson')}
const later=(f,ms)=>{clearTimeout(REP.t);const s=S,a=S.a;REP.t=setTimeout(()=>{if(S===s&&S.a===a&&route.v==='lesson')f()},ms)}
export function lessonView(){if(!S)return repView();bd.flip=S.side==='b'
  const b=buildBoard();bd.can=()=>!!S.can;bd.promo=u=>S.promo?.(u);bd.onmove=m=>S.on?.(m)
  queueMicrotask(()=>S.a<0?next():paint())
  return h('main.review.train',{},h('div.left',{},b,h('div.nav.t',{},h('button',{onclick:()=>{S.end?.();S=null;go('openings')}},'Quitter'),h('span#ctx.dim'))),
    h('aside.side-p',{},h('div',{},h('h2.lt',{},S.title),h('div.prog-l',{},h('span#pg'))),h('div.mona',{},face(),h('div#say.bub',{role:'status','aria-live':'polite'})),h('div.log')))}
function next(){S.a++;S.can=false;S.on=null;S.promo=null;S.log=[];S.ctx='';const A=S.acts[S.a];if(!A){S.acts.push(S.finish());return next.call(null,S.a--)}({say:actSay,play:actPlay,cards:actCards,build:actBuild,puzzle:actPuzzle})[A.t](A)}
let draw=null
function paint(){if(route.v==='lesson'&&bd.el?.isConnected&&S)draw?.();const p=$('#pg');if(p)p.style.width=Math.min(100,(S.a+(S.frac||0))/S.acts.length*100)+'%';const c=$('#ctx');if(c)c.textContent=S.ctx||''}
const say=(...k)=>{const e=$('#say');if(!e)return;e.replaceChildren(...k.flat(9).filter(Boolean));const f=e.parentNode.querySelector('.face');if(f)f.replaceWith(face(e.querySelector('.wrong')?'worry':/Bien|Bravo|Parfait|Gagné|Exact|Good|Well|Perfect|Flawless|You win/.test(e.textContent)?'smile':'calm'))}
const log=k=>{const l=$('.log');if(l){l.replaceChildren(...k.flat(9).filter(Boolean));l.scrollTop=l.scrollHeight}}
const btn=(l,f,main=true)=>h('button'+(main?'.main':''),{onclick:f},l)
/* Pourquoi un coup est moins bon : Stockfish compare à la position de départ */
function why(m,key,side,cb){const e0=X().e[side+key];if(e0==null)return;live(m.fen,e=>{if(!(e.d>=12))return;const w=side==='w'?1:-1,l=(win({cp:e0})-win(e))*w,a=e.best&&sanOf(m.fen,e.best)
  cb(l<=4?'C’est jouable, mais garde ton coup habituel : tu retomberas toujours sur des positions que tu connais.':l<=11?'Ce n’est pas une faute, mais tu perds une partie de ton avantage.':`${a?`L’adversaire répond ${fr(a)} et `:'Après ça, '}${e.mate!=null?'le mat approche':'tu es nettement moins bien'}.`)})}
/* Demande un coup : aide progressive, explication des erreurs */
function ask(o){ // {s,key,from,mv,help,pre,done(errs)}
  let err=0,help=o.help||0,msg=null,extra=null;S.can=true;S.promo=()=>o.mv.uci[4]
  draw=()=>{place(o.from);clearMarks();bd.el.querySelectorAll('.hint').forEach(x=>x.classList.remove('hint'));if(o.prev)mark(o.prev,'var(--s2)');if(help>=2)arrow(o.mv.uci);else if(help===1)bd.el.querySelector(`[data-sq=${o.mv.uci.slice(0,2)}]`).classList.add('hint')
    say(h('p.big',{},help>=2?['Joue ',h('b',{},fr(o.mv.san)),'.']:o.pre||'À toi de jouer.'),help>=2&&o.mv.note&&h('p',{},o.mv.note),msg&&h('p.wrong',{},msg),extra&&h('p',{},extra),help<2&&h('div.row',{},btn(help?'Montrer le coup':'Un indice',()=>{if(!err)err=1;help++;paint()},false),o.skip))}
  S.on=m=>{if(m.uci===o.mv.uci||(o.mv.san.includes('#')&&m.san.includes('#'))){S.can=false;live(null);place(o.mv.fen);clearMarks();mark(o.mv.uci,'var(--best)');o.done(err)}
    else{err++;msg=`${fr(m.san)} n’est pas le coup de ton répertoire.`;extra=null;help=Math.min(2,help+1);place(m.fen);if(o.key)why(m,o.key,o.s,t=>{if(extra!==t){extra=t;if(S.can)paint()}});setTimeout(paint,330)}}
  paint()}
function record(s,k,ok,learn){const id=s+k;if(S.met.has(id))return;S.met.add(id);ok?S.ok++:S.ko++;if(k)grade(s,k,ok,learn)}

function actSay(A){draw=()=>{place(A.fen);clearMarks();bd.svg.replaceChildren();for(const u of A.arrows||[])addArrow(u);if(A.head)say(h('h3',{},A.head),A.text.split('\n').map(t=>h('p',{},t)),h('div.row',{},A.btns?A.btns.map(([l,f],i)=>btn(l,f,!i)):btn(A.btn||'Continuer',next)));log(A.log||[])};paint()}

/* Une variante : découverte (flèches et explications) puis de mémoire */
function actPlay(A){const{l,show}=A,P=l.moves;let i=A.from,errs=0;S.frac=0
  const entries=()=>[i>=0&&A.from>0&&h('p.dim',{},'Début : '+line(P,0,A.from)),...P.slice(A.from,i).map((m,j)=>h('div.entry'+(A.from+j===i-1?'.on':''),{},h('span',{},line(P,A.from+j,A.from+j+1)),h('p',{},m.note||'')))]
  S.ctx=l.name;const cur=()=>i?P[i-1].fen:START
  const tick=()=>{S.frac=(i-A.from)/(P.length-A.from)*.9;log(entries())
    if(i>=P.length)return end();const m=P[i]
    if(m.color!==l.side){S.can=false;draw=()=>{place(cur());clearMarks();if(i>A.from)mark(P[i-1].uci,'var(--best)');say(h('p.big.dim',{},l.side==='w'?'Les noirs répondent…':'Les blancs jouent…'),i>A.from&&P[i-1].note&&h('p',{},P[i-1].note))};paint()
      later(()=>{i++;tick()},show&&i>A.from&&P[i-1].note?1500:650)}
    else{const fresh=show&&!card(l.side,m.key)&&!S.met.has('v'+m.key);const pm=i?P[i-1]:null
      ask({s:l.side,key:m.key,from:cur(),mv:m,prev:pm?.uci,help:fresh?2:0,pre:pm?.note&&show?[h('span',{},pm.note),h('br'),'À toi de jouer.']:null,done:e=>{if(show)S.met.add('v'+m.key);else{errs+=e?1:0;record(l.side,m.key,!e,true)}i++;later(tick,250)}})}}
  const end=()=>{S.can=false;const redo=!show&&errs&&!A.again;draw=()=>{place(cur());clearMarks();mark(P.at(-1).uci,'var(--best)')
      say(h('p.big',{},show?'Tu as vu toute la variante.':errs?`Terminé, avec ${plural(errs,'hésitation')}.`:'Sans faute, de mémoire.'),show&&P.at(-1).note&&h('p',{},P.at(-1).note),h('p.dim',{},show?'Rejoue-la maintenant sans les flèches.':redo?'Encore une fois, et elle est à toi.':''),
        h('div.row',{},redo?[btn('Je la refais',()=>{S.acts.splice(S.a+1,0,{...A,again:true});next()}),btn('Passer',next,false)]:btn(show?'De mémoire':'Suite',next)))};paint()}
  draw=()=>{place(cur());clearMarks();if(i)mark(P[i-1].uci,'var(--s2)');say(h('p.big',{},l.name),h('p.dim',{},show?'Regarde, joue les coups indiqués et lis pourquoi.':'De mémoire, sans flèche.'))};log(entries());paint();later(tick,1100)}

/* Positions isolées : révisions, mélange de fin de leçon, chrono */
function actCards(A){const Q=[...A.items];let n=0;const tot=Q.length;let left=A.time,iv=null,score=0
  if(A.time){iv=setInterval(()=>{if(route.v!=='lesson'){clearInterval(iv);return}left--;const c=$('#ctx');S.ctx=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}, ${plural(score,'point')}`;if(c)c.textContent=S.ctx;if(left<=0){clearInterval(iv);S.can=false;clearTimeout(REP.t);S.score=score;next()}},1000);S.end=()=>clearInterval(iv)}
  const one=()=>{const it=Q.shift();if(!it){if(A.time){Q.push(...shuffle(A.items));return one()}clearInterval(iv);return next()}
    S.frac=n/tot*.95;if(!A.time)S.ctx=n<tot?`${n+1} sur ${tot}`:'À revoir une dernière fois';if((it.s==='b')!==bd.flip){S.side=it.s;const keep=S.a;render();S.a=keep}
    log(it.path.length?[h('p.dim',{},line(it.path))]:[]);S.can=false
    const go1=()=>ask({s:it.s,key:it.k,from:it.from,mv:it.mv,prev:it.prev?.uci,done:e=>{if(A.time){if(!e)score++;else grade(it.s,it.k,false)}else record(it.s,it.k,!e,A.learn);if(e&&!it.again&&!A.time)Q.push({...it,again:true});n++
      draw=()=>{place(it.mv.fen);clearMarks();mark(it.mv.uci,'var(--best)');say(h('p.big',{},e?`C’était ${fr(it.mv.san)}.`:'Oui, '+fr(it.mv.san)+'.'),it.mv.note&&h('p',{},it.mv.note))};paint();later(one,A.time?260:e?2200:it.mv.note?1300:750)}})
    if(it.prev){draw=()=>{place(it.prev.fen);clearMarks();say(h('p.big.dim',{},'…'))};paint();later(go1,A.time?160:420)}else go1()}
  one()}

/* Construire la maison pièce par pièce */
const HOUSE={w:{start:START,fen:'rnbqkbnr/pppppppp/8/8/3P1B2/2PBPN2/PP1N1PPP/R2Q1RK1 b kq - 0 1',P:[['d2d4','wp','Le pion du centre, défendu par la dame.'],['c1f4','wb','Le fou sort avant e3. C’est LA règle du système.'],['e2e3','wp','Tient d4 et ouvre la route de l’autre fou.'],['g1f3','wn','Il regarde e5, sa future case.'],['f1d3','wb','Il vise h7, devant le roi noir.'],['c2c3','wp','La pyramide est complète.'],['b1d2','wn','Il soutient e4 et f3, sans gêner la pyramide.'],['e1g1','wk','Le roi à l’abri.']],
   rule:(u,f)=>u==='e2e3'&&f.split(' ')[0].split('/')[7].includes('B')&&/^RNB/.test(f.split(' ')[0].split('/')[7])?'Attention : si tu joues e3 maintenant, ton fou de c1 reste enfermé. Sors-le d’abord en f4.':null},
 b:{start:'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',fen:'r2q1rk1/pp1nbppp/2p1pn2/3p1b2/3P4/8/PPP1PPPP/RNBQKBNR w KQ - 0 1',P:[['d7d5','bp','Tu prends ta part du centre.'],['c7c6','bp','Il soutient d5. C’est lui qui donne son caractère à la Caro-Kann et à la slave.'],['c8f5','bb','Le fou sort avant ...e6. La même règle qu’avec les blancs.'],['e7e6','bp','La pyramide est complète.'],['g8f6','bn','Vers le roque.'],['b8d7','bn','Il soutient f6 et prépare ...c5.'],['f8e7','bb','Dernière pièce avant le roque.'],['e8g8','bk','Le roi à l’abri.']],
   rule:(u,f)=>u==='e7e6'&&/^..b/.test(f.split(' ')[0])?'Attention : ...e6 maintenant enferme ton fou de c8. Sors-le d’abord en f5.':null}}
function actBuild(A){const H=HOUSE[A.side];let fen=H.start,left=[...H.P],msg=null,bad=false,err=0
  draw=()=>{place(fen);clearMarks();ghosts(A.model?left.filter(([u])=>!bd.map.has(u.slice(2,4))).map(([u,p])=>[u.slice(2,4),p]):[]);S.can=true
    say(h('p.big',{},A.model?'Pose tes pièces sur les cases marquées, dans l’ordre que tu veux.':'Maintenant sans modèle. Reconstruis ta maison.'),msg&&h('p'+(bad?'.wrong':''),{},msg),h('p.dim',{},`${H.P.length-left.length} sur ${H.P.length}. L’adversaire ne bouge pas.`),!A.model&&h('div.row',{},btn('Un indice',()=>{err++;const u=left.find(([u])=>!H.rule(u,fen)&&new Chess(fen).moves({verbose:true}).some(m=>m.from+m.to===u));if(u)arrow(u[0])},false)))}
  S.on=m=>{const u=m.uci.slice(0,4),t=left.find(x=>x[0]===u),r=H.rule(u,fen)
    if(r||!t){bad=true;err++;msg=r||(A.model?`Pas ${fr(m.san)} : vise une case marquée.`:`${fr(m.san)} ne fait pas partie du plan.`);place(m.fen);setTimeout(paint,300);return}
    bad=false;msg=t[2];left=left.filter(x=>x!==t);fen=flipTurn(m.fen,A.side);S.frac=(H.P.length-left.length)/H.P.length*.9
    if(!left.length){S.can=false;draw=()=>{place(fen);clearMarks();ghosts([]);say(h('p.big',{},A.model?'Voilà ta maison.':err?'Bien. Tu la referas les yeux fermés dans quelques jours.':'Parfait, de mémoire.'),h('div.row',{},btn('Suite',next)))}}paint()}
  paint()}

/* Exercice tactique issu d'une vraie partie */
const TH={fork:'une fourchette',pin:'un clouage',kingsideAttack:'une attaque sur le roi',discoveredAttack:'une attaque à la découverte',hangingPiece:'une pièce mal défendue',sacrifice:'un sacrifice',skewer:'une enfilade',trappedPiece:'une pièce enfermée',attackingF2F7:'la faiblesse de f7',mateIn1:'un mat en un coup',mateIn2:'un mat en deux coups',mateIn3:'un mat en trois coups',capturingDefender:'l’élimination d’un défenseur',attraction:'un appât',deflection:'une déviation',exposedKing:'un roi exposé'}
const puz=s=>X().p[s]
function actPuzzle(A){const z=A.z,c=new Chess;let last;for(const m of z.g.split(' '))last=c.move(m);let fen=c.fen(),i=0,err=0;const side=fen.split(' ')[1];S.ctx=A.label
  const turn=()=>{const u=z.s[i],k=new Chess(fen),v=k.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}),mv={san:v.san,uci:u,fen:k.fen(),note:''};let help=0,msg=null;S.can=true;S.promo=()=>u[4]
    draw=()=>{place(fen);clearMarks();bd.el.querySelectorAll('.hint').forEach(x=>x.classList.remove('hint'));if(last)mark(last.from+last.to,'var(--s2)');if(help>=2)arrow(u);else if(help===1)bd.el.querySelector(`[data-sq=${u.slice(0,2)}]`).classList.add('hint')
      say(h('p.big',{},help>=2?['Joue ',h('b',{},fr(v.san)),'.']:i?'Bien. Et maintenant ?':'Trouve le coup qui gagne.'),msg&&h('p.wrong',{},msg),help<2&&h('div.row',{},btn(help?'Montrer le coup':'Un indice',()=>{err++;help++;paint()},false)));log([h('p.dim',{},`Une vraie partie Lichess, ${z.n} coups déjà joués. Niveau de l’exercice : ${z.r}.`)])}
    S.on=m=>{const mate=m.san.includes('#');if(m.uci!==u&&!mate){err++;msg=`${fr(m.san)} ne suffit pas.`;help=err>2?1:help;place(m.fen);setTimeout(paint,330);return}
      S.can=false;place(m.fen);clearMarks();mark(m.uci,'var(--best)');fen=m.fen;last={from:m.uci.slice(0,2),to:m.uci.slice(2,4)};i++
      if(i>=z.s.length||mate)return later(done,350);later(()=>{const r=z.s[i],q=new Chess(fen);last=q.move({from:r.slice(0,2),to:r.slice(2,4),promotion:r[4]});fen=q.fen();i++;turn()},600)};paint()}
  const done=()=>{S.met.add('z'+z.i);err?S.ko++:S.ok++;const t=z.t.map(x=>TH[x]).filter(Boolean)[0];draw=()=>{place(fen);clearMarks();mark(last.from+last.to,'var(--best)');say(h('p.big',{},err?'Trouvé.':'Bien vu, du premier coup.'),t&&h('p',{},`Le thème : ${t}.`),h('div.row',{},btn('Suivant',next)))};paint()}
  if((side==='b')!==bd.flip){S.side=side;const k=S.a;render();S.a=k}turn()}
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/* ---------- Leçons ---------- */
function startStep(id){const s=step(id);let acts
  if(id==='bw')acts=[{t:'say',head:'Une seule maison à retenir',fen:HOUSE.w.fen,text:'Trois pions en pyramide : c3, d4, e3. Le fou dehors en f4, l’autre en d3. Les cavaliers en f3 et d2, le roi à l’abri.\nTu construis ça presque à chaque partie, quoi que fassent les noirs. C’est pour ça que la londonienne est facile à apprendre.',btn:'Je la construis'},{t:'build',side:'w',model:true},{t:'build',side:'w'},
     {t:'say',head:'Et après ? Plan 1 : le cavalier en e5',fen:HOUSE.w.fen,arrows:['f3e5','f2f4','d3h7'],text:'Ton cavalier saute en e5, le pion f4 le soutient, et ton fou d3 regarde h7. Dame et tour suivent : tu attaques le roi.'},{t:'say',head:'Plan 2 : la poussée e4',fen:HOUSE.w.fen,arrows:['e3e4','d1e2'],text:'Si e5 n’est pas possible, prépare e4 avec la dame en e2 ou la tour en e1. Le centre s’ouvre et tes pièces sont mieux placées.'}]
  else if(id==='bb')acts=[{t:'say',head:'Tu connais déjà ta défense',fen:HOUSE.b.fen,text:'Pions en c6, d5, e6. Fou dehors en f5. C’est ta londonienne en miroir.\nContre 1.e4, ça s’appelle la Caro-Kann. Contre 1.d4, la slave. Même structure, mêmes idées : tu n’apprends qu’une chose au lieu de deux.',btn:'Je la construis'},{t:'build',side:'b',model:true},{t:'build',side:'b'},
     {t:'say',head:'Le plan qui revient toujours : ...c5',fen:HOUSE.b.fen,arrows:['c6c5','d7c5'],text:'Une fois tes pièces sorties, tu attaques d4 avec ...c5. C’est le coup qui te donne du jeu dans presque toutes les variantes.'}]
  else if(id==='tw'||id==='tb'){const p=puz(s.side),L=p.filter(z=>!(REP.d.puz||{})[z.i]).slice(0,8);const K=(L.length?L:shuffle(p).slice(0,8));acts=K.map((z,i)=>({t:'puzzle',z,label:`${i+1} sur ${K.length}`}));S=null
    return session({title:s.name,side:s.side,acts,finish:()=>{REP.d.puz??={};for(const z of K)REP.d.puz[z.i]=1;if(p.every(z=>REP.d.puz[z.i])||Object.keys(REP.d.puz).filter(i=>p.some(z=>z.i===i)).length>=16)REP.d.steps[id]??=Date.now();REP.save();return fin(id,`${S.ok} trouvés du premier coup sur ${K.length}.`)}})}
  else{const known=new Set,isK=m=>known.has(m.key)||card(s.side,m.key);const K0=s.lines[0].moves;acts=[{t:'say',head:s.name,fen:K0.at(-1).fen,text:s.idea,btn:'Commencer la leçon'}]
    s.lines.forEach((l,j)=>{const fi=l.moves.findIndex(m=>m.color===s.side&&!isK(m)),nw=fi>=0;l.moves.forEach(m=>m.color===s.side&&known.add(m.key));if(nw)acts.push({t:'play',l,show:true,from:Math.max(0,j||s.id!=='l1'?fi-1:0)});acts.push({t:'play',l,from:nw?(j?Math.max(0,fi-3):0):Math.max(0,l.moves.length-4)})})
    if(s.lines.length>1)acts.push({t:'cards',learn:true,items:shuffle(stepCards(s).map(([a,k])=>item(a,k)).filter(x=>x.path.length>3)).slice(0,14)})}
  const before=Object.keys(REP.d.cards).length
  session({title:s.name,side:s.side,acts,finish:()=>{REP.d.steps[id]=Date.now();REP.save();const n=Object.keys(REP.d.cards).length-before;return fin(id,n?`${plural(n,'nouveau coup','nouveaux coups')} dans ta mémoire. Première révision demain : elle ne prendra que quelques minutes, et c’est elle qui fait tenir le tout.`:'Étape validée.')}})}
function fin(id,text){const nx=nextStep(),s=step(id),lines=s.lines.length>0;return{t:'say',head:'Étape terminée',fen:lines?s.lines[0].moves.at(-1).fen:HOUSE[s.side].fen,text,btns:[nx&&['Étape suivante',()=>startStep(nx)],lines&&['Essayer contre un adversaire',()=>{newSpar(s.side)}],['Retour au parcours',()=>{S=null;go('openings')}]].filter(Boolean)}}
function startReview(items,title){const L=items.slice(0,40);session({title:title||'Révision du jour',side:L[0].s,acts:[{t:'cards',items:L}],finish:()=>{const d=dueCards().length;return{t:'say',head:'Révision terminée',fen:L.at(-1).mv.fen,text:`${S.ok} sur ${S.ok+S.ko} retrouvés du premier coup.${S.ko?' Les autres reviendront demain.':' Rien à redire.'}`,btns:[d&&['Continuer la révision',()=>startReview(dueCards())],nextStep()&&['Étape suivante',()=>startStep(nextStep())],['Retour au parcours',()=>{S=null;go('openings')}]].filter(Boolean)}}})}
function startClock(){const L=shuffle(cardsOf().filter(([s,k])=>card(s,k)).map(([s,k])=>item(s,k)).filter(x=>x.path.length>1));session({title:'2 minutes chrono',side:L[0].s,acts:[{t:'cards',items:L,time:120}],finish:()=>{const n=S.score||0,r=n>REP.d.best;if(r){REP.d.best=n;REP.save()}return{t:'say',head:`${plural(n,'coup juste','coups justes')}`,fen:L[0].mv.fen,text:r?'Nouveau record.':`Ton record est de ${REP.d.best}.`,btns:[['Rejouer',startClock],['Retour au parcours',()=>{S=null;go('openings')}]]}}})}
export const trainFrom=(s,keys)=>startReview(keys.map(k=>item(s,k)),'À partir de cette position')

/* ---------- Adversaire ---------- */
const LV=[['Débutant',{skill:0,depth:2,rnd:.18}],['Amateur',{skill:3,depth:5,rnd:.05}],['Bon joueur',{elo:1600,time:300}],['Très fort',{elo:2300,time:600}]]
let SP=null,pref={s:'w',lv:0,all:false}
function newSpar(s){if(s)pref.s=s;SP={s:pref.s,m:[],book:true,msg:null,help:false,over:null,miss:0,id:Math.random()};S=null;go('spar');}
export function sparView(){
  if(!SP){const opt=(k,v,l)=>h('button',{'aria-pressed':String(pref[k]===v),onclick:()=>{pref[k]=v;render()}},l),n=Object.keys(REP.d.cards).length
    return h('main',{},h('div.hero',{},h('div.hb',{},mini(HOUSE[pref.s].fen,pref.s==='b')),h('div.ht',{},h('h1',{},'Joue tes ouvertures pour de vrai'),h('p',{},'L’adversaire choisit ses coups comme les joueurs de ton niveau, sans te prévenir. Tant que tu es dans ton répertoire, je te corrige. Ensuite, la partie continue contre Stockfish.'),
      h('div.opts',{},h('span',{},'Ta couleur'),h('div.seg',{},opt('s','w','Blancs'),opt('s','b','Noirs')),h('span',{},'Son niveau après l’ouverture'),h('div.seg',{},LV.map(([l],i)=>opt('lv',i,l))),h('span',{},'Ses ouvertures'),h('div.seg',{},opt('all',false,'Ce que j’ai appris'),opt('all',true,'Tout le répertoire'))),
      !n&&h('p.dim',{},'Tu n’as pas encore fait de leçon : il piochera dans tout le répertoire.'),h('div.row',{},h('button.main.lg',{onclick:()=>newSpar()},'Jouer')))))}
  bd.flip=SP.s==='b';const b=buildBoard();bd.can=c=>c===SP.s&&!SP.over&&!SP.wait;bd.onmove=sparOn;queueMicrotask(()=>{sparPaint();if(!SP.m.length&&SP.s==='b'&&!SP.wait)reply()})
  const strip=(c,n)=>h('div.strip',{},h('i.side.'+c),h('b',{},n),h('span.cap',{'data-cap':c}))
  return h('main.review.train.sp',{},h('div.left',{},strip(opp(SP.s),`Adversaire, ${LV[pref.lv][0].toLowerCase()}`),b,strip(SP.s,'Toi'),h('div.nav.t',{},h('button',{onclick:()=>{SP=null;live(null);go('spar')}},'Quitter'),h('button',{onclick:()=>{if(SP.wait||SP.m.length<2)return;SP.over=null;SP.m.splice(-(SP.m.at(-1).color===SP.s?1:2));SP.book=SP.m.every((x,i)=>x.bk);SP.msg=null;SP.help=false;sparPaint()}},'Reprendre mon coup'))),h('aside.side-p',{},h('h2.lt',{},'Partie d’entraînement'),h('div.mona',{},face(),h('div#say.bub',{role:'status'})),h('div.log')))}
const sfen=()=>SP.m.at(-1)?.fen||START
const node=()=>SP.book?R().map[SP.s][epd(sfen())]:null
function sparPaint(){if(route.v!=='spar'||!SP||!bd.el?.isConnected)return;place(sfen());clearMarks();for(const c of'wb')$(`[data-cap=${c}]`)?.replaceChildren(...capNodes(START,sfen(),c));const l=SP.m.at(-1);if(l)mark(l.uci,l.color===SP.s?'var(--best)':'var(--s2)');const my=sfen().split(' ')[1]===SP.s,n=node(),e=my&&n?.mv?n.kids[n.mv]:null
  if(SP.help&&SP.hintU)arrow(SP.hintU);else if(SP.help&&e)arrow(e.uci)
  const T=SP.over?[h('p.big',{},SP.over),h('div.row',{},btn('Analyser cette partie',analyse),btn('Nouvelle partie',()=>newSpar(),false))]
    :[h('p.big',{},SP.wait?h('span.dim',{},'L’adversaire réfléchit…'):e?'À toi. Tu es dans ton répertoire.':'À toi de jouer.'),SP.msg&&h('p'+(SP.bad?'.wrong':''),{},SP.msg),SP.extra&&h('p',{},SP.extra),
      !SP.wait&&h('div.row',{},SP.bad&&SP.alt&&btn(`Jouer ${fr(SP.alt.san)} quand même`,()=>{const a=SP.alt;SP.book=false;push(a);SP.msg='Tu quittes ton répertoire. La partie continue contre Stockfish.';SP.bad=false;SP.alt=null;after()},false),btn('Un indice',hint,false),btn('Abandonner',()=>{SP.over='Tu as abandonné.';sparPaint()},false))]
  say(T);const L=SP.m;log([h('p.mvs',{},L.map((m,i)=>[i%2===0&&h('span.dim',{},` ${i/2+1}. `),' ',m.bk?h('b',{},fr(m.san)):fr(m.san)])),L.some(m=>m.bk)&&h('p.dim.small',{},'En gras : les coups de ton répertoire.')])}
function hint(){SP.help=true;const n=node();SP.hintU=null;if(n?.mv){grade(SP.s,epd(sfen()),false);return sparPaint()}const f=sfen();live(f,e=>{if(SP&&sfen()===f&&e.d>=10){SP.hintU=e.best;sparPaint()}})}
const push=(m,bk)=>{SP.m.push({...m,bk:!!bk});SP.help=false;SP.hintU=null;SP.extra=null;live(null)}
function sparOn(m){const n=node(),k=epd(sfen())
  if(n?.mv){if(m.uci!==n.mv){SP.miss++;if(card(SP.s,k))grade(SP.s,k,false);SP.bad=true;SP.alt=m;SP.msg=`Ici, ton répertoire joue ${fr(n.kids[n.mv].san)}, pas ${fr(m.san)}.${n.kids[n.mv].note?' '+n.kids[n.mv].note:''}`;SP.extra=null;place(m.fen);why(m,k,SP.s,t=>{if(SP?.alt===m&&SP.extra!==t){SP.extra=t;sparPaint()}});setTimeout(sparPaint,330);return}
    push(m,true);SP.msg=n.kids[n.mv].note||null;SP.bad=false;SP.alt=null;return after()}
  push(m);SP.msg=null;SP.bad=false;after()}
function over(){const c=new Chess(sfen());if(c.isCheckmate())return sfen().split(' ')[1]===SP.s?'Échec et mat. Il gagne cette fois.':'Échec et mat. Tu gagnes !';if(c.isStalemate())return'Pat : partie nulle.';if(c.isInsufficientMaterial()||+sfen().split(' ')[4]>=100||SP.m.filter(m=>epd(m.fen)===epd(sfen())).length>=3)return'Partie nulle.';return null}
function after(){SP.over=over();if(!SP.over)reply();else sparPaint()}
async function reply(){const me=SP,M=R().map[SP.s];SP.wait=true;sparPaint();const n=node();let pick=null
  if(n){let k=Object.values(n.kids);if(!pref.all&&Object.keys(REP.d.cards).length){const q=k.filter(m=>{const x=M[epd(m.fen)];return x?.mv&&card(SP.s,epd(m.fen))});if(q.length)k=q;else k=[]}
    if(k.length){const f=X().f[epd(sfen())]||{},w=k.map(m=>(f[m.uci]||0)+1.5);let r=Math.random()*w.reduce((a,b)=>a+b,0);pick=k[w.findIndex(x=>(r-=x)<=0)]||k[0]}}
  const t0=Date.now();if(!pick){if(SP.book&&SP.m.length){SP.book=false;SP.msg=(SP.msg?SP.msg+' ':'')+'C’est la fin de ton répertoire. À toi de jouer avec le plan que tu connais.'}
    const u=await sparMove(sfen(),LV[pref.lv][1]);if(SP!==me)return;const c=new Chess(sfen()),v=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});pick={san:v.san,uci:u,fen:c.fen(),color:v.color}}
  setTimeout(()=>{if(SP!==me)return;const bk=SP.book;SP.m.push({san:pick.san,uci:pick.uci,fen:pick.fen,color:opp(SP.s),bk});SP.wait=false;if(bk&&!M[epd(pick.fen)]?.mv){SP.book=false;SP.msg='C’est la fin de ton répertoire. À toi de jouer avec le plan que tu connais.'}SP.over=over();sparPaint()},Math.max(0,550-(Date.now()-t0)))}
async function analyse(){const c=new Chess;for(const m of SP.m)c.move(m.san);const r=c.isCheckmate()?(c.turn()==='w'?'0-1':'1-0'):/abandonné|resigned/.test(SP.over)?(SP.s==='w'?'0-1':'1-0'):'1/2-1/2',d=new Date,N=`Adversaire (${LV[pref.lv][0]})`
  const day=d.toISOString();const pgn=`[Event "Entraînement"]\n[White "${SP.s==='w'?'Toi':N}"]\n[Black "${SP.s==='b'?'Toi':N}"]\n[Result "${r}"]\n[UTCDate "${day.slice(0,10).replace(/-/g,'.')}"]\n[UTCTime "${day.slice(11,19)}"]\n\n${SP.m.map((m,i)=>(i%2?'':i/2+1+'. ')+m.san).join(' ')} ${r}\n`
  const s=SP.s;SP=null;await addGame(pgn,s)}

/* ---------- Le livre ---------- */
let B={s:'w',p:[]}
export function bookView(){bd.flip=B.s==='b';const b=buildBoard();bd.can=()=>true;bd.onmove=m=>{const n=R().map[B.s][epd(bfen())],k=n?.kids[m.uci];if(k){B.p.push(k);bookPaint()}else{toast(`${fr(m.san)} n’est pas dans ton répertoire`);setTimeout(bookPaint,250)}};queueMicrotask(bookPaint)
  return h('main',{},h('div.review.train.bk',{},h('div.left',{},b,h('div.nav.t',{},h('button',{'aria-label':'Début',onclick:()=>{B.p=[];bookPaint()}},'⏮'),h('button',{'aria-label':'Coup précédent',onclick:()=>bookStep(-1)},'◀'),h('button',{'aria-label':'Coup suivant',onclick:()=>bookStep(1)},'▶'))),
    h('aside.side-p',{},h('div.seg',{role:'group'},[['w','Blancs : Londres'],['b','Noirs : Caro-Kann et slave']].map(([s,l])=>h('button',{'aria-pressed':String(B.s===s),onclick:()=>{B={s,p:[]};render()}},l))),h('div#say'),h('div.log'))))}
const bfen=()=>B.p.at(-1)?.fen||START
export function bookStep(d){if(d<0)B.p.pop();else{const n=R().map[B.s][epd(bfen())];if(!n)return;const L=kidsBy(n);if(L[0])B.p.push(L[0])}bookPaint()}
const kidsBy=n=>{const f=X().f[epd(n.fen)]||{};return Object.values(n.kids).sort((a,b)=>(f[b.uci]||0)-(f[a.uci]||0))}
function under(s,k,o=new Set){const n=R().map[s][k];if(!n||o.has(k))return o;o.add(k);for(const m of Object.values(n.kids))under(s,epd(m.fen),o);return o}
function bookPaint(){if(route.v!=='book'||!bd.el?.isConnected)return;const n=R().map[B.s][epd(bfen())],l=B.p.at(-1);place(bfen());clearMarks();if(l)mark(l.uci,'var(--s2)')
  const my=n&&n.side===B.s,f=X().f[epd(bfen())]||{},t=Object.values(f).reduce((a,b)=>a+b,0),L=n?kidsBy(n):[],keys=n?[...under(B.s,epd(bfen()))].filter(k=>R().map[B.s][k].mv):[],kn=keys.filter(k=>card(B.s,k))
  say(h('p.big',{},B.p.length?line(B.p,B.p.length-1):'Position de départ'),l?.note&&h('p',{},l.note),!n&&h('p.dim',{},'Fin de la variante. À partir d’ici, suis ton plan.'),keys.length>0&&h('div.row',{},h('button.main',{onclick:()=>trainFrom(B.s,kn.length?shuffle(kn):keys.slice(0,20))},'M’entraîner à partir d’ici')))
  log([B.p.length>1&&h('p.dim',{},line(B.p)),L.length>0&&h('p',{},h('b',{},my?'Ton coup':'Ce que l’adversaire peut jouer')),h('div.kids',{},L.map(m=>{const x=[...under(B.s,epd(m.fen))].filter(k=>R().map[B.s][k].mv),d=x.filter(k=>card(B.s,k)).length;return h('button.kid',{onclick:()=>{B.p.push(m);bookPaint()}},h('b',{},fr(m.san)),h('span.dim',{},!my&&t>=20&&f[m.uci]?`${Math.max(1,Math.round(f[m.uci]/t*100))} % des parties`:''),h('span.dim.r',{},x.length?`${d} sur ${plural(x.length,'coup')} appris`:''))})),!my&&t>=20&&h('p.dim.small',{},`Fréquences mesurées sur ${t} parties Lichess d’amateurs dans cette position.`)])}
