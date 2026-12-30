import{win}from'./core.js'
const S=(t,a,...k)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const x in a)if(a[x]!=null)e.setAttribute(x,a[x]);e.append(...k);return e}
const D=(c,...k)=>{const e=document.createElement('div');e.className=c;e.append(...k);return e}
/* Cadre commun : le graphique est redessiné à la largeur réelle de son encadré, donc le texte garde sa taille partout */
function frame(H,n,draw,tipOf,onpick,legend){
  const box=D('chart'),tip=D('tip');box.style.height=H+'px';tip.hidden=true;box.append(tip);let svg,g,W=0,cur=null
  const paint=w=>{W=w;svg?.remove();svg=S('svg',{viewBox:`0 0 ${w} ${H}`,width:w,height:H,role:'img','aria-label':legend.map(x=>x.name).join(', ')});g=draw(svg,w);box.prepend(svg)}
  new ResizeObserver(e=>{const w=Math.floor(e[0].contentRect.width);if(w>40&&w!==W)paint(w)}).observe(box)
  const off=()=>{tip.hidden=true;g?.off();cur=null}
  // au doigt, un premier toucher montre la valeur et la laisse affichée, un second au même endroit ouvre
  let touch=false,was=null;const out=e=>{if(box.isConnected&&box.contains(e.target))return;document.removeEventListener('pointerdown',out);off()}
  const show=e=>{if(!g)return;const q=box.getBoundingClientRect(),i=Math.max(0,Math.min(n-1,g.at(e.clientX-q.left)));cur=i;g.on(i);tip.replaceChildren(...tipOf(i,touch));tip.hidden=false
    const x=g.x(i);tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,x+(x>W/2?-tip.offsetWidth-12:12)))+'px'}
  box.addEventListener('pointermove',show);box.addEventListener('pointerdown',e=>{touch=e.pointerType==='touch';was=tip.hidden?null:cur;if(touch)document.addEventListener('pointerdown',out);show(e)})
  box.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')off()});box.addEventListener('pointercancel',off);box.addEventListener('click',()=>{if(cur!=null&&(!touch||was===cur))onpick?.(cur)})
  return D('well',box,D('legend',...legend.map(x=>{const s=document.createElement('span'),i=document.createElement('i');i.className=x.sq?'d':'';if(x.c)i.style.background=x.c;s.append(i,x.name);return s})))}
