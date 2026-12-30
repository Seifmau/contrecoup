import{h,$,fr,num,K}from'./ui.js'
import{Chess}from'chess.js'
import{bd,buildBoard,mini,place,clearMarks,mark,addArrow}from'./board.js'
import{face}from'./coach.js'
import{live,known,spar}from'./engine.js'
import{points,slope,strength,sanOf}from'./core.js'
import{explain}from'./explain.js'
import{refLi}from'./level.js'
import{PZ,drill,TH}from'./puzzles.js'
import{dayKey}from'./days.js'
import{EN}from'./i18n.js'
import{parseCours}from'./coursdata.js'
import{tx,saveDoc,games,mine,route,go,render,devId}from'./app.js'
import{top}from'./merge.js'
/* Les cours : un programme, des révisions espacées, tes propres erreurs à rejouer et des positions à finir contre l'ordinateur. */
const DAY=864e5,GAP=[1,3,7,16,35,70,120,240],today=()=>dayKey(Date.now()),many=(n,w,p=w+'s')=>`${n} ${n>1?p:w}`
const nextMorning=n=>{const d=new Date;if(d.getHours()<4)d.setDate(d.getDate()-1);d.setHours(4,0,0,0);return+d+n*DAY}
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/* ---------- Mémoire ----------
   les : leçons faites {n fois, t date, s % de réussite} ; cards : positions à revoir ; err : tes erreurs rejouées ; conv : parties reprises ; day : ce qui est fait chaque jour */
