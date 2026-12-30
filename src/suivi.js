import{h,num,day}from'./ui.js'
import{syncNote}from'./sync.js'
import{per,range,perBar,box,go,render,zoom,bkNote}from'./app.js'
import{dayT,trainBox,buckets}from'./days.js'
import{lineChart}from'./charts.js'
import{face}from'./coach.js'
import{PZ,pzDays,themeStats}from'./puzzles.js'
import{CZ,czDays,czNow,czMap}from'./cases.js'
import{repState}from'./rep.js'
import{coDays}from'./cours.js'
/* Suivi de l'entraînement : puzzles, cases et ouvertures, dans le temps. Les parties en ligne n'y entrent jamais. */
const D0=(t,k=0)=>{const d=new Date(t);return+new Date(d.getFullYear(),d.getMonth(),d.getDate()+k)},cnt=(n,w)=>`${n} ${w}${n>1?'s':''}`,sum=(L,i)=>L.reduce((t,x)=>t+x[1][i],0)
const man=n=>n>1?`${n} manches`:`${n} manche`,sg=v=>(v>0?'+':v<0?'−':'')+Math.abs(v)
const stat=(l,v,d)=>h('div',{},h('span.dim',{},l),h('b',{},v,d!=null&&d!==0&&h('small.evo'+(d>0?'.up':'.dn'),{},sg(d))))
let side=null
/* Un vrai axe de temps : un point par jour, par semaine ou par mois, jours sans entraînement compris.
   D = [[jour, valeur du soir, exercices]…] ; avant le premier exercice de la période, on garde la dernière valeur connue. */
function timeline(D,R,what){const L=D.filter(x=>x[0]>=R[0]&&x[0]<R[1]);if(!L.length)return null
  const prev=D.filter(x=>x[0]<R[0]).at(-1),end=D0(Math.min(Date.now(),R[1]-36e5)),B=buckets(prev?R[0]:L[0][0],end);let v=prev?.[1],i=0
  return B.map((b,q)=>{let k=0;while(i<L.length&&L[i][0]<b.e){v=L[i][1];k+=L[i][2];i++}return{v,l:{t:`${b.t}, ${what(k)}`,d:day(q===B.length-1?end:b.s),id:B.u==='d'?null:[b.s,b.e]}}})}
/* Où tu en étais : la valeur il y a une semaine, un mois, six mois, un an */
function past(D,now){const L=[[7,'Il y a 1 semaine'],[30,'Il y a 1 mois'],[182,'Il y a 6 mois'],[365,'Il y a 1 an'],...(y=>y>1?[[365*y,`Il y a ${y} ans`]]:[])(Math.floor((Date.now()-D[0][0])/(365*864e5)))].map(([k,l])=>[l,D.filter(x=>x[0]<=D0(Date.now(),-k)).at(-1)?.[1]]).filter(x=>x[1]!=null);return L.length?h('div.comp.evoc',{},L.map(([l,v])=>h('div',{},h('span.dim',{},l),h('b',{},String(v),now!==v&&h('small.evo'+(now>v?'.up':'.dn'),{},`${sg(now-v)} depuis`))))):null}
const chart=(name,c,labels,v)=>lineChart({height:260,labels,fmt:x=>String(Math.round(x)),lines:[{name,v,c}],onpick:x=>x&&zoom(...x)})
const none=(t,l,v)=>h('div.jx1',{},h('p.dim',{},t),h('button.main',{onclick:()=>go(v)},l))

function puzzles(R,all){const d=PZ.d,D=pzDays().map(([k,x])=>[dayT(k),x]);if(!D.length)return box('cavalier','Puzzles','.lvl',none('Trouve le meilleur coup. Ton Elo monte ou descend à chaque puzzle, et sa courbe s’affichera ici.','Commencer','puzzles'))
  const L=D.filter(x=>x[0]>=R[0]&&x[0]<R[1]);if(!L.length)return box('cavalier','Puzzles','.lvl',h('p.dim',{},'Aucun puzzle sur cette période.'))
  const V=D.map(([t,x])=>[t,x[0],x[1]]),now=L.at(-1)[1][0],n=sum(L,1),ok=sum(L,2),ai=sum(L,3),base=V.filter(x=>x[0]<R[0]).at(-1)?.[1]??(d.a||null),df=base==null?null:now-base
  const T=timeline(V,R,k=>k?cnt(k,'puzzle'):'aucun puzzle'),H=T.length<4?d.h.filter(a=>a[3]>=R[0]&&a[3]<R[1]).slice(-300):null
  return box('cavalier','Puzzles','.lvl',h('div.lv',{},h('div.lvn',{},h('b.big-n.xl',{},String(now)),
      h('span.dim',{},d.n<10?`Elo provisoire, encore ${cnt(10-d.n,'puzzle')} avant qu’il se stabilise.`:df==null||base===d.a&&d.n<20?'Ton Elo aux puzzles':[h('b.evo'+(df>0?'.up':df<0?'.dn':''),{},df?`${sg(df)} points`:'Stable'),all||base===d.a?' depuis tes débuts':' sur la période']),
      h('div.comp.c2',{},stat('Record',String(all?d.b:Math.min(d.b,Math.max(...L.map(x=>x[1][4]))))),stat('Réussite',n>ai?Math.round(ok/(n-ai)*100)+' %':'–'),stat('Puzzles faits',num(n,0)),stat('Plus dur réussi',String(Math.max(...L.map(x=>x[1][5]))||'–')))),
    H?H.length>1?chart('Ton Elo','var(--s1)',H.map(a=>({t:`${day(a[3])}, puzzle à ${a[4]}`,d:day(a[3]),id:null})),H.map(a=>a[1])):h('p.dim.well',{},'La courbe apparaît à partir de deux puzzles.'):chart('Ton Elo','var(--s1)',T.map(x=>x.l),T.map(x=>x.v))),
    all&&past(V,now))}