const bold=t=>Object.assign(document.createElement('b'),{textContent:t})
/* Dates sous l'axe : début, fin, et milieu s'il y a la place */
const dates=(svg,labels,X,W,y)=>{const n=labels.length,I=n<2?[0]:W>430&&n>4?[0,Math.round((n-1)/2),n-1]:[0,n-1];I.forEach((i,j)=>{if(j&&labels[i].d===labels[I[j-1]].d)return;svg.append(S('text',{x:X(i),y,class:'tick',style:`text-anchor:${n<2?'middle':i===0?'start':i===n-1?'end':'middle'}`},labels[i].d))})}
export function lineChart({labels,lines,lines0,v0,dots,min,max,unit='',fmt,onpick,height=210}){
  if(lines0)lines=[{...lines0,v:v0}]
  const n=labels.length,H=height,l=38,r=8,t=10,b=28,all=[...lines.flatMap(x=>x.v),...(dots?.v||[])].filter(x=>x!=null)
  let lo=min??Math.min(...all),hi=max??Math.max(...all),step;if(min!=null)lo=Math.max(min,Math.floor((Math.min(...all)-5)/10)*10);else{step=hi-lo>6000?2000:hi-lo>2400?1000:hi-lo>800?500:hi-lo>300?200:100;lo=Math.floor((lo-20)/step)*step;if(fmt)lo=Math.max(0,lo);hi=Math.ceil((hi+20)/step)*step}
  step??=(hi-lo)>50?20:10;const Y=v=>t+(1-(v-lo)/(hi-lo))*(H-t-b),f=v=>v==null?'–':fmt?fmt(v):v.toLocaleString('fr-FR',{maximumFractionDigits:unit?1:0})+unit
  return frame(H,n,(svg,W)=>{const X=i=>l+6+(n<2?.5:i/(n-1))*(W-l-r-12)
    for(let v=hi;v>=lo;v-=step)svg.append(S('line',{x1:l,x2:W-r,y1:Math.round(Y(v))+.5,y2:Math.round(Y(v))+.5,class:'grid'}),S('text',{x:l-8,y:Y(v)+4,class:'tick'},fmt?fmt(v):String(v)))
    for(const L of lines){let d='',a=null,z=null;L.v.forEach((v,i)=>{if(v==null)return;d+=(a==null?'M':'L')+X(i).toFixed(1)+' '+Y(v).toFixed(1);a??=i;z=i});if(z==null)continue
      svg.append(S('path',{d:`${d}L${X(z).toFixed(1)} ${H-b}L${X(a).toFixed(1)} ${H-b}Z`,class:'area',style:'fill:'+L.c}))
      L.d=d;L.z=z}
    const s=n>60?4:n>30?5:6;dots?.v.forEach((v,i)=>v!=null&&svg.append(S('rect',{x:Math.round(X(i)-s/2),y:Math.round(Y(v)-s/2),width:s,height:s,class:'dot'})))
    for(const L of lines)if(L.d)svg.append(S('path',{d:L.d,class:'ln',style:'stroke:'+L.c}),S('rect',{x:Math.round(X(L.z)-5),y:Math.round(Y(L.v[L.z])-5),width:10,height:10,class:'last',style:'fill:'+L.c}))
    dates(svg,labels,X,W,H-8);const cross=S('line',{y1:t,y2:H-b,class:'cross',visibility:'hidden'});svg.append(cross)
    return{x:X,at:x=>Math.round((x-l-6)/(W-l-r-12)*(n-1)),on:i=>{cross.setAttribute('x1',X(i));cross.setAttribute('x2',X(i));cross.setAttribute('visibility','visible')},off:()=>cross.setAttribute('visibility','hidden')}},
    i=>[D('dim',labels[i].t),...[...(dots?[dots]:[]),...lines].map(L=>D('',L.name+' : ',bold(f(L.v[i]))))],i=>onpick?.(labels[i].id),[...(dots?[{name:dots.name,sq:true}]:[]),...lines])}
/* Un petit carré par faute, une colonne par partie */
export function unitChart({labels,series,onpick,height=210}){
  const n=labels.length,H=height,t=10,b=28,top=Math.max(4,...labels.map((_,i)=>series.reduce((a,s)=>a+s.v[i],0)))
  return frame(H,n,(svg,W)=>{const cw=Math.min(W/n,34),x0=(W-cw*n)/2,s=Math.max(3,Math.min(Math.floor(cw)-3,Math.floor((H-t-b-4)/top)-2,14)),X=i=>x0+cw*(i+.5),hov=S('rect',{y:0,height:H-b+2,width:cw,rx:4,class:'hov',visibility:'hidden'})
    svg.append(hov,S('line',{x1:0,x2:W,y1:H-b+.5,y2:H-b+.5,class:'grid'}))
    for(let i=0;i<n;i++){let k=0;for(const q of series)for(let j=0;j<q.v[i];j++,k++)svg.append(S('rect',{x:Math.round(X(i)-s/2),y:H-b-3-(k+1)*(s+2)+2,width:s,height:s,style:'fill:'+q.c}))}
    dates(svg,labels,i=>i===0?x0+2:i===n-1?x0+cw*n-2:X(i),W,H-8)
    return{x:X,at:x=>Math.floor((x-x0)/cw),on:i=>{hov.setAttribute('x',x0+cw*i);hov.setAttribute('visibility','visible')},off:()=>hov.setAttribute('visibility','hidden')}},
    i=>[D('dim',labels[i].t),...series.map(q=>D('',q.name+' : ',bold(String(q.v[i]))))],i=>onpick?.(labels[i].id),series.map(q=>({name:q.name,c:q.c,sq:true})))}
