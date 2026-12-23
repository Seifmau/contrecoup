import{h}from'./ui.js'
/* Mona, la coach : une planche de 3 images (repos, parle, yeux fermés) × 6 humeurs */
const MOODS=['calm','smile','sly','wow','worry','shock'],still=matchMedia('(prefers-reduced-motion:reduce)').matches
let T=[]
export function face(mood='calm',k,cls=''){const e=h('div.face'+cls,{role:'img','aria-label':'Mona, ta coach',style:`--m:${Math.max(0,MOODS.indexOf(mood))}${k?`;--fk:var(--${k})`:''}`},h('i'))
  if(!still){T=T.filter(t=>t.e.isConnected||(clearInterval(t.i),false));let n=0;const f=()=>{n++;const talk=n<11,blink=!talk&&n%26===0;e.style.setProperty('--f',talk?n%2:blink?2:0)};T.push({e,i:setInterval(f,130)});f()}
  return e}
export const setMood=(e,mood)=>e?.style.setProperty('--m',Math.max(0,MOODS.indexOf(mood)))