function themes(R){const S=themeStats(...R),row=([l,p,n])=>h('tr',{},h('th',{scope:'row'},l),h('td.bar',{},h('span',{style:`width:${Math.max(2,p)}%;background:var(${p<50?'--s1':'--s2'})`})),h('td.n',{},Math.round(p)+' %'),h('td.n.dim',{},`sur ${n}`)),tb=L=>h('table.bars.thm',{},L.map(row))
  return box('fou','Réussite par thème','.six',S===null?h('p.dim',{},'Je prépare les thèmes…'):S===false?h('p.dim',{},'Les thèmes n’ont pas pu se charger. Vérifie ta connexion, puis recharge la page.'):S.length<2?h('p.dim',{},'Un thème s’affiche ici dès que tu as fait 5 puzzles dessus : fourchette, clouage, mat en 2…')
    :S.length<9?tb(S):[h('h3',{},'À travailler'),tb(S.slice(0,4)),h('h3',{},'Tes points forts'),tb(S.slice(-4).reverse())],
    S?.length>1&&h('p.dim.small',{},'Les puzzles suivent ton niveau : autour de 50 % de réussite, c’est normal.'))}

function cases(R,all,modes){if(!modes.length)return box('tour','Cases','.lvl',none('Trouve la case annoncée le plus vite possible. Ton indice de vitesse et précision s’affichera ici.','Commencer','cases'))
  const s=side,D=czDays(s).map(([k,x])=>[dayT(k),x]),L=D.filter(x=>x[0]>=R[0]&&x[0]<R[1]),seg=modes.length>1&&h('div.seg',{role:'group','aria-label':'Ton côté'},[['m','Mélangé'],['w','Blancs'],['b','Noirs']].filter(x=>modes.includes(x[0])).map(([v,l])=>h('button',{'aria-pressed':String(s===v),onclick:()=>{side=v;render()}},l)))
  if(!L.length)return box('tour','Cases','.lvl',seg,h('p.dim',{},'Aucune manche sur cette période.'))
  const V=D.map(([t,x])=>[t,x[0],x[1]]),now=all?czNow(s)??L.at(-1)[1][0]:L.at(-1)[1][0],n=sum(L,1),tot=sum(D,1),own=CZ.d.r.filter(a=>a.s===s),base=V.filter(x=>x[0]<R[0]).at(-1)?.[1]??(tot<10?null:own.length===tot?own[4].i:D[0][1][0]),pc=base?Math.round((now/base-1)*100):null
  const T=timeline(V,R,k=>k?man(k):'aucune manche'),H=T.length<4?own.filter(a=>a.t>=R[0]&&a.t<R[1]).slice(-300):null
  return box('tour','Cases','.lvl',seg,h('div.lv',{},h('div.lvn',{},h('b.big-n.xl',{},String(now)),
      h('span.dim',{},pc==null?'Indice de vitesse et précision':[h('b.evo'+(pc>0?'.up':pc<0?'.dn':''),{},pc?`${sg(pc)} %`:'Stable'),all||V[0][0]>=R[0]?' depuis tes débuts':' sur la période']),
      h('div.comp.c2',{},stat('Record',String(Math.round(Math.max(...L.map(x=>x[1][4]))))),stat('Temps moyen',num(sum(L,2)/n/1000,2)+' s'),stat('Précision',Math.round(sum(L,3)/n)+' %'),stat('Manches',num(n,0)))),
    H?H.length>1?chart('Ton indice','var(--s2)',H.map(a=>({t:day(a.t),d:day(a.t),id:null})),H.map(a=>a.i)):h('p.dim.well',{},'La courbe apparaît à partir de deux manches.'):chart('Ton indice','var(--s2)',T.map(x=>x.l),T.map(x=>x.v))),
    all&&past(V,now))}

