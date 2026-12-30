import{h,num,day}from'./ui.js'
import{EN}from'./i18n.js'
import{speed}from'./core.js'
import{ending}from'./ending.js'
import{heads,buckets,dayKey}from'./days.js'
import{barChart}from'./charts.js'
/* Le temps passé à jouer. Une partie dure de son début à son dernier coup, réflexion de l'adversaire comprise.
   Les parties par correspondance s'étalent sur des jours : elles ne comptent pas. */
export const SP=['Bullet','Blitz','Rapide','Classique','Correspondance','Autre']
const MAX=12*3600,ok=s=>s>=0&&s<=MAX?Math.round(s):null
/* Une partie au format JSON de Lichess → [heure de début, résultat, secondes, cadence] */
export function liGame(j,me){const c=j?.players?.white?.user?.id===me?'white':j?.players?.black?.user?.id===me?'black':null;if(!c||!(j.createdAt>0))return null
  const r=j.winner?(j.winner===c?'v':'l'):['created','started','aborted','unknownFinish','noStart'].includes(j.status)?null:'d',k=j.clock
  return r&&[Math.floor(j.createdAt/1000)*1000,r,j.speed==='correspondence'||!k?null:ok((j.lastMoveAt-j.createdAt)/1000),SP.indexOf(k?speed({TimeControl:`${k.initial}+${k.increment}`}):'Correspondance')]}
/* Une partie de l'API de chess.com : l'heure de fin y est donnée à la seconde */
export function ccGame(g,me){const e=Object.entries(heads(g.pgn||'',me))[0];if(!e)return null
  const daily=g.time_class==='daily';return[+e[0],e[1],daily?null:ok(g.end_time-e[0]/1000),SP.indexOf(daily?'Correspondance':speed({TimeControl:g.time_control}))]}
/* Une partie importée d'un fichier : on lit les pendules après le dernier coup de chacun */
const memo=new WeakMap
export function gameSecs(g){if(memo.has(g.moves))return memo.get(g.moves);const m=/^(\d+)(?:\+(\d+))?$/.exec(g.h.TimeControl||'');let s=null
  if(m){const b=+m[1],i=+m[2]||0,U={w:[b,0],b:[b,0]};for(const x of g.moves)if(x.clk!=null&&U[x.color]){U[x.color][0]=x.clk;U[x.color][1]++}
    if(U.w[1]+U.b[1]){s=0;for(const c of['w','b'])s+=Math.max(0,b+i*Math.max(0,U[c][1]-1)-U[c][0]);if(ending(g)?.k==='temps')s+=U[g.h.Result==='1-0'?'b':'w'][0];s=ok(s)}}
  memo.set(g.moves,s);return s}
/* 47 min, 3 h 05, 128 h */
export const dur=s=>{const m=Math.round(s/60);if(s>0&&m<1)return'1 min';if(m<60)return`${m} min`;const H=Math.floor(m/60),r=String(m%60).padStart(2,'0');return H>=100?`${num(Math.round(m/60),0)} h`:EN?String.raw`${H} h ${r} min`:String.raw`${H} h ${r}`}

/* ---------- Réunir le décompte de deux appareils ----------
   Côté Lichess, un appareil connaît tout de lo (0 si tout est chargé) à li ; côté chess.com, du mois cm au moment cc. */
export function joinHist(a,b){if(!a||a.v!==2)return b;if(!b||b.v!==2)return a
  const o={v:2,who:a.who,g:{...a.g},s:{...a.s},from:0,li:0,lo:0,la:0,cc:0,cm:0,ca:0};for(const t in b.g)o.g[t]=o.g[t]>b.g[t]?o.g[t]:b.g[t];for(const t in b.s)if(!o.s[t]||String(b.s[t])>String(o.s[t]))o.s[t]=b.s[t]
  const[p,q]=a.li>=b.li?[a,b]:[b,a],low=x=>x.la?0:x.lo||x.li;o.li=p.li;o.lo=p.li&&q.li&&low(p)<=q.li?Math.min(low(p),low(q)):low(p);o.la=p.li&&!o.lo?1:0
  const[u,v]=a.cc>=b.cc?[a,b]:[b,a],mon=t=>{const d=new Date(t);return d.getUTCFullYear()*100+d.getUTCMonth()+1},lm=x=>x.ca?0:x.cm||999999;o.cc=u.cc;o.cm=u.cc&&v.cc&&lm(u)<=mon(v.cc)?Math.min(lm(u),lm(v)):lm(u);o.ca=u.cc&&!o.cm?1:0;if(!u.cc)o.cm=0
  o.from=Math.min(a.from,b.from);return o}
