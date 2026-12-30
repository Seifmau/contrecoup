import{h,num,day}from'./ui.js'
import{tx,saveDoc,render,go}from'./app.js'
import{js}from'./merge.js'
import{dayKey}from'./days.js'
import{blank}from'./board.js'
import{lineChart}from'./charts.js'
import{face}from'./coach.js'
/* Trouve la case : une case est annoncée, il faut cliquer dessus sur un échiquier sans coordonnées. Manches de 10. */
const N=10,F='abcdefgh',START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w'
/* Côté : w, b, ou m = mélangé : avant chaque case, une chance sur deux d'être côté noirs */
const side=s=>s==='w'||s==='b'?s:'m'
export const CZ={d:{s:'m',r:[],f:0,j:{}},
  async load(old=[]){const x=clean(await tx('train','readonly',s=>s.get('cases')));if(x)CZ.d=x;const n=czCount();for(const c of old)join(c.cases);return czCount()>n},
  join,put(){return saveDoc('cases',raw=>{join(raw);return CZ.d})},
  out:()=>czCount()?{r:CZ.d.r.map(({t,s,m})=>({t,s,m})),f:CZ.d.f,j:CZ.d.j}:null,
  save(){return CZ.put().catch(()=>{})},
  async wake(){const n=czCount();join(await tx('train','readonly',s=>s.get('cases')).catch(()=>null));return czCount()>n},
  async restore(x){join(x);await CZ.save()}}
/* Réunit deux carnets : chaque manche compte une seule fois, d'où qu'elle vienne */
function join(x){x=clean(x);if(!x)return;const D=CZ.d,f=Math.max(D.f,x.f);fold(D,f);fold(x,f)
    for(const k in x.j)for(const s in x.j[k]){const u=D.j[k]?.[s],v=x.j[k][s];if(!u||v[1]>u[1]||v[1]===u[1]&&js(v)>js(u))(D.j[k]??={})[s]=v}
    const seen=new Set(D.r.map(a=>a.t)),add=x.r.filter(a=>!seen.has(a.t));if(add.length){D.r=[...D.r,...add].sort((a,b)=>a.t-b.t);trail(D.r,true);trim(D)}}
export const czCount=()=>CZ.d.r.length+Object.values(CZ.d.j).reduce((t,x)=>t+Object.values(x).reduce((u,v)=>u+v[1],0),0)
/* On garde le détail des 500 dernières manches. Les plus anciennes sont résumées jour par jour dans j, et f est la date jusqu'où c'est fait.
   Un jour, par côté = [indice du soir, manches, somme des temps moyens, somme des précisions, meilleure manche] */
const CAP=500,addDay=(j,a)=>{const x=(j[dayKey(a.t)]??={})[a.s]??=[0,0,0,0,0];x[0]=a.i;x[1]++;x[2]+=mean(a.m);x[3]+=precise(a.m);x[4]=Math.max(x[4],score(a.m))}
function fold(D,f){for(const a of D.r)if(a.t<=f)addDay(D.j,a);D.r=D.r.filter(a=>a.t>f);D.f=Math.max(D.f,f)}
const trim=D=>{if(D.r.length>CAP)fold(D,D.r[D.r.length-CAP-1].t)}
// i = indice juste après la manche
function trail(R,all){const o={};for(const a of R){const L=o[a.s]??=[];L.push(score(a.m));if(all||!a.i)a.i=Math.round(avg(L.slice(-5)))}}
export function czDays(s){const j={};for(const k in CZ.d.j)if(CZ.d.j[k][s])j[k]={[s]:[...CZ.d.j[k][s]]};for(const a of CZ.d.r)if(a.s===s)addDay(j,a);return Object.entries(j).map(([k,x])=>[k,x[s]]).sort((a,b)=>a[0]<b[0]?-1:1)}
/* Une manche : t = date, s = côté, m = [[case, millisecondes, erreurs] × 10] */
function clean(x){if(!x||!Array.isArray(x.r))return null;const ok=v=>typeof v==='number'&&isFinite(v)&&v>=0
  const r=x.r.filter(a=>a&&ok(a.t)&&Array.isArray(a.m)&&a.m.length===N&&a.m.every(m=>Array.isArray(m)&&/^[a-h][1-8]$/.test(m[0])&&ok(m[1])&&ok(m[2]))).slice(-CAP).map(a=>({t:a.t,s:side(a.s),m:a.m.map(m=>[m[0],Math.max(1,m[1]),m[2]]),...(ok(a.i)?{i:a.i}:{})})),j={}
  for(const k in x.j&&typeof x.j==='object'?x.j:{})if(/^\d{4}-\d\d-\d\d$/.test(k))for(const s of['m','w','b']){const v=x.j[k]?.[s];if(Array.isArray(v)&&v.length===5&&v.every(ok)&&v[1]>0)(j[k]??={})[s]=[...v]}
  trail(r);return{s:side(x.s),r,f:ok(x.f)?x.f:0,j}}
