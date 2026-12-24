import{Chess}from'chess.js'
import{EN,fr}from'./i18n.js'
/* Pourquoi un coup est bon ou mauvais, en français.
   Tout est vérifié sur l'échiquier : prises comptées coup par coup, suites données par Stockfish. Quand rien de concret n'explique la note, on le dit. */
const VAL={p:1,n:3,b:3,r:5,q:9,k:100},NOM={p:'pion',n:'cavalier',b:'fou',r:'tour',q:'dame',k:'roi'},fem=k=>k==='r'||k==='q'
const op=c=>c==='w'?'b':'w',un=k=>(fem(k)?'une ':'un ')+NOM[k],le=k=>fem(k)?'la':'le',e=k=>fem(k)?'e':''
const et=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' et '+a.at(-1)
const turn=(fen,c)=>{const f=fen.split(' ');if(f[1]!==c){f[1]=c;f[3]='-'}return f.join(' ')}
const win=x=>x.mate!=null?(x.mate>0?100:0):50+50*(2/(1+Math.exp(-0.00368208*Math.max(-1000,Math.min(1000,x.cp))))-1)
const isMate=s=>s.endsWith('#')

/* ---------- Lecture de la position ---------- */
function see(c,sq,d=0){if(d>8)return 0
  const t=c.turn();if(c.get(sq)?.color!==(t==='w'?'b':'w'))return 0
  for(const q of c.attackers(sq,t).map(x=>[x,c.get(x).type]).sort((a,b)=>VAL[a[1]]-VAL[b[1]])){const m=c.moves({square:q[0],verbose:true}).find(m=>m.to===sq);if(!m)continue
    c.move({from:q[0],to:sq,promotion:'q'});const r=VAL[m.captured]-see(c,sq,d+1);c.undo();return Math.max(0,r)}
  return 0}
const gain=(fen,by,sq)=>{try{return see(new Chess(turn(fen,by)),sq)}catch{return 0}} // ce que le camp by gagne en prenant sur sq
const pieces=(b,c)=>b.board().flat().filter(p=>p&&p.color===c)
const hangs=(fen,c)=>{const b=new Chess(fen),o=[];for(const p of pieces(b,c))if(p.type!=='k'&&b.isAttacked(p.square,op(c))){const v=gain(fen,op(c),p.square);if(v>=1)o.push({sq:p.square,k:p.type,v})}return o.sort((a,b)=>b.v-a.v)}
const mateIn1=(fen,c)=>{const b=new Chess(turn(fen,c));if(new Chess(turn(fen,op(c))).inCheck()&&fen.split(' ')[1]!==c)return null;return b.moves().find(isMate)||null}
const F='abcdefgh',DIR={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};DIR.q=[...DIR.b,...DIR.r]
function rays(b,sq){const p=b.get(sq),o=[];for(const[dx,dy]of DIR[p?.type]||[]){let x=F.indexOf(sq[0])+dx,y=+sq[1]+dy;const l=[];while(x>=0&&x<8&&y>0&&y<9&&l.length<2){const s=F[x]+y,q=b.get(s);if(q)l.push({sq:s,k:q.type,c:q.color});x+=dx;y+=dy}o.push(l)}return o}
const between=(a,b,x)=>{const[ax,ay,bx,by,cx,cy]=[a,b,x].flatMap(s=>[F.indexOf(s[0]),+s[1]]);const dx=Math.sign(bx-ax),dy=Math.sign(by-ay);if(!(bx-ax===0||by-ay===0||Math.abs(bx-ax)===Math.abs(by-ay)))return false;for(let i=ax+dx,j=ay+dy;i!==bx||j!==by;i+=dx,j+=dy)if(i===cx&&j===cy)return true;return false}
const step=(fen,u)=>{try{const b=new Chess(fen),m=b.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});return{...m,uci:u,fen:b.fen(),mate:b.isCheckmate()}}catch{return null}}
/* Déroule une suite et suit le matériel du camp c. fin = dernier moment calme (pas de reprise en attente). */
function walk(fen,ucis,c,max=9){const M=[];let f=fen,d=0
  for(const u of ucis.slice(0,max)){const m=step(f,u);if(!m)break;const s=m.color===c?1:-1;d+=s*((m.captured?VAL[m.captured]:0)+(m.promotion?VAL[m.promotion]-1:0));M.push({...m,d});f=m.fen}
  let fin=-1;for(let i=0;i<M.length;i++){const n=M[i+1];if(n?n.captured||n.promotion:M[i].captured&&gain(f,op(M[i].color),M[i].to)>=1)continue;fin=i}
  const lost={},won={};M.slice(0,fin+1).forEach(m=>{if(m.captured){const t=m.color===c?won:lost;t[m.captured]=(t[m.captured]||0)+1}})
  // première prise qui rapporte vraiment à l'adversaire (sgn=-1) ou au camp c (sgn=1)
  const key=sgn=>{for(let i=0;i<=fin;i++){const m=M[i];if(!m.captured||(m.color===c)!==(sgn>0))continue;let n=VAL[m.captured],j=i+1,x=m.piece,s=-1;while(M[j]?.captured&&M[j].to===m.to){n+=s*VAL[x];x=M[j].piece;s=-s;j++}if(n>=1)return{...m,i,n}}return null}
  return{M,fin,d:fin<0?0:M[fin].d,lost,won,key}}