/* Des durées : une barre par jour, semaine ou mois. v en secondes, fmt les écrit. */
/* Autant de dates que la place le permet, à intervalle régulier ; n = la même en une lettre, pour les petits écrans */
const every=(svg,labels,X,W,y,cw)=>{const n=labels.length;if(labels[0].n&&Math.max(...labels.map(x=>x.d.length))*6.6+12>cw)labels=labels.map(x=>({...x,d:x.n}));const wd=Math.max(...labels.map(x=>x.d.length))*6.6+12,k=[1,2,3,4,5,6,7,10,14,20,26,30,52].find(k=>cw*k>=wd)||Math.ceil(wd/cw);for(let i=0;i<n;i+=k){const x=X(i),half=labels[i].d.length*3.2;svg.append(S('text',{x:Math.min(x,W-half),y,class:'tick',style:'text-anchor:middle'},labels[i].d))}}
export function barChart({labels,v,sub,c,fmt,onpick,height=210}){
  const n=labels.length,H=height,l=58,r=6,t=n<=12?24:10,b=28,hi=Math.max(...v,60),ST=[60,300,600,900,1800,3600,7200,10800,18000,36000,72000,108000,180000,360000,720000,1800000,3600000],step=ST.find(x=>hi/x<=4)||hi/4,top=Math.ceil(hi/step)*step
  return frame(H,n,(svg,W)=>{const cw=(W-l-r)/n,w=Math.max(1.5,Math.min(28,cw-(cw>8?3:cw>4?2:.7))),X=i=>l+cw*(i+.5),Y=x=>t+(1-x/top)*(H-t-b),hov=S('rect',{y:t,height:H-t-b,width:Math.max(cw,3),class:'hov',visibility:'hidden'});svg.append(hov)
    for(let x=0;x<=top+1;x+=step)svg.append(S('line',{x1:l,x2:W-r,y1:Math.round(Y(x))+.5,y2:Math.round(Y(x))+.5,class:'grid'}),S('text',{x:l-8,y:Y(x)+4,class:'tick'},x?fmt(x).replace(/ h 00( min)?$/,' h'):'0'))
    v.forEach((x,i)=>{if(!x)return;const y=Math.min(Y(x),H-b-2),k=Math.min(3,w/2,H-b-y),x0=X(i)-w/2;svg.append(S('path',{d:`M${x0.toFixed(1)} ${H-b}V${(y+k).toFixed(1)}q0 ${-k} ${k} ${-k}h${(w-2*k).toFixed(1)}q${k} 0 ${k} ${k}V${H-b}Z`,style:'fill:'+c}))})
    // peu de barres : la durée est écrite au-dessus
    if(n<=12&&Math.max(...v.map(x=>x?fmt(x).length:0))*6.8<=cw)v.forEach((x,i)=>x&&svg.append(S('text',{x:X(i),y:Math.min(Y(x),H-b-2)-7,class:'tick val',style:'text-anchor:middle'},fmt(x))))
    every(svg,labels,X,W,H-8,cw)
    return{x:X,at:x=>Math.floor((x-l)/cw),on:i=>{hov.setAttribute('x',X(i)-Math.max(cw,3)/2);hov.setAttribute('visibility','visible')},off:()=>hov.setAttribute('visibility','hidden')}},
    (i,touch)=>[D('dim',labels[i].t),D('',bold(v[i]?fmt(v[i]):'0 min'),sub[i]?`, ${sub[i]}`:''),...(v[i]&&labels[i].id?[D('dim small',touch?'Touche encore pour zoomer':'Clique pour zoomer')]:[])],i=>v[i]&&onpick?.(labels[i].id),[])}
export function evalGraph(g,mv,pick){const n=g.moves.length,H=40,svg=S('svg',{viewBox:`0 0 ${n} ${H}`,preserveAspectRatio:'none',role:'img','aria-label':'Avantage au fil de la partie'}),y=i=>H*(1-win(g.evals[i])/100)
  let d=`M0 ${H}`;for(let i=0;i<=n;i++)d+=`L${i} ${y(i).toFixed(2)}`;svg.append(S('path',{d:d+`L${n} ${H}Z`,class:'adv'}),S('line',{x1:0,x2:n,y1:H/2,y2:H/2,class:'mid'}),S('line',{x1:0,x2:0,y1:0,y2:H,class:'now'}))
  const box=D('eg',svg);mv.forEach((m,i)=>{if(!['brilliant','great','mistake','miss','blunder'].includes(m.k))return;const p=document.createElement('i');p.style.cssText=`left:${(i+1)/n*100}%;top:${y(i+1)/H*100}%;background:var(--${m.k})`;box.append(p)})
  box.addEventListener('click',e=>{const q=box.getBoundingClientRect();pick(Math.max(0,Math.min(n,Math.round((e.clientX-q.left)/q.width*n))))});return box}
