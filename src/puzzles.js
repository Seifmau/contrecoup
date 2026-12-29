import{h,num,day,fr}from'./ui.js'
import{tx,saveDoc,render,route,go}from'./app.js'
import{dayKey}from'./days.js'
import{bd,buildBoard,place,clearMarks,mark}from'./board.js'
import{face,quipFree}from'./coach.js'
import{live}from'./engine.js'
import{sanOf}from'./core.js'
import{lineChart}from'./charts.js'
import{refLi}from'./level.js'
import{Chess}from'chess.js'
import{readBank}from'./pzcode.js'
/* Puzzles tirés de vraies parties (base Lichess, CC0), chacun avec son Elo. Le tien monte ou descend selon la difficulté. */
export const PZ={d:{e:null,e0:0,n:0,b:0,s:0,bs:0,c:null,h:[],r:[],a:0,j:{}},
  // le parcours le plus long fait foi ; une copie mise de côté ne sert que si le carnet est illisible ou plus court
  async load(old=[]){const raw=await tx('train','readonly',s=>s.get('puzzles')),L=[raw,...old.map(c=>c.puzzles)].map(clean).filter(Boolean),x=L.reduce((a,b)=>!a||b.n>a.n?b:a,null);if(x)PZ.d=x;sync=clean(raw)?.n||0;return!!x&&x.n>sync},
  save(){return saveDoc('puzzles',raw=>{if(raw?.n>sync)catchUp(raw);sync=PZ.d.n;return PZ.d}).catch(()=>{})},
  // retour sur l'onglet : un autre a peut-être avancé
  async wake(){const raw=await tx('train','readonly',s=>s.get('puzzles')).catch(()=>null);if(!(raw?.n>sync))return false;catchUp(raw);sync=raw.n;return true},
  // deux parcours ne se mélangent pas : on garde le plus long
  async restore(x){x=clean(x);if(!x||x.n<=PZ.d.n)return;PZ.d=x;P=null;await PZ.save()}}
/* Au-delà de 3000 puzzles, les plus anciens sont résumés jour par jour dans j, pour que la courbe garde tout.
   Un jour = [Elo du soir, puzzles, trouvés, avec indice, Elo le plus haut, puzzle le plus dur trouvé] ; a = Elo après les 10 premiers puzzles */
const CAP=3000
const addDay=(j,a)=>{const k=dayKey(a[3]),x=j[k]??=[0,0,0,0,0,0];x[0]=a[1];x[1]++;if(a[2]===1){x[2]++;x[5]=Math.max(x[5],a[4])}else if(a[2]===2)x[3]++;x[4]=Math.max(x[4],a[1])}
export function pzDays(){const j={};for(const k in PZ.d.j)j[k]=[...PZ.d.j[k]];for(const a of PZ.d.h)addDay(j,a);return Object.entries(j).sort((a,b)=>a[0]<b[0]?-1:1)}
/* sync = nombre de puzzles déjà enregistrés par cet onglet. Si la base en contient plus, on repart d'elle et on rejoue les nôtres par-dessus. */
let sync=0
function catchUp(raw){const x=clean(raw);if(!x)return;const o=PZ.d,mine=o.n>sync?o.h.slice(sync-o.n):[]
  for(const a of mine){x.e=Math.max(100,x.e+a[5]);x.n++;if(x.n===10)x.a=x.e;x.b=x.n<=10?x.e:Math.max(x.b,x.e);if(a[2]===1){x.s++;x.bs=Math.max(x.bs,x.s)}else if(!a[2]){x.s=0;x.r=[...x.r.filter(i=>i!==a[0]),a[0]].slice(-200)}x.h.push([a[0],x.e,...a.slice(2)])}
  while(x.h.length>CAP)addDay(x.j,x.h.shift());x.c=o.c;PZ.d=x}
