import{win}from'./core.js'
const S=(t,a,...k)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const x in a)if(a[x]!=null)e.setAttribute(x,a[x]);e.append(...k);return e}
const D=(c,...k)=>{const e=document.createElement('div');e.className=c;e.append(...k);return e}
export function lineChart({labels,lines,dots,min,max,unit='',onpick}){
  const W=560,H=210,l=40,r=12,t=10,b=12,n=labels.length,all=[...lines.flatMap(x=>x.v),...(dots?.v||[])].filter(x=>x!=null)
  let lo=min??Math.min(...all),hi=max??Math.max(...all);if(min!=null){lo=Math.max(min,Math.floor((Math.min(...all)-5)/10)*10);}else{const st=hi-lo>800?500:hi-lo>300?200:100;lo=Math.floor((lo-20)/st)*st;hi=Math.ceil((hi+20)/st)*st;var step=st}
  step??=(hi-lo)>50?20:10
  const X=i=>l+(n<2?.5:i/(n-1))*(W-l-r),Y=v=>t+(1-(v-lo)/(hi-lo))*(H-t-b),svg=S('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':lines.map(x=>x.name).join(', ')})
  for(let v=hi;v>=lo;v-=step){svg.append(S('line',{x1:l,x2:W-r,y1:Y(v),y2:Y(v),class:'grid'}),S('text',{x:l-8,y:Y(v)+4,class:'tick'},String(v)))}
  const rad=n>60?2.2:n>30?3:4;if(dots)dots.v.forEach((v,i)=>svg.append(S('circle',{cx:X(i),cy:Y(v),r:rad,class:'dot'})))
  for(const L of lines){let d='',on=false;L.v.forEach((v,i)=>{if(v==null)return;d+=(on?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);on=true});svg.append(S('path',{d,class:'ln',style:'stroke:'+L.c}))}
  const cross=S('line',{y1:t,y2:H-b,class:'cross',visibility:'hidden'}),tip=D('tip');svg.append(cross);tip.hidden=true;let cur=null
  const box=D('chart',svg,tip),leg=D('legend',...[...(dots?[{name:dots.name,c:null}]:[]),...lines].map(x=>{const s=document.createElement('span'),i=document.createElement('i');i.className=x.c?'':'d';if(x.c)i.style.background=x.c;s.append(i,x.name);return s}))
  box.addEventListener('pointermove',e=>{const q=svg.getBoundingClientRect(),i=Math.max(0,Math.min(n-1,Math.round(((e.clientX-q.left)/q.width*W-l)/(W-l-r)*(n-1))));cur=i;cross.setAttribute('x1',X(i));cross.setAttribute('x2',X(i));cross.setAttribute('visibility','visible')
    const f=v=>v==null?'–':v.toLocaleString('fr-FR',{maximumFractionDigits:unit?1:0})+unit;tip.replaceChildren(D('dim',labels[i].t),...[...(dots?[dots]:[]),...lines].map(L=>D('',L.name+' : ',Object.assign(document.createElement('b'),{textContent:f(L.v[i])}))));tip.hidden=false
    const x=X(i)/W*q.width;tip.style.left=Math.max(0,Math.min(q.width-tip.offsetWidth,x+(x>q.width/2?-tip.offsetWidth-12:12)))+'px'})
  box.addEventListener('pointerleave',()=>{tip.hidden=true;cross.setAttribute('visibility','hidden')});box.addEventListener('click',()=>cur!=null&&onpick?.(labels[cur].id))
  return D('',box,leg)}
export function evalGraph(g,mv,pick){const n=g.moves.length,H=40,svg=S('svg',{viewBox:`0 0 ${n} ${H}`,preserveAspectRatio:'none',role:'img','aria-label':'Avantage au fil de la partie'}),y=i=>H*(1-win(g.evals[i])/100)
  let d=`M0 ${H}`;for(let i=0;i<=n;i++)d+=`L${i} ${y(i).toFixed(2)}`;svg.append(S('path',{d:d+`L${n} ${H}Z`,class:'adv'}),S('line',{x1:0,x2:n,y1:H/2,y2:H/2,class:'mid'}),S('line',{x1:0,x2:0,y1:0,y2:H,class:'now'}))
  const box=D('eg',svg);mv.forEach((m,i)=>{if(!['brilliant','great','mistake','miss','blunder'].includes(m.k))return;const p=document.createElement('i');p.style.cssText=`left:${(i+1)/n*100}%;top:${y(i+1)/H*100}%;background:var(--${m.k})`;box.append(p)})
  box.addEventListener('click',e=>{const q=box.getBoundingClientRect();pick(Math.max(0,Math.min(n,Math.round((e.clientX-q.left)/q.width*n))))});return box}