const mean=a=>a.reduce((t,m)=>t+m[1],0)/a.length,sec=(ms,d=2)=>num(ms/1000,d)+' s'
/* Indice sans maximum : 1000 divisé par le temps moyen par case, en secondes. Deux fois plus vite = deux fois plus de points.
   Chaque erreur ajoute 2 secondes à la case. */
const PEN=2000,avg=a=>a.reduce((x,y)=>x+y,0)/a.length
export const score=m=>1e6/avg(m.map(x=>x[1]+PEN*x[2]))
const precise=m=>100*m.filter(x=>!x[2]).length/m.length
// indice de progression : moyenne des 5 dernières manches, pour lisser la chance
const idx=(R,i=R.length)=>avg(R.slice(Math.max(0,i-5),i).map(a=>score(a.m)))
export const czNow=s=>{const R=CZ.d.r.filter(a=>a.s===s);return R.length?Math.round(idx(R)):null}
/* Temps moyen par case sur une période */
export function czMap(s,a,b){const o={};for(const x of CZ.d.r)if(x.s===s&&x.t>=a&&x.t<b)for(const[q,t,e]of x.m){const y=o[q]??=[0,0,0];y[0]++;y[1]+=t;y[2]+=e}return o}
let view='i'
/* on : attente, 3-2-1, jeu, fin */
let G={on:'idle'},el=null,tm=0,raf=0
const stop=()=>{clearTimeout(tm);cancelAnimationFrame(raf)}
export function leaveCases(){stop();if(['count','play','turn'].includes(G.on))G={on:'idle'}}
export const enterCases=()=>{if(G.on==='idle'||G.on==='done')startCases()}
const coin=()=>Math.random()<.5
function draw(){const all=[];for(const f of F)for(let r=1;r<9;r++)all.push(f+r);for(let i=0;i<N;i++){const j=i+Math.floor(Math.random()*(64-i));[all[i],all[j]]=[all[j],all[i]]}return all.slice(0,N)}
export function startCases(){stop();G={on:'count',n:3,L:draw(),m:[],s:CZ.d.s,f:CZ.d.s==='m'?coin():CZ.d.s==='b'};render();scrollTo(0,0);const tick=()=>{if(--G.n)paint();else return next();tm=setTimeout(tick,600)};tm=setTimeout(tick,600)}
// le chrono part quand la case est vraiment affichée à l'écran
function next(){G.on='play';G.e=0;G.t0=0;paint();raf=requestAnimationFrame(()=>{raf=requestAnimationFrame(t=>{G.t0=t})})}
/* La couleur est posée par-dessus l'échiquier : elle reste visible même si la case suivante s'affiche déjà */
function flash(x,y,ok,txt){const f=h('div.czf'+(ok?'.ok':'.no'),{'aria-hidden':'true',style:`left:${x*12.5}%;top:${y*12.5}%`},txt);el.b.append(f);setTimeout(()=>f.remove(),ok?480:850)}
function hit(e){if(G.on!=='play'||!G.t0||e.button)return;e.preventDefault()
  const r=el.b.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);if(x<0||y<0||x>7||y>7)return
  const b=G.f,sq=F[b?7-x:x]+(b?y+1:8-y),want=G.L[G.m.length]
  if(sq!==want){G.e++;flash(x,y,false,sq);return}
  G.m.push([sq,Math.max(1,Math.round((e.timeStamp||performance.now())-G.t0)),G.e]);flash(x,y,true)
  if(G.m.length<N){const f=G.s==='m'?coin():G.f;if(f===G.f)return next()
    // le vert reste un instant, puis l'échiquier se retourne ; le chrono ne tourne pas pendant ce temps
    G.on='turn';G.nf=f;paint();tm=setTimeout(()=>{G.f=f;const o=el.b;el.b=board(f);o.replaceWith(el.b);paint();tm=setTimeout(next,650)},300);return}
  G.on='turn';G.last=true;paint();tm=setTimeout(end,480)}
function end(){
  const a={t:Date.now(),s:G.s,m:G.m},old=CZ.d.r.filter(x=>x.s===a.s),best=old.length?Math.max(...old.map(x=>score(x.m))):null
  G={on:'done',a,best,f:G.f};CZ.d.r=[...CZ.d.r,a];trail(CZ.d.r);trim(CZ.d);CZ.save();render();scrollTo(0,0)}
