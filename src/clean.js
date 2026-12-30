import{Chess}from'chess.js'
import{START}from'./core.js'
import{js}from'./merge.js'
/* Un fichier de sauvegarde peut avoir été modifié par quelqu'un d'autre : on ne garde que ce qu'on reconnaît, et on rejoue tous les coups. */
const str=(x,n=200)=>typeof x==='string'?x.slice(0,n):'',num=x=>typeof x==='number'&&isFinite(x)?x:undefined
const UCI=/^[a-h][1-8][a-h][1-8][qrbn]?$/,uci=x=>typeof x==='string'&&UCI.test(x)?x:null
export const chessLink=x=>typeof x==='string'&&/^https:\/\/(www\.)?chess\.com\/[\w\/-]{1,120}$/.test(x)?x:null
export const studyLink=x=>typeof x==='string'&&/^https:\/\/lichess\.org\/study\/\w{8}(\/\w{8})?$/.test(x)?x:null
const score=e=>{const o={};if(num(e?.mate)!==undefined)o.mate=Math.trunc(e.mate);else o.cp=num(e?.cp)??0;return o}
const line=(start,L,extra)=>{const c=new Chess(start);return L.slice(0,600).map(m=>{const v=c.move({from:m.uci.slice(0,2),to:m.uci.slice(2,4),promotion:m.uci[4]});return{san:v.san,uci:v.from+v.to+(v.promotion||''),fen:c.fen(),color:v.color,...extra(m)}})}
export function cleanGame(g){try{
  if(!/^[\w-]{1,40}$/.test(g.id)||!Array.isArray(g.moves)||!g.moves.length)return null
  const h={};for(const k in g.h||{})if(/^\w{1,40}$/.test(k)&&typeof g.h[k]==='string'&&k!=='__proto__')h[k]=str(g.h[k])
  const start=str(g.start)||START,moves=line(start,g.moves.map(m=>{if(!uci(m.uci))throw 0;return m}),m=>num(m.clk)!==undefined?{clk:m.clk}:{})
  const o={id:g.id,h,start,moves,end:['mate','draw'].includes(g.end)?g.end:null,date:num(g.date)||0,added:num(g.added)||Date.now(),...(g.out===true?{out:true}:{}),...(num(g.outAt)?{outAt:g.outAt}:{}),lichess:!!g.lichess,cc:!!g.cc,link:chessLink(g.link)}
  if(['w','b'].includes(g.side))o.side=g.side
  if(Array.isArray(g.evals)&&g.evals.length===moves.length+1){o.evals=g.evals.map(e=>{const x=score(e);x.best=uci(e?.best);x.pv=(Array.isArray(e?.pv)?e.pv:[]).filter(uci).slice(0,12);if(e?.second)x.second=score(e.second);return x});o.depth=num(g.depth)}
  if(o.evals&&g.rk&&typeof g.rk==='object'){o.rk={};for(const k in g.rk){const r=g.rk[k];if(/^\d{1,3}$/.test(k)&&r)o.rk[k]={n:num(r.n)||0,t:num(r.t)||0,l:(Array.isArray(r.l)?r.l:[]).filter(uci).slice(0,4),top:!!r.top}}}
  return o}catch{return null}}
export function cleanCourse(c){try{if(!/^[\w-]{1,40}$/.test(c.id)||!Array.isArray(c.lines))return null
  const lines=c.lines.slice(0,400).map(l=>{const o={};for(const k in l)if(k!=='moves'&&/^\w{1,20}$/.test(k)&&['string','number','boolean'].includes(typeof l[k]))o[k]=typeof l[k]==='string'?l[k].slice(0,4000):l[k]
    if(num(l.from?.ply)!==undefined)o.from={ply:l.from.ply};o.start=str(l.start)||START;if(!['w','b'].includes(o.side))o.side='w'
    const ex=l.moves.map(m=>{const e={};for(const k in m)if(!['san','uci','fen','color'].includes(k)&&/^\w{1,20}$/.test(k)&&['string','number','boolean'].includes(typeof m[k]))e[k]=typeof m[k]==='string'?m[k].slice(0,4000):m[k];return{uci:m.uci,e}});let i=0;o.moves=line(o.start,ex.map(m=>{if(!uci(m.uci))throw 0;return m}),()=>ex[i++].e);return o})
  return lines.length?{id:c.id,name:str(c.name),side:c.side==='b'?'b':'w',intro:str(c.intro,4000),author:str(c.author),url:studyLink(c.url),study:true,lines}:null}catch{return null}}
