import{h,num}from'./ui.js'
/* Régularité : jours joués d'affilée et parties par jour. Le décompte ne garde que la date et le résultat de chaque partie. */
export const WEEKS=26
const pad=n=>String(n).padStart(2,'0'),key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
const back=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()-n)
export const since6=()=>+back(new Date,WEEKS*7)
/* Lit seulement les en-têtes d'un PGN : {heure de début: v|d|l} */
export function heads(pgn,name){const o={},me=name.trim().toLowerCase()
  for(const b of pgn.split(/(?=\[Event ")/)){const H={};for(const m of b.matchAll(/^\[(\w+) "([^"\n]*)"\]/gm))H[m[1]]=m[2]
    const w=H.White?.toLowerCase()===me,d=(H.UTCDate||'').split('.').map(Number),t=(H.UTCTime||'').split(':').map(Number);if(!w&&H.Black?.toLowerCase()!==me||d.length<3||t.length<3||[...d,...t].some(isNaN))continue
    const r=H.Result==='1/2-1/2'?'d':H.Result==='1-0'?(w?'v':'l'):H.Result==='0-1'?(w?'l':'v'):null;if(r)o[Date.UTC(d[0],d[1]-1,d[2],...t)]=r}
  return o}
/* own = [[heure, résultat]…] des parties importées ; hist = décompte récupéré sur Lichess et chess.com */
export function tallyDays(own,hist){const D=new Map,add=(t,r)=>{const k=key(new Date(+t)),x=D.get(k)||{n:0,v:0,d:0,l:0};x.n++;if(r)x[r]++;D.set(k,x)},seen=new Set
  for(const[t,r]of own)if(t){seen.add(t);add(t,r)}
  for(const t in hist?.g||{})if(!seen.has(+t))add(t,hist.g[t])
  return D}
export function streaks(D,now=new Date){const at=n=>D.get(key(back(now,n)))?.n||0;let cur=0,i=at(0)?0:1;while(at(i)){cur++;i++}
  let best=0,run=0,prev=null;for(const k of[...D.keys()].sort()){const[y,m,d]=k.split('-').map(Number),u=Date.UTC(y,m-1,d);run=prev!=null&&u-prev===864e5?run+1:1;prev=u;best=Math.max(best,run)}
  let week=0;for(let j=0;j<7;j++)week+=at(j);let n=0;for(const x of D.values())n+=x.n
  return{cur,best,today:at(0),week,per:D.size?n/D.size:0,n}}
const games=n=>n?`${n} partie${n>1?'s':''}`:'aucune partie',days=n=>n>1?`${n} jours`:`${n} jour`
/* Le calendrier : une colonne par semaine, le nombre de parties écrit dans chaque jour */
function calendar(D,from){const grid=h('div.cal'),say=h('p.cal-say',{role:'status'}),now=new Date,dow=(now.getDay()+6)%7;let W=0
  const tell=(d,el)=>{const x=D.get(key(d)),t=d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});grid.querySelector('.on')?.classList.remove('on');el?.classList.add('on')
    const parts=x?[x.v&&`${x.v} gagnée${x.v>1?'s':''}`,x.d&&(x.d>1?`${x.d} nulles`:`${x.d} nulle`),x.l&&`${x.l} perdue${x.l>1?'s':''}`].filter(Boolean).join(', '):''
    say.replaceChildren(h('b',{},t[0].toUpperCase()+t.slice(1)),' ',+d<from&&!x?'pas encore compté':games(x?.n||0)+(parts?` (${parts})`:''))}
  const paint=w=>{W=w;const n=Math.max(8,Math.min(WEEKS,Math.floor((w-22)/31))),kids=[h('span')];let today
    for(let c=0;c<n;c++){const m=back(now,dow+7*(n-1-c)),p=back(m,7);kids.push(h('span.m',{},c===0&&m.getDate()<=14||c&&m.getMonth()!==p.getMonth()?m.toLocaleDateString('fr-FR',{month:'short'}):''))}
    for(let r=0;r<7;r++){kids.push(h('span.j',{},back(now,dow-r).toLocaleDateString('fr-FR',{weekday:'narrow'}).toUpperCase()))
      for(let c=0;c<n;c++){const d=back(now,dow-r+7*(n-1-c));if(d>now){kids.push(h('span'));continue}
        const x=D.get(key(d)),k=x?.n||0,el=h('button.c'+(k?'.c'+(k>=6?4:k>=4?3:k>=2?2:1):+d<from?'.nc':''),{tabindex:'-1','aria-hidden':'true',onclick:()=>tell(d,el),onpointerenter:e=>e.pointerType==='mouse'&&tell(d,el)},k?String(k):'');if(!r&&!dow||r===dow&&c===n-1)if(c===n-1)today=[d,el];kids.push(el)}}
    grid.style.setProperty('--n',n);grid.replaceChildren(...kids);tell(...today)}
  new ResizeObserver(e=>{const w=Math.floor(e[0].contentRect.width);if(w>100&&w!==W)paint(w)}).observe(grid)
  return h('div.well.calw',{},grid,say)}
export function daysBox(box,own,hist,opt){const D=tallyDays(own,hist);if(!D.size)return null
  const s=streaks(D),first=Math.min(...own.map(x=>x[0]).filter(Boolean)),from=hist?hist.from:+back(new Date(first),0),t=(l,v)=>h('div',{},h('span.dim',{},l),h('b',{},v))
  return box('sablier','Ta régularité','.lvl',h('div.lv',{},h('div.lvn',{},h('b.big-n.xl',{},days(s.cur)),
      h('span.dim',{},!s.cur?'Pas de série en cours. Une partie suffit pour en lancer une.':s.today?'d’affilée, aujourd’hui compris.':'d’affilée jusqu’à hier. Joue aujourd’hui pour continuer.'),
      h('div.comp.c2',{},t('Aujourd’hui',s.today?games(s.today):'0'),t('Sur 7 jours',s.week?games(s.week):'0'),t('Par jour joué',num(s.per)),t('Meilleure série',days(s.best))),
      h('p.dim.small.cal-note',{},opt.busy?'Je compte tes parties des 6 derniers mois…':hist?'Toutes tes parties des 6 derniers mois, tous sites et cadences confondus.':[`Compté sur tes ${own.length} parties importées. `,opt.count&&h('button.link',{onclick:opt.count},'Compter toutes mes parties')])),
    calendar(D,from)))}
