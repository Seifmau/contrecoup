import{speed}from'./core.js'
import{toLi,toCc}from'./rating.js'
/* Niveau. Calé sur 768 performances réelles Lichess et chess.com, de 100 (chess.com) à 2700 (Lichess).
   Une seule partie dit peu de chose : par la qualité des coups, l'incertitude est d'environ 650 points Elo. D'où le poids faible de chaque partie. */
const SQ=647,WIN=563,P0=1100,SP=450 // incertitude d'une partie ; écart gagnée/perdue ; joueur dont on ne sait rien : 1100 ± 450 en points Lichess (environ 500 sur chess.com)
let ref=null,ccScale=true,anchors=new Map // ref : niveau actuel de l'utilisateur ; anchors : son niveau au moment de chaque partie (points Lichess)
/* Une partie seule déplace l'estimation autour du niveau connu : un peu vers le haut (une partie propre arrive à tout le monde),
   nettement plus vers le bas quand les coups sont mauvais. MID recentre pour que la moyenne reste égale au niveau. */
const UP=[.2,150],DOWN=[.38,430],MID=25
let known=false,disp='cc' // known : au moins un vrai classement ; disp : échelle affichée, cc | li | site
// partie sans site connu (entraînement, PGN collé) : même échelle que le compte de l'utilisateur, chess.com par défaut
const cc=g=>g.cc||(!g.lichess&&!/lichess/i.test(g.h.Site||'')&&ccScale)
const pool=L=>{let a=0,b=0;for(const[x,s]of L){a+=x/s**2;b+=1/s**2}return a/b}
export const MIN=15 // en dessous, trop peu de coups pour juger
const secs=H=>{const m=/^(\d+)(?:\+(\d+))?$/.exec(H.TimeControl||'');return m?+m[1]+40*(+m[2]||0):1e4}
// niveau suggéré par la seule qualité des coups, en points Lichess, corrigé de la cadence
const quality=(g,c)=>{const s=g.rev[c],t=secs(g.h);return Math.max(100,Math.min(3200,(5.174+(t<180?.469:t<300?.193:0)-Math.log(s.acpl+5))/.736*1000))}
/* Lichess écrit 1500 pour un compte qui n'a encore aucune partie classée : ce n'est pas un niveau, on l'ignore. */
export const blank=(g,c)=>g.h[c==='w'?'WhiteElo':'BlackElo']==='1500'&&!cc(g)&&!+g.h[c==='w'?'WhiteRatingDiff':'BlackRatingDiff']
const R=(g,c)=>blank(g,c)?0:+g.h[c==='w'?'WhiteElo':'BlackElo']||0,D=(g,c)=>+g.h[c==='w'?'WhiteRatingDiff':'BlackRatingDiff']||0,opp=c=>c==='w'?'b':'w'
const score=(g,c)=>g.h.Result==='1/2-1/2'?.5:g.h.Result==='1-0'?+(c==='w'):g.h.Result==='0-1'?+(c==='b'):null
const li=(r,g)=>cc(g)?toLi(r,speed(g.h)):r,back=(r,g)=>cc(g)?toCc(r,speed(g.h)):r
const show=(v,g)=>disp==='cc'||disp==='site'&&cc(g)?toCc(v,speed(g.h)):v // points Lichess → échelle affichée
export const enough=(g,c)=>g.rev?.[c]?.n>=MIN
export const counts=(g,c)=>enough(g,c)&&[0,1].includes(score(g,c)) // ni nulle, ni trop courte
const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1]
/* Un compte récent démarre avec un classement qui ne veut rien dire (souvent 800 à 1500), puis tombe ou monte par grands sauts.
   Pour chaque partie on prend donc le classement des parties suivantes, et on s'y fie d'autant moins qu'il bouge encore.
   G = [[partie, camp]…] de l'utilisateur, la plus récente en premier. */
export function setMine(G,scale,d='cc'){ccScale=scale;disp=d;known=false;anchors=new Map;ref=null;const by={};let last=null
  for(const x of[...G].reverse())if(R(...x))(by[groupOf(x[0])]??=[]).push(x)
  for(const L of Object.values(by)){const r=L.map(([g,c])=>li(R(g,c),g)),J=L.map(([g,c],i)=>i?Math.max(Math.abs(D(g,c)),Math.min(400,Math.abs(R(g,c)-R(...L[i-1])))):Math.abs(D(g,c)))
    L.forEach(([g,c],i)=>{const next=r.slice(i,i+8),jl=J.slice(Math.max(1,i-2),i+8).filter(Boolean),m=jl.length?med(jl):D(g,c)?Math.abs(D(g,c)):30,sd=Math.max(45,Math.min(600,5*m))
      const later=med(next),v=m>30?pool([[Math.min(later,r[i]),sd],[P0,SP]]):later;anchors.set(g,v);if(!last||g.date>=last.d)last={d:g.date,v,sd}})}
  if(last){ref=last.v;known=true}else{const L=G.filter(x=>enough(...x)).slice(0,20);if(L.length)ref=pool(blind(L))}}
/* Joueur sans classement : ses résultats contre des adversaires classés, puis la qualité de ses coups. L = [[partie, camp]…] */
function blind(L){const W=[[1000,SP]],O=L.filter(([g,c])=>R(g,opp(c))&&score(g,c)!=null),n=O.length
  if(n){const s=O.reduce((t,x)=>t+score(...x),0);W.push([O.reduce((t,[g,c])=>t+li(R(g,opp(c)),g),0)/n+400*Math.log10((s+.5)/(n-s+.5)),450/Math.sqrt(n)])}
  W.push([L.reduce((t,x)=>t+(n?quality(...x):fair(...x)),0)/L.length,Math.hypot(SQ/Math.sqrt(L.length),80)]);return W}