/* L'échiquier de tes temps : plus la case est orange, plus tu la cherches */
function board(R){const o=czMap(side,...R),K=Object.keys(o),ms=q=>o[q][1]/o[q][0],T=K.map(ms).sort((a,b)=>a-b),lo=T[Math.floor(T.length*.05)],hi=Math.max(T[Math.floor(T.length*.95)],lo*1.5),F='abcdefgh'
  if(K.length<20)return box('pion','Temps par case','.six',h('p.dim',{},'L’échiquier de tes temps s’affiche après quelques manches de cases.'))
  const slow=[...K].sort((a,b)=>ms(b)-ms(a)).slice(0,5)
  return box('pion','Temps par case','.six',h('div.hm',{role:'img','aria-label':`Tes cases les plus lentes : ${slow.join(', ')}`},[8,7,6,5,4,3,2,1].map(r=>[h('span',{},String(r)),[...F].map(f=>{const q=f+r,x=o[q],p=x&&hi>lo?Math.max(0,Math.min(1,(ms(q)-lo)/(hi-lo))):0;return h('i'+(x?'':'.no'),{title:x?`${q} : ${num(ms(q)/1000,1)} s`:`${q} : pas encore tombée`,style:x&&`background:color-mix(in srgb,var(--s1) ${Math.round(6+p*62)}%,var(--up))`},x?num(ms(q)/1000,1):'')})]),h('span'),[...F].map(f=>h('span',{},f))),
    h('p.dim',{},'En secondes. Plus une case est orange, plus tu mets de temps. Les plus lentes : ',h('b.ink',{},slow.join(', ')),'.'))}

function openings(){const r=repState();if(!r)return null
  return box('dame','Ouvertures apprises','.lvl',r.got?[h('div.lead2',{},h('b.big-n',{},String(r.got)),h('span.dim',{},`coup${r.got>1?'s':''} appris sur ${r.all}${r.firm?`, dont ${r.firm} bien ancré${r.firm>1?'s':''}`:''}`)),
      h('div.membar',{'aria-hidden':'true'},h('span.firm',{style:`width:${r.firm/r.all*100}%`}),h('span.got',{style:`width:${(r.got-r.firm)/r.all*100}%`})),h('div.row',{},h('button',{onclick:()=>go('openings')},r.due?`Réviser ${cnt(r.due,'coup')}`:'Voir mon parcours'))]
    :none('Apprends la londonienne et tes défenses avec les noirs, coup par coup.','Commencer','openings'))}

export function suiviView(){const R=range(per),all=per.k==='all',modes=['m','w','b'].map(s=>[s,czDays(s).reduce((t,x)=>t+x[1][1],0)]).filter(x=>x[1]);if(!modes.some(x=>x[0]===side))side=[...modes].sort((a,b)=>b[1]-a[1])[0]?.[0]||'m'
  // un jour → combien de puzzles et de manches, tous côtés confondus
  const D=new Map,add=(k,p,c,l=0)=>{const x=D.get(k)||{n:0,p:0,c:0,l:0};x.n+=p+c+l;x.p+=p;x.c+=c;x.l+=l;D.set(k,x)};for(const[k,x]of pzDays())add(k,x[1],0);for(const[s]of modes)for(const[k,x]of czDays(s))add(k,0,x[1])
  for(const[k,n]of coDays())add(k,0,0,n)
  const from=D0(Date.now(),-6);let p=0,c=0,l=0;for(const[k,x]of D)if(dayT(k)>=from){p+=x.p;c+=x.c;l+=x.l}
  const did=[p&&cnt(p,'puzzle'),c&&(c>1?`${c} manches de cases`:'1 manche de cases'),l&&(l>1?`${l} exercices de cours`:'1 exercice de cours')].filter(Boolean),ms=modes.map(x=>x[0])
  return h('main',{},D.size>0&&(syncNote()||bkNote()),D.size>0&&perBar(Math.min(...[...D.keys()].map(dayT)),null),h('section.dash',{},
    h('div.panel.word',{},face(did.length?'smile':'calm'),h('div.wt',{},h('span.dim',{},'Tes 7 derniers jours d’entraînement'),h('b',{},did.length?(did.length>1?did.slice(0,-1).join(', ')+' et '+did.at(-1):did[0]):'Rien pour l’instant. Un puzzle pour commencer ?')),h('div.row',{},h('button.main',{onclick:()=>go('puzzles')},'Faire un puzzle'),h('button',{onclick:()=>go('cases')},'Jouer aux cases'))),
    puzzles(R,all),cases(R,all,ms),PZ.d.n>0&&themes(R),ms.length>0&&board(R),D.size>0&&trainBox(box,D),openings()))}