/* h = [numéro, Elo après, 1 trouvé | 0 raté | 2 avec indice, date, Elo du puzzle, points] ; r = à revoir ; c = en cours */
function clean(x){const ok=v=>typeof v==='number'&&isFinite(v),id=v=>typeof v==='string'&&/^[0-9A-Za-z]{5}$/.test(v),int=(v,d=0)=>ok(v)&&v>=0?Math.round(v):d
  if(!x||!Array.isArray(x.h)||!ok(x.e))return null
  return{e:Math.max(100,Math.min(4000,Math.round(x.e))),e0:int(x.e0,800),n:int(x.n),b:int(x.b),s:int(x.s),bs:int(x.bs),c:id(x.c)?x.c:null,r:(Array.isArray(x.r)?x.r:[]).filter(id).slice(-200),h:x.h.filter(a=>Array.isArray(a)&&id(a[0])&&a.slice(1,6).length===5&&a.slice(1,6).every(ok)).map(a=>a.slice(0,6)).slice(-CAP),a:int(x.a)||(int(x.n)>=10&&x.h.length===x.n&&ok(x.h[9]?.[1])?Math.round(x.h[9][1]):0),
    j:Object.fromEntries(Object.entries(x.j&&typeof x.j==='object'?x.j:{}).filter(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&Array.isArray(v)&&v.length===6&&v.every(n=>ok(n)&&n>=0)).slice(-9000))}}

/* ---------- La banque ---------- */
let bank=null,busy=null,P=null,tm=0,el=null
const later=(f,ms)=>{clearTimeout(tm);const p=P;tm=setTimeout(()=>{if(route.v==='puzzles'&&P===p)f()},ms)}
async function open(){const x=document.getElementById('pz-bank');let u8
  if(typeof DecompressionStream==='undefined')throw new Error('Ton navigateur est trop ancien pour les puzzles. Mets-le à jour, puis réessaie.')
  if(x)u8=Uint8Array.from(atob(x.textContent.trim()),c=>c.charCodeAt(0))
  else{const r=await fetch('puzzles-1.bin').catch(()=>null);if(!r?.ok)throw new Error('Les puzzles n’ont pas pu se charger. Vérifie ta connexion, puis réessaie.');u8=new Uint8Array(await r.arrayBuffer())}
  bank=readBank(new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()))}
const ready=()=>busy??=open().finally(()=>{busy=null})
function boot(){ready().then(()=>{if(route.v==='puzzles'){if(!P)start();render()}},e=>{P={st:'err',msg:e.message};if(route.v==='puzzles')render()})}
const low=v=>{let a=0,b=bank.n;while(a<b){const m=a+b>>1;bank.R[m]<v?a=m+1:b=m}return a}
/* Un puzzle jamais vu, juste sous ton niveau ou un peu au-dessus */
function pick(){const e=Math.max(bank.R[0]+60,Math.min(bank.R[bank.n-1]-60,PZ.d.e-15)),seen=new Set(PZ.d.h.map(x=>x[0]))
  for(let w=70;w<4000;w*=1.5){const a=low(e-w),b=low(e+w+1);for(let k=0;k<60&&b>a;k++){const i=a+Math.floor(Math.random()*(b-a));if(!seen.has(bank.id(i)))return i}}
  return Math.floor(Math.random()*bank.n)}
function steps(z){const c=new Chess(z.fen);return z.ix.map(k=>{const m=c.moves({verbose:true}).sort((a,b)=>{const x=a.from+a.to+(a.promotion||''),y=b.from+b.to+(b.promotion||'');return x<y?-1:x>y?1:0})[k];c.move(m);return{uci:m.from+m.to+(m.promotion||''),san:m.san,fen:c.fen(),color:m.color}})}
function start(redo){const D=PZ.d
  if(D.e==null){const r=refLi();D.e=D.e0=r?Math.round(Math.max(600,Math.min(2000,r))/50)*50:800;D.b=D.e}
  if(redo&&!D.r.length)redo=false
  let i=redo?bank.find(D.r[0]):D.c!=null?bank.find(D.c):null;if(i==null){if(redo)D.r.shift();i=pick()}
  const z=bank.get(i),S=steps(z);if(!redo){D.c=z.id;PZ.save()}
  P={z,S,redo:!!redo,st:'intro',k:1,side:S[1].color,err:0,hint:false,rated:false,msg:null,why:null,d:null,q:D.n}}
