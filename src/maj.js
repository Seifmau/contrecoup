import{h}from'./ui.js'
/* Version en ligne : la page se renouvelle à chaque ouverture (voir sw.txt). Ici, le cas d'une app restée ouverte pendant qu'une nouvelle version sort. */
const VER=document.querySelector('meta[name=version]')?.content,SW=VER&&navigator.serviceWorker,mem={get:()=>{try{return JSON.parse(sessionStorage.getItem('maj'))}catch{return null}},set:x=>{try{sessionStorage.setItem('maj',JSON.stringify(x))}catch{}}}
let next=null,at=Date.now(),calm=()=>false,where=()=>null
/* Demande s'il y a du nouveau, au plus une fois par minute */
export function check(){if(!SW||Date.now()-at<6e4)return;at=Date.now();SW.getRegistration().then(r=>r?.update()).catch(()=>{})}
/* Recharge toute seule quand rien n'est en cours ; sinon, propose de le faire */
export function apply(){if(!next)return;const m=mem.get()
  if(calm()&&m?.v!==next){mem.set({v:next,r:where(),y:scrollY});return location.reload()}
  if(!document.getElementById('maj'))document.body.append(h('div#maj',{role:'status'},h('span',{},'Nouvelle version prête'),h('button.main',{onclick:()=>{mem.set({v:next,r:where(),y:scrollY});location.reload()}},'Actualiser'),h('button.x',{'aria-label':'Plus tard',title:'Plus tard',onclick:e=>e.target.closest('#maj').remove()},'×')))}
/* Après une mise à jour, l'app rouvre la page où elle était : renvoie {r, y} une seule fois */
export const back=()=>{const m=mem.get();if(!m?.r)return null;mem.set({v:m.v});return m}
export function watch(o){calm=o.calm;where=o.where;if(!SW)return
  SW.addEventListener('message',e=>{const v=e.data?.maj;if(typeof v==='string'&&v!==VER){next=v;apply()}})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){check();apply()}})
  addEventListener('online',check)}
