import{Chess}from'chess.js'
import{h,$,badge,fr,toast,evalTxt}from'./ui.js'
import{START,epd,win,slope,review,pvLine,splitPgn}from'./core.js'
import{parseTree}from'./tree.js'
import{live,known}from'./engine.js'
import{explain,ouv}from'./explain.js'
import{quipFree,coach as who}from'./coach.js'
import{bd,buildBoard,place,clearMarks,mark,arrow}from'./board.js'
import{capNodes}from'./material.js'
import{js}from'./merge.js'
import{tx,saveDoc,route,go,render,book,myForce,bubble,head,phrases,capOf,rankLine,overState,dialog,importText}from'./app.js'
/* Analyse libre : on joue les deux camps, Stockfish juge chaque coup et montre les meilleurs.
   La partie est un arbre : revenir en arrière et jouer autre chose crée une variante, sans effacer la suite.
   n = {uci, san, fen, color, k classement, up parent, kids suites, la première étant la principale} */
let root,at,tips=true,flip=false
const reset=(start=START)=>{root={fen:start,kids:[],up:null};at=root}
reset()
const add=(n,uci,k)=>{const o=n.kids.find(x=>x.uci===uci);if(o)return o;const v=pvLine(n.fen,[uci])[0];if(!v)return null;const x={...v,k:k||null,up:n,kids:[]};n.kids.push(x);return x}
const pathOf=n=>{const p=[];for(;n;n=n.up)p.unshift(n);return p},last=n=>{while(n.kids.length)n=n.kids[0];return n}

/* ---------- Mémoire : l'analyse en cours se retrouve à la réouverture, et sur les appareils reliés ----------
   t = dernier changement, tree = coups à la suite, variantes entre parenthèses, at = chemin jusqu'à la position affichée */
const KS=['brilliant','great','best','excellent','good','book','forced','inaccuracy','mistake','miss','blunder']
const tok=n=>n.uci+(n.k?':'+n.k:''),ser=n=>{let s='';while(n.kids.length){const[m,...v]=n.kids;s+=tok(m)+' ';for(const x of v)s+='( '+tok(x)+' '+ser(x)+') ';n=m}return s}
function build(start,tree,where){const r={fen:start,kids:[],up:null},st=[];let c=r,n=0;for(const t of String(tree).split(' ')){if(!t)continue
    if(t==='('){if(!c.up)break;st.push(c);c=c.up;continue}if(t===')'){c=st.pop();if(!c)break;continue}
    const[u,k]=t.split(':');if(++n>3000||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))break;const x=add(c,u,KS.includes(k)?k:null);if(!x)break;c=x}
  let a=r;for(const i of String(where).split('.'))if(i!==''&&a.kids[+i])a=a.kids[+i];return[r,a]}
const clean=x=>{if(!(x?.t>0)||typeof x.tree!=='string'||x.tree.length>6e4||!playable(x.start))return null;return{t:x.t,start:x.start,tree:x.tree,at:/^[\d.]*$/.test(x.at)?x.at:'',flip:!!x.flip}}
export const LB={t:0,
  async load(){const x=clean(await tx('train','readonly',s=>s.get('libre')).catch(()=>null));if(x)LB.take(x)},
  take(x){LB.t=x.t;flip=x.flip;[root,at]=build(x.start,x.tree,x.at)},
  now:()=>LB.t?{t:LB.t,start:root.fen,tree:ser(root),at:pathOf(at).slice(1).map(n=>n.up.kids.indexOf(n)).join('.'),flip}:null,
  join(x){x=clean(x);const me=LB.now();if(x&&(!me||x.t>me.t||x.t===me.t&&js(x)>js(me)))LB.take(x)},
  out:()=>LB.now(),
  put(){return LB.t?saveDoc('libre',raw=>raw?.t>LB.t?raw:LB.now()):Promise.resolve()}}
