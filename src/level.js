import{speed}from'./core.js'
import{toLi,toCc}from'./rating.js'
/* Niveau. Calé sur 768 performances réelles Lichess et chess.com, de 100 (chess.com) à 2700 (Lichess).
   Une seule partie dit peu de chose : par la qualité des coups, l'incertitude est d'environ 650 points Elo. D'où le poids faible de chaque partie. */
const SQ=647,WIN=563,P0=1100,SP=450 // incertitude d'une partie ; écart gagnée/perdue ; joueur dont on ne sait rien : 1100 ± 450 en points Lichess (environ 500 sur chess.com)
let ref=null,ccScale=true // ref : dernier classement connu de l'utilisateur, en points Lichess
export const setRef=(r,scale)=>{ref=r;ccScale=scale}
// partie sans site connu (entraînement, PGN collé) : même échelle que le compte de l'utilisateur, chess.com par défaut
const cc=g=>g.cc||(!g.lichess&&!/lichess/i.test(g.h.Site||'')&&ccScale)
const pool=L=>{let a=0,b=0;for(const[x,s]of L){a+=x/s**2;b+=1/s**2}return a/b}
export const MIN=15 // en dessous, trop peu de coups pour juger
const secs=H=>{const m=/^(\d+)(?:\+(\d+))?$/.exec(H.TimeControl||'');return m?+m[1]+40*(+m[2]||0):1e4}
// niveau suggéré par la seule qualité des coups, en points Lichess, corrigé de la cadence
const quality=(g,c)=>{const s=g.rev[c],t=secs(g.h);return Math.max(100,Math.min(3200,(5.174+(t<180?.469:t<300?.193:0)-Math.log(s.acpl+5))/.736*1000))}
const R=(g,c)=>+g.h[c==='w'?'WhiteElo':'BlackElo']||0,D=(g,c)=>+g.h[c==='w'?'WhiteRatingDiff':'BlackRatingDiff']||0,opp=c=>c==='w'?'b':'w'
const score=(g,c)=>g.h.Result==='1/2-1/2'?.5:g.h.Result==='1-0'?+(c==='w'):g.h.Result==='0-1'?+(c==='b'):null
const li=(r,g)=>cc(g)?toLi(r,speed(g.h)):r,back=(r,g)=>cc(g)?toCc(r,speed(g.h)):r
export const enough=(g,c)=>g.rev?.[c]?.n>=MIN
export const counts=(g,c)=>enough(g,c)&&[0,1].includes(score(g,c)) // ni nulle, ni trop courte
/* Niveau de jeu sur une partie */
export function perf(g,c,mine){if(!enough(g,c))return null;const r=R(g,c),q=quality(g,c),k=Math.min(1,g.rev[c].n/20),d=Math.abs(D(g,c));let e
  if(r&&d<=30){const a=li(r,g);e=a+.35*(q-a)*k} // classement établi
  else if(r)e=pool([[li(r,g),Math.min(600,5*d)],[P0,SP],[q,SQ/Math.sqrt(k)]]) // compte tout neuf : son classement de départ ne veut rien dire
  else if(mine&&ref)e=ref+.35*(q-ref)*k
  else e=pool([[P0,SP],[q,SQ/Math.sqrt(k)]])
  return Math.round(Math.max(cc(g)?100:400,Math.min(3000,back(e,g))))}
/* Dernier classement établi de l'utilisateur, tous sites confondus : G = [[partie, camp]…], la plus récente en premier */
export const lastRating=G=>{for(const[g,c]of G)if(R(g,c)&&Math.abs(D(g,c))<=30)return li(R(g,c),g);return null}
/* Niveau actuel : G = [[partie, camp]…] d'une même cadence, de la plus ancienne à la plus récente, sans nulles ni parties trop courtes.
   Trois mesures, chacune pesée selon sa précision : classement, résultats, qualité des coups. */
export function level(G){const L=G.slice(-20),N=L.length;if(N<3)return null;const[g0,c0]=L[N-1],W=[]
  const rs=L.filter(([g,c])=>R(g,c)),out={n:N}
  if(rs.length){const[g,c]=rs.at(-1),J=rs.map(([g,c],i)=>Math.abs(D(g,c)||(i?R(g,c)-R(...rs[i-1]):0))).filter(Boolean).sort((a,b)=>a-b),m=J[J.length>>1]||10
    out.rating=R(g,c)+D(g,c);W.push([out.rating,Math.max(45,Math.min(600,5*m))]);if(m>30)W.push([back(P0,g0),SP])}
  else W.push(ref?[back(ref,g0),200]:[back(P0,g0),SP])
  const os=L.filter(([g,c])=>R(g,opp(c)));if(os.length>=5){const n=os.length,s=os.reduce((t,[g,c])=>t+score(g,c),0);out.results=os.reduce((t,[g,c])=>t+R(g,opp(c)),0)/n+400*Math.log10((s+.5)/(n-s+.5));W.push([out.results,450/Math.sqrt(n)])}
  const q=L.reduce((t,[g,c])=>t+quality(g,c)-WIN*(score(g,c)-.5),0)/N;W.push([back(Math.max(100,Math.min(3200,q)),g0),Math.hypot(SQ/Math.sqrt(N),80)])
  out.moves=L.reduce((t,[g,c])=>t+perf(g,c,true),0)/N
  const w=W.map(([,s])=>1/s**2),t=w.reduce((a,b)=>a+b,0);out.v=W.reduce((a,[x],i)=>a+x*w[i],0)/t;out.sd=Math.max(30,1/Math.sqrt(t));return out}
export const groupOf=g=>(cc(g)?'cc':'li')+speed(g.h)
