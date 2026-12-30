import{Chess}from'chess.js'
import{h,badge}from'./ui.js'
const NS='http://www.w3.org/2000/svg',F='abcdefgh'
export const bd={flip:false}
const squares=(b,flip)=>{for(let i=0;i<64;i++){const f=i%8,r=i>>3,sq=F[flip?7-f:f]+(flip?r+1:8-r);b.append(h('div.sq'+((f+r)%2?'.dk':''),{'data-sq':sq},f===0&&h('u.r',{},sq[1]),r===7&&h('u.f',{},sq[0])))}}
/* Échiquier vide, sans coordonnées */
export function blank(flip,fen){const b=h('div.board.czbd',{role:'group','aria-label':'Échiquier sans coordonnées'});squares(b,flip);b.querySelectorAll('u').forEach(u=>u.remove());if(fen){const l=b.appendChild(h('div.pcs',{'aria-hidden':'true'}));for(const[s,p]of parse(fen)){const[x,y]=xy(s,flip);l.append(h('div.pc.'+p,{style:`transform:translate(${x*100}%,${y*100}%)`}))}}return b}
export function xy(sq,fl=bd.flip){const x=F.indexOf(sq[0]),y=8-+sq[1];return fl?[7-x,7-y]:[x,y]}
const parse=fen=>{const o=new Map;let r=8,f=0;for(const c of fen.split(' ')[0]){if(c==='/'){r--;f=0}else if(c>'0'&&c<'9')f+=+c;else o.set(F[f++]+r,(c<'a'?'w':'b')+c.toLowerCase())}return o}
export function mini(fen,flip,uci,k){const b=h('div.board.mini',{'aria-hidden':'true'});squares(b,flip);const l=b.appendChild(h('div.pcs'))
  for(const[s,p]of parse(fen)){const[x,y]=xy(s,flip);l.append(h('div.pc.'+p,{style:`transform:translate(${x*100}%,${y*100}%)`}))}
  if(uci){for(const q of[uci.slice(0,2),uci.slice(2,4)]){const s=b.querySelector(`[data-sq=${q}]`);s.classList.add('hl');s.style.setProperty('--h',`var(--${k})`)}pin(l,uci.slice(2,4),k,flip)}return b}
function pin(l,sq,k,flip){const b=badge(k),[x,y]=xy(sq,flip);b.classList.add('on-b');b.style.left=Math.min(x*12.5+8.6,94)+'%';b.style.top=Math.max(y*12.5-2.6,-1)+'%';l.append(b)}
export function buildBoard(){
  const el=h('div.board.live',{role:'group','aria-label':'Échiquier'});squares(el,bd.flip)
  bd.el=el;bd.layer=el.appendChild(h('div.pcs'));bd.svg=document.createElementNS(NS,'svg');bd.svg.setAttribute('viewBox','0 0 8 8');bd.svg.setAttribute('class','arr');el.append(bd.svg)
  bd.map=new Map;bd.sel=null;bd.onmove=null;bd.promo=null;bd.pick=null;bd.can=()=>false
  let drag=null
  const at=e=>{const r=el.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);return x<0||y<0||x>7||y>7?null:bd.flip?F[7-x]+(y+1):F[x]+(8-y)}
  const drop=()=>{if(drag){drag.o.el.classList.remove('drag');put(drag.o,drag.sq);drag=null}}
  el.addEventListener('pointerdown',e=>{if(e.button)return;const sq=at(e);if(!sq)return
    if(bd.ontap){e.preventDefault();return bd.ontap(sq)}
    if(bd.sel&&bd.sel!==sq&&attempt(bd.sel,sq))return
    const o=bd.map.get(sq);if(o&&o.p[0]===bd.fen.split(' ')[1]&&bd.can(o.p[0])){e.preventDefault();const was=bd.sel===sq;select(sq);drag={sq,o,was};el.setPointerCapture(e.pointerId)}else select(null)})
  el.addEventListener('pointermove',e=>{if(!drag)return;const r=el.getBoundingClientRect(),s=r.width/8;drag.o.el.classList.add('drag');drag.o.el.style.transform=`translate(${e.clientX-r.left-s/2}px,${e.clientY-r.top-s/2}px)`;drag.moved=true})
  el.addEventListener('pointerup',e=>{if(!drag)return;const d=drag,sq=at(e);drop();if(sq&&sq!==d.sq){if(!attempt(d.sq,sq))select(null)}else if(d.was&&!d.moved)select(null)})
  el.addEventListener('pointercancel',drop);el.addEventListener('touchend',e=>e.cancelable&&e.preventDefault(),{passive:false}) // pas de zoom au double appui
  return el}