let saveT;const keep=same=>{if(!same)LB.t=Date.now();clearTimeout(saveT);saveT=setTimeout(()=>{saveT=0;LB.put().catch(()=>{})},500)}
addEventListener('pagehide',()=>{if(saveT){clearTimeout(saveT);LB.put().catch(()=>{})}})

/* ---------- Positions et PGN collés ---------- */
function playable(fen){try{const c=new Chess(fen),f=fen.split(' ');if((f[0].match(/k/g)||[]).length!==1||(f[0].match(/K/g)||[]).length!==1)return false;f[1]=f[1]==='w'?'b':'w';f[3]='-';return!!c&&!new Chess(f.join(' ')).inCheck()}catch{return false}} // le camp qui vient de jouer n'est pas en échec
export function loadText(t){t=t.trim();let f=t.split(/\s+/);if(/^([pnbrqk1-8]+\/){7}[pnbrqk1-8]+$/i.test(f[0])){f=[f[0],/^[wb]$/.test(f[1])?f[1]:'w',/^(-|[KQkq]{1,4})$/.test(f[2])?f[2]:'-',/^([a-h][36])$/.test(f[3])?f[3]:'-',/^\d+$/.test(f[4])?f[4]:'0',/^[1-9]\d*$/.test(f[5])?f[5]:'1'].join(' ')
    if(!playable(f))return toast('Cette position n’est pas valide.',true),false;reset(f)}
  else{let r;try{const p=splitPgn(/^\s*\[/.test(t)?t+'\n':'[Event "?"]\n\n'+t+'\n')[0],fen=/\[FEN "([^"]+)"\]/.exec(p.tags)?.[1];if(fen&&!playable(fen))throw 0;r=parseTree(p.body,fen)}catch{r=null}
    if(!r?.kids.length)return toast('Je n’ai pas réussi à lire ces coups. Colle un PGN ou une position FEN.',true),false
    reset(r.fen);(function copy(a,b){for(const k of a.kids){const x=add(b,k.uci);if(x)copy(k,x)}})(r,root);at=root}
  keep();render();return true}
const numOf=n=>{const f=n.up.fen.split(' ');return f[5]+(n.color==='w'?'.':'…')}
const san=(n,force)=>(n.color==='w'?n.up.fen.split(' ')[5]+'. ':force?n.up.fen.split(' ')[5]+'... ':'')+n.san
const pgnOf=n=>{let s='',f=true;while(n.kids.length){const[m,...v]=n.kids;s+=san(m,f)+' ';f=false;for(const x of v){s+='('+(san(x,true)+' '+pgnTail(x)).trim()+') ';f=true}n=m}return s},pgnTail=n=>pgnOf(n)
const tags=(res='*')=>{const d=new Date,p=n=>String(n).padStart(2,'0');return`[Event "Analyse libre"]\n[Site "Contrecoup"]\n[Date "${d.getFullYear()}.${p(d.getMonth()+1)}.${p(d.getDate())}"]\n[White "${'Blancs'}"]\n[Black "${'Noirs'}"]\n[Result "${res}"]\n`+(root.fen===START?'':`[SetUp "1"]\n[FEN "${root.fen}"]\n`)}
const copy=async(t,m)=>{try{await navigator.clipboard.writeText(t);toast(m)}catch{toast('La copie n’a pas marché.',true)}}
/* La ligne affichée devient une partie, avec son bilan complet */
async function toGame(){const L=pathOf(last(at)),end=overState(L.at(-1).fen),r=!end?'*':end.mate!=null?(end.mate>0?'1-0':'0-1'):'1/2-1/2';let s='';L.slice(1).forEach((n,i)=>s+=san(n,!i)+' ')
  const f=await importText(tags(r)+'\n'+s+r+'\n');if(f.length)go('game',f[0].id)}

/* ---------- Stockfish : la position affichée d'abord, puis ce qu'il faut pour juger les coups ---------- */
const N=3,ends=new Map,evalOf=fen=>{if(!ends.has(fen)){if(ends.size>800)ends.clear();ends.set(fen,overState(fen))}return ends.get(fen)||known(fen)},ok=(fen,d,n)=>{const e=evalOf(fen);return!!e&&(!!e.over||e.d>=d&&(!n||(e.n||0)>=n))}
function pump(){if(route.v!=='libre'||document.hidden)return;const P=pathOf(at),i=P.length-1,want=[[at.fen,12,N],[P[i-1]?.fen,12],[P[i-2]?.fen,11],[at.fen,18,N],...P.slice(0,-3).reverse().map(n=>[n.fen,12]),...pathOf(last(at)).slice(P.length).map(n=>[n.fen,12])].find(([f,d,n])=>f&&!ok(f,d,n))
  if(!want)return;const[f,d,n]=want,mine=at;let done=false
  live(f,()=>{if(at!==mine||route.v!=='libre'||done)return;grades();if(f===at.fen||f===at.up?.fen||f===at.up?.up?.fen)paint();if(ok(f,d,n)){done=true;setTimeout(()=>{if(at===mine)pump()})}},N)}
/* Classe un coup comme dans le bilan d'une partie : il faut l'évaluation d'avant, d'après, et si possible du coup d'avant */
function gradeOf(n){const p=n.up;if(!p)return null;const e0=evalOf(p.fen),e1=evalOf(n.fen);if(!e0||!e1||!(e0.d>=10)||!(e1.over||e1.d>=10))return null
  const q=p.up,eq=q&&evalOf(q.fen),two=!!eq&&eq.d>=10,theory=root.fen===START&&pathOf(p).slice(1).every(x=>book.pos.has(epd(x.fen))),f=myForce(),H={WhiteElo:String(f),BlackElo:String(f)}
  try{return review({start:two?q.fen:p.fen,moves:two?[p,n]:[n],h:H,cc:true,end:e1.over&&e1.mate!=null?'mate':null},two?[eq,e0,e1]:[e0,e1],theory?book:{pos:new Set,names:{}}).moves.at(-1).k}catch(e){console.warn(e);return null}}
function grades(){let ch=false;for(const n of[...pathOf(at).slice(1),...pathOf(last(at)).slice(pathOf(at).length)]){const k=gradeOf(n);if(k&&k!==n.k){n.k=k;ch=true;const b=$('#lt')?.querySelector(`[data-n="${idOf(n)}"] .bd,[data-n="${idOf(n)}"] .bd0`);b?.replaceWith(tag(k))}}if(ch)keep(true)}

/* ---------- Écran ---------- */
let ids=new WeakMap,idN=0;const idOf=n=>{if(!ids.has(n))ids.set(n,++idN);return ids.get(n)}
const SHOW=['brilliant','great','book','inaccuracy','mistake','miss','blunder'],tag=k=>SHOW.includes(k)?badge(k):h('i.bd0')
const to=n=>{if(!n||n===at)return;at=n;keep();show()}
const play=m=>{const had=at.kids.some(k=>k.uci===m.uci),x=add(at,m.uci);if(!x)return;at=x;keep();had?show():(tree(),show())}
export const libreKey=k=>{const f={ArrowLeft:()=>to(at.up),ArrowRight:()=>to(at.kids[0]),ArrowUp:()=>to(root),ArrowDown:()=>to(last(at)),f:()=>{flip=!flip;keep();render()}}[k];if(f)f();return!!f}
/* Les coups joués, à la suite ; les variantes sont en retrait */
function tree(){const box=$('#lt');if(!box)return;const btn=(n,force)=>h('button.lm',{'data-n':idOf(n),onclick:()=>to(n)},(n.color==='w'||force)&&h('span.dim',{},numOf(n)),fr(n.san),tag(n.k))
  const seq=(n,out,force)=>{while(n.kids.length){const[m,...v]=n.kids;out.push(btn(m,force));force=false;if(v.length){out.push(h('div.lvar',{},v.map(x=>{const o=[btn(x,true)];seq(x,o,false);return h('div',{},o)})));force=true}n=m}return out}
  const L=seq(root,[],true);box.replaceChildren(...(L.length?L:[h('p.dim.small',{},'Tes coups s’afficheront ici. Reviens en arrière et joue autre chose pour créer une variante.')]))}
function show(){const box=$('#lt');box?.querySelectorAll('.cur').forEach(e=>e.classList.remove('cur'));const b=box?.querySelector(`[data-n="${idOf(at)}"]`);if(b){b.classList.add('cur');const y=b.offsetTop-box.offsetTop;if(y<box.scrollTop+20||y>box.scrollTop+box.clientHeight-50)box.scrollTop=y-box.clientHeight/2}
  place(at.fen);for(const c of['w','b'])$(`[data-cap=${c}]`)?.replaceChildren(...capNodes(root.fen,at.fen,c));for(const[k,v]of[['Début',!at.up],['Coup précédent',!at.up],['Coup suivant',!at.kids.length],['Fin',!at.kids.length]]){const e=document.querySelector(`.nav [data-k="${k}"]`);if(e)e.disabled=v}
  live(null);grades();paint();pump()}
let sig=''
function paint(){const e=evalOf(at.fen),n=at.up&&at,k=n?.k&&gradeOf(n)?n.k:null,co=$('#coach');if(!co)return
  clearMarks();if(n)mark(n.uci,k?`var(--${k})`:'var(--s2)',k);if(tips&&e?.best&&!e.over)arrow(e.best)
  const eb=$('.ebar'),se=e||n&&evalOf(n.up.fen);eb.classList.toggle('off',!se);if(se){const w=win(se),em=$('em',eb);eb.style.setProperty('--w',w);em.textContent=se.over?'#':evalTxt(se).replace(',0','');em.className=w>=50?'w':'b'}
  // le commentaire n'est refait que s'il change, pour ne pas clignoter pendant le calcul
  const deep=e&&(e.over||e.d>=11),s=[idOf(at),k,deep?1:0,e?.over||'',e&&evalTxt(e)].join('|');if(s!==sig){sig=s;$('#say',co).replaceChildren(say(n,k,e,deep))}
  const L=$('#lines');L.replaceChildren(...lines(e))}
function say(n,k,e,deep){if(!n)return bubble('smile',null,h('p',{},root.kids.length?'C’est la position de départ. Avance avec les flèches, ou joue un autre coup.':'Joue les coups des deux camps sur l’échiquier. Je te dis ce que vaut chacun, et Stockfish montre les meilleurs.'))
  const p=n.up,e0=evalOf(p.fen);let x=null;if(k&&deep&&e0)try{x=explain({f0:p.fen,uci:n.uci,prev:capOf(p.up&&p),e0,e1:e,k,me:null,kk:slope(myForce()),name:book.names[epd(n.fen)]?.split('|')[1],ply:pathOf(n).length-2})}catch(y){console.warn(y)}
  return bubble(x?.mood||'calm',k,head(k,n.san,e&&(e.over||evalTxt(e))),...phrases(x,x&&quipFree(k,true,pathOf(n).length)),x&&rankLine(p.fen,n.uci,k,e0.best,v=>{at=p;play(v)}))}
function lines(e){if(e?.over)return[h('p.dim',{},e.over+'.')];if(!tips)return[]
  const mv=at.fen.split(' ')[1]==='w'?'aux Blancs de jouer':'aux Noirs de jouer';if(!e?.l)return[h('p.dim.small',{},`Stockfish réfléchit, ${mv}…`)]
  return[h('p.dim.small',{},`Les meilleurs coups, ${mv}. Profondeur ${e.d}.`),...e.l.map((x,i)=>{const L=pvLine(at.fen,x.pv).slice(0,8);return h('div.ll',{},h('b.ev',{},evalTxt(x)),h('div.pv',{},L.map((v,j)=>h('button.link',{onclick:()=>{let n=at;for(const y of L.slice(0,j+1))n=add(n,y.uci);at=n;keep();tree();show()}},(v.color==='w'||!j?(j?L[j-1].fen:at.fen).split(' ')[5]+(v.color==='w'?'. ':'… '):'')+fr(v.san)))))})]}
function drop(){const n=at,p=n.up;if(!p)return;p.kids.splice(p.kids.indexOf(n),1);at=p;keep();tree();show()}
const fresh=()=>{const go=()=>{reset();keep();render()};if(!root.kids.length)return go();dialog('Commencer une nouvelle analyse ?',h('p',{},'Les coups affichés seront effacés. Pour les garder, copie-les ou enregistre-les d’abord.'),[['Tout effacer',go]])}
const name=()=>{for(const n of pathOf(at).reverse()){const x=n.up&&book.names[epd(n.fen)];if(x)return x.split('|')[1]}return null}
export function libreView(){sig='';bd.flip=flip;const top=flip?'w':'b',strip=c=>h('div.strip',{},h('i.side.'+c),h('b',{},c==='w'?'Blancs':'Noirs'),h('span.cap',{'data-cap':c}))
  const board=buildBoard();bd.can=()=>true;bd.onmove=play;bd.pick=pickPromo
  const box=h('input',{type:'text',id:'lb-t','aria-label':'PGN ou position FEN',placeholder:'PGN ou FEN',autocomplete:'off',autocapitalize:'off',spellcheck:'false',onpaste:e=>{const t=e.clipboardData.getData('text');if(/\n/.test(t)){e.preventDefault();loadText(t)}}})
  const nav=[['⏮','Début',()=>to(root)],['◀','Coup précédent',()=>to(at.up)],['▶','Coup suivant',()=>to(at.kids[0])],['⏭','Fin',()=>to(last(at))]]
  const v=h('main.review.lib',{},h('div.left',{},h('div.bw',{},h('div.ebar'+(flip?'.flip':''),{},h('span'),h('em')),h('div.bcol',{},strip(top),board,strip(top==='w'?'b':'w'))),
      h('div.nav',{},nav.map(([t,l,f])=>h('button',{'aria-label':l,'data-k':l,title:l,onclick:f},t)),h('button',{onclick:()=>{flip=!flip;keep();render()}},'Retourner'))),
    h('aside.side-p',{},h('div#coach',{},h('div#say'),h('div#lines'),h('div.row',{},h('button',{'aria-pressed':String(tips),onclick:()=>{tips=!tips;render()}},tips?'Cacher les meilleurs coups':'Montrer les meilleurs coups'),h('button',{onclick:drop,title:'Efface ce coup et la suite'},'Effacer ce coup'),h('button.lnew',{onclick:fresh},'Nouvelle analyse'))),
      h('div#lt.lt'),
      h('details.why',{},h('summary',{},'Charger, copier ou enregistrer'),h('div.lbx',{},h('form.row',{onsubmit:e=>{e.preventDefault();if(box.value.trim())loadText(box.value)}},box,h('button.main',{},'Charger')),
        h('div.row',{},h('button',{onclick:()=>copy(tags()+'\n'+pgnOf(root)+'*\n','Coups copiés')},'Copier les coups'),h('button',{onclick:()=>copy(at.fen,'Position copiée')},'Copier la position'),h('button',{onclick:()=>pathOf(last(at)).length>2?toGame():toast('Joue au moins deux coups avant d’enregistrer.')},'Enregistrer dans mes parties')),
        h('p.dim.small',{},'Enregistrer lance le bilan complet de la ligne affichée. Cette partie ne compte pas dans tes statistiques.')))))
  setTimeout(()=>{if(v.isConnected){tree();show()}});return v}
/* Choix de la pièce à la promotion */
export function pickPromo(ms,ok){const c=ms[0].color,d=dialog('Promotion',h('div.promo',{},['q','r','b','n'].map(p=>h('button',{'aria-label':{q:'Dame',r:'Tour',b:'Fou',n:'Cavalier'}[p],onclick:()=>{d.close();ok(ms.find(m=>m.promotion===p))}},h('i.pc.'+c+p)))),[])}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pump()})
