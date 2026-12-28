import{h,num,day}from'./ui.js'
import{tx,render}from'./app.js'
import{blank}from'./board.js'
import{lineChart}from'./charts.js'
import{face}from'./coach.js'
/* Trouve la case : une case est annoncée, il faut cliquer dessus sur un échiquier sans coordonnées. Manches de 10. */
const N=10,F='abcdefgh',START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w'
/* Côté : w, b, ou m = mélangé, l'échiquier se retourne au hasard pendant la manche */
const side=s=>s==='w'||s==='b'?s:'m'
export const CZ={d:{s:'m',r:[]},
  async load(){try{const x=clean(await tx('train','readonly',s=>s.get('cases')));if(x)CZ.d=x}catch{}},
  save(){return tx('train','readwrite',s=>s.put(CZ.d,'cases')).catch(()=>{})},
  async restore(x){x=clean(x);if(!x)return;const seen=new Set(CZ.d.r.map(a=>a.t));CZ.d.r=[...CZ.d.r,...x.r.filter(a=>!seen.has(a.t))].sort((a,b)=>a.t-b.t).slice(-500);await CZ.save()}}
/* Une manche : t = date, s = côté, m = [[case, millisecondes, erreurs] × 10] */
function clean(x){if(!x||!Array.isArray(x.r))return null;const ok=v=>typeof v==='number'&&isFinite(v)&&v>=0
  return{s:side(x.s),r:x.r.filter(a=>a&&ok(a.t)&&Array.isArray(a.m)&&a.m.length===N&&a.m.every(m=>Array.isArray(m)&&/^[a-h][1-8]$/.test(m[0])&&ok(m[1])&&ok(m[2]))).slice(-500).map(a=>({t:a.t,s:side(a.s),m:a.m.map(m=>[m[0],m[1],m[2]])}))}}
const mean=a=>a.reduce((t,m)=>t+m[1],0)/a.length,errs=a=>a.reduce((t,m)=>t+m[2],0),sec=(ms,d=2)=>num(ms/1000,d)+' s'
/* on : attente, 3-2-1, jeu, fin */
let G={on:'idle'},el=null,tm=0,raf=0
const stop=()=>{clearTimeout(tm);cancelAnimationFrame(raf)}
export function leaveCases(){stop();if(['count','play','turn'].includes(G.on))G={on:'idle'}}
export const enterCases=()=>{if(G.on==='idle'||G.on==='done')startCases()}
// deux à quatre retournements par manche, jamais avant la deuxième case
function turns(){const a=[1,2,3,4,5,6,7,8,9],k=2+Math.floor(Math.random()*3),o=[];while(o.length<k)o.push(a.splice(Math.floor(Math.random()*a.length),1)[0]);return o}
function draw(){const all=[];for(const f of F)for(let r=1;r<9;r++)all.push(f+r);for(let i=0;i<N;i++){const j=i+Math.floor(Math.random()*(64-i));[all[i],all[j]]=[all[j],all[i]]}return all.slice(0,N)}
export function startCases(){stop();G={on:'count',n:3,L:draw(),m:[],s:CZ.d.s,f:CZ.d.s==='m'?Math.random()<.5:CZ.d.s==='b',V:CZ.d.s==='m'?turns():[]};render();scrollTo(0,0);const tick=()=>{if(--G.n)paint();else return next();tm=setTimeout(tick,600)};tm=setTimeout(tick,600)}
// le chrono part quand la case est vraiment affichée à l'écran
function next(){G.on='play';G.e=0;G.t0=0;paint();raf=requestAnimationFrame(()=>{raf=requestAnimationFrame(t=>{G.t0=t})})}
function flash(sq,cls,txt){const s=el.b.querySelector(`[data-sq=${sq}]`);s.classList.remove('czok','czno');s.replaceChildren();void s.offsetWidth;s.classList.add(cls);if(txt)s.append(h('b.czt',{},txt));setTimeout(()=>{if(G.on!=='done'){s.classList.remove(cls);s.replaceChildren()}},cls==='czno'?700:260)}
function hit(e){if(G.on!=='play'||!G.t0||e.button)return;e.preventDefault()
  const r=el.b.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);if(x<0||y<0||x>7||y>7)return
  const b=G.f,sq=F[b?7-x:x]+(b?y+1:8-y),want=G.L[G.m.length]
  if(sq!==want){G.e++;flash(sq,'czno',sq);return}
  G.m.push([sq,Math.max(1,Math.round((e.timeStamp||performance.now())-G.t0)),G.e]);flash(sq,'czok');if(G.m.length<N){if(!G.V.includes(G.m.length))return next()
    G.on='turn';G.f=!G.f;const o=el.b;el.b=board(G.f);o.replaceWith(el.b);paint();tm=setTimeout(next,700);return}
  const a={t:Date.now(),s:G.s,m:G.m},old=CZ.d.r.filter(x=>x.s===a.s),best=old.length?Math.min(...old.map(x=>mean(x.m))):null
  G={on:'done',a,best,f:G.f};CZ.d.r=[...CZ.d.r,a].slice(-500);CZ.save();render();scrollTo(0,0)}
const chips=m=>{const t=m.map(x=>x[1]),lo=Math.min(...t),hi=Math.max(...t),done=m.length===N
  return h('ol.czl',{},Array.from({length:N},(_,i)=>{const x=m[i];return h('li'+(!x?'.no':done&&x[1]===lo?'.lo':done&&x[1]===hi?'.hi':''),{},h('b',{},x?x[0]:'–'),h('span',{},x?sec(x[1]):''),x?.[2]>0&&h('small',{},`${x[2]} erreur${x[2]>1?'s':''}`))}))}