const K=n=>Math.max(18,120*.92**n)
/* Le résultat compte une seule fois, au premier échec ou à la fin */
function rate(ok){const p=P,D=PZ.d;if(p.rated)return;p.rated=true
  if(p.redo){D.r=D.r.filter(x=>x!==p.z.id);if(!ok||p.hint)D.r.push(p.z.id);PZ.save();return}
  const aid=ok&&p.hint,E=1/(1+10**((p.z.r-D.e)/400)),d=aid?0:ok?Math.max(1,Math.round(K(D.n)*(1-E))):-Math.max(1,Math.round(K(D.n)*E)),was=D.e
  D.e=Math.max(100,D.e+d);p.d=D.e-was;p.rec=D.e>D.b&&D.n>=10;D.b=D.n<10?D.e:Math.max(D.b,D.e);D.n++;D.c=null;if(D.n===10)D.a=D.e
  if(ok&&!aid){D.s++;D.bs=Math.max(D.bs,D.s)}else if(!ok){D.s=0;D.r=[...D.r.filter(x=>x!==p.z.id),p.z.id].slice(-200)}
  D.h=[...D.h,[p.z.id,D.e,aid?2:ok?1:0,Date.now(),p.z.r,p.d]];while(D.h.length>CAP)addDay(D.j,D.h.shift());PZ.save()}

/* ---------- Le jeu ---------- */
const now=()=>P.S[P.k-1].fen
function show(){place(now());clearMarks();bd.el.querySelectorAll('.hint').forEach(x=>x.classList.remove('hint'));mark(P.S[P.k-1].uci,'var(--s2)');if(P.hint&&P.st==='play'&&P.k===P.hk)bd.el.querySelector(`[data-sq=${P.S[P.k].uci.slice(0,2)}]`).classList.add('hint')}
function turn(){P.st='play';show();paint()}
function played(m){const p=P,s=p.S[p.k],mate=m.san.includes('#');live(null);place(m.fen);clearMarks();bd.el.querySelectorAll('.hint').forEach(x=>x.classList.remove('hint'));p.st='wait'
  if(m.uci===s.uci||mate){mark(m.uci,'var(--best)','best');p.msg=p.why=null;p.k++
    if(p.k>=p.S.length||mate){p.end=m;return finish()}
    paint();return later(()=>{p.k++;turn()},520)}
  p.err++;mark(m.uci,'var(--blunder)','mistake');rate(false);p.msg=`${fr(m.san)} ne suffit pas.`;p.why=null;paint();refute(p,m);later(turn,850)}
/* Pourquoi ce coup échoue : la meilleure réponse de l'adversaire, trouvée par Stockfish */
function refute(p,m){const c=new Chess(m.fen);if(c.isStalemate()){p.why='C’est pat : la partie serait nulle.';return paint()}if(c.isGameOver())return
  live(m.fen,e=>{if(P!==p||p.st==='done'||!(e.d>=12)||!e.best)return;live(null);const a=sanOf(m.fen,e.best);if(!a)return
    p.why=e.mate!=null&&(e.mate>0)===(p.side==='b')?`L’adversaire répond ${fr(a)}, et le mat approche contre toi.`:`L’adversaire répond ${fr(a)}, et tu perds ton avantage.`;paint()})}
function finish(){const p=P;live(null);rate(p.err===0&&!p.shown);p.st='done';paint()}
function solution(){const p=P;live(null);p.shown=true;p.msg=p.why=null;rate(false);p.st='sol';const go=()=>{if(p.k>=p.S.length)return finish();p.k++;show();if((p.k&1)===0)clearMarks(),mark(p.S[p.k-1].uci,'var(--best)');paint();later(go,p.k>=p.S.length?500:850)};show();paint();later(go,250)}
function hint(){P.hint=true;P.hk=P.k;show();paint()}
function following(redo){clearTimeout(tm);live(null);start(redo??P.redo);render()}
export const enterPuzzle=()=>{if(P?.st==='done')following()}