const CH=['zéro','un','deux','trois','quatre','cinq','six','sept','huit']
function bilan(lost,won){const L={...lost},W={...won}
  for(const k of'pnbrq'){const n=Math.min(L[k]||0,W[k]||0);if(n){L[k]-=n;W[k]-=n}}
  for(const[a,b]of[['n','b'],['b','n']]){const n=Math.min(L[a]||0,W[b]||0);if(n){L[a]-=n;W[b]-=n}}
  const t=o=>et('qrbnp'.split('').filter(k=>o[k]).map(k=>o[k]===1?un(k):CH[o[k]]+' '+NOM[k]+'s')),l=t(L),w=t(W),v=o=>'qrbnp'.split('').reduce((s,k)=>s+(o[k]||0)*VAL[k],0)
  return{L,W,txt:!l?'':w&&l===un('r')&&(w===un('n')||w===un('b'))?`la qualité (${l} contre ${w})`:w?`${l} contre ${w}`:l,only:!w&&Object.values(L).reduce((a,b)=>a+b,0)===1?'qrbnp'.split('').find(k=>L[k]):null,v:v(L)-v(W)}}

/* ---------- Grammaire : toi, ton adversaire, ou les deux camps si on ne sait pas qui tu es ---------- */
function who(c,me){const t=!me?2:c===me?0:1,v=(...f)=>f[t]
  if(EN){const W=String.raw,n=c==='w'?W`White`:W`Black`,p=(k,sq)=>[W`your `,W`their `,W`the `+n.toLowerCase()+' '][t]+NOM[k]+(sq?W` on `+sq:'');return{t,v,p,P:(k,sq)=>{const s=p(k,sq);return s[0].toUpperCase()+s.slice(1)},S:[W`You`,W`They`,n][t],s:[W`you`,W`they`,n][t]}}
  const adj=k=>c==='w'?(fem(k)?'blanche':'blanc'):(fem(k)?'noire':'noir')
  const p=(k,sq)=>(t===2?`${le(k)} ${NOM[k]} ${adj(k)}`:(t?(fem(k)?'sa ':'son '):(fem(k)?'ta ':'ton '))+NOM[k])+(sq?' '+sq:'')
  return{t,v,p,P:(k,sq)=>{const s=p(k,sq);return s[0].toUpperCase()+s.slice(1)},S:v('Tu','Il',c==='w'?'Les Blancs':'Les Noirs'),s:v('tu','il',c==='w'?'les Blancs':'les Noirs')}}