const KEYS={les:/^\w{1,20}$/,cards:/^\w{1,20}#\d{1,2}$/,err:/^[\w-]{1,60}:\d{1,3}$/,conv:/^[\w-]{1,60}$/,day:/^\d{4}-\d\d-\d\d$/}
export const CO={d:{les:{},cards:{},err:{},conv:{},day:{}},
  async load(old=[]){join(await tx('train','readonly',s=>s.get('cours')));for(const c of old)join(c.cours)},
  join,put(){return saveDoc('cours',x=>{join(x);return CO.d})},
  out:()=>Object.values(CO.d).some(x=>Object.keys(x).length)?CO.d:null,
  save(){return CO.put().catch(()=>{})},
  async restore(x){join(x);await CO.save()}}
/* Réunit deux carnets : la fiche la plus travaillée l'emporte. Rien d'autre que des nombres n'entre ici. */
function join(x){if(!x||typeof x!=='object')return;for(const g in KEYS)for(const k of Object.keys(x[g]&&typeof x[g]==='object'?x[g]:{})){const v=x[g][k];if(!KEYS[g].test(k)||!v||typeof v!=='object')continue
    const c={};for(const p in v)if(/^([a-z]|n[a-z\d]{4})$/.test(p)&&typeof v[p]==='number'&&isFinite(v[p]))c[p]=v[p];const o=CO.d[g][k]
    if(g==='day'){const d=CO.d.day[k]??={};for(const p in c)d[p]=Math.max(d[p]||0,c[p])}else CO.d[g][k]=top(o,c)}}
const did=p=>{const d=CO.d.day[today()]??={};d[p]=1},one=()=>{const d=CO.d.day[today()]??={},p='n'+devId();d[p]=(d[p]||0)+1} // compté par appareil : deux appareils le même jour s'additionnent
export const coDays=()=>Object.entries(CO.d.day).map(([k,x])=>[k,Object.keys(x).reduce((t,p)=>p[0]==='n'?t+x[p]:t,0)]).filter(x=>x[1]>0)
function grade(g,k,ok){const c=CO.d[g][k]??={l:0,d:0,n:0,f:0};c.n++;if(ok){c.l=Math.min(GAP.length,c.l+1);c.d=nextMorning(GAP[c.l-1])}else{c.l=Math.max(0,c.l-2);c.f++;c.d=nextMorning(1)}CO.save()}

/* ---------- Le programme ---------- */
let M0;const PRO=()=>M0??=parseCours(document.getElementById(EN?'cours-en':'cours').textContent),LES=()=>PRO().flatMap(m=>m.lessons),lesson=id=>LES().find(l=>l.id===id)
const due=()=>{const n=Date.now(),o=[];for(const k in CO.d.cards){if(CO.d.cards[k].d>n)continue;const[a,b]=k.split('#'),l=lesson(a),s=l?.steps[+b];if(s&&(s.t==='ask'||s.t==='soft'))o.push({...s,id:k,ctx:l.name,rev:true})}return o}
export const coDue=()=>{try{return Object.keys(CO.d.cards).length?due().length:0}catch{return 0}}
/* L'ordre : les bases d'abord, puis les modules qui te coûtent le plus de points, une leçon de chacun à tour de rôle */
function order(){const P=PRO(),D=diag(),w=m=>D?.rank[m]??0,R=P.slice(1).sort((a,b)=>w(b.id)-w(a.id)),o=[...P[0].lessons];for(let i=0;R.some(m=>m.lessons[i]);i++)for(const m of R)if(m.lessons[i])o.push(m.lessons[i]);return o}
const nextLesson=()=>order().find(l=>!CO.d.les[l.id])

/* ---------- Ton diagnostic, à partir de tes parties ---------- */
const VAL={n:3,b:3,r:5,q:9},heavy=f=>{let t=0;for(const c of f.split(' ')[0])t+=VAL[c.toLowerCase()]||0;return t}
const LOST=['ignore','suite','reprise','pose','enferme','garde','defenseur','ligne','clouage','fourchette'],SER=['mistake','miss','blunder']
let dg=null
const before=(g,i)=>i?g.moves[i-1].fen:g.start,prevOf=(g,i)=>i?{captured:/x/.test(g.moves[i-1].san),to:g.moves[i-1].uci.slice(2,4)}:null
const tell=(g,i,k)=>{const m=g.moves[i];try{return explain({f0:before(g,i),uci:m.uci,prev:prevOf(g,i),e0:g.evals[i],e1:g.evals[i+1],k:k||g.rev.moves[i].k,me:m.color,kk:slope(strength(g,m.color)),ply:i})}catch{return null}}
function diag(){const G=games.filter(g=>g.rev&&g.evals&&mine(g)&&!g.out).slice(0,40),sig=G.map(g=>g.id+g.rev.v).join();if(dg?.sig===sig)return dg.v;if(G.length<4){dg={sig,v:null};return null}
  const N={n:G.length,lost:0,miss:0,pos:0,mate:0,mid:0,midN:0,end:0,endN:0,op:0,opN:0,win:0,won:0}
  for(const g of G){const c=mine(g);let top=0;g.moves.forEach((m,i)=>{if(m.color!==c)return;const r=g.rev.moves[i],f=before(g,i),ph=heavy(f)<=26?'end':i<20?'op':'mid';N[ph+'N']++;if(i>10)top=Math.max(top,r.before)
      if(!SER.includes(r.k))return;N[ph]++;const id=tell(g,i)?.id;if(g.evals[i].mate!=null&&(g.evals[i].mate>0)===(c==='w')||g.evals[i+1].mate!=null&&(g.evals[i+1].mate>0)!==(c==='w'))N.mate++;else if(LOST.includes(id))N.lost++;else if(id==='rate')N.miss++;else N.pos++})
    if(top>=80){N.win++;if(g.h.Result===(c==='w'?'1-0':'0-1'))N.won++}}
  const per=(a,b)=>b?a/b*100:0,rank={base:N.lost/N.n/1,tac:N.miss/N.n/.8,gagner:N.win>=4?(1-N.won/N.win)/.2:0,plan:N.pos/N.n/.9,finales:N.endN>=60?per(N.end,N.endN)/6:0,mat:N.mate/N.n/.25}
  const T={base:['Des pièces perdues',`${many(N.lost,'fois','fois')} en ${N.n} parties, un coup a laissé une pièce ou un pion sans raison.`],tac:['Des gains ratés',`${many(N.miss,'fois','fois')} en ${N.n} parties, il y avait du matériel à gagner et tu es passé à côté.`],
    gagner:['Des parties gagnées qui s’échappent',`Tu as eu une position gagnante dans ${N.win} parties, et tu en as gagné ${N.won}.`],plan:['Le milieu de partie sans plan',`${many(N.pos,'erreur')} sans tactique en ${N.n} parties : la position se dégrade petit à petit.`],
    finales:['Les finales',`${num(per(N.end,N.endN))} erreurs pour 100 coups en finale.`],mat:['Les mats',`${many(N.mate,'fois','fois')} en ${N.n} parties, un mat a été raté ou laissé à l’adversaire.`]}
  const v={N,rank,top:Object.keys(rank).filter(k=>rank[k]>.25).sort((a,b)=>rank[b]-rank[a]).slice(0,3).map(k=>({k,t:T[k][0],d:T[k][1]}))};dg={sig,v};return v}

/* ---------- Tes erreurs ---------- */
function errors(n){const now=Date.now(),old=[],neu=[];for(const g of games){const c=mine(g);if(!c||!g.rev||!g.evals||g.out)continue;const L=[]
    g.moves.forEach((m,i)=>{const r=g.rev.moves[i];if(m.color!==c||i<6||!SER.includes(r.k)||r.before<25||!g.evals[i].best)return;const k=g.id+':'+i,z=CO.d.err[k];if(z){if(z.d<=now)old.push({g,i,k})}else L.push({g,i,k,w:r.loss})})
    neu.push(...L.sort((a,b)=>b.w-a.w).slice(0,2))}
  const A=[...old,...neu];return n?A.slice(0,n):A.length}
const vs=g=>mine(g)==='w'?g.h.Black:g.h.White,moveNo=(g,i)=>{const f=before(g,i).split(' ');return f[5]+(f[1]==='w'?'. ':'… ')}
/* Les parties où tu gagnais, reprises juste avant l'erreur */
function wasted(){const o=[];for(const g of games){const c=mine(g);if(!c||!g.rev||!g.evals||g.out||g.h.Result===(c==='w'?'1-0':'0-1')||CO.d.conv[g.id])continue;let b=null
    g.moves.forEach((m,i)=>{const r=g.rev.moves[i];if(m.color===c&&i>10&&r.before>=80&&r.after<68)b=i});if(b!=null)o.push({g,i:b,p:g.rev.moves[b].before});if(o.length>=12)break}return o}

/* ---------- La page ---------- */
const PART={r:['Réviser','Les positions apprises, au moment où tu allais les oublier'],l:['Une leçon','La prochaine du programme'],e:['Tes erreurs','Trois positions tirées de tes parties'],p:['Cinq puzzles ciblés','Sur ce qui te coûte des points']}
function parts(){const d=CO.d.day[today()]||{},o=[];if(due().length||d.r)o.push('r');if(nextLesson()||d.l)o.push('l');if(errors()||d.e)o.push('e');o.push('p');return o.map(k=>[k,!!d[k]&&(k!=='r'||!due().length)])}
const nextPart=()=>parts().find(x=>!x[1])?.[0]
export function coursView(){const P=parts(),nx=nextPart(),L=nextLesson(),D=diag(),nE=errors(),W=wasted(),all=LES(),done=all.filter(l=>CO.d.les[l.id]).length
  const first=L?.steps.find(s=>s.fen),started=done>0||Object.keys(CO.d.day).length>0
  const sub=k=>k==='r'?many(due().length,'position'):k==='l'&&L?L.name:PART[k][1]
  return h('main.cours',{},
    h('div.hero',{},first&&h('div.hb',{},mini(first.fen,first.side==='b')),h('div.ht',{},h('h1',{},nx?started?'Ta séance du jour':'Bienvenue en cours':'Séance terminée'),h('p',{},!nx?'Tout est fait pour aujourd’hui. Joue une partie, ou prends une leçon d’avance.':started?'Environ un quart d’heure, dans l’ordre qui aide le plus à retenir.':'Un quart d’heure par jour : une leçon sur l’échiquier, des révisions au bon moment, et tes propres erreurs à corriger.'),
      h('ol.sea',{},P.map(([k,ok])=>h('li'+(ok?'.ok':k===nx?'.nx':''),{},h('button',{onclick:()=>part(k)},h('span.pn',{},ok?'✓':''),h('b',{},PART[k][0]),h('span.dim',{},ok?'Fait':sub(k)))))),
      h('div.row',{},nx?h('button.main.lg',{onclick:()=>part(nx)},P.some(x=>x[1])?'Continuer':'Commencer'):L&&h('button.main.lg',{onclick:()=>startLesson(L)},'Leçon suivante')))),
    D?.top.length>0&&h('section',{},h('h2',{},'Ce qui te coûte des points'),h('p.dim',{},`D’après tes ${D.N.n} dernières parties analysées. Le programme est rangé en fonction de ça.`),h('div.lines',{},D.top.map(x=>{const m=PRO().find(y=>y.id===x.k),l=m.lessons.find(y=>!CO.d.les[y.id])||m.lessons[0];return h('div.lrow',{},h('span',{},h('b',{},x.t),h('span.dim',{},x.d)),h('button',{onclick:()=>startLesson(l)},'Travailler'))}))),
    !D&&h('p.dim.hint',{},'Analyse au moins quatre parties et je te dirai ici ce qui te coûte le plus de points.'),
    (nE>0||W.length>0)&&h('section',{},h('h2',{},'À partir de tes parties'),h('div.lines',{},
      nE>0&&h('div.lrow',{},h('span',{},h('b',{},'Tes erreurs à rejouer'),h('span.dim',{},`${many(nE,'position')} où il y avait mieux. Trouve le bon coup cette fois.`)),h('button',{onclick:()=>part('e',5)},'S’entraîner')),
      W.slice(0,3).map(x=>h('div.lrow',{},h('span',{},h('b',{},`Tu gagnais contre ${vs(x.g)}`),h('span.dim',{},`${Math.round(x.p)} % de chances de gain au coup ${moveNo(x.g,x.i).replace(/[^\d]/g,'')}, et la partie t’a échappé. Reprends-la ici.`)),h('button',{onclick:()=>finishGame(x)},'Finir la partie'))))),
    h('section.mem',{},h('div.membar',{role:'img','aria-label':`${done} leçons faites sur ${all.length}`},h('span.firm',{style:`width:${done/all.length*100}%`})),h('p',{},h('b',{},many(done,'leçon faite','leçons faites')),` sur ${all.length}.`)),
    PRO().map(m=>{const k=m.lessons.filter(l=>CO.d.les[l.id]).length;return h('section',{},h('h2.pt',{},m.name,k===m.lessons.length&&h('span.okm',{},' ✓')),h('p.dim',{},m.sub),h('div.path',{},m.lessons.map((l,i)=>{const z=CO.d.les[l.id];return h('button.ps.pl3'+(z?'.done':l===L?'.nx':''),{onclick:()=>startLesson(l)},h('span.pn',{},z?'✓':String(i+1)),h('span.pl',{},h('b',{},l.name),h('span.dim',{},l.idea)),h('span.dim',{},z?`${z.s} %`:`${l.min} min`))})))}))}

/* ---------- Le lecteur : une suite d'étapes sur le même échiquier ---------- */
let Z=null,tm=0
function session(o){clearTimeout(tm);live(null);Z={a:-1,ok:0,ko:0,side:'w',...o};go('classe')}
const later=(f,ms)=>{clearTimeout(tm);const z=Z,a=z.a;tm=setTimeout(()=>{if(Z===z&&Z.a===a&&route.v==='classe')f()},ms)}
const leave=()=>{clearTimeout(tm);live(null);Z=null;go('cours')}
export function classeView(){if(!Z)return coursView();bd.flip=Z.side==='b';const b=buildBoard();bd.can=c=>!!Z?.can&&(!Z.only||c===Z.only);bd.promo=u=>Z.promo?.(u);bd.onmove=m=>Z.on?.(m);bd.ontap=null
  queueMicrotask(()=>{if(!Z)return;Z.a<0?next():paint()})
  return h('main.review.train.cl',{},h('div.left',{},b),h('aside.side-p',{},h('div',{},h('div.clh',{},h('h2.lt',{},Z.title),h('button',{onclick:leave},'Quitter')),h('span#ctx.dim'),h('div.prog-l',{},h('span#pg'))),h('div.mona',{},face(),h('div#say.bub',{role:'status','aria-live':'polite'}))))}
/* Un coup cité {Nf3} s'écrit avec les lettres choisies dans les réglages */
const rich=t=>t.split(/(\{[^}]+\})/).map(x=>x[0]==='{'?h('b.mvi',{},fr(x.slice(1,-1))):x),paras=t=>String(t||'').split('\n').filter(Boolean).map(x=>h('p',{},rich(x)))
let mood='calm';const say=(m,...k)=>{const e=$('#say');if(!e)return;mood=m;e.replaceChildren(...k.flat(9).filter(Boolean));const f=e.parentNode.querySelector('.face');if(f)f.replaceWith(face(m))}
const btn=(l,f,main=true)=>h('button'+(main?'.main':''),{onclick:f},l)
function next(){clearTimeout(tm);live(null);Z.a++;Z.can=false;Z.on=null;Z.promo=null;Z.only=null;Z.ctx='';const A=Z.acts[Z.a]||(Z.acts.push(Z.finish()),Z.acts[Z.a]);if(A.ctx)Z.ctx=A.ctx;ACT[A.t](A)
  if(A.side&&A.side!==(bd.flip?'b':'w')){Z.side=A.side;render()}else paint()}
