import { Chess } from 'chess.js'
import{toCc}from'./rating.js'
export const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
export const epd=f=>f.split(' ').slice(0,4).join(' ')
const VAL={p:1,n:3,b:3,r:5,q:9,k:0}
export const VERSION=5

/* ---------- PGN ---------- */
export function splitPgn(text){
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const out=[];let tags=[],body=[]
  const flush=()=>{if(body.join('').trim())out.push({tags:tags.join('\n'),body:body.join('\n')});tags=[];body=[]}
  let inC=false
  for(const l of text.split('\n')){
    if(!inC&&/^\s*\[\w+\s+"/.test(l)){if(body.join('').trim())flush();tags.push(l)}
    else{body.push(l);for(const c of l){if(c==='{')inC=true;else if(c==='}')inC=false}}
  }
  flush();return out
}
export function parseGame({tags,body}){
  const H={}
  for(const m of tags.matchAll(/\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]/g))H[m[1]]=m[2].replace(/\\(.)/g,'$1')
  if(H.Variant&&!/^(standard|from position)$/i.test(H.Variant))throw new Error('variante '+H.Variant)
  const start=H.FEN||START, c=new Chess(start)
  const moves=[];let depth=0
  const re=/\{([^}]*)\}|;[^\n]*|\(|\)|\$\d+|[^\s(){};]+/g
  for(const m of body.matchAll(re)){
    const t=m[0]
    if(t[0]==='{'){const k=/%clk\s+(\d+):(\d+):([\d.]+)/.exec(m[1]);if(k&&!depth&&moves.length)moves.at(-1).clk=+k[1]*3600+ +k[2]*60+ +k[3];continue}
    if(t==='('){depth++;continue} if(t===')'){depth--;continue}
    if(depth||t[0]===';'||t[0]==='$')continue
    if(/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)){H.Result=H.Result||t;break}
    const s=t.replace(/^\d+\.+/,'').replace(/[?!]+$/,'').replace(/^0-0-0/,'O-O-O').replace(/^0-0/,'O-O')
    if(!s||/^\.+$/.test(s))continue
    const v=c.move(s) // lève une erreur si illégal
    moves.push({san:v.san,uci:v.from+v.to+(v.promotion||''),fen:c.fen(),color:v.color})
  }
  if(!moves.length)throw new Error('aucun coup')
  let end=null
  if(c.isCheckmate())end='mate';else if(c.isDraw())end='draw'
  const site=liId(H)
  const cc=!site&&/chess\.com/i.test((H.Site||'')+(H.Link||'')),link=cc&&/^https:\/\/(www\.)?chess\.com\/[\w\/-]+$/.test(H.Link||'')?H.Link:null
  if(cc&&(/^1\//.test(H.TimeControl||'')||/game\/daily/.test(H.Link||'')))for(const m of moves)delete m.clk // parties en jours : la pendule n'a pas de sens
  const key=site?site[1]:cc?'c'+hash([H.White,H.Black,H.Date,moves.map(m=>m.uci).join('')].join('|').toLowerCase()):hash([H.White,H.Black,H.UTCDate||H.Date,H.UTCTime,moves.map(m=>m.uci).join('')].join('|'))
  return{id:key,h:H,start,moves,end,date:dateOf(H),lichess:!!site,cc,link}
}
/* Lichess écrit ses liens lichess.org/abcd1234 ou lichess.org/game/abcd1234 */
export function liId(H){return/lichess\.org\/(?:game\/)?(\w{8})(?!\w)/.exec(H.Site||'')}
function hash(s){let a=0x811c9dc5,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=(Math.imul(b,33)+s.charCodeAt(i))|0}return'g'+(a>>>0).toString(36)+(b>>>0).toString(36)}
function dateOf(H){const d=(H.UTCDate||H.Date||'').replace(/\?\?/g,'01').split('.').map(Number);if(d.length<3||!(d[0]>0))return 0
  const t=(H.UTCTime||'12:00:00').split(':').map(Number);return Date.UTC(d[0],d[1]-1,d[2],t[0]||0,t[1]||0,t[2]||0)}
export function speed(H){const m=/^(\d+)(?:\+(\d+))?$/.exec(H.TimeControl||'');if(!m)return /corr/i.test(H.Event||'')||H.TimeControl==='-'||/^1\/\d+$/.test(H.TimeControl||'')?'Correspondance':'Autre'
  const s=+m[1]+40*(+m[2]||0);return s<180?'Bullet':s<480?'Blitz':s<1500?'Rapide':'Classique'}

/* ---------- Évaluations ---------- */
// e = {cp} ou {mate}, du point de vue des blancs. Formule de chances de gain publiée par Lichess.
export const win=e=>{ if(e.mate!=null)return e.mate>0?100:0
  const c=Math.max(-1000,Math.min(1000,e.cp));return 50+50*(2/(1+Math.exp(-0.00368208*c))-1)}