/* ---------- Ce qu'un coup fait de bien ---------- */
const HOME={w:{n:['b1','g1'],b:['c1','f1']},b:{n:['b8','g8'],b:['c8','f8']}},CEN=['d4','e4','d5','e5']
const undev=(b,c)=>['n','b'].flatMap(k=>HOME[c][k].filter(s=>{const p=b.get(s);return p&&p.type===k&&p.color===c})).length
const passed=(b,sq,c)=>{const x=F.indexOf(sq[0]),y=+sq[1];return!pieces(b,op(c)).some(p=>p.type==='p'&&Math.abs(F.indexOf(p.square[0])-x)<2&&(c==='w'?+p.square[1]>y:+p.square[1]<y))}
export function feats(f0,m,prev,A,O){ // propositions à la 3e personne, sujet = le coup ; w = importance
  const c=m.color,o=op(c),b0=new Chess(f0),b1=new Chess(m.fen),L=[],add=(w,t,id)=>L.push({w,t,id}),no=+f0.split(' ')[5]
  if(m.mate)return[{w:99,t:'fait échec et mat',id:'mat'}]
  const h0=hangs(f0,c),h1=hangs(m.fen,c),chk=b1.inCheck(),castle=/^O-O/.test(m.san),safe=gain(m.fen,o,m.to)===0,rec=prev?.captured&&prev.to===m.to
  if(m.promotion)add(90,`transforme le pion en ${NOM[m.promotion]}`,'promo')
  if(m.captured){const g=gain(f0,c,m.to),free=!b0.isAttacked(m.to,o),same=m.piece===m.captured
    if(rec)add(60,`reprend ${le(m.captured)} ${NOM[m.captured]} en ${m.to}`,'rec')
    else if(free)add(80,`prend ${O.p(m.captured,m.to)}, que personne ne défendait`,'free')
    else if(g>=1&&VAL[m.captured]>VAL[m.piece])add(80,`prend ${O.p(m.captured,m.to)} avec ${un(m.piece)}, l’échange rapporte`,'gain')
    else if(g>=1)add(75,`prend ${O.p(m.captured,m.to)}, qui n’était pas assez défendu${e(m.captured)}`,'gain')
    else if(same||(VAL[m.piece]===3&&VAL[m.captured]===3))add(57,same?`échange les ${NOM[m.piece]}s`:`échange ${un(m.piece)} contre ${un(m.captured)}`,'swap')
    else add(57,`prend ${O.p(m.captured,m.to)}`,'cap')}
  if(castle)add(58,`met ${A.p('k')} à l’abri et rapproche la tour du centre`,'roque')
  // pièces attaquées par la pièce qui vient de bouger, et menaces nouvelles
  const v0=VAL[m.promotion||m.piece],hit=pieces(b1,o).filter(p=>b1.attackers(p.square,c).includes(m.to)),big=hit.filter(p=>p.type==='k'||(p.type!=='p'&&(VAL[p.type]>v0||!b1.isAttacked(p.square,o))))
  const t0=new Set(hangs(turn(f0,o),o).map(x=>x.sq)),thr=chk?[]:hangs(turn(m.fen,c),o).filter(x=>!t0.has(x.sq)&&x.sq!==m.to)
  if(safe&&big.length>1){big.sort((a,b)=>VAL[b.type]-VAL[a.type]);add(85,`attaque en même temps ${et(big.slice(0,3).map(p=>O.p(p.type,p.square)))}`,'fork')}
  else{
    for(const[a,z]of(safe?rays(b1,m.to):[]))if(a&&z&&a.c===o&&z.c===o&&a.k!=='p'&&a.k!=='k'){
      if(VAL[z.k]>VAL[a.k]&&VAL[z.k]>v0)add(z.k==='k'?55:50,`cloue ${O.p(a.k,a.sq)} : derrière, il y a ${O.p(z.k)}`,'pin')
      else if(VAL[a.k]>VAL[z.k]&&VAL[a.k]>v0&&VAL[z.k]>=3&&!b1.isAttacked(z.sq,o))add(70,`attaque ${O.p(a.k,a.sq)}, avec ${O.p(z.k,z.sq)} juste derrière`,'skew')}
    if(thr.length&&!L.some(x=>x.id==='pin'||x.id==='skew')){const x=thr[0],direct=b1.attackers(x.sq,c).includes(m.to);add(x.k==='p'?30:52,direct?`attaque ${O.p(x.k,x.sq)}`:`crée une menace sur ${O.p(x.k,x.sq)}`,'thr')}}
  if(!chk){const t=mateIn1(m.fen,c);if(t&&!mateIn1(f0,c))add(72,`menace mat avec ${fr(t).replace('#','')}`,'thm')}
  const d0=b0.inCheck()?null:mateIn1(f0,o);if(d0&&!m.captured){const n=new Chess(m.fen).moves().find(isMate);if(!n)add(71,`empêche le mat ${fr(d0).replace('#','')}`,'par')}
  const was=h0.find(x=>x.sq===m.from);if(was&&safe&&!m.captured)add(56,`met ${A.p(m.piece)} en sécurité, ${le(m.piece)==='la'?'elle':'il'} était attaqué${e(m.piece)}`,'esc')
  const sv=h0.find(x=>x.sq!==m.from&&!h1.some(y=>y.sq===x.sq)&&b1.get(x.sq)?.color===c);if(sv&&!b0.inCheck())add(sv.k==='p'?33:54,b1.attackers(sv.sq,c).includes(m.to)?`défend ${A.p(sv.k,sv.sq)}`:`écarte la menace sur ${A.p(sv.k,sv.sq)}`,'def')
  if(chk)add(35,b0.inCheck()?'pare l’échec et donne échec à son tour':'donne échec','chk');else if(b0.inCheck())add(34,'pare l’échec','unchk')
  if(no<=14&&(m.piece==='n'||m.piece==='b')&&HOME[c][m.piece].includes(m.from)&&!m.captured)add(38,`sort ${A.p(m.piece)}${m.piece==='n'&&'cdef'.includes(m.to[0])?' vers le centre':''}`,'dev')
  if(no<=12&&m.piece==='p'&&!m.captured){const bi=c==='w'?'1':'8',opn=(m.from[0]==='e'&&b1.get('f'+bi)?.type==='b')||(m.from[0]==='d'&&b1.get('c'+bi)?.type==='b')
    if(CEN.includes(m.to))add(37,'prend de la place au centre'+(opn?' et ouvre la voie au fou':''),'cen');else if(hits(m.to,c).some(s=>CEN.includes(s)&&s[1]===(c==='w'?'5':'4')&&b1.get(s)?.color===o))add(36,'attaque le centre adverse','cen');else if(opn)add(25,'ouvre la voie au fou','opn')
    else if(hits(m.to,c).some(s=>b1.get(s)?.color===c&&CEN.includes(s)))add(24,'renforce le centre','cen')}
  if(m.piece==='r'&&!m.captured){const col=pieces(b1,'w').concat(pieces(b1,'b')).filter(p=>p.type==='p'&&p.square[0]===m.to[0]),mine=col.some(p=>p.color===c)
    if(m.from[0]!==m.to[0]&&!col.length)add(37,`place la tour sur la colonne ${m.to[0]}, entièrement ouverte`,'file');else if(m.from[0]!==m.to[0]&&!mine)add(31,`place la tour sur la colonne ${m.to[0]}, sans pion pour la gêner`,'file')
    if(m.to[1]===(c==='w'?'7':'2')&&m.from[1]!==m.to[1])add(36,'installe la tour sur la 7e rangée, au milieu des pions adverses','7th')}
  const few=f0.split(' ')[0].replace(/[^nbrqNBRQ]/g,'').length
  if(m.piece==='p'&&passed(b1,m.to,c)&&(c==='w'?+m.to[1]>=5:+m.to[1]<=4)&&safe)add(39,'avance un pion passé : plus aucun pion ne peut l’arrêter','pass')
  const cd=s=>Math.max(Math.abs(F.indexOf(s[0])-3.5),Math.abs(+s[1]-4.5))
  if(m.piece==='k'&&few<=5&&!m.captured&&!b0.inCheck()&&cd(m.to)<cd(m.from))add(30,'rapproche le roi du centre, où il est utile en finale','king')
  if(m.piece==='n'&&CEN.includes(m.to)&&safe&&!L.some(x=>x.w>45))add(33,'installe le cavalier au centre','cent')
  return L.sort((a,b)=>b.w-a.w)}