const chips=m=>{const t=m.map(x=>x[1]),lo=Math.min(...t),hi=Math.max(...t),done=m.length===N
  return h('ol.czl',{},Array.from({length:N},(_,i)=>{const x=m[i];return h('li'+(!x?'.no':done&&x[1]===lo?'.lo':done&&x[1]===hi?'.hi':''),{},h('b',{},x?x[0]:'–'),h('span',{},x?sec(x[1]):''),x?.[2]>0&&h('small',{},`${x[2]} erreur${x[2]>1?'s':''}`))}))}
/* Met à jour l'annonce, le voile et la liste sans redessiner l'échiquier, pour ne pas ralentir le jeu */
function paint(){if(!el)return;const p=G.on==='play',d=G.on==='done',k=G.m?.length||0
  el.say.replaceChildren(...(p?[h('b.czgo',{},G.L[k]),h('span.dim',{},`${k+1} sur ${N}`)]:G.on==='turn'?G.last?[h('b.czh',{},'Terminé !')]:[h('b.czh',{},'L’échiquier se retourne'),h('span.dim',{},G.nf?'Tu es côté noirs':'Tu es côté blancs')]:d?[h('b.czgo',{},String(Math.round(score(G.a.m)))),h('span.dim',{},`points, ${sec(mean(G.a.m))} par case`)]:[h('b.czh',{},G.on==='count'?'Prépare-toi…':'La case s’affichera ici'),h('span.dim',{},G.on==='idle'&&CZ.d.s==='m'?'Le côté change au hasard':(G.on==='count'?G.f:CZ.d.s==='b')?'Tu es côté noirs':'Tu es côté blancs')]))
  el.veil.hidden=p||d||G.on==='turn';el.b.append(el.veil);el.b.classList.toggle('czw',G.on==='turn'&&!G.last);el.veil.replaceChildren(...(G.on==='count'?[h('b',{},String(G.n))]:G.on==='idle'?[h('button.main',{onclick:startCases},'Commencer')]:[]))
  el.list.replaceChildren(chips(d?G.a.m:G.m||[]))}
function board(f,bare){const b=blank(f,bare?null:START);b.addEventListener('pointerdown',hit)
  // iPhone : pendant une manche, deux appuis rapides ne doivent ni zoomer ni sélectionner
  for(const t of['touchstart','touchend'])b.addEventListener(t,e=>{if(['count','play','turn'].includes(G.on)&&e.cancelable)e.preventDefault()},{passive:false})
  return b}
