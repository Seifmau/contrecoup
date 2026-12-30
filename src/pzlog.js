import{dayKey}from'./days.js'
/* Le carnet des puzzles. Il peut être tenu sur plusieurs appareils à la fois : on réunit toutes les réponses, puis on recalcule l'Elo dans l'ordre des dates.
   h = [numéro, Elo après, 1 trouvé | 0 raté | 2 avec indice, date, Elo du puzzle, points] ; r = à revoir ; o = {numéro: [date, réussi]} des puzzles refaits ; c = en cours sur cet appareil
   Au-delà de 3000 puzzles, les plus anciens sont résumés jour par jour dans j, pour que la courbe garde tout, et f est la date jusqu'où c'est fait.
   Un jour = [Elo du soir, puzzles, trouvés, avec indice, Elo le plus haut, puzzle le plus dur trouvé] ; a = Elo après les 10 premiers puzzles */
export const CAP=3000
export const addDay=(j,a)=>{const k=dayKey(a[3]),x=j[k]??=[0,0,0,0,0,0];x[0]=a[1];x[1]++;if(a[2]===1){x[2]++;x[5]=Math.max(x[5],a[4])}else if(a[2]===2)x[3]++;x[4]=Math.max(x[4],a[1])}
const K=n=>Math.max(18,120*.92**n)
/* L'Elo après une réponse : e avant, n puzzles déjà faits, r Elo du puzzle, ok = 1, 0 ou 2 (avec indice) */
export const after=(e,n,r,ok)=>{const E=1/(1+10**((r-e)/400));return Math.max(100,e+(ok===2?0:ok?Math.max(1,Math.round(K(n)*(1-E))):-Math.max(1,Math.round(K(n)*E))))}
const ok=v=>typeof v==='number'&&isFinite(v),id=v=>typeof v==='string'&&/^[0-9A-Za-z]{5}$/.test(v),int=(v,d=0)=>ok(v)&&v>=0?Math.round(v):d,obj=x=>x&&typeof x==='object'?x:{}
export function cleanPz(x){
  if(!x||!Array.isArray(x.h)||!ok(x.e))return null
  const h=x.h.filter(a=>Array.isArray(a)&&id(a[0])&&a.slice(1,6).length===5&&a.slice(1,6).every(ok)).map(a=>a.slice(0,6)).slice(-CAP)
  const j=Object.fromEntries(Object.entries(obj(x.j)).filter(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&Array.isArray(v)&&v.length===6&&v.every(n=>ok(n)&&n>=0)).slice(-9000))
  return{e:Math.max(100,Math.min(4000,Math.round(x.e))),e0:int(x.e0,800),n:int(x.n),b:int(x.b),s:int(x.s),bs:int(x.bs),c:id(x.c)?x.c:null,r:(Array.isArray(x.r)?x.r:[]).filter(id).slice(-200),h,
    a:int(x.a)||(int(x.n)>=10&&x.h.length===x.n&&ok(x.h[9]?.[1])?Math.round(x.h[9][1]):0),j,f:int(x.f)||(Object.keys(j).length&&h.length?h[0][3]-1:0),
    o:Object.fromEntries(Object.entries(obj(x.o)).filter(([k,v])=>id(k)&&Array.isArray(v)&&ok(v[0])).map(([k,v])=>[k,[v[0],v[1]?1:0]]).slice(-600))}}
const fold=(D,f)=>{const j={};for(const k in D.j)j[k]=[...D.j[k]];const h=[];for(const a of D.h)a[3]<=f?addDay(j,a):h.push(a);return{j,h}}
const first=D=>Math.min(...Object.keys(D.j).map(k=>+new Date(k)),D.h[0]?.[3]??1/0),big=(a,b)=>JSON.stringify(b)>JSON.stringify(a)?b:a
/* Réunit deux carnets. Le résultat est le même quel que soit l'ordre, et refaire l'opération ne change rien. */
export function joinPz(D,x){
  if(!x||!x.n&&!x.h.length)return D;if(D.e==null||!D.n&&!D.h.length)return{...x,c:D.c??null}
  const f=Math.max(D.f||0,x.f||0),A=fold(D,f),B=fold(x,f),j=A.j;let same=!0
  for(const k in B.j){const u=j[k],v=B.j[k];if(!u||u.join()!==v.join())same=!1;j[k]=!u?v:u[1]!==v[1]?(v[1]>u[1]?v:u):big(u,v)}
  if(Object.keys(j).length!==Object.keys(B.j).length)same=!1
  const ks=Object.keys(j).sort(),nF=ks.reduce((t,k)=>t+j[k][1],0),fa=first(D),fb=first(x),e0=fa<fb?D.e0:fb<fa?x.e0:Math.min(D.e0,x.e0);if(!nF&&(D.e0!==e0||x.e0!==e0))same=!1
  const M=new Map,key=a=>a[0]+a[3];for(const a of A.h)M.set(key(a),[a,1]);for(const a of B.h){const m=M.get(key(a));if(!m)M.set(key(a),[a,1]);else m[1]=m[0][1]===a[1]&&m[0][5]===a[5]?0:1}
  const L=[...M.values()].sort((u,v)=>u[0][3]-v[0][3]||(u[0][0]<v[0][0]?-1:1)),h=[];let i=0
  if(same)while(i<L.length&&!L[i][1])h.push(L[i++][0])            // le passé commun garde ses valeurs
  let e=h.length?h.at(-1)[1]:nF?j[ks.at(-1)][0]:e0
  for(;i<L.length;i++){const a=L[i][0],v=after(e,nF+i,a[4],a[2]);h.push([a[0],v,a[2],a[3],a[4],v-e]);e=v}
  const n=Math.max(nF+h.length,D.n,x.n),a=nF?Math.max(D.a||0,x.a||0):h.length>9?h[9][1]:0
  // record et séries
  let b=nF?Math.max(D.b,x.b):0,s=nF?Math.max(D.s,x.s):0,run=0,bs=Math.max(D.bs,x.bs),lost=!1;h.forEach((y,k)=>{if(nF+k<10)b=y[1];else b=Math.max(b,y[1]);if(y[2]===1)run++;else if(!y[2]){run=0;lost=!0}bs=Math.max(bs,run)});if(lost||!nF)s=run
  // à revoir : ratés, sauf ceux retrouvés depuis
  const o={...D.o};for(const k in x.o)if(!o[k]||x.o[k][0]>o[k][0]||x.o[k][0]===o[k][0]&&!x.o[k][1])o[k]=x.o[k]
  const all=new Set([...D.r,...x.r]);for(const y of h)if(!y[2]&&all.has(y[0])&&!(o[y[0]]?.[0]>=y[3]))o[y[0]]=[y[3],0]
  const w=k=>o[k]?.[0]||0,by=(p,q)=>w(p)-w(q)||(p<q?-1:1),r=[...all].filter(k=>!o[k]?.[1]).sort(by).slice(-200),R1=new Set(r),old=Object.keys(o).filter(k=>!R1.has(k)&&o[k][1]).sort(by).slice(-300)
  const R={e,e0,n,b,s,bs,c:D.c??null,r,h,a,j,f,o:Object.fromEntries([...old,...r.filter(k=>o[k])].map(k=>[k,o[k]]))};trim(R);return R}
export function trim(D){while(D.h.length>CAP){const a=D.h.shift();addDay(D.j,a);D.f=Math.max(D.f||0,a[3])}}