const hits=(sq,c)=>[-1,1].map(d=>{const x=F.indexOf(sq[0])+d;return x<0||x>7?null:F[x]+(+sq[1]+(c==='w'?1:-1))}).filter(Boolean)
const clause=(L,min=0,n=2)=>{const K=L.filter(x=>x.w>=min),a=K[0];if(!a)return'';const z=n>1&&K.slice(1).find(x=>x.w>=30&&!(['fork','thr','skew','pin'].includes(x.id)&&['fork','skew','pin'].includes(a.id))&&!(EN?/ and |: /:/ et | : /).test(a.t)&&!(EN?/: /:/ : /).test(x.t)&&!(a.id==='mat'));return z?a.t+(/,/.test(a.t)?'. En plus, ce coup ':' et ')+z.t:a.t}

/* ---------- Pourquoi ça perd du matériel ---------- */
function lossWhy(f0,m,P,A,O){ // P = suite réelle à partir de f0, m compris
  const c=m.color,o=op(c),k=P.key(-1),r=P.M[1];if(!k||!r)return null
  const K=k.captured,sq=k.to,b0=new Chess(f0),b1=new Chess(m.fen),R=`${fr(r.san)}`,pr=le(K),B=bilan(P.lost,P.won),out={sq,arrow:r.uci}
  const total=B.v>=1&&B.txt&&B.only!==K?` Au bout du compte, ${A.s} ${A.v('perds','perd','perdent')} ${B.txt}.`:''
  if(k.i===1){
    if(sq===m.to&&K===(m.promotion||m.piece)){
      const at=b1.attackers(sq,o),df=b1.attackers(sq,c),x=k.piece
      const why=!df.length?`personne ne ${pr} défend`:VAL[x]<VAL[K]?`c’est ${un(x)} contre ${un(K)}, l’échange est perdant`:`${fem(K)?'elle est attaquée':'il est attaqué'} ${at.length} fois et défendu${e(K)} ${df.length===1?'une seule fois':df.length+' fois'}`
      if(m.captured)return{...out,id:'reprise',t:`${A.S} ${A.v('prends','prend','prennent')} ${O.p(m.captured,sq)} avec ${A.p(K)}, mais ${O.p(x,k.from)} reprend.${total||(B.txt?` ${A.S} ${A.v('perds','perd','perdent')} ${B.txt}.`:'')}`,tip:'Avant de prendre, regarde qui peut reprendre et combien vaut chaque pièce.'}
      return{...out,id:'pose',t:`${A.S} ${A.v('poses','pose','posent')} ${A.p(K)} en ${sq}, où ${O.p(x,k.from)} peut ${pr} prendre : ${why}.${total}`,tip:'Avant de lâcher une pièce, vérifie quelles pièces adverses visent la case.'}}
    const was=gain(f0,o,sq)>=1,def=b0.attackers(sq,c).includes(m.from)&&!b1.attackers(sq,c).includes(m.to),line=between(k.from,sq,m.from),cut=b0.attackers(sq,c).some(s=>!b1.attackers(sq,c).includes(s)&&s!==m.from&&between(s,sq,m.to))
    if(was&&!b0.inCheck())return{...out,id:'ignore',t:`${A.P(K,sq)} était déjà attaqué${e(K)}, et ce coup ne ${pr} protège pas : ${R} ${pr} prend.${total}`,tip:'Avant chaque coup, demande-toi ce que l’adversaire menace déjà.'}
    if(def)return{...out,id:'garde',t:`${A.P(m.piece)} défendait ${A.p(K,sq)}. En partant, ${fem(m.piece)?'elle':'il'} ${pr} laisse sans protection suffisante, et ${R} ${pr} prend.${total}`,tip:'Avant de bouger une pièce, regarde ce qu’elle était en train de défendre.'}
    if(line)return{...out,id:'ligne',t:`En bougeant, ${A.p(m.piece)} ouvre le passage à ${O.p(k.piece,k.from)}, qui peut prendre ${A.p(K,sq)}.${total}`,tip:'Une pièce qui bouge peut découvrir une ligne derrière elle.'}
    if(cut)return{...out,id:'coupe',t:`En ${m.to}, ${A.p(m.piece)} coupe la défense de ${A.p(K,sq)}, et ${R} ${pr} prend.${total}`,tip:'Vérifie que ton coup ne gêne pas tes propres pièces.'}
    return{...out,id:'prise',t:`${R} prend ${A.p(K,sq)}${b1.isAttacked(sq,c)?', qui n’est pas assez défendu'+e(K):', que personne ne défend'}.${total}`,tip:'Fais le tour de tes pièces non défendues avant de jouer.'}}
  // le matériel tombe un peu plus tard : quel motif ?
  const f1=r.fen,b2=new Chess(f1),per=`${A.S} ${A.v('perds','perd','perdent')} ${B.txt||un(K)}`,big=pieces(b2,c).filter(p=>b2.attackers(p.square,o).includes(r.to)&&(p.type==='k'||VAL[p.type]>VAL[r.piece]||!b2.isAttacked(p.square,c)))
  if(big.length>1&&gain(f1,c,r.to)<1&&big.some(p=>p.square===sq||p.type===K)){big.sort((a,b)=>VAL[b.type]-VAL[a.type]);return{...out,id:'fourchette',t:`${A.S} ${A.v('permets','permet','permettent')} ${R}, qui attaque en même temps ${et(big.slice(0,3).map(p=>A.p(p.type,p.square)))}. Impossible de tout sauver : ${per.toLowerCase()}.`,tip:big.length===2?'C’est une fourchette. Méfie-toi quand deux de tes pièces peuvent être attaquées depuis la même case.':'Une seule pièce qui en attaque plusieurs : c’est une fourchette.'}}
  for(const[a,z]of rays(b2,r.to))if(a&&z&&a.c===c&&z.c===c&&(a.sq===sq||z.sq===sq||a.k===K||z.k===K)&&gain(f1,c,r.to)<1){
    if(VAL[z.k]>VAL[a.k]&&a.k!=='p'&&VAL[z.k]>VAL[r.piece])return{...out,id:'clouage',t:`${A.S} ${A.v('permets','permet','permettent')} ${R}, qui cloue ${A.p(a.k,a.sq)} : ${fem(a.k)?'elle':'il'} ne peut plus bouger sans exposer ${A.p(z.k)}. ${per}.`,tip:'Une pièce clouée ne défend plus vraiment. Évite d’aligner tes pièces devant ton roi ou ta dame.'}
    if(VAL[a.k]>VAL[z.k]&&VAL[a.k]>VAL[r.piece]&&z.k!=='p')return{...out,id:'enfilade',t:`${R} attaque ${A.p(a.k,a.sq)}. Quand ${fem(a.k)?'elle':'il'} s’écarte, ${A.p(z.k,z.sq)} tombe derrière. ${per}.`,tip:'Évite d’aligner deux pièces importantes sur la même ligne ou la même diagonale.'}}
  if(r.captured&&b1.attackers(sq,c).includes(r.to))return{...out,id:'defenseur',t:`${R} élimine ${A.p(r.captured,r.to)}, qui défendait ${A.p(K,sq)}. Ensuite ${fr(k.san)} suit, et ${per.toLowerCase()}.`,tip:'Regarde si un de tes défenseurs peut être pris ou chassé.'}
  const tg=b2.get(sq);if(tg&&tg.color===c&&tg.type===K&&b2.isAttacked(sq,o)&&gain(f1,o,sq)>=1&&K!=='p'){const mv=new Chess(turn(f1,c)).moves({square:sq,verbose:true});if(mv.every(x=>{const n=step(f1,x.from+x.to+(x.promotion||''));return n&&gain(n.fen,o,x.to)-(x.captured?VAL[x.captured]:0)>=1}))return{...out,id:'enferme',t:`Après ${R}, ${A.p(K,sq)} est attaqué${e(K)} et n’a plus une seule case sûre. ${per}.`,tip:'Garde toujours une case de fuite pour tes pièces avancées.'}}
  const sui=P.M.slice(1,k.i+1).map(x=>fr(x.san)).join(' ')
  return{...out,id:'suite',far:k.i,t:`${A.S} ${A.v('permets','permet','permettent')} la suite ${sui}. ${per}.`,tip:null}}