function slowest(R){const o={};for(const a of R.slice(-60))for(const[q,t]of a.m)(o[q]??=[]).push(t);return Object.entries(o).filter(([,v])=>v.length>1).map(([q,v])=>[q,v.reduce((x,y)=>x+y,0)/v.length]).sort((a,b)=>b[1]-a[1]).slice(0,3)}
export function casesView(){const s=G.on==='idle'?CZ.d.s:G.on==='done'?G.a.s:G.s,d=G.on==='done',busy=['count','play','turn'].includes(G.on),b=board(d||busy?G.f:s==='b',d),R=CZ.d.r.filter(a=>a.s===s)
  el={b,say:h('div.czs',{role:'status','aria-live':'assertive'}),veil:h('div.czv'),list:h('div')};
  if(d)for(const[q,t]of G.a.m){const c=b.querySelector(`[data-sq=${q}]`);c.classList.add('czr');c.append(h('b.czt',{},q),h('i.czn',{},num(t/1000,1)))}
  paint()
  const M=R.map(a=>mean(a.m)),P=R.map(a=>score(a.m)),n=R.length,now=n?Math.round(idx(R)):0,was=n>=10?Math.round(idx(R,n-5)):null,first=n>=10?Math.round(idx(R,5)):null,lo=Math.floor(now/100)*100,l5=R.slice(-5),slow=slowest(R),t=(l,v)=>h('div',{},h('span.dim',{},l),h('b',{},v)),pc=v=>Math.round(v)+' %'
  let msg=null;if(d){const m=G.a.m,v=Math.round(score(m)),b=G.best==null?null:Math.round(G.best),q=precise(m)
    msg=b==null?'Première manche. Refais-en une pour voir si tu progresses.':v>b?`Nouveau record : ${v}, contre ${b} avant.`:q<80?'Va un peu moins vite : chaque erreur te coûte 2 secondes.':q===100&&mean(m)>2500?'Aucune erreur. Tu peux accélérer un peu.':v>=b*.95?`Tout près de ton record, ${b}.`:`Ton record est de ${b}.`}
  return h('main.cz',{},h('div.left',{},el.say,b,d&&h('div.czr1',{},h('button.main',{onclick:startCases},'Rejouer'))),
    h('div.czp',{},h('section.panel.box',{},h('div.ph',{},h('h2',{},d?'Ta manche':'Trouve la case')),
        d?h('div.czm',{},face('smile'),h('b',{},msg)):!busy&&h('p.dim',{},'Une case s’affiche, par exemple e4. Clique dessus le plus vite possible : l’échiquier n’a pas de coordonnées. Une manche compte 10 cases. En mode mélangé, tu as une chance sur deux d’être côté noirs à chaque case.'),
        d&&h('div.comp',{},t('La plus rapide',sec(Math.min(...G.a.m.map(x=>x[1])))),t('La plus lente',sec(Math.max(...G.a.m.map(x=>x[1])))),t('Précision',pc(precise(G.a.m)))),
        el.list,
        !busy&&h('div.row.czb',{},h('div.seg',{role:'group','aria-label':'Ton côté'},[['m','Mélangé'],['w','Blancs'],['b','Noirs']].map(([v,l])=>h('button',{'aria-pressed':String(s===v),onclick:()=>{CZ.d.s=v;CZ.save();G={on:'idle'};render()}},l)))),
        busy&&h('button',{onclick:()=>{leaveCases();render()}},'Arrêter la manche')),
      R.length>0&&h('section.panel.box',{},h('div.ph',{},h('h2',{},s==='m'?'Ta progression, mélangé':s==='b'?'Ta progression, côté noirs':'Ta progression, côté blancs')),
        h('div.lead2',{},h('b.big-n.xl',{},String(now)),h('span.dim',{},first!=null&&first!==now&&h('b.ink.czk',{},`${now>first?'+':'−'}${Math.abs(Math.round((now/first-1)*100))} % depuis tes débuts`),was!=null&&h('span.delta',{},now===was?'comme les 5 manches d’avant':`${now>was?'+':'−'}${Math.abs(now-was)} par rapport aux 5 manches d’avant`),n<5?`sur ${n} manche${n>1?'s':''}`:'sur tes 5 dernières manches')),
        h('div.czbar',{role:'img','aria-label':`Prochain palier : ${lo+100}`},h('span',{style:`width:${now-lo}%`})),
        h('p.dim.small.cznx',{},`Prochain palier : ${lo+100}. Encore ${lo+100-now} point${lo+100-now>1?'s':''}.`),
        h('div.comp.c2',{},t('Record',String(Math.round(Math.max(...P)))),t('Temps moyen',sec(avg(l5.map(a=>mean(a.m))))),t('Précision',pc(avg(l5.map(a=>precise(a.m))))),t('Manches',String(n))),
        n>1&&h('div.seg',{role:'group','aria-label':'Courbe'},[['i','Indice'],['t','Temps']].map(([v,l])=>h('button',{'aria-pressed':String(view===v),onclick:()=>{view=v;render()}},l))),
        n>1?(L=>view==='i'?lineChart({height:180,labels:L,fmt:v=>String(Math.round(v)),dots:{name:'Une manche',v:P.slice(-60)},lines:[{name:'Ton indice',v:R.map((_,i)=>idx(R,i+1)).slice(-60),c:'var(--s1)'}]}):lineChart({height:180,labels:L,fmt:v=>num(v/1000,1)+' s',lines:[{name:'Temps moyen par case',v:M.slice(-60),c:'var(--s2)'}]}))(R.slice(-60).map((a,i)=>({t:day(a.t),d:day(a.t),id:i}))):h('p.dim.well',{},'La courbe apparaît à partir de deux manches.'),
        n>60&&h('p.dim.small',{},'Courbe de tes 60 dernières manches.'),
        h('button.link.lk',{onclick:()=>go('suivi')},'Voir mon suivi dans le temps'),
        slow.length===3&&h('p.dim',{},'Les cases qui te ralentissent : ',h('b.ink',{},slow.map(([q,t])=>`${q} (${sec(t,1)})`).join(', '))),
        h('details.why',{},h('summary',{},'Comment c’est calculé'),h('p.dim.small',{},'Ton indice est 1000 divisé par ton temps moyen par case : 3 s donnent 333 points, 2 s donnent 500, 1 s donne 1000. Si tu vas deux fois plus vite, il double, et il n’a pas de maximum. Chaque erreur ajoute 2 secondes à la case. Il est calculé sur tes 5 dernières manches.')))))}
