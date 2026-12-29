export const K={ // ordre = ordre d'affichage
 brilliant:['!!','Brillant','un coup brillant'],great:['!','Très fort','un très fort coup'],best:['★','Meilleur','le meilleur coup'],
 excellent:['✓','Excellent','un excellent coup'],good:['+','Bon','un bon coup'],book:['≡','Théorie','un coup de théorie'],forced:['→','Forcé','le seul coup légal'],
 inaccuracy:['?!','Imprécision','une imprécision'],mistake:['?','Erreur','une erreur'],miss:['✕','Occasion ratée','une occasion ratée'],blunder:['??','Gaffe','une gaffe']}
export const $=(s,r=document)=>r.querySelector(s)
export function h(tag,at,...kids){const[t0,...cl]=tag.split('.'),[t,id]=t0.split('#'),e=document.createElement(t||'div');if(id)e.id=id;if(cl.length)e.className=cl.join(' ')
  for(const k in at||{}){const v=at[k];if(v==null||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='style')e.style.cssText=v;else if(k in e&&typeof v!=='string')e[k]=v;else e.setAttribute(k,v===true?'':v)}
  e.append(...kids.flat(9).filter(x=>x!=null&&x!==false));return e}
export{fr}from'./i18n.js'
export const num=(x,d=1)=>x.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d})
export const evalTxt=e=>e.mate!=null?(e.mate>0?'':'-')+'M'+Math.abs(e.mate):(e.cp>0?'+':e.cp<0?'−':'')+num(Math.abs(e.cp)/100)
export const badge=k=>h('i.bd.k-'+k,{title:K[k][1],'aria-label':K[k][1]},K[k][0])
// les dates déjà écrites sont gardées : avec des milliers de parties, c'est ce qui prenait le plus de temps
const DAYS=new Map
export const day=t=>{if(!t)return'Sans date';const d=new Date(t),k=d.getFullYear()*1e4+d.getMonth()*100+d.getDate();let s=DAYS.get(k);if(!s){s=d.toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:d.getFullYear()===new Date().getFullYear()?undefined:'numeric'});DAYS.set(k,s)}return s}
let toastT
export function toast(m,bad){let t=$('#toast');t.textContent=m;t.className=bad?'on bad':'on';clearTimeout(toastT);toastT=setTimeout(()=>t.className='',bad?9000:4500)}