/* ---------- Ce qu'il y avait à gagner ---------- */
function missWhy(f0,b,B,A,O){const c=b.color,k=B.key(1);if(!k)return null;const V=bilan(B.won,B.lost),K=k.captured,sq=k.to,b0=new Chess(f0)
  const pv=A.v('pouvais','pouvait','pouvaient'),san=fr(b.san)
  if(k.i===0)return`${A.S} ${pv} prendre ${O.p(K,sq)} avec ${san}${!b0.isAttacked(sq,op(c))?` : personne ne ${le(K)} défendait`:V.txt&&V.only!==K?' et gagner '+V.txt:''}.`
  if(k.i>4&&V.v<3)return null
  const L=feats(f0,b,null,A,O),f=L.find(x=>['fork','skew','pin','thm','thr'].includes(x.id)&&x.w>=50)
  if(f)return`${san} ${f.t}, et gagnait ${V.txt||un(K)}.`.replace(/^(\S+) (attaque|cloue|menace|crée)/,(_,a,v)=>a+' '+({attaque:'attaquait',cloue:'clouait',menace:'menaçait',crée:'créait'}[v])).replace(' : derrière, il y a ',' devant ')
  return`${A.S} ${pv} gagner ${V.txt||un(K)} avec ${B.M.slice(0,k.i+1).map(x=>fr(x.san)).join(' ')}.`}

/* ---------- Défauts de position ---------- */
function posWhy(f0,m,b,A,O){const c=m.color,b0=new Chess(f0),b1=new Chess(m.fen),no=+f0.split(' ')[5],cr=f0.split(' ')[2],mine=c==='w'?/[KQ]/:/[kq]/,ud=undev(b0,c),king=pieces(b0,c).find(p=>p.type==='k').square
  if(m.piece==='k'&&!/^O-O/.test(m.san)&&mine.test(cr)&&!b0.inCheck())return[`${A.S} ${A.v('bouges','bouge','bougent')} ${A.p('k')} et ${A.v('perds','perd','perdent')} le droit de roquer.`,'Tant que ton roi n’a pas roqué, évite de le toucher.']
  if(b&&/^O-O/.test(b.san))return[`${A.P('k')} est encore au centre : il était temps de roquer.`,'Roque tôt, surtout quand le centre s’ouvre.']
  if(m.piece==='p'&&!m.captured&&['f','g','h','a','b','c'].includes(m.from[0])&&(c==='w'?/[1]/:/[8]/).test(king[1])&&Math.abs(F.indexOf(king[0])-F.indexOf(m.from[0]))<=1&&!'de'.includes(king[0])&&(c==='w'?'2':'7')===m.from[1]&&/[qQ]/.test(m.fen.split(' ')[0].replace(c==='w'?/Q/g:/q/g,'')))return[`Avancer ce pion ouvre des trous devant ${A.p('k')}.`,'Les pions devant ton roi sont son bouclier : ne les avance pas sans raison.']
  if(no<=10&&m.piece==='q'&&ud>=3&&!m.captured)return[`${A.P('q')} sort trop tôt : ${ud} petites pièces attendent encore sur leur case de départ.`,'Dans l’ouverture, sors d’abord cavaliers et fous.']
  if(no<=12&&(m.piece==='n'||m.piece==='b')&&!HOME[c][m.piece].includes(m.from)&&!m.captured&&ud>=2&&!hangs(f0,c).some(x=>x.sq===m.from))return[`${A.S} ${A.v('rejoues','rejoue','rejouent')} la même pièce alors que ${ud} autres attendent encore sur leur case de départ.`,'Dans l’ouverture, sors une nouvelle pièce à chaque coup.']
  if(no<=12&&m.piece==='p'&&'ah'.includes(m.from[0])&&ud>=2&&b&&b.piece!=='p')return[`Ce petit coup de pion ne sort aucune pièce, et ${A.s} ${A.v('prends','prend','prennent')} du retard.`,'Dans l’ouverture, chaque coup doit sortir une pièce ou tenir le centre.']
  return null}