/* ---------- Thèmes ---------- */
export const TH={mateIn1:['Mat en 1','Le roi n’a plus de case, et rien ne peut parer l’échec.'],mateIn2:['Mat en 2','Chaque coup force la réponse, jusqu’au mat.'],mateIn3:['Mat en 3','Chaque coup force la réponse, jusqu’au mat.'],mateIn4:['Mat en 4','Chaque coup force la réponse, jusqu’au mat.'],mateIn5:['Mat en 5 ou plus','Chaque coup force la réponse, jusqu’au mat.'],
  backRankMate:['Mat du couloir','Le roi est enfermé derrière ses propres pions.'],smotheredMate:['Mat à l’étouffée','Le roi est bloqué par ses propres pièces, et le cavalier conclut.'],fork:['Fourchette','Une seule pièce attaque deux cibles à la fois.'],pin:['Clouage','Une pièce ne peut pas bouger sans découvrir plus important derrière elle.'],skewer:['Enfilade','La pièce de devant doit fuir, et celle de derrière tombe.'],
  discoveredAttack:['Attaque à la découverte','Une pièce s’écarte et laisse une autre attaquer.'],doubleCheck:['Échec double','Deux pièces donnent échec en même temps : seul le roi peut bouger.'],deflection:['Déviation','On force un défenseur à quitter son poste.'],attraction:['Appât','On attire une pièce, souvent le roi, sur une mauvaise case.'],clearance:['Dégagement','Une pièce libère une case ou une ligne pour une autre.'],
  interference:['Interception','Une pièce se place entre la cible et son défenseur.'],intermezzo:['Coup intermédiaire','Avant de reprendre, on place d’abord une menace plus forte.'],capturingDefender:['Défenseur éliminé','On prend la pièce qui protégeait la cible.'],hangingPiece:['Pièce en prise','Une pièce était mal défendue, il fallait la voir.'],trappedPiece:['Pièce enfermée','La pièce attaquée n’a plus aucune bonne case.'],
  xRayAttack:['Rayon X','Une pièce agit à travers une autre, sur la même ligne.'],sacrifice:['Sacrifice','On donne du matériel pour gagner plus juste après.'],quietMove:['Coup calme','Ni échec ni prise, mais la menace est très forte.'],defensiveMove:['Coup défensif','Il fallait d’abord éviter le pire.'],zugzwang:['Zugzwang','L’adversaire doit jouer, et chacun de ses coups l’affaiblit.'],
  promotion:['Promotion','Un pion va jusqu’au bout et devient une pièce.'],advancedPawn:['Pion avancé','Un pion proche de la promotion crée la menace.'],enPassant:['Prise en passant','Le pion prend celui qui vient d’avancer de deux cases à côté de lui.'],exposedKing:['Roi exposé','Le roi manque de défenseurs autour de lui.'],kingsideAttack:['Attaque à l’aile roi','Tes pièces visent le roi adverse, du côté roi.'],
  queensideAttack:['Attaque à l’aile dame','Tes pièces visent le roi adverse, du côté dame.'],attackingF2F7:['Attaque sur f2 ou f7','Au début de la partie, seul le roi défend cette case.'],pawnEndgame:['Finale de pions'],rookEndgame:['Finale de tours'],bishopEndgame:['Finale de fous'],knightEndgame:['Finale de cavaliers'],queenEndgame:['Finale de dames'],queenRookEndgame:['Finale de dames et tours'],mate:['Mat'],endgame:['Finale']}
const nice=t=>{const L=t.filter(x=>TH[x]&&!(x==='mate'&&t.some(y=>/^mateIn|Mate$/.test(y)))&&!(x==='endgame'&&t.some(y=>/Endgame$/.test(y))));const main=L.find(x=>!/^mate/.test(x)&&TH[x][1])||L.find(x=>TH[x][1]);return{L:main?[main,...L.filter(x=>x!==main)]:L,main}}
/* Les thèmes les moins réussis, sur les 400 derniers puzzles */
function weak(){const o={};for(const a of PZ.d.h.slice(-400)){if(a[2]===2)continue;const i=bank.find(a[0]);if(i==null)continue;for(const t of bank.themes(i))if(TH[t]&&t!=='mate'&&t!=='endgame'){const x=o[t]??=[0,0];x[0]++;x[1]+=a[2]}}
  return Object.entries(o).filter(([,x])=>x[0]>=5).map(([t,x])=>[t,x[1]/x[0]*100]).filter(x=>x[1]<65).sort((a,b)=>a[1]-b[1]).slice(0,3)}

/* Pour les cours : n puzzles sur des thèmes choisis, autour d'un niveau, jamais vus si possible */
export async function drill(themes,n,r){if(!bank)await ready();const seen=new Set(PZ.d.h.map(x=>x[0])),used=new Set,out=[],e=Math.max(bank.R[0]+80,Math.min(bank.R[bank.n-1]-80,r))
  for(let w=90;w<4000&&out.length<n;w*=1.6){const a=low(e-w),b=low(e+w+1);for(let k=0;k<2500&&b>a&&out.length<n;k++){const i=a+Math.floor(Math.random()*(b-a));if(used.has(i))continue;if(themes.length){const t=bank.themes(i);if(!themes.some(x=>t.includes(x)))continue}
      if(w<600&&seen.has(bank.id(i)))continue;used.add(i);const z=bank.get(i);out.push({z,S:steps(z)})}}
  return out}