export function cleanHist(x){if(x?.v!==2||typeof x.who!=='string')return null;const n=v=>typeof v==='number'&&isFinite(v)&&v>=0?v:0,T=/^\d{9,14}$/,g={},s={}
  for(const t in x.g)if(T.test(t)&&['v','d','l'].includes(x.g[t]))g[t]=x.g[t];for(const t in x.s){const v=x.s[t];if(T.test(t)&&g[t]&&Array.isArray(v)&&v.length===3)s[t]=[v[0]==null?null:ok(n(v[0])),SP[v[1]]?v[1]:5,v[2]?1:0]}
  return{v:2,who:x.who.slice(0,90),g,s,from:n(x.from),li:n(x.li),lo:n(x.lo),la:x.la?1:0,cc:n(x.cc),cm:n(x.cm),ca:x.ca?1:0}}

/* ---------- L'encadré ----------
   E = [[heure, secondes ou null, cadence]…] ; R = période ; o = {k, busy, count, from, prev, own, split, nav, unit, setUnit, zoom} */
const D0=(t,k=0)=>{const d=new Date(t);return+new Date(d.getFullYear(),d.getMonth(),d.getDate()+k)},short=(t,o)=>new Date(t).toLocaleDateString('fr-FR',o)
/* La période qui correspond à une barre : le jour, la semaine ou le mois, compté depuis aujourd'hui */
const zoomTo=(u,s)=>{const n=new Date,d=new Date(s),days=Math.round((D0(s)-D0(n))/864e5);return u==='m'?{k:'month',o:(d.getFullYear()-n.getFullYear())*12+d.getMonth()-n.getMonth()}:u==='w'?{k:'week',o:Math.round((days+(n.getDay()+6)%7)/7)}:{k:'day',o:days}}
export function timeBox(box,E,R,o){if(!E.length)return null
  const inn=(a,b)=>K.filter(x=>x[0]>=a&&x[0]<b),sum=L=>L.reduce((t,x)=>t+x[1],0),pl=n=>`${num(n,0)} partie${n>1?'s':''}`,or0=x=>x?dur(x):'0 min'
  const K=E.filter(x=>x[1]!=null).sort((a,b)=>a[0]-b[0]),L=inn(...R),all=o.k==='all',lost=E.filter(x=>x[1]==null&&x[0]>=R[0]&&x[0]<R[1]).length,st=(l,v)=>h('div',{},h('span.dim',{},l),h('b',{},v))
  const more=o.busy?'Je compte toutes tes parties. Tu peux continuer à jouer.':o.own?[`Compté sur tes parties importées. `,o.count&&h('button.link',{onclick:o.count},'Compter toutes mes parties')]:null
  const note=h('p.dim.small.cal-note',{},more||'Du début à la fin de chaque partie, réflexion de l’adversaire comprise.',!more&&o.from>0&&` Compté depuis le ${day(o.from)}.`,lost>0&&(lost>1?` ${lost} parties par correspondance ou sans durée connue ne sont pas comptées.`:' 1 partie par correspondance ou sans durée connue n’est pas comptée.'))
  if(!L.length)return box('pendule','Temps de jeu','.lvl',K.length>0&&o.nav,h('p.dim',{},K.length?'Aucune partie sur cette période.':'Tes parties importées n’ont pas de pendule, leur durée est inconnue.'),(!K.length||o.busy)&&note)
  const T=sum(L),days=new Set(L.map(x=>dayKey(x[0]))).size,now=Date.now(),span=all?(D0(now)-D0(L[0][0]))/864e5+1:(R[1]-R[0])/864e5,one=span<1.1
  const S=all?[st('Aujourd’hui',or0(sum(inn(D0(now),1/0)))),st('Sur 7 jours',or0(sum(inn(D0(now,-6),1/0))))]:[st('Plus longue partie',dur(Math.max(...L.map(x=>x[1])))),o.prev&&(o.from<=o.prev[0]||inn(...o.prev).length>0)?st('Période d’avant',or0(sum(inn(...o.prev)))):st('Jours joués',String(days))]
  // une barre par heure sur une journée, sinon par jour, semaine ou mois, au choix tant que ça reste lisible
  const U=one?[]:[['d','jour',span<=120],['w','semaine',span>10&&span<=1100],['m','mois',span>62]].filter(x=>x[2]),u=U.some(x=>x[0]===o.unit)?o.unit:o.k==='year'?'m':span<=120?'d':span<=730?'w':'m',d0=D0(all?now:R[0]),fix=['week','month','year'].includes(o.k)
  const B=one?Array.from({length:24},(_,i)=>{const d=new Date(d0),s=+new Date(d.getFullYear(),d.getMonth(),d.getDate(),i);return{s,e:s+36e5,t:EN?String.raw`${i}:00–${i+1}:00`:String.raw`${i} h – ${i+1} h`,d:EN?String.raw`${i}:00`:String.raw`${i} h`}}):buckets(all||!fix&&K[0][0]>=R[0]?L[0][0]:R[0],fix?R[1]-36e5:D0(Math.min(now,R[1]-36e5)),u)
  let i=0;const V=B.map(b=>{let s=0,n=0;while(i<L.length&&L[i][0]<b.e){s+=L[i][1];n++;i++}return[s,n]})
  const name=(b,i)=>b.d||(u==='m'?short(b.s,{month:'short',...(!i&&o.k!=='year'||o.k!=='year'&&!new Date(b.s).getMonth()?{year:'numeric'}:{})}):o.k==='week'?short(b.s,{weekday:'short',day:'numeric'}):day(Math.max(b.s,all?0:R[0]))),full=b=>u==='w'&&!one&&!all?`${day(Math.max(b.s,R[0]))} – ${day(Math.min(b.e,R[1])-432e5)}`:u==='d'&&!one?short(b.s,{weekday:'long',day:'numeric',month:'long'}):b.t
  const C=SP.map((n,k)=>[n,L.filter(x=>x[2]===k)]).filter(x=>x[1].length).map(([n,l])=>[n,sum(l),l.length]).sort((a,b)=>b[1]-a[1])
  const chart=barChart({height:innerWidth<760?230:290,labels:B.map((b,i)=>({t:full(b),d:name(b,i),n:o.k==='week'?short(b.s,{weekday:'narrow'}):o.k==='year'&&u==='m'?short(b.s,{month:'narrow'}):null,id:one?null:[u,b.s]})),v:V.map(x=>x[0]),fmt:dur,sub:V.map(x=>x[1]?pl(x[1]):'aucune partie'),c:'var(--s1)',onpick:x=>x&&o.zoom(zoomTo(...x))})
  if(U.length>1)chart.prepend(h('div.tpu',{role:'group','aria-label':'Une barre par'},h('span.dim',{},'Une barre par'),h('div.seg',{},U.map(([k,l])=>h('button',{'aria-pressed':String(k===u),'data-z':k,onclick:()=>o.setUnit(k)},l)))))
  return box('pendule','Temps de jeu','.lvl',o.nav,h('div.lv.tpl',{},h('div.lvn',{},h('b.big-n.xl',{},dur(T)),h('span.dim',{},`passées à jouer, en ${pl(L.length)}`),
      h('div.comp.c2',{},S,one&&!all?st('Parties jouées',String(L.length)):st('Par jour joué',dur(T/days)),st('Partie moyenne',dur(T/L.length))),note),chart),
    o.split&&C.length>1&&h('table.bars.tps',{},C.map(([n,s,k])=>h('tr',{},h('th',{scope:'row'},o.split(n)),h('td.bar',{},h('span',{style:`width:${Math.max(1,s/C[0][1]*100)}%;background:var(--s1)`})),h('td.n',{},dur(s)),h('td.n.dim',{},pl(k))))))}
