import{h}from'./ui.js'
/* Pièces mangées, comme sur chess.com : silhouettes à côté du joueur, et « +N » seulement chez celui qui est devant.
   Pion 1, cavalier et fou 3, tour 5, dame 9 */
const PV={p:1,n:3,b:3,r:5,q:9},FR={p:'pion',n:'cavalier',b:'fou',r:'tour',q:'dame'}
const count=fen=>{const o={};for(const c of fen.split(' ')[0])if(/[a-z]/i.test(c))o[c]=(o[c]||0)+1;return o}
export const balance=fen=>{const n=count(fen);let t=0;for(const k in PV)t+=PV[k]*((n[k.toUpperCase()]||0)-(n[k]||0));return t} // point de vue des blancs
export function taken(start,fen,c){ // pièces adverses mangées par le camp c
  const a=count(start),b=count(fen),f=k=>c==='w'?k:k.toUpperCase(),o={};let promo=0
  for(const k of'nbrq'){const d=(a[f(k)]||0)-(b[f(k)]||0);o[k]=Math.max(0,d);promo+=Math.max(0,-d)}
  o.p=Math.max(0,(a[f('p')]||0)-(b[f('p')]||0)-promo);return'pnbrq'.split('').flatMap(k=>Array(o[k]).fill(k))}
const lead=(fen,c)=>c==='w'?balance(fen):-balance(fen)
export function capNodes(start,fen,c){const L=taken(start,fen,c),n=lead(fen,c)
  return[...L.map((k,i)=>h('i.pc.w'+k+(L[i-1]===k?'.same':i?'.grp':''),{title:FR[k]})),n>0&&h('b',{title:'Avance matérielle'},'+'+n)].filter(Boolean)}
/* Dans la liste des coups : la pièce mangée par ce coup, et l'avance de celui qui vient de manger */
export function capMove(before,after,c){const a=balance(before),b=balance(after);if(a===b)return null;const o=taken(before,after,c)[0],n=lead(after,c)
  return h('span.cap.mini-c',{},o&&h('i.pc.w'+o,{title:FR[o]}),n>0&&h('b',{},'+'+n))}