// Pour noter les coups, un mat vaut 10 pions, comme chez Lichess
const capped=e=>e.mate!=null?{cp:e.mate>0?1000:-1000}:e
/* ---------- Classement des coups, à la manière de chess.com ----------
   Chess.com compte les « points attendus » perdus : 2, 5, 10 et 20 centièmes séparent excellent, bon, imprécision, erreur et gaffe.
   Ces points dépendent de l'avantage et du niveau du joueur. La courbe exacte n'est pas publiée : la nôtre est plus douce pour un débutant,
   avec un repère fixe : perdre une pièce dans une position égale reste une gaffe à tous les niveaux. */
const EXC=2,GOOD=5,INA=10,MIS=20
/* Niveau du joueur au moment de la partie, échelle chess.com. Lichess écrit 1500 pour un compte sans partie classée : on ne sait rien, donc 800. */
export function strength(g,c){const r=+g.h[c==='w'?'WhiteElo':'BlackElo']||0;if(!r)return 800
  if(g.cc||!g.lichess&&!/lichess/i.test(g.h.Site||''))return r
  return r===1500&&!+g.h[c==='w'?'WhiteRatingDiff':'BlackRatingDiff']?800:toCc(r,speed(g.h))}
export const slope=r=>.0029+.0008*Math.max(0,Math.min(1,(r-400)/1600))
/* Points attendus sur 100, du point de vue des blancs ; un mat vaut 12 pions */
export const points=(e,k)=>100/(1+Math.exp(-k*(e.mate!=null?(e.mate>0?1200:-1200):Math.max(-1200,Math.min(1200,e.cp)))))
const grade=l=>l>=MIS?'blunder':l>=INA?'mistake':l>=GOOD?'inaccuracy':l>EXC?'good':'excellent'
export const judge=(e0,e1,white,k)=>grade((points(e0,k)-points(e1,k))*(white?1:-1))
export const moveAcc=loss=>Math.max(0,Math.min(100,103.1668100711649*Math.exp(-0.04354415386753951*loss)-3.166924740191411+1))

function see(c,sq,d=0){ // gain max du camp au trait en capturant sur sq
  if(d>8)return 0
  const caps=c.moves({verbose:true}).filter(m=>m.to===sq&&m.captured)
  if(!caps.length)return 0
  caps.sort((a,b)=>VAL[a.piece]-VAL[b.piece]||(b.promotion==='q')-(a.promotion==='q'))
  const m=caps[0];c.move(m);const r=VAL[m.captured]-see(c,sq,d+1);c.undo();return Math.max(0,r)
}
function hanging(fen,sq){ // la pièce était-elle déjà perdue avant le coup ?
  const f=fen.split(' ');f[1]=f[1]==='w'?'b':'w';f[3]='-'
  try{return see(new Chess(f.join(' ')),sq)}catch{return 0}
}
function sacrifice(fenAfter,uci,capturedVal,reply,fenBefore,min){
  const c=new Chess(fenAfter);if(c.isGameOver())return false
  const to=uci.slice(2,4);let best=0
  for(const sq of new Set(c.moves({verbose:true}).filter(m=>m.captured&&m.captured!=='p').map(m=>m.to))){
    if(sq!==to&&reply?.slice(2,4)!==sq)continue
    const v=see(c,sq);if(v>=2&&v>hanging(fenBefore,sq===to?uci.slice(0,2):sq))best=Math.max(best,v)
  }
  return best-capturedVal>=min
}
export function phaseOf(fen,ply){const p=fen.split(' ')[0].replace(/[^nbrqNBRQ]/g,'').length
  return p<=6?'fin':(ply>=24||p<=10)?'milieu':'ouv'}