const PAIN=['fork','skew','pin','thr','thm','gain','free','cen','file','7th','pass','promo','mat','cap','rec']
const pick=(a,n)=>a[n%a.length]
/* x : {f0, uci, prev:{captured,to}, e0, e1, k, me, name, ply}
   renvoie {mood, t:[phrases], tip, arrow, sq, show:[uci…]} */
export function explain(x){const m=step(x.f0,x.uci);if(!m)return null
  const c=m.color,o=op(c),A=who(c,x.me),O=who(o,x.me),{k,e0,e1}=x,n=x.ply||0,mine=c===x.me,bad=['inaccuracy','mistake','miss','blunder'].includes(k),s=c==='w'?1:-1
  const w0=c==='w'?win(e0):100-win(e0),w1=c==='w'?win(e1):100-win(e1),san=fr(m.san),b=e0.best&&e0.best!==x.uci?step(x.f0,e0.best):null
  const L=feats(x.f0,m,x.prev,A,O),out={mood:'calm',t:[],tip:null}
  if(m.mate)return{...out,mood:mine||!x.me?'wow':'shock',t:[mine?'Échec et mat ! Partie terminée, bravo.':x.me?'Échec et mat. Remonte de quelques coups pour voir où la partie a basculé.':'Échec et mat.']}
  const m0=e0.mate!=null?s*e0.mate:null,m1=e1.mate!=null?s*e1.mate:null
  const better=()=>{if(!b)return'';const l=clause(feats(x.f0,b,x.prev,A,O).filter(y=>y.id!=='unchk'),24,1);return l?`Le meilleur coup était ${fr(b.san)} : il ${l}.`:`Le meilleur coup était ${fr(b.san)}.`}
  if(bad){
    const hard=k==='blunder';out.mood=mine||!x.me?(hard?'shock':'worry'):'sly'
    const P=walk(x.f0,[x.uci,...(e1.pv||[])],c),B=b?walk(x.f0,e0.pv||[],c):null,r=P.M[1]
    if(r){out.arrow=r.uci;out.demo={at:1,pv:(e1.pv||[]).slice(0,Math.max(1,Math.min(P.fin,7))),l:'Voir la punition'}}
    let done=false
    if(m1<0&&!(m0<0)){done=true;const q=-m1,had=!new Chess(x.f0).inCheck()&&mateIn1(x.f0,o)
      out.t.push(q<=1?`${A.S} ${A.v('laisses','laisse','laissent')} un mat immédiat : ${r?fr(r.san).replace('#',''):''}.${had?' La menace était déjà là avant ce coup.':''}`:`${A.S} ${A.v('laisses','laisse','laissent')} un mat forcé en ${q} coups, qui commence par ${r?fr(r.san):'un échec'}.`)
      out.demo={at:1,pv:(e1.pv||[]).slice(0,2*q-1),l:'Voir le mat'};if(mine)out.tip=had?'Avant chaque coup, vérifie si l’adversaire menace mat.':'Regarde toujours les échecs que ton coup permet.'
      if(w0<8)out.t.push('La partie était déjà presque perdue.');else if(b)out.t.push(better())}
    else if(m0>0&&!(m1>0)){done=true;out.demo={at:0,pv:(e0.pv||[]).slice(0,2*m0-1),l:'Voir le mat'};out.t.push(m0===1?`Il y avait mat en un coup : ${b?fr(b.san).replace('#',''):''}.`:`Il y avait un mat forcé en ${m0} coups, avec ${b?fr(b.san):''} pour commencer.`)
      if(P.d<=-1&&w1<w0-10){const l=lossWhy(x.f0,m,P,A,O);if(l){out.t.push(l.t);out.sq=l.sq}}
      if(mine)out.tip='Quand le roi adverse est exposé, regarde d’abord tous les échecs.'}
    if(!done){const dP=P.d,dB=B?B.d:0,V=bilan(P.lost,P.won),mi=(V.L.n||0)+(V.L.b||0),big=dB>=1&&dB>-dP*1.5&&B.key(1)
      if(mi>=2&&(V.W.r||0)===1&&!V.W.q&&!V.L.q&&dP>=-1&&dP<=0&&dB-dP>=0){done=true;out.id='deux';out.t.push(`${A.S} ${A.v('donnes','donne','donnent')} ${V.txt}. En points c’est presque pareil, mais sur l’échiquier deux pièces valent mieux qu’une tour.`,better());if(mine)out.tip='Dans l’ouverture et le milieu de jeu, garde tes deux pièces plutôt que de les donner pour une tour et un pion.'}
      if(!done&&dP<=-1&&dB-dP>=1){const l=lossWhy(x.f0,m,P,A,O);if(l&&!(l.id==='suite'&&(l.far>5||big||(V.v<2&&w0-w1>15)))){done=true;out.t.push(l.t);out.sq=l.sq;out.id=l.id;if(mine)out.tip=l.tip}
        if(done){const g=dB>=1&&B.key(1)?missWhy(x.f0,b,B,A,O):null;out.t.push(g||better())}}
      if(!done&&dB>=1&&dB-dP>=1){const g=missWhy(x.f0,b,B,A,O);if(g){done=true;out.id='rate';out.demo={at:0,pv:(e0.pv||[]).slice(0,Math.max(1,Math.min(B.fin+1,8))),l:'Voir ce que ça gagnait'};out.arrow=null;out.t.push(g);if(mine)out.tip='À chaque coup adverse, demande-toi ce qu’il vient de laisser sans défense.'
        const h=clause(L,50,1);if(h)out.t.push(`${san} ${h}, mais ça rapporte moins.`)}}
      if(!done){out.id='pos';if(out.demo){out.demo.l='Voir la suite';out.demo.pv=(e1.pv||[]).slice(0,5)}const p=posWhy(x.f0,m,b,A,O);if(p){out.id='pos1';out.t.push(p[0]);if(mine)out.tip=p[1]}
        const trade=m.captured&&r?.captured&&r.to===m.to&&Math.abs(VAL[m.captured]-VAL[m.piece])<=1,rl=r&&!r.mate&&!trade?clause(feats(m.fen,r,m,O,A).filter(y=>PAIN.includes(y.id)),33,1):''
        if(trade&&!p){out.id='echange';out.t.push(`${A.S} ${A.v('échanges','échange','échangent')} ${m.piece===m.captured?`les ${NOM[m.piece]}s`:un(m.piece)+' contre '+un(m.captured)}. Le compte est bon, mais cet échange est surtout intéressant pour ${O.v('toi','ton adversaire',O.s)}.`)}
        else if(rl)out.t.push(`${O.v('Tu peux','Il peut',(o==='w'?'Les Blancs':'Les Noirs')+' peuvent')} répondre ${fr(r.san)}, qui ${rl}.`)
        else if(!p)out.t.push(r?`Aucune pièce ne tombe tout de suite, mais après ${fr(r.san)} ${w1>=65?`l’avantage de ${A.v('ton','son','ce')} camp fond`:w1>=38?`la position est moins bonne qu’avant pour ${A.v('toi','lui','ce camp')}`:`la position ${tone(w1,A).replace('reste','devient')}`}.`:'Aucune pièce ne tombe tout de suite, mais la position se dégrade.')
        out.t.push(better())}}
    if(!mine&&x.me&&r&&w1<50&&k!=='inaccuracy')out.t.push(pick(['À toi d’en profiter.','C’est le moment de le punir.','Une occasion pour toi.'],n))
    out.t=out.t.filter(Boolean);return out}
  // coups corrects
  const d=clause(L),D=d&&`${san} ${d}.`
  if(k==='brilliant'){out.mood=mine||!x.me?'wow':'shock';const r=e1.pv?.length?step(m.fen,e1.pv[0]):null,h=hangs(m.fen,c)[0],P=walk(x.f0,[x.uci,...(e1.pv||[])],c)
    const off=h?A.p(h.k,h.sq):A.p(m.piece);out.t.push(`${A.S} ${A.v('sacrifies','sacrifie','sacrifient')} ${off}, et ça marche !`)
    const nx=P.M[2];if(m1>0)out.t.push(`Que l’adversaire prenne ou non, c’est mat en ${m1}.`);else if(r?.captured&&nx)out.t.push(`${O.v('Si tu prends','S’il prend','Si l’autre camp prend')} avec ${fr(r.san)}, ${fr(nx.san)} ${clause(feats(r.fen,nx,r,A,O),24,1)||'suit avec une forte attaque'}.`);else if(D)out.t.push(D)
    if(P.d>=1)out.t.push(`Au bout de la suite, ${A.s} ${A.v('as gagné','a gagné','ont gagné')} du matériel.`)
    out.demo={at:1,pv:(e1.pv||[]).slice(0,Math.max(2,Math.min(m1>0?2*m1-1:P.fin,8))),l:'Voir le sacrifice'};return out}
  if(k==='great'){out.mood=mine||!x.me?'wow':'worry';if(D)out.t.push(D);const z=e0.second&&(c==='w'?win(e0.second):100-win(e0.second))
    out.t.push(z!=null?`C’était le seul vrai bon coup : avec le deuxième choix, ${A.v('tes','ses','leurs')} chances de gain tombaient de ${Math.round(w0)} % à ${Math.round(z)} %.`:'Tous les autres coups étaient nettement moins bons.');return out}
  if(k==='forced'){out.t.push(`${A.S} n’${A.v('avais','avait','avaient')} pas le choix : c’était le seul coup possible.`);return out}
  if(k==='book'){if(D)out.t.push(D);out.t.push(x.name?`On est toujours dans la théorie : ${ouv(x.name)}.`:'C’est un coup de théorie connu.');return out}
  out.mood=mine||!x.me?(k==='good'?'calm':'smile'):'calm'
  const strong=L[0]?.w>=50
  if(D)out.t.push(D)
  if(k==='best'){if(mine||!x.me)out.t.push(strong?pick(['Bien vu, il n’y avait pas mieux.','C’est exactement ce qu’il fallait jouer.','Stockfish joue pareil.'],n):D?pick(['Pas mieux dans cette position.','Stockfish joue pareil.','Simple et juste.'],n):`Rien de spectaculaire, mais Stockfish joue pareil : la position ${tone(w1,A)}.`)
    else out.t.push(pick(['C’est sa meilleure réponse.','Il n’avait pas mieux.','Bien joué de sa part.'],n))}
  else if(b){let l=clause(feats(x.f0,b,x.prev,A,O),30,1);const df=w0-w1;if(L.some(y=>y.t===l))l='';if(!D)out.t.push(`${w1<38?'Un coup correct':'Un coup solide'} : la position ${tone(w1,A)}.`)
    if(k==='good'||df>1.5)out.t.push(`Stockfish préfère légèrement ${fr(b.san)}${l?', qui '+l:''}.`);else out.t.push(pick(['Presque aussi bon que le premier choix de Stockfish.','La différence avec le meilleur coup est minime.'],n))}
  // le danger qui reste
  const h=hangs(m.fen,c)[0];if(mine&&h&&h.v>=2&&!L.some(y=>['fork','thm'].includes(y.id))&&k!=='best')out.t.push(`Garde un œil sur ${A.p(h.k,h.sq)}, ${fem(h.k)?'elle':'il'} est attaqué${e(h.k)}.`)
  return out}