/* Réussite par thème sur une période, du plus faible au plus fort : [nom, %, essais]. null tant que la banque se charge, false si elle est introuvable */
let noBank=false
export function themeStats(a,b){if(noBank)return false;if(!bank){ready().catch(()=>{noBank=true}).then(()=>{if(route.v==='suivi')render()});return null}
  const o={};for(const x of PZ.d.h){if(x[2]===2||x[3]<a||x[3]>=b)continue;const i=bank.find(x[0]);if(i==null)continue;for(const t of bank.themes(i))if(TH[t]&&t!=='mate'&&t!=='endgame'){const y=o[t]??=[0,0];y[0]++;y[1]+=x[2]}}
  const T=Object.entries(o),min=T.filter(([,y])=>y[0]>=20).length>=8?20:5
  return T.filter(([,y])=>y[0]>=min).map(([t,y])=>[TH[t][0],y[1]/y[0]*100,y[0]]).sort((p,q)=>p[1]-q[1]||q[2]-p[2])}

/* ---------- L'écran ---------- */
const sg=v=>(v>0?'+':v<0?'−':'')+Math.abs(v)
function paint(){if(!el||!P||P.st==='err')return;const p=P,D=PZ.d,done=p.st==='done',good=done&&!p.err&&!p.shown,w=p.side==='w',btn=(l,f,main)=>h('button'+(main?'.main':''),{onclick:f},l)
  el.head.replaceChildren(h('i.side.'+p.side,{'aria-hidden':'true'}),h('b',{},done?(good?'Trouvé !':'Raté'):w?'Aux blancs de jouer':'Aux noirs de jouer'),h('span.dim',{},p.redo?'Révision, sans Elo':`Puzzle à ${p.z.r}`))
  el.acts.replaceChildren(...(done?[btn('Suivant',()=>following(),true),btn('Revoir',()=>{p.st='look';p.k=1;show();paint()})]:p.st==='look'?[btn('Suivant',()=>following(),true),h('button',{disabled:p.k<=1,'aria-label':'Coup précédent',onclick:()=>{p.k--;show();paint()}},'◀'),h('button',{disabled:p.k>=p.S.length,'aria-label':'Coup suivant',onclick:()=>{p.k++;show();paint()}},'▶')]
    :[h('button',{disabled:p.hint||p.st!=='play'||p.rated,onclick:hint},'Un indice'),h('button',{disabled:!['play'].includes(p.st),onclick:solution},'Voir la solution')]))
  const T=nice(p.z.th),sol=()=>p.S.slice(1).map((s,i)=>i%2?h('span.dim',{},' '+fr(s.san)+' '):h('b',{},' '+fr(s.san)+' '))
  let mood='calm',say
  if(done||p.st==='look'){mood=good||p.st==='look'&&!p.err&&!p.shown?'smile':'worry';const q=!p.redo&&quipFree(p.err||p.shown?'mistake':p.z.r>D.e+60?'great':'best',true,p.q)
    say=[q&&h('p.quip',{},q),h('p.big',{},p.rec?`Nouveau record : ${D.e} !`:p.err||p.shown?'La solution :':p.hint?'Trouvé, avec un indice.':'Bien vu.'),(p.err>0||p.shown||p.S.length>2)&&h('p.pzs',{},sol()),T.main&&h('p',{},h('b',{},TH[T.main][0]+'. '),TH[T.main][1])]}
  else if(p.st==='sol')say=[h('p.big',{},'Regarde bien la suite.')]
  else if(p.msg){mood='worry';say=[h('p.wrong.big',{},p.msg),p.why&&h('p',{},p.why),p.st==='play'&&h('p.dim',{},p.redo?'Essaie encore.':'Les points sont perdus, mais tu peux encore trouver.')]}
  else if(p.hint&&p.hk===p.k)say=[h('p.big',{},'C’est cette pièce qui joue.'),!p.redo&&h('p.dim',{},'Avec un indice, ce puzzle ne rapporte plus de points.')]
  else say=[h('p.big',{},p.k>1?'Bien. Et maintenant ?':'Trouve le meilleur coup.'),!D.n&&h('p.dim',{},`Tu commences à ${D.e}. Les premiers puzzles font beaucoup bouger ton Elo, puis il se stabilise.`)]
  el.say.replaceChildren(h('div.mona',{},face(mood),h('div.bub',{role:'status','aria-live':'polite'},...say.filter(Boolean))))
  const t0=new Date;t0.setHours(0,0,0,0);const H=D.h,td=H.filter(a=>a[3]>=+t0),r50=H.slice(-50).filter(a=>a[2]<2),t=(l,v)=>h('div',{},h('span.dim',{},l),h('b',{},v)),wk=weak(),td1=td.reduce((x,a)=>x+a[5],0)
  el.elo.replaceChildren(h('div.lead2',{},h('b.big-n.xl',{},String(D.e)),h('div.pzd',{},p.d!=null&&h('b.pzv'+(p.d>0?'.up':p.d<0?'.dn':''),{},sg(p.d)||'0'),h('span.dim',{},D.s>1?`${D.s} trouvés d’affilée`:D.n<10?'Elo provisoire':'Ton Elo aux puzzles'))))
  el.stat.replaceChildren(...[H.length>0&&h('section.panel.box',{},h('div.ph',{},h('h2',{},'Ta progression')),
      h('div.comp.c2',{},t('Record',String(D.b)),t('Réussite',r50.length?Math.round(r50.filter(a=>a[2]===1).length/r50.length*100)+' %':'–'),t('Meilleure série',String(D.bs)),t('Aujourd’hui',td.length?`${td.length} (${sg(td1)||'0'})`:'0')),
      H.length>1?lineChart({height:180,labels:H.slice(-200).map((a,i)=>({t:`${day(a[3])}, puzzle à ${a[4]}`,d:day(a[3]),id:i})),fmt:v=>String(Math.round(v)),lines:[{name:'Ton Elo',v:H.slice(-200).map(a=>a[1]),c:'var(--s1)'}]}):h('p.dim.well',{},'La courbe apparaît à partir de deux puzzles.'),
      H.length>200&&h('p.dim.small',{},'Courbe de tes 200 derniers puzzles.'),
      h('button.link.lk',{onclick:()=>go('suivi')},'Voir mon suivi dans le temps'),
      wk.length>0&&h('p.dim',{},'À travailler : ',h('b.ink',{},wk.map(([t,v])=>`${TH[t][0].toLowerCase()} (${Math.round(v)} %)`).join(', '))),
      T.L.length>1&&(done||p.st==='look')&&h('p.dim',{},'Thèmes de ce puzzle : '+T.L.slice(0,4).map(x=>TH[x][0].toLowerCase()).join(', '))),
    (D.r.length>0||p.redo)&&h('section.panel.box',{},h('div.ph',{},h('h2',{},'Tes puzzles ratés')),h('p.dim',{},p.redo?`Encore ${D.r.length} à revoir. Trouve-les du premier coup pour les sortir de la liste.`:`${D.r.length} puzzle${D.r.length>1?'s':''} à refaire, sans toucher à ton Elo.`),h('div.row',{},p.redo?btn('Reprendre avec l’Elo',()=>following(false)):btn('Les revoir',()=>following(true)))),
    h('p.dim.small.pzc',{},`${num(bank.n,0)} puzzles tirés de vraies parties, base libre de Lichess. `,h('a',{href:'https://lichess.org/training/'+p.z.id,target:'_blank',rel:'noopener noreferrer'},'Voir celui-ci sur Lichess'))].filter(Boolean))}
export function puzzlesView(){
  if(!bank||!P||P.st==='err'){const err=P?.st==='err'&&P.msg;if(!err)boot();el=null
    return h('main',{},h('section.panel.note',{},err||'Je prépare les puzzles…',' ',err&&h('button.link',{onclick:()=>{P=null;render()}},'Réessayer')))}
  const p=P;bd.flip=p.side==='b';const b=buildBoard();bd.can=c=>P.st==='play'&&c===P.side;bd.promo=()=>P.S[P.k]?.uci[4];bd.onmove=played
  el={head:h('div.pzh'),acts:h('div.row.pza'),say:h('div'),elo:h('div'),stat:h('div.pzst')}
  // retour sur la page en plein milieu : on reprend à ton tour
  if(p.st==='wait'){if(p.k%2===0)p.k++;p.st=p.k<p.S.length?'play':'done'}if(p.st==='sol'){p.k=p.S.length;p.st='done'}
  queueMicrotask(()=>{if(P!==p)return;if(p.st==='intro'){place(p.z.fen);paint();later(turn,480)}else{show();paint()}})
  return h('main.cz.pz',{},h('div.left',{},el.head,b,el.acts),h('div.czp',{},h('section.panel.box',{},el.elo,el.say),el.stat))}
