import{speed}from'./core.js'
import{toLi,toCc}from'./rating.js'
/* Niveau. Calé sur 546 performances réelles Lichess (bullet, 3, 5 et 10 minutes, 800 à 2700).
   Une seule partie dit peu de chose : par la qualité des coups, l'incertitude est d'environ 840 points Elo. D'où le poids faible de chaque partie. */
export const MIN=15 // en dessous, trop peu de coups pour juger
const secs=H=>{const m=/^(\d+)(?:\+(\d+))?$/.exec(H.TimeControl||'');return m?+m[1]+40*(+m[2]||0):1e4}
const errs=s=>(s.counts.blunder||0)+.5*((s.counts.mistake||0)+(s.counts.miss||0))
// niveau suggéré par la seule qualité des coups, en points Lichess, corrigé de la cadence
const quality=(g,c)=>{const s=g.rev[c],t=secs(g.h);return 1000*(-2.1966*Math.log(s.acpl+5)+.1623*Math.sqrt(errs(s)/s.n*100)+9.9737)+(t<180?875:t<300?144:0)}
const R=(g,c)=>+g.h[c==='w'?'WhiteElo':'BlackElo']||0,D=(g,c)=>+g.h[c==='w'?'WhiteRatingDiff':'BlackRatingDiff']||0,opp=c=>c==='w'?'b':'w'
const score=(g,c)=>g.h.Result==='1/2-1/2'?.5:g.h.Result==='1-0'?+(c==='w'):g.h.Result==='0-1'?+(c==='b'):null
const li=(r,g)=>g.cc?toLi(r,speed(g.h)):r,back=(r,g)=>g.cc?toCc(r,speed(g.h)):r
export const enough=(g,c)=>g.rev?.[c]?.n>=MIN
export const counts=(g,c)=>enough(g,c)&&[0,1].includes(score(g,c)) // ni nulle, ni trop courte
/* Niveau de jeu sur une partie */
export function perf(g,c){if(!enough(g,c))return null;const a=R(g,c)?li(R(g,c),g):1600,e=a+.27*(quality(g,c)-a)*Math.min(1,g.rev[c].n/20)
  return Math.round(Math.max(g.cc?100:400,Math.min(3000,back(e,g))))}
/* Niveau actuel : G = [[partie, camp]…] d'une même cadence, de la plus ancienne à la plus récente, sans nulles ni parties trop courtes.
   Trois mesures, chacune pesée selon sa précision : classement, résultats, qualité des coups. */
export function level(G){const L=G.slice(-20),N=L.length;if(N<3)return null;const[g0,c0]=L[N-1],W=[]
  const rs=L.filter(([g,c])=>R(g,c)),out={n:N}
  if(rs.length){const[g,c]=rs.at(-1),J=rs.map(([g,c],i)=>Math.abs(D(g,c)||(i?R(g,c)-R(...rs[i-1]):0))).filter(Boolean).sort((a,b)=>a-b),m=J[J.length>>1]||10
    out.rating=R(g,c)+D(g,c);W.push([out.rating,Math.max(45,Math.min(200,5*m))])}
  else W.push([back(1600,g0),400])
  const os=L.filter(([g,c])=>R(g,opp(c)));if(os.length>=5){const n=os.length,s=os.reduce((t,[g,c])=>t+score(g,c),0);out.results=os.reduce((t,[g,c])=>t+R(g,opp(c)),0)/n+400*Math.log10((s+.5)/(n-s+.5));W.push([out.results,450/Math.sqrt(n)])}
  const q=L.reduce((t,[g,c])=>t+quality(g,c)-790*(score(g,c)-.5),0)/N;W.push([back(Math.max(300,Math.min(3200,q)),g0),Math.hypot(900/Math.sqrt(N),80)])
  out.moves=L.reduce((t,[g,c])=>t+perf(g,c),0)/N
  const w=W.map(([,s])=>1/s**2),t=w.reduce((a,b)=>a+b,0);out.v=W.reduce((a,[x],i)=>a+x*w[i],0)/t;out.sd=Math.max(30,1/Math.sqrt(t));return out}
export const groupOf=g=>(g.cc?'cc':'li')+speed(g.h)
