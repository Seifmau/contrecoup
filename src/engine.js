import{Chess}from'chess.js'
let url
const text=id=>document.getElementById(id).textContent
/* Le moteur est dans la page (fichier autonome) ou à côté d'elle (site, pour que la page reste légère) */
async function bytes(){const e=document.getElementById('sf-wasm');if(e)return e.textContent.trim()
  const r=await fetch(document.querySelector('meta[name=moteur]').content).catch(()=>null);if(!r?.ok)throw new Error('le moteur n’a pas pu se charger, vérifie ta connexion');return(await r.text()).trim()}
const workerUrl=()=>url??=make().catch(e=>{url=null;throw e})
async function make(){
  const pre=`(()=>{const s=atob("${await bytes()}"),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);self.fetch=()=>Promise.resolve(new Response(b,{headers:{'Content-Type':'application/wasm'}}))})();\n`
  return URL.createObjectURL(new Blob([pre,text('sf-js').replace(/<\\\/script/gi,'</script')],{type:'text/javascript'}))}
class Engine{
  constructor(){this.ready=workerUrl().then(u=>this.open(u))}
  open(u){if(this.off)throw new Error('moteur arrêté');this.w=new Worker(u);this.w.onmessage=e=>this.on?.(String(e.data));this.w.onerror=e=>{this.dead=e.message||'moteur arrêté';this.fail?.(new Error(this.dead))}
    return this.ask('uci',l=>l==='uciok').then(()=>{this.w.postMessage('setoption name MultiPV value 2');this.w.postMessage('setoption name Hash value 32');return this.ask('isready',l=>l==='readyok')})}
  stop(){this.off=true;this.w?.terminate()}
  ask(cmd,done,each){return new Promise((ok,ko)=>{this.fail=ko;this.on=l=>{each?.(l);if(done(l)){this.on=null;ok(l)}};this.w.postMessage(cmd)})}
  async eval(fen,depth){await this.ready
    const s=fen.split(' ')[1]==='w'?1:-1,L={}
    this.w.postMessage('position fen '+fen)
    const b=await this.ask(`go depth ${depth} movetime ${depth>=18?6000:2500}`,l=>l.startsWith('bestmove'),l=>{
      const m=/ depth (\d+) .*?multipv (\d) .*?score (cp|mate) (-?\d+)( \w+bound)?.* pv (.+)/.exec(l)
      if(!m||m[5])return;L[m[2]]={[m[3]]:s*+m[4],pv:m[6].split(' '),d:+m[1]}})
    const best=b.split(' ')[1],x=L[1];if(!x)throw new Error('pas de réponse du moteur')
    const o={best:x.pv[0]||best,pv:x.pv.slice(0,10)};if(x.mate!=null)o.mate=x.mate;else o.cp=x.cp
    if(L[2])o.second=L[2].mate!=null?{mate:L[2].mate}:{cp:L[2].cp}
    return o}
}
let pool
export async function analyse(g,depth,onProgress){
  pool??=Array.from({length:Math.max(1,Math.min(6,(navigator.hardwareConcurrency||4)-2))},()=>new Engine())
  const fens=[g.start,...g.moves.map(m=>m.fen)],out=Array(fens.length);let next=0,done=0
  if(g.end){const f=out.length-1,wh=fens[f].split(' ')[1]==='w';out[f]=g.end==='mate'?{mate:wh?-1:1,best:null,pv:[]}:{cp:0,best:null,pv:[]};done++}
  await Promise.all(pool.map(async e=>{while(next<fens.length){const i=next++;if(out[i])continue;out[i]=await e.eval(fens[i],depth);onProgress(++done/fens.length)}}))
  return out}
export const resetPool=()=>{pool?.forEach(e=>e.stop());pool=null}
/* Analyse en direct pour les coups libres : un moteur à part, toujours sur la dernière position demandée. */
let lv,want=null,on=false;const memo=new Map
export const known=fen=>memo.get(fen)
/* n = nombre de coups à comparer (2 par défaut) */
export function live(fen,cb,n=2){
  want=fen&&{fen,cb,n};const w=want,m=fen&&memo.get(fen);if(m)cb(m);if(want===w&&m&&(m.n||2)>=n&&(m.d>=18||m.end))want=null
  if(on)lv.w?.postMessage('stop');else if(want)loop()}