const tone=(w,A)=>w>=90?`reste gagnante pour ${A.v('toi','lui','ce camp')}`:w>=65?`reste meilleure pour ${A.v('toi','lui','ce camp')}`:w>=38?'reste équilibrée':w>=15?`reste difficile pour ${A.v('toi','lui','ce camp')}`:`reste perdante pour ${A.v('toi','lui','ce camp')}`

/* Noms d'ouvertures en français (les données de Lichess sont en anglais) */
const OUV={'Italian Game':'la partie italienne','Ruy Lopez':'la partie espagnole','Scotch Game':'la partie écossaise','Sicilian Defense':'la défense sicilienne','French Defense':'la défense française','Caro-Kann Defense':'la défense Caro-Kann','Scandinavian Defense':'la défense scandinave','Pirc Defense':'la défense Pirc','Modern Defense':'la défense moderne','Alekhine Defense':'la défense Alekhine','Philidor Defense':'la défense Philidor','Petrov\'s Defense':'la défense russe','Russian Game':'la défense russe','Vienna Game':'la partie viennoise','King\'s Gambit':'le gambit du roi','King\'s Gambit Accepted':'le gambit du roi accepté','King\'s Gambit Declined':'le gambit du roi refusé','Bishop\'s Opening':'le début du fou','Center Game':'la partie du centre','Four Knights Game':'la partie des quatre cavaliers','Three Knights Opening':'la partie des trois cavaliers','Two Knights Defense':'la défense des deux cavaliers','Ponziani Opening':'l’ouverture Ponziani','King\'s Pawn Game':'le début du pion roi','King\'s Knight Opening':'le début du cavalier roi','Queen\'s Pawn Game':'le début du pion dame','Queen\'s Gambit':'le gambit dame','Queen\'s Gambit Accepted':'le gambit dame accepté','Queen\'s Gambit Declined':'le gambit dame refusé','Slav Defense':'la défense slave','Semi-Slav Defense':'la défense semi-slave','London System':'le système de Londres','Dutch Defense':'la défense hollandaise','Indian Defense':'la défense indienne','King\'s Indian Defense':'la défense est-indienne','Queen\'s Indian Defense':'la défense ouest-indienne','Nimzo-Indian Defense':'la défense nimzo-indienne','Bogo-Indian Defense':'la défense bogo-indienne','Grünfeld Defense':'la défense Grünfeld','Benoni Defense':'la défense Benoni','Benko Gambit':'le gambit Benko','Budapest Defense':'le gambit de Budapest','Englund Gambit':'le gambit Englund','Catalan Opening':'l’ouverture catalane','Trompowsky Attack':'l’attaque Trompowsky','Torre Attack':'l’attaque Torre','Blackmar-Diemer Gambit':'le gambit Blackmar-Diemer','English Opening':'l’ouverture anglaise','Zukertort Opening':'l’ouverture Zukertort','Réti Opening':'l’ouverture Réti','Bird Opening':'l’ouverture Bird','King\'s Indian Attack':'l’attaque est-indienne','Nimzowitsch Defense':'la défense Nimzowitsch','Nimzo-Larsen Attack':'l’attaque Nimzo-Larsen','Owen Defense':'la défense Owen','Van\'t Kruijs Opening':'l’ouverture Van\'t Kruijs','Rat Defense':'la défense du rat','Horwitz Defense':'la défense Horwitz','Elephant Gambit':'le gambit éléphant','Latvian Gambit':'le gambit letton','Danish Gambit':'le gambit danois','Old Indian Defense':'la vieille indienne'}
export const ouv=n=>{if(EN)return n.split(':')[0].trim();if(/London System/.test(n))return'le système de Londres';const f=n.split(':')[0].trim();return OUV[f]||f}