const legal=sq=>{try{return new Chess(bd.fen).moves({square:sq,verbose:true})}catch{return[]}}
function select(sq){bd.sel=sq;bd.el.querySelectorAll('.sel,.dot-m').forEach(s=>s.classList.remove('sel','dot-m','cap'));if(!sq)return
  bd.el.querySelector(`[data-sq=${sq}]`).classList.add('sel');for(const m of legal(sq)){const c=bd.el.querySelector(`[data-sq=${m.to}]`).classList;c.add('dot-m');if(m.captured)c.add('cap')}}
function attempt(a,b){const ms=legal(a).filter(m=>m.to===b);if(!ms.length)return false;select(null);if(ms.length>1&&bd.pick&&!bd.promo){bd.pick(ms,m=>bd.onmove?.({san:m.san,uci:m.from+m.to+m.promotion,fen:m.after,color:m.color}));return true}const m=ms.find(m=>m.promotion===(bd.promo?.(a+b)||'q'))||ms[0];bd.onmove?.({san:m.san,uci:m.from+m.to+(m.promotion||''),fen:m.after,color:m.color});return true}
function put(o,s){const[x,y]=xy(s);o.el.style.transform=`translate(${x*100}%,${y*100}%)`}
export function place(fen){bd.fen=fen;select(null);const next=parse(fen),old=bd.map,map=new Map,need=[];for(const[s,p]of next){const o=old.get(s);if(o&&o.p===p){map.set(s,o);old.delete(s);put(o,s)}else need.push([s,p])}
  for(const[s,p]of need){let o;for(const[k,v]of old)if(v.p===p){o=v;old.delete(k);break}
    if(!o){o={p,el:h('div.pc.'+p)};bd.layer.append(o.el)}put(o,s);map.set(s,o)}
  for(const v of old.values())v.el.remove();bd.map=map}
export function clearMarks(){bd.el.querySelectorAll('.sq').forEach(s=>{s.classList.remove('hl');s.style.removeProperty('--h')});bd.layer.querySelectorAll('.bd').forEach(e=>e.remove());bd.svg.replaceChildren()}
export function mark(uci,col,k){for(const q of[uci.slice(0,2),uci.slice(2,4)]){const s=bd.el.querySelector(`[data-sq=${q}]`);s.classList.add('hl');s.style.setProperty('--h',col)}if(k)pin(bd.layer,uci.slice(2,4),k,bd.flip)}
export function arrow(u,cls){const[a,b]=xy(u.slice(0,2)),[c,d]=xy(u.slice(2,4)),x1=a+.5,y1=b+.5,x2=c+.5,y2=d+.5,L=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/L,uy=(y2-y1)/L,p=(t,w)=>`${x1+ux*t-uy*w},${y1+uy*t+ux*w}`
  const e=document.createElementNS(NS,'polygon');e.setAttribute('points',[p(.3,.09),p(L-.38,.09),p(L-.38,.24),p(L,0),p(L-.38,-.24),p(L-.38,-.09),p(.3,-.09)].join(' '));if(cls)e.setAttribute('class',cls);bd.svg.replaceChildren(e)}
export function addArrow(u,cls){const k=[...bd.svg.children];arrow(u,cls);bd.svg.prepend(...k)}
export function ghosts(L){bd.layer.querySelectorAll('.ghost').forEach(e=>e.remove());for(const[sq,p]of L){const[x,y]=xy(sq);bd.layer.prepend(h('div.pc.ghost.'+p,{style:`transform:translate(${x*100}%,${y*100}%)`}))}}