async function loop(){on=true
  try{lv??=new Engine();await lv.ready
    while(want){const{fen,cb,n}=want;const cur=want,s=fen.split(' ')[1]==='w'?1:-1,L={},old=memo.get(fen);if(lv.n!==n){lv.n=n;lv.w.postMessage('setoption name MultiPV value '+n)}lv.w.postMessage('position fen '+fen)
      await lv.ask('go depth 18 movetime 8000',l=>l.startsWith('bestmove'),l=>{const m=/ depth (\d+) .*?multipv (\d) .*?score (cp|mate) (-?\d+)( \w+bound)?.* pv (.+)/.exec(l);if(!m||m[5])return
        L[m[2]]={[m[3]]:s*+m[4],pv:m[6].split(' '),d:+m[1]};const x=L[1];if(m[2]!=='1'||x.d<8)return
        const o={d:x.d,best:x.pv[0],pv:x.pv.slice(0,10)};if(x.mate!=null)o.mate=x.mate;else o.cp=x.cp;const sc=y=>y.mate!=null?{mate:y.mate}:{cp:y.cp};o.n=n;o.l=[];for(const q of Object.keys(L).sort())if(!o.l.some(y=>y.pv[0]===L[q].pv[0]))o.l.push({...sc(L[q]),pv:L[q].pv.slice(0,10)});if(o.l[1])o.second=sc(o.l[1]); // d'une profondeur à l'autre, un même coup peut apparaître deux fois
        if(old&&old.d>x.d&&(old.n||2)>=n)return;memo.set(fen,o);if(memo.size>600)memo.delete(memo.keys().next().value);if(want===cur)cb(o)})
      if(want===cur){const o=memo.get(fen);if(o){o.d=18;cb(o)}want=null}}
  }catch(e){lv?.stop();lv=null;want=null}
  on=false}

/* Adversaire d'entraînement, avec un niveau réglable */
let sp
export async function spar(fen,{skill,elo,depth,time,rnd=0}){
  if(rnd&&Math.random()<rnd){const L=new Chess(fen).moves({verbose:true}).filter(m=>!m.san.includes('#')),m=L[Math.floor(Math.random()*L.length)];if(m)return m.from+m.to+(m.promotion||'')}
  sp??=new Engine();await sp.ready.catch(e=>{sp=null;throw e});const p=x=>sp.w.postMessage(x);p('setoption name MultiPV value 1');p('setoption name UCI_LimitStrength value '+(elo?'true':'false'));if(elo)p('setoption name UCI_Elo value '+elo);else p('setoption name Skill Level value '+skill)
  p('position fen '+fen);let b;await sp.ask(depth?'go depth '+depth:'go movetime '+time,l=>l.startsWith('bestmove'),l=>{if(l.startsWith('bestmove'))b=l.split(' ')[1]});return b}

/* Classe tous les coups possibles d'une position (seule la dernière demande compte). r = [{u, w}], w = chances de gain du camp au trait. */
let rk,rkOn=false,rkWant=null;const rkMemo=new Map
export function rank(fen,cb){const m=rkMemo.get(fen);if(m){rkWant=null;return cb(m)}rkWant={fen,cb};if(!rkOn)rankLoop();else if(rk.cur!==fen)rk.w?.postMessage('stop')}
export const rankStop=()=>{rkWant=null;if(rkOn)rk.w?.postMessage('stop')}
async function rankLoop(){rkOn=true
  try{if(!rk){rk=new Engine();await rk.ready;rk.w.postMessage('setoption name MultiPV value 250')}
    while(rkWant){const{fen}=rkWant,L={};rk.cur=fen;rk.w.postMessage('position fen '+fen)
      await rk.ask('go depth 12 movetime 3000',l=>l.startsWith('bestmove'),l=>{const m=/ depth (\d+) .*?multipv (\d+) .*?score (cp|mate) (-?\d+)( \w+bound)?.* pv (\S+)/.exec(l);if(!m||m[5])return
        const v=+m[4],w=m[3]==='mate'?(v>0?100:0):50+50*(2/(1+Math.exp(-0.00368208*Math.max(-1000,Math.min(1000,v))))-1);L[m[6]]={u:m[6],w,d:+m[1]}})
      const o=Object.values(L).sort((a,b)=>b.w-a.w),deep=o.length?Math.min(...o.map(x=>x.d)):0
      if(rkWant?.fen!==fen)continue // la position a changé entre-temps
      const cb=rkWant.cb;rkWant=null;if(deep>=6){rkMemo.set(fen,o);if(rkMemo.size>400)rkMemo.delete(rkMemo.keys().next().value);cb(o)}}
  }catch(e){rk?.stop();rk=null;rkWant=null}
  rkOn=false}