/* Met à jour l'annonce, le voile et la liste sans redessiner l'échiquier, pour ne pas ralentir le jeu */
function paint(){if(!el)return;const p=G.on==='play',d=G.on==='done',k=G.m?.length||0
  el.say.replaceChildren(...(p?[h('b.czgo',{},G.L[k]),h('span.dim',{},`${k+1} sur ${N}`)]:G.on==='turn'?[h('b.czh',{},'L’échiquier se retourne'),h('span.dim',{},G.f?'Tu es côté noirs':'Tu es côté blancs')]:d?[h('b.czgo',{},sec(mean(G.a.m))),h('span.dim',{},'en moyenne')]:[h('b.czh',{},G.on==='count'?'Prépare-toi…':'La case s’affichera ici'),h('span.dim',{},G.on==='idle'&&CZ.d.s==='m'?'Le côté change au hasard':(G.on==='count'?G.f:CZ.d.s==='b')?'Tu es côté noirs':'Tu es côté blancs')]))
  el.veil.hidden=p||d||G.on==='turn';el.b.append(el.veil);el.veil.replaceChildren(...(G.on==='count'?[h('b',{},String(G.n))]:G.on==='idle'?[h('button.main',{onclick:startCases},'Commencer')]:[]))
  el.list.replaceChildren(chips(d?G.a.m:G.m||[]))}
function board(f,bare){const b=blank(f,bare?null:START);b.addEventListener('pointerdown',hit);return b}
function slowest(R){const o={};for(const a of R.slice(-60))for(const[q,t]of a.m)(o[q]??=[]).push(t);return Object.entries(o).filter(([,v])=>v.length>1).map(([q,v])=>[q,v.reduce((x,y)=>x+y,0)/v.length]).sort((a,b)=>b[1]-a[1]).slice(0,3)}
export function casesView(){const s=G.on==='idle'?CZ.d.s:G.on==='done'?G.a.s:G.s,d=G.on==='done',busy=['count','play','turn'].includes(G.on),b=board(d||busy?G.f:s==='b',d),R=CZ.d.r.filter(a=>a.s===s)
  el={b,say:h('div.czs',{role:'status','aria-live':'assertive'}),veil:h('div.czv'),list:h('div')};
  if(d)for(const[q,t]of G.a.m){const c=b.querySelector(`[data-sq=${q}]`);c.classList.add('czr');c.append(h('b.czt',{},q),h('i.czn',{},num(t/1000,1)))}
  paint()
  const M=R.map(a=>mean(a.m)),best=M.length?Math.min(...M):null,l10=R.slice(-10),slow=slowest(R),t=(l,v)=>h('div',{},h('span.dim',{},l),h('b',{},v))
  let msg=null;if(d){const m=mean(G.a.m),e=errs(G.a.m);msg=G.best==null?'Première manche. Refais-en une pour voir si tu progresses.':m<G.best-5?`Nouveau record ! Tu gagnes ${sec(G.best-m)} par case.`:m<G.best?'Nouveau record, de très peu !':m<G.best*1.1?'Tout près de ton record.':e>=3?'Va un peu moins vite : les erreurs coûtent plus cher que la réflexion.':`Ton record est de ${sec(G.best)} de moyenne.`}
  return h('main.cz',{},h('div.left',{},el.say,b,d&&h('div.czr1',{},h('button.main',{onclick:startCases},'Rejouer'))),
    h('div.czp',{},h('section.panel.box',{},h('div.ph',{},h('h2',{},d?'Ta manche':'Trouve la case')),
        d?h('div.czm',{},face('smile'),h('b',{},msg)):!busy&&h('p.dim',{},'Une case s’affiche, par exemple e4. Clique dessus le plus vite possible : l’échiquier n’a pas de coordonnées. Une manche compte 10 cases, et en mode mélangé l’échiquier se retourne de temps en temps.'),
        d&&h('div.comp',{},t('La plus rapide',sec(Math.min(...G.a.m.map(x=>x[1])))),t('La plus lente',sec(Math.max(...G.a.m.map(x=>x[1])))),t('Erreurs',String(errs(G.a.m)))),
        el.list,
        !busy&&h('div.row.czb',{},h('div.seg',{role:'group','aria-label':'Ton côté'},[['m','Mélangé'],['w','Blancs'],['b','Noirs']].map(([v,l])=>h('button',{'aria-pressed':String(s===v),onclick:()=>{CZ.d.s=v;CZ.save();G={on:'idle'};render()}},l)))),
        busy&&h('button',{onclick:()=>{leaveCases();render()}},'Arrêter la manche')),
      R.length>0&&h('section.panel.box',{},h('div.ph',{},h('h2',{},s==='m'?'Ta progression, mélangé':s==='b'?'Ta progression, côté noirs':'Ta progression, côté blancs')),
        h('div.comp',{},t('Record',sec(best)),t(l10.length<2?'Moyenne':`Moyenne, ${l10.length} manches`,sec(l10.reduce((x,a)=>x+mean(a.m),0)/l10.length)),t('Manches',String(R.length))),
        R.length>1?lineChart({height:170,labels:R.slice(-60).map((a,i)=>({t:day(a.t),d:day(a.t),id:i})),fmt:v=>num(v/1000,1)+' s',lines:[{name:'Temps moyen par case',v:M.slice(-60),c:'var(--s2)'}]}):h('p.dim.well',{},'La courbe apparaît à partir de deux manches.'),
        slow.length===3&&h('p.dim',{},'Les cases qui te ralentissent : ',h('b.ink',{},slow.map(([q,t])=>`${q} (${sec(t,1)})`).join(', '))))))}