/* evals[i] = position avant le coup i : {cp|mate, best, pv, second:{cp|mate}|null} */
export function review(g,evals,book){
  const fens=[g.start,...g.moves.map(m=>m.fen)],W=evals.map(e=>win(capped(e)))
  const res=[];let inBook=true,opening=null;const lv={w:strength(g,'w'),b:strength(g,'b')},sl={w:slope(lv.w),b:slope(lv.b)}
  g.moves.forEach((m,i)=>{
    const white=m.color==='w',pov=x=>white?x:100-x
    const e=evals[i],r=lv[m.color],kk=sl[m.color],pt=x=>pov(points(x,kk)),before=pt(e),after=pt(evals[i+1])
    let loss=Math.max(0,before-after),raw=Math.max(0,pov(W[i])-pov(W[i+1])) // loss : points attendus, pour classer ; raw : chances de gain, pour la précision
    const mated=i===g.moves.length-1&&g.end==='mate',isBest=mated||m.uci===e.best; if(isBest)loss=raw=0 // rien ne vaut mieux qu'un mat
    const key=epd(fens[i+1])
    if(inBook&&book.pos.has(key)){if(book.names[key])opening=book.names[key]}else inBook=false
    const c=new Chess(fens[i]),legal=c.moves().length
    const mv=c.move({from:m.uci.slice(0,2),to:m.uci.slice(2,4),promotion:m.uci[4]})
    const cap=mv.captured?VAL[mv.captured]:0
    const second=e.second?pt(e.second):null
    const prev=res[i-1],recapture=prev&&mv.captured&&g.moves[i-1].uci.slice(2,4)===mv.to&&prev.cap
    let k
    const cls=isBest?'best':grade(loss),low=r<1200
    if(inBook&&!mated&&!['mistake','blunder'].includes(cls))k='book'
    else if(legal===1)k='forced'
    else{
      k=cls
      // brillant : un bon sacrifice de pièce, sans finir mal, et sans être déjà en train de gagner facilement autrement
      if(loss<=EXC&&!mated&&!mv.promotion&&after>=(low?40:45)&&(second==null||second<90)&&(before<95||e.mate!=null)&&sacrifice(fens[i+1],m.uci,cap,evals[i+1].best,fens[i],low?1:2))k='brilliant'
      // très fort : le seul coup qui sauve, qui égalise ou qui gagne, avec plus d'indulgence sous 1200, comme chess.com ; ni reprise évidente, ni pièce offerte
      else if(isBest&&!mated&&!recapture&&second!=null&&before-second>=(low?9:12)&&(before>=(low?65:70)&&second<(low?60:62)||before>=40&&second<(low?37:32)||before>=35&&before-second>=(low?15:MIS))&&!(mv.captured&&see(new Chess(fens[i]),mv.to)>=2))k='great'
      // occasion ratée : l'adversaire venait de se tromper, la position était gagnante, et elle ne l'est plus sans être perdue
      else if(loss>=INA&&prev&&prev.loss>=INA&&before>=70&&after>=35)k='miss'
      else if(e.mate===(white?1:-1)&&!mated&&after>=35)k='miss' // un mat en un coup, laissé passer
    }
    res.push({k,loss,before,after,acc:moveAcc(raw),cap:!!mv.captured,phase:phaseOf(fens[i],i),
      bestSan:isBest||!e.best?null:sanOf(fens[i],e.best)})
  })
  const side=c=>sideStats(g,res,W,evals,c)
  return{v:VERSION,moves:res,w:side('w'),b:side('b'),opening}
}
export function sanOf(fen,uci){try{return new Chess(fen).move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]}).san}catch{return null}}
/* Tous les coups qui matent tout de suite, et le nombre de coups possibles */
export function matesIn1(fen){const L=new Chess(fen).moves({verbose:true});return{t:L.length,l:L.filter(m=>m.san.endsWith('#')).map(m=>m.from+m.to+(m.promotion||''))}}
export function pvLine(fen,pv){const c=new Chess(fen),o=[];for(const u of pv){try{const m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});o.push({san:m.san,uci:u,fen:c.fen(),color:m.color})}catch{break}}return o}

const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)))}
function sideStats(g,res,W,evals,color){
  const n=res.length,size=Math.max(2,Math.min(8,Math.floor(n/10)))
  const wins=[...Array(Math.max(0,Math.min(size,W.length)-2)).fill(W.slice(0,size))]
  for(let i=0;i+size<=W.length;i++)wins.push(W.slice(i,i+size))
  const idx=g.moves.map((m,i)=>i).filter(i=>g.moves[i].color===color)
  const counts={};if(!idx.length)return{acc:null,counts,n:0,phases:{}}
  let sw=0,s=0,h=0,cpl=0;const ph={}
  for(const i of idx){const r=res[i],w=Math.max(.5,Math.min(12,sd(wins[i]||W.slice(-size))))
    sw+=w;s+=w*r.acc;h+=1/Math.max(1,r.acc);counts[r.k]=(counts[r.k]||0)+1;(ph[r.phase]??=[]).push(r.acc)
    if(r.loss>0){const f=e=>{const c=e.mate!=null?(e.mate>0?1000:-1000):Math.max(-1000,Math.min(1000,e.cp));return color==='w'?c:-c}
      cpl+=Math.max(0,f(evals[i])-f(evals[i+1]))}}
  const acc=(s/sw+idx.length/h)/2,acpl=cpl/idx.length
  const phases={};for(const k in ph)phases[k]={acc:mean(ph[k]),n:ph[k].length}
  return{acc,acpl,counts,n:idx.length,phases}
}
