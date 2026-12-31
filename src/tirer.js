import{h}from'./ui.js'
/* Tirer la page vers le bas depuis le haut, comme sur un téléphone : au pavé tactile ou à la molette, et au doigt quand l'app est sur l'écran d'accueil (dans un navigateur, ce geste recharge déjà la page). */
const FULL=420,TOUCH=110,app=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true
export function pullDown({can,run}){
  let el,p=0,live=false,busy=false,ended=0,idle,last=0,was=0,top=0,s=null
  const draw=(x,t)=>{el??=document.body.appendChild(h('div.tire',{'aria-live':'polite'},h('i'),h('span')));el.style.setProperty('--p',x);if(el.lastChild.textContent!==t)el.lastChild.textContent=t;el.classList.toggle('on',x>0)}
  const drop=()=>{clearTimeout(idle);live=false;s=null;p=0;if(el&&!busy)draw(0,el.lastChild.textContent)}
  const pull=x=>draw(Math.max(.04,Math.min(1,x)),x<1?'Tire pour récupérer tes parties':'Relâche pour récupérer tes parties')
  const fire=async()=>{drop();busy=true;draw(1,'Je cherche tes nouvelles parties…');el.classList.add('go');try{await Promise.all([run(),new Promise(r=>setTimeout(r,700))])}catch(e){console.warn(e)}busy=false;ended=Date.now();el.classList.remove('go');draw(0,el.lastChild.textContent)}
  const free=t=>!busy&&Date.now()-ended>2500&&!document.querySelector('dialog')&&can()&&!t.closest?.('input,select,textarea,.cg-wrap')
  /* une liste qui défile sous le curseur garde son défilement */
  const inner=t=>{for(let e=t;e&&e!==document.body;e=e.parentElement)if(e.scrollHeight>e.clientHeight+1&&/auto|scroll/.test(getComputedStyle(e).overflowY))return true}
  addEventListener('wheel',e=>{const k=e.deltaMode===1?32:e.deltaMode===2?400:1,d=-e.deltaY*k,now=e.timeStamp,gap=now-last,prev=was;last=now;was=Math.abs(d)
    if(scrollY>0){top=0;if(live)drop();return}top||=now
    if(e.ctrlKey||busy)return
    // l'élan qui suit un défilement ne compte pas : il faut un nouveau geste, commencé tout en haut
    if(!live){if(d<=0||Math.abs(e.deltaX)>d||!(gap>180||now-top>300&&d>prev*1.6+6)||!free(e.target)||inner(e.target))return;live=true;p=0}
    p+=d;if(p<=0)return drop();clearTimeout(idle);idle=setTimeout(drop,450);if(p>=FULL)fire();else pull(p/FULL)},{passive:true})
  addEventListener('touchstart',e=>{const t=e.touches[0];s=app()&&e.touches.length===1&&scrollY<=0&&free(e.target)&&!inner(e.target)?{x:t.clientX,y:t.clientY}:null;p=0},{passive:true})
  addEventListener('touchmove',e=>{if(!s)return;const t=e.touches[0],y=t.clientY-s.y,x=Math.abs(t.clientX-s.x);if(e.touches.length>1||scrollY>0||(!live&&x>Math.abs(y)))return drop()
    if(y<8&&!live)return;live=true;p=Math.max(0,y);pull(p/TOUCH)},{passive:true})
  addEventListener('touchend',()=>{if(!s)return;const ok=live&&p>=TOUCH;drop();if(ok)fire()},{passive:true})
  addEventListener('touchcancel',()=>s&&drop(),{passive:true})}