function paint(){if(route.v==='classe'&&bd.el?.isConnected&&Z){bd.ontap=null;bd.el.classList.remove('tapping');Z.draw?.()}const p=$('#pg');if(p&&Z)p.style.width=Math.min(100,(Z.a+.5)/(Z.acts.length+(Z.end?0:1))*100)+'%';const c=$('#ctx');if(c&&Z)c.textContent=Z.ctx||''}
const board=(A,f)=>{place(f||A.fen);clearMarks();bd.el.querySelectorAll('.hint').forEach(x=>x.classList.remove('hint'));if(!f&&A.last)mark(A.last,'var(--s2)')}
const squares=(L,c)=>{for(const q of L)mark(q+q,c)}
function result(A,ok){if(A.end)return;ok?Z.ok++:Z.ko++;one();if(A.id&&A.cards!==false)grade(A.err?'err':'cards',A.id,ok);else CO.save()}
/* Évaluation d'une position ; e = null si le moteur ne répond pas à temps */
const ev=(fen,d=13,ms=4500)=>new Promise(ok=>{const c=new Chess(fen);if(c.isCheckmate())return ok({mate:c.turn()==='w'?-1:1,pv:[],d:99});if(c.isDraw())return ok({cp:0,pv:[],d:99});const k=known(fen);if(k?.d>=d)return ok(k);let last=null;const t=setTimeout(()=>ok(last),ms);live(fen,e=>{last=e;if(e.d>=d){clearTimeout(t);ok(e)}})})
const KK=.0034,loss=(e0,e1,s)=>(points(e0,KK)-points(e1,KK))*(s==='w'?1:-1)
/* Pourquoi ce coup ne va pas, sans donner la réponse */
async function verdict(A,f,m,base){const e0=base||await ev(f);const e1=await ev(m.fen);if(!e0||!e1)return{l:99,t:`${fr(m.san)} n’est pas le bon coup.`}
  const l=loss(e0,e1,m.color);if(l<=4)return{l,t:`${fr(m.san)} est jouable, mais il y a une idée plus forte ici. Cherche encore.`}
  let x=null;try{x=explain({f0:f,uci:m.uci,prev:null,e0,e1,k:'mistake',me:m.color,kk:KK,ply:Z.a})}catch{}
  const b=e0.best?fr(sanOf(f,e0.best)||'').replace(/[+#]/g,''):'~',s=x?.t?.find(p=>b.length<2||!p.includes(b)),r=e1.pv?.[0]&&sanOf(m.fen,e1.pv[0])
  return{l,t:`${fr(m.san)} : `+(s||(r?`l’adversaire répond ${fr(r)}.`:'ce n’est pas assez.')),r:e1.pv?.[0]}}

const ACT={
  say(A){Z.draw=()=>{board(A);squares(A.marks||[],'var(--s1)');for(const u of A.arrows||[])addArrow(u);say(A.mood||'calm',A.head&&h('h3',{},A.head),paras(A.text),h('div.row',{},A.btns?A.btns.map(([l,f],i)=>btn(l,f,!i)):btn('Continuer',next)))}},
  show(A){const c=new Chess(A.fen),L=A.line.map(s=>{const m=c.move(s);return{uci:m.from+m.to,fen:c.fen(),san:m.san}});let i=0
    const tick=()=>{if(i>=L.length)return paint();i++;paint();later(tick,i>=L.length?300:1150)}
    Z.draw=()=>{board(A,i?L[i-1].fen:null);if(i)mark(L[i-1].uci,'var(--best)');say('calm',i<L.length?h('p.big.dim',{},i?L.slice(0,i).map(x=>fr(x.san)).join(' '):'Regarde…'):[paras(A.text),h('div.row',{},btn('Continuer',next),btn('Revoir',()=>{i=0;paint();later(tick,600)},false))])};later(tick,900)},
  ask(A){play(A,false)},soft(A){play(A,true)},
  tap(A){const c=new Chess(A.fen),k=/^loose:(.)/.exec(A.spec),T=new Set;if(k){for(const r of c.board())for(const p of r)if(p&&p.color===k[1]&&!'kp'.includes(p.type)&&!c.attackers(p.square,k[1]).length)T.add(p.square)}else for(const q of A.spec.split(','))T.add(q)
    const got=new Set;let err=0,end=false,bad=null;Z.draw=()=>{board(A);squares(got,'var(--best)');if(bad)squares([bad],'var(--blunder)');bd.el.classList.toggle('tapping',!end)
      bd.ontap=end?null:q=>{if(got.has(q))return;if(T.has(q)){got.add(q);bad=null}else{err++;bad=q}if(got.size===T.size){end=true;result(A,!err)}paint()}
      say(end?'smile':bad?'worry':'calm',h('p.big',{},rich(A.q)),!end&&T.size>1&&h('p.dim',{},`${got.size} sur ${T.size}`),!end&&bad&&h('p.wrong',{},'Pas cette case.'),end&&paras(A.ok),h('div.row',{},end?btn('Continuer',next):err>1&&btn('Montrer',()=>{for(const q of T)got.add(q);bad=null;end=true;result(A,false);paint()},false)))}},
  quiz(A){const O=shuffle(A.a);let pick=null;Z.draw=()=>{board(A);say(!pick?'calm':pick.ok?'smile':'worry',h('p.big',{},rich(A.q)),h('div.opt',{},O.map(o=>h('button'+(pick?o.ok?'.yes':o===pick?'.no':'':''),{disabled:!!pick,onclick:()=>{pick=o;result(A,o.ok);paint()}},rich(o.l)))),pick&&paras(A.ok),pick&&h('div.row',{},btn('Continuer',next)))}},
  /* Exercices tirés de la banque, autour de ton niveau */
  drill(A){let bad=null;Z.draw=()=>{place(new Chess().fen());clearMarks();say(bad?'worry':'calm',h('p.big.dim',{},bad||'Je choisis tes exercices…'),bad&&h('div.row',{},btn('Continuer',next)))}
    const safe=A.themes[0]==='safe',z=Z;drill(safe?[]:A.themes,A.n,level()-(A.up?0:100)).then(L=>{if(Z!==z||Z.acts[Z.a]!==A)return;const N=L.length,B=L.map(({z:p,S},i)=>safe?guard(p,S,i,N):{t:'ask',fen:S[0].fen,last:S[0].uci,side:S[1].color,line:S.slice(1).map(m=>[m.san]),q:'Trouve le meilleur coup.',ok:'',hint:'',bad:{},pz:p,ctx:`Exercice ${i+1} sur ${N}`})
      Z.acts.splice(Z.a+1,0,...B);next()},e=>{bad=e.message;paint()})},
  /* Sûr ou piégé ? Le coup proposé vient d'une vraie partie */
  safe(A){let a=null,i=0;const tick=()=>{if(i>=A.S.length)return;i++;paint();later(tick,1000)};Z.draw=()=>{board(A,i?A.S[i-1].fen:null);if(i)mark(A.S[i-1].uci,'var(--s2)');else addArrow(A.S[0].uci)
      say(a==null?'calm':a===A.ok1?'smile':'worry',h('p.big',{},rich(`Tu veux jouer {${A.S[0].san}}. Est-ce sûr ?`)),a==null?[h('p.dim',{},'Regarde les échecs, les prises et les menaces de l’adversaire après ce coup.'),h('div.row',{},btn('Oui, c’est sûr',()=>ans(true),false),btn('Non, c’est un piège',()=>ans(false),false))]
        :[h('p'+(a===A.ok1?'':'.wrong'),{},a===A.ok1?'Bien vu.':A.ok1?'Il n’y avait pas de danger.':'Il y avait un piège.'),h('p',{},rich(A.ok1?`{${A.S[0].san}} était même le meilleur coup.`:`Après {${A.S[0].san}}, la réponse est {${A.S[1].san}}${A.S.length>2?', et ça gagne':''}.`)),h('div.row',{},btn('Continuer',next))])}
    const ans=v=>{a=v;result(A,v===A.ok1);paint();later(tick,500)}},
  play(A){versus(A)}}
function guard(z,S,i,N){const ctx=`Exercice ${i+1} sur ${N}`;return i%2===0||Math.random()<.25?{t:'safe',fen:z.fen,side:S[0].color,S:S.slice(0,4),ok1:false,ctx}:{t:'safe',fen:S[0].fen,last:S[0].uci,side:S[1].color,S:S.slice(1,2),ok1:true,ctx}}
const level=()=>PZ.d.n>=10?PZ.d.e:Math.max(700,Math.min(2100,refLi()||1200))

/* Trouver le coup : aide en trois temps, explication quand ça rate */
function play(A,soft){const L=A.line,strip=s=>s.replace(/[+#!?]/g,'');let f=A.fen,i=0,err=0,help=0,msg=null,wait=false,end=false,mine0=null;const base=A.base||null
  const want=()=>soft?A.good:L[i],hit=m=>m.san.includes('#')||want().some(s=>strip(s)===strip(m.san)),sol=()=>{const c=new Chess(f);const m=c.move(want()[0]);return{uci:m.from+m.to+(m.promotion||''),san:m.san,fen:c.fen()}}
  const finish=()=>{end=true;Z.can=false;result(A,!err)}
  Z.promo=()=>sol().uci[4];Z.only=f.split(' ')[1];Z.can=true;if(!base)ev(f).catch(()=>{})
  const reveal=()=>{err++;const s=sol();f=s.fen;mine0=s.uci;msg=null;i++;help=0;Z.can=false;if(soft||i>=L.length){finish();return paint()}paint();later(reply,900)}
  const reply=()=>{const c=new Chess(f),m=c.move(L[i][0]);f=c.fen();mine0=m.from+m.to;i++;Z.can=true;Z.only=f.split(' ')[1];ev(f).catch(()=>{});paint()}
  Z.on=async m=>{if(wait||end)return;if(hit(m)){f=m.fen;mine0=m.uci;msg=null;i++;help=0;live(null);Z.can=false;if(soft||i>=L.length||m.san.includes('#')){finish();return paint()}paint();return later(reply,650)}
    place(m.fen);clearMarks();mark(m.uci,'var(--s2)');wait=true;Z.can=false;const z=Z,a=Z.a,fix=A.bad?.[m.san]||A.bad?.[strip(m.san)];say('worry',h('p.big.dim',{},'Voyons ce que ça donne…'))
    const v=fix&&!i?{l:99,t:fix}:await verdict(A,f,m,i?null:base);if(Z!==z||Z.a!==a)return
    if(v.l>4)err++;msg=v;if(v.r){addArrow(v.r,'bad')}wait=false;clearTimeout(tm);const back=()=>{Z.can=true;paint()};paintMsg();later(back,v.l>4?2600:1500)}
  const paintMsg=()=>say(msg.l>4?'worry':'calm',paras(msg.t))
  Z.draw=()=>{board(A,i||end?f:null);if((i||end)&&mine0)mark(mine0,end?'var(--best)':'var(--s2)');if(A.was&&!end&&!help)addArrow(A.was,'bad')
    if(end){const T=A.pz&&A.pz.th.filter(t=>TH[t]&&!['endgame','mate'].includes(t)).slice(0,2).map(t=>TH[t][0]);return say(err?'calm':'smile',h('p.big',{},err?'Voilà le bon coup.':['Bien vu.','Exact.','C’est ça.'][Z.ok%3]),paras(A.ok),A.after&&paras(A.after()),T?.length>0&&h('p.dim',{},`Thème : ${T.join(', ').toLowerCase()}.`),h('div.row',{},btn('Continuer',next)))}
    if(help>=2&&Z.can)bd.el.querySelector(`[data-sq=${sol().uci.slice(0,2)}]`)?.classList.add('hint')
    say(msg&&msg.l>4?'worry':'calm',h('p.big',{},rich(i?'Bien. Et maintenant ?':A.q)),msg&&h('p'+(msg.l>4?'.wrong':''),{},rich(msg.t)),help>0&&A.hint&&!i&&h('p.dim',{},rich(A.hint)),
      Z.can&&h('div.row',{},help<(A.hint&&!i?2:1)?btn('Un indice',()=>{if(!err)err=1;help=A.hint&&!i?help+1:2;paint()},false):null,(help>=2||err>1)&&btn('Voir le coup',reveal,false)))}}

/* Jouer une position contre l'ordinateur, avec un filet : on te prévient si tu laisses échapper le résultat */
function versus(A){const me=A.side,g=A.goal,s=me==='w'?1:-1,best=g==='win'?{elo:Math.max(1350,Math.min(2300,(refLi()||1400)+100)),time:350}:{skill:20,depth:13};let H=[{fen:A.fen}],wait=false,msg=null,over=null,n=0,slips=0
  const cur=()=>H.at(-1).fen,mat=f=>{let t=0;for(const c of f.split(' ')[0]){const v=VAL[c.toLowerCase()]||(c.toLowerCase()==='p'?1:0);t+=c<'a'?v:-v}return t*s}
  const finish=(ok,t)=>{over={ok,t};Z.can=false;live(null);result(A,ok&&!slips);if(A.won&&ok)A.won()}
  const state=()=>{const c=new Chess(cur());if(c.isCheckmate())return c.turn()===me?[false,'Échec et mat. Il gagne cette fois.']:[true,'Échec et mat. C’est gagné !'];if(c.isStalemate())return[g==='draw',g==='draw'?'Pat : c’est la nulle que tu voulais.':'Pat ! Le roi n’avait plus de coup. La victoire s’envole.'];if(c.isInsufficientMaterial()||+cur().split(' ')[4]>=100||H.filter(x=>x.fen.split(' ').slice(0,4).join()===cur().split(' ').slice(0,4).join()).length>=3)return[g==='draw',g==='draw'?'Partie nulle, mission accomplie.':'Partie nulle.'];return null}
  const start=()=>{if(cur().split(' ')[1]===me){Z.can=true}else bot();paint()}
  async function bot(){const z=Z,a=Z.a;wait=true;Z.can=false;paint();const t0=Date.now(),u=await spar(cur(),best).catch(()=>null);if(Z!==z||Z.a!==a||over)return;if(!u){finish(false,'L’ordinateur ne répond pas. Recharge la page pour réessayer.');return paint()}
    later(()=>{const c=new Chess(cur()),m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});H.push({fen:c.fen(),uci:u});wait=false;const x=state();if(x)finish(...x);else if(g==='draw'&&n>=15)finish(true,'Quinze coups sans céder : la nulle est tenue.');else Z.can=true;paint()},Math.max(0,500-(Date.now()-t0)))}
  Z.only=me;Z.on=async m=>{if(wait||over)return;const f0=cur();H.push({fen:m.fen,uci:m.uci,san:m.san});n++;msg=null;const x=state();if(x){finish(...x);return paint()}
    const z=Z,a=Z.a;wait=true;Z.can=false;paint();const e=await ev(m.fen,12,2500);if(Z!==z||Z.a!==a||over)return;const p=e?(me==='w'?points(e,KK):100-points(e,KK)):60
    const lost=e&&(g==='draw'?p<28:p<62)
    if(lost){slips++;const r=e.pv?.[0]&&sanOf(m.fen,e.pv[0]);msg=`${fr(m.san)} laisse échapper ${g==='draw'?'la nulle':'le gain'}${r?` : il répond ${fr(r)}`:''}. Reprends ton coup.`;H.pop();n--;wait=false;Z.can=true;live(null);return paint()}
    const mt=mat(m.fen),near=e?.mate!=null&&(e.mate>0)===(me==='w');if(g==='promo'&&/=[QR]/.test(m.san)&&p>90||g==='win'&&p>=96&&(mt>=9||near&&Math.abs(e.mate)<=6)){finish(true,g==='promo'?'Nouvelle dame ! Le reste, tu sais faire.':'La partie est gagnée, il ne peut plus rien faire.');return paint()}
    wait=false;bot()}
  Z.draw=()=>{board(A,cur());const l=H.at(-1);if(l.uci)mark(l.uci,'var(--s2)');say(over?over.ok?'wow':'worry':msg?'worry':'calm',over?[h('p.big',{},over.t),over.ok&&slips>0&&h('p.dim',{},`Avec ${many(slips,'coup repris','coups repris')}. Refais-la un autre jour sans filet.`)]:[h('p.big',{},rich(A.text)),msg?h('p.wrong',{},msg):h('p.dim',{},wait?'Il réfléchit…':g==='draw'?`${many(n,'coup')} sur 15. À toi.`:'À toi de jouer.')],
      h('div.row',{},over?[btn('Continuer',next),!over.ok&&btn('Recommencer',()=>{Z.ok=Math.max(0,Z.ok);Z.a--;next()},false)]:[!wait&&H.length>2&&btn('Reprendre mon coup',()=>{H.splice(-2);n=Math.max(0,n-1);slips++;msg=null;paint()},false),btn('Passer',()=>{Z.ko++;next()},false)]))}
  later(start,350)}

/* ---------- Les séances ---------- */
const score=()=>`${Z.ok} sur ${Z.ok+Z.ko} du premier coup.`,MATE0='7k/6Q1/5K2/8/8/8/8/8 b - - 0 1'
function closing(p,o){if(p){did(p);CO.save()}Z.end=true;const n=Z.sea&&nextPart();return{t:'say',mood:Z.ko>Z.ok?'calm':'wow',fen:o.fen||Z.acts.findLast(a=>a.fen)?.fen||MATE0,side:o.side,head:o.head,text:o.text,btns:[n&&[`Suite : ${PART[n][0].toLowerCase()}`,()=>part(n)],...(o.btns||[]),['Retour aux cours',leave]].filter(Boolean)}}
export function startLesson(l,sea){const acts=l.steps.map((s,i)=>({...s,id:s.t==='ask'||s.t==='soft'?l.id+'#'+i:null}))
  session({title:l.name,sea,acts,finish(){const o=CO.d.les[l.id],s=Z.ok+Z.ko?Math.round(Z.ok/(Z.ok+Z.ko)*100):100;CO.d.les[l.id]={n:(o?.n||0)+1,t:Date.now(),s:Math.max(s,o?.s||0)};const c=l.steps.filter(x=>x.t==='ask'||x.t==='soft').length,n=nextLesson()
    return closing('l',{head:'Leçon terminée',text:(Z.ok+Z.ko?score()+'\n':'')+(c?`${many(c,'position')} de cette leçon ${c>1?'reviendront':'reviendra'} dans tes révisions, à partir de demain.`:'À appliquer dès ta prochaine partie.'),btns:n&&!Z.sea?[['Leçon suivante',()=>startLesson(n)]]:[]})}})}
function part(k,n){if(k==='l'){const l=nextLesson();return l?startLesson(l,!n):leave()}
  if(k==='r'){const L=shuffle(due()).slice(0,12);if(!L.length){did('r');CO.save();return render()}return session({title:'Révision',sea:true,acts:L,finish:()=>closing('r',{head:'Révision terminée',text:score()+(Z.ko?' Les positions ratées reviendront demain.':'')})})}
  if(k==='e'){const L=errors(n||3);return session({title:'Tes erreurs',sea:!n,acts:L.map(own),finish:()=>closing('e',{head:'Bien travaillé',text:score()+' Ces positions reviendront dans quelques jours, pour vérifier que c’est acquis.',btns:n&&errors()?[['Encore cinq',()=>part('e',5)]]:[]})})}
  const D=diag(),T={base:['hangingPiece','capturingDefender','defensiveMove'],tac:['fork','pin','skewer','discoveredAttack','deflection','trappedPiece'],mat:['mateIn2','backRankMate','kingsideAttack'],finales:['pawnEndgame','rookEndgame'],gagner:['defensiveMove','promotion','advancedPawn'],plan:['quietMove','kingsideAttack','fork']}
  const th=D?.top.length?[...new Set(D.top.flatMap(x=>T[x.k]))]:[...T.base,...T.tac,...T.mat];session({title:'Puzzles ciblés',sea:true,acts:[{t:'drill',themes:shuffle(th).slice(0,5),n:5,up:true}],finish:()=>closing('p',{head:'Puzzles terminés',text:score()+' Ils ne changent pas ton Elo de puzzles.'})})}
/* Une de tes erreurs : le coup joué est barré en rouge, à toi de trouver mieux */
function own({g,i,k}){const m=g.moves[i],r=g.rev.moves[i],f=before(g,i),best=sanOf(f,g.evals[i].best);return{t:'soft',err:true,id:k,fen:f,side:m.color,last:i?g.moves[i-1].uci:null,base:g.evals[i],was:m.uci,good:[best],bad:{[m.san]:`{${m.san}} est justement le coup que tu avais joué.`},ctx:`Contre ${vs(g)}, coup ${moveNo(g,i).replace(/[^\d]/g,'')}`,q:`Tu avais joué {${m.san}}, ${K[r.k][2]}. Trouve mieux.`,ok:'',hint:'',
    after:()=>{const x=tell(g,i);return x?.t?.length?`Dans la partie, avec {${m.san}} : ${x.t.slice(0,2).join(' ')}`:''}}}
function finishGame({g,i}){const c=mine(g);session({title:`Contre ${vs(g)}`,side:c,acts:[{t:'play',fen:before(g,i),side:c,last:i?g.moves[i-1].uci:null,goal:'win',text:'Ta position était gagnante. Cette fois, va au bout.',won(){CO.d.conv[g.id]={n:1,t:Date.now()};CO.save()}}],finish:()=>closing(null,{head:CO.d.conv[g.id]?'Partie gagnée':'À refaire',text:CO.d.conv[g.id]?`Dans la vraie partie, tout avait basculé avec {${g.moves[i].san}}.`:'Elle reste dans ta liste. Le module « Gagner les parties gagnées » peut t’aider.',btns:!CO.d.conv[g.id]?[['Réessayer',()=>finishGame({g,i})]]:[]})})}