// qualité des coups, corrigée du résultat : on perd toujours moins dans une partie gagnée
const fair=(g,c)=>Math.max(100,Math.min(3200,quality(g,c)-WIN*((score(g,c)??.5)-.5)))
/* Niveau de jeu sur une partie */
export function perf(g,c,mine){if(!enough(g,c))return null;const r=R(g,c),q=quality(g,c),k=Math.min(1,g.rev[c].n/20),d=Math.abs(D(g,c))
  const a=(mine?anchors.get(g)??(r?li(r,g):ref):r?(d>30?pool([[li(r,g),Math.min(600,5*d)],[P0,SP]]):li(r,g)):null)??pool(blind([[g,c]]))
  const x=(q-a)*k,e=a+MID+(x>0?Math.min(UP[1],UP[0]*x):Math.max(-DOWN[1],DOWN[0]*x))
  return Math.round(Math.max(disp==='cc'||disp==='site'&&cc(g)?100:400,Math.min(3000,show(e,g))))}
/* Niveau actuel : G = [[partie, camp]…] d'une même cadence, de la plus ancienne à la plus récente, sans nulles ni parties trop courtes.
   Trois mesures, chacune pesée selon sa précision : classement, résultats, qualité des coups. */
export function level(G){const L=G.slice(-20),N=L.length;if(N<3)return null;const[g0,c0]=L[N-1],W=[]
  const rs=L.filter(([g,c])=>R(g,c)),out={n:N};let moving=false
  if(rs.length){const[g,c]=rs.at(-1),J=rs.slice(-7).map(([g,c],i,A)=>Math.abs(D(g,c)||(i?R(g,c)-R(...A[i-1]):0))).filter(Boolean),m=J.length?med(J):10
    moving=m>30;out.rating=R(g,c)+D(g,c)
    const T=rs.slice(-4).map(([g,c])=>R(g,c)),slide=moving&&T.length>1?Math.max(-300,Math.min(300,(T.at(-1)-T[0])/(T.length-1)*1.5)):0 // compte récent : le mouvement va continuer
    W.push([Math.max(cc(g)?100:400,out.rating+slide),Math.max(45,Math.min(600,5*m))]);if(moving)W.push([back(P0,g0),SP])}
  else W.push(known?[back(ref,g0),200]:[back(1000,g0),SP])
  // résultats : les 10 dernières parties, contre des adversaires d'un niveau comparable (perdre contre bien plus fort n'apprend rien)
  const os=L.slice(-10).filter(([g,c])=>R(g,opp(c))&&(!out.rating||Math.abs(R(g,opp(c))-out.rating)<=300));if(os.length>=(out.rating||known?5:1)){const n=os.length,s=os.reduce((t,[g,c])=>t+score(g,c),0);out.results=os.reduce((t,[g,c])=>t+R(g,opp(c)),0)/n+400*Math.log10((s+.5)/(n-s+.5));W.push([out.results,450/Math.sqrt(n)])}
  const q=L.reduce((t,[g,c])=>t+(out.rating||known||!out.results?fair(g,c):quality(g,c)),0)/N;W.push([back(Math.max(100,Math.min(3200,q)),g0),Math.hypot(SQ/Math.sqrt(N),80)])
  out.moves=L.reduce((t,[g,c])=>t+perf(g,c,true),0)/N
  const w=W.map(([,s])=>1/s**2),t=w.reduce((a,b)=>a+b,0);out.v=W.reduce((a,[x],i)=>a+x*w[i],0)/t;out.sd=Math.max(30,1/Math.sqrt(t))
  // de l'échelle du site vers l'échelle affichée
  const nat=cc(g0),to=disp==='site'?nat:disp==='cc',sp=speed(g0.h),f=nat===to?x=>x:to?x=>toCc(x,sp):x=>toLi(x,sp);out.li=nat?toLi(out.v,sp):out.v;out.cc=nat?out.v:toCc(out.v,sp);out.inCc=to
  if(nat!==to){out.sd=Math.max(30,(f(out.v+out.sd)-f(out.v-out.sd))/2);for(const k of['v','rating','results'])if(out[k])out[k]=f(out[k])}return out}
/* Le même niveau sur l'autre échelle, à partir d'une valeur affichée */
export const twin=(v,g)=>{const c=disp==='cc'||disp==='site'&&cc(g);return{cc:c,v:c?toLi(v,speed(g.h)):toCc(v,speed(g.h))}}
export const groupOf=g=>(cc(g)?'cc':'li')+speed(g.h)

export const refLi=()=>ref
/* Classement d'un joueur au moment de la partie, dans l'échelle affichée ; raw : le chiffre du site s'il a fallu convertir */
export const rated=(g,c)=>{const r=R(g,c);if(!r)return null;const nat=cc(g),to=disp==='site'?nat:disp==='cc';return nat===to?{t:String(r)}:{t:'≈ '+Math.round(Math.max(to?100:400,to?toCc(r,speed(g.h)):toLi(r,speed(g.h)))/10)*10,raw:r+(nat?' chess.com':' Lichess')}}