export function cleanTrain(x){const o={};for(const k in x||{})if(k.length<120&&k!=='__proto__'&&x[k]&&typeof x[k]==='object'){const c={};for(const p in x[k])if(/^\w{1,8}$/.test(p)&&num(x[k][p])!==undefined)c[p]=x[k][p];o[k]=c}return o}
export const cleanSet=x=>({user:str(x?.user,40),cc:str(x?.cc,40),depth:[12,15,18].includes(x?.depth)?x.depth:15,auto:x?.auto===true,...(x?.tomb&&typeof x.tomb==='object'?{tomb:cleanTomb(x.tomb)}:{}),...(num(x?.at)>0?{at:x.at}:{}),...(Array.isArray(x?.gone)?{gone:x.gone.filter(i=>typeof i==='string'&&/^\w{1,40}$/.test(i)).slice(-2000)}:{}),...Object.fromEntries(['lang','note'].filter(k=>['fr','en'].includes(x?.[k])).map(k=>[k,x[k]])),...(['sombre','clair','auto'].includes(x?.theme)?{theme:x.theme}:{}),...(['site','cc','li'].includes(x?.scale)?{scale:x.scale}:{}),...(typeof x?.coach==='string'&&/^[a-z]{1,12}$/.test(x.coach)?{coach:x.coach}:{}),...([10,30,100,300].includes(x?.max)?{max:x.max}:{})})
/* Carnet de révisions : des nombres et des positions, rien d'autre */
export function cleanRep(x){if(!x||typeof x!=='object')return null;const o={cards:{},steps:{},own:{},puz:{},best:num(x.best)||0},ok=k=>k.length<140&&/^[\w \/|:.-]+$/.test(k)&&k!=='__proto__'
  for(const k in x.cards||{})if(ok(k)&&x.cards[k]&&typeof x.cards[k]==='object'){const c={};for(const p in x.cards[k])if(/^\w{1,8}$/.test(p)&&num(x.cards[k][p])!==undefined)c[p]=x.cards[k][p];o.cards[k]=c}
  for(const k in x.steps||{})if(/^\w{1,20}$/.test(k)&&['number','boolean'].includes(typeof x.steps[k]))o.steps[k]=x.steps[k]
  for(const k in x.own||{}){const v=x.own[k];if(ok(k)&&v&&typeof v==='object'&&uci(v.uci)&&['w','b'].includes(v.side)){const c={};for(const p in v)if(/^\w{1,12}$/.test(p)&&typeof v[p]==='string')c[p]=v[p].slice(0,400);if(!c.puci||uci(c.puci))o.own[k]=c}}
  for(const k in x.puz||{})if(/^\w{1,12}$/.test(k)&&x.puz[k])o.puz[k]=1
  return o}

/* Parties et cours supprimés : {numéro: [date, 0 supprimé | 1 remis]}. Sans cette trace, un autre appareil les ferait revenir. */
export const cleanTomb=x=>Object.fromEntries(Object.entries(x||{}).filter(([k,v])=>/^[\w:-]{1,44}$/.test(k)&&k!=='__proto__'&&Array.isArray(v)&&num(v[0])!==undefined).map(([k,v])=>[k,[v[0],v[1]?1:0]]).sort((a,b)=>a[1][0]-b[1][0]||(a[0]<b[0]?-1:1)).slice(-3000))
/* Une partie telle qu'elle voyage entre deux appareils : les coups et l'analyse, le reste se recalcule. Même forme que ce que garde cleanGame. */
export function packGame(g){const h={};for(const k in g.h)if(/^\w{1,40}$/.test(k)&&typeof g.h[k]==='string'&&k!=='__proto__')h[k]=str(g.h[k])
  const o={id:g.id,h,start:str(g.start)||START,moves:g.moves.map(m=>num(m.clk)!==undefined?{uci:m.uci,clk:m.clk}:{uci:m.uci}),end:['mate','draw'].includes(g.end)?g.end:null,date:num(g.date)||0,added:num(g.added)||1,lichess:!!g.lichess,cc:!!g.cc,link:chessLink(g.link)}
  if(g.out===true)o.out=true;if(num(g.outAt))o.outAt=g.outAt;if(['w','b'].includes(g.side))o.side=g.side
  if(Array.isArray(g.evals)&&g.evals.length===g.moves.length+1){o.evals=g.evals.map(e=>{const x=score(e);x.best=uci(e?.best);x.pv=(Array.isArray(e?.pv)?e.pv:[]).filter(uci).slice(0,12);if(e?.second)x.second=score(e.second);return x});if(num(g.depth)!==undefined)o.depth=g.depth
    if(g.rk&&typeof g.rk==='object'){o.rk={};for(const k in g.rk){const r=g.rk[k];if(/^\d{1,3}$/.test(k)&&r)o.rk[k]={n:num(r.n)||0,t:num(r.t)||0,l:(Array.isArray(r.l)?r.l:[]).filter(uci).slice(0,4),top:!!r.top}}}}
  return o}
/* Deux versions de la même partie : l'analyse la plus profonde l'emporte, et le dernier choix « ne plus compter » aussi */
export function mergeGame(a,b){const k=({added,out,outAt,side,rk,...x})=>js(x),A=!!a.evals,B=!!b.evals,w=A!==B?(A?a:b):(a.depth||0)!==(b.depth||0)?((a.depth||0)>(b.depth||0)?a:b):k(b)>k(a)?b:a,l=w===a?b:a,o={...w,added:Math.min(a.added,b.added)}
  const u=(a.outAt||0)!==(b.outAt||0)?((a.outAt||0)>(b.outAt||0)?a:b):a.out?a:b;delete o.out;delete o.outAt;if(u.out)o.out=true;if(u.outAt)o.outAt=u.outAt
  const s=[a.side,b.side].filter(Boolean).sort()[0];if(s)o.side=s
  if(o.evals&&(a.rk||b.rk)){const same=js(a.evals)===js(b.evals),R={...(same?l.rk:null)};for(const q in w.rk||{})R[q]=R[q]&&js(R[q])>js(w.rk[q])?R[q]:w.rk[q];if(Object.keys(R).length||w.rk)o.rk=R}
  return o}
