import{h}from'./ui.js'
import{EN}from'./i18n.js'
import VOICES from'./voices.txt'
/* Les coachs : une planche de 3 images (repos, parle, yeux fermés) × 6 humeurs, un personnage à côté de l'autre.
   Les explications sont les mêmes pour tous : seul le ton change, avec une petite phrase avant l'explication. */
const MOODS=['calm','smile','sly','wow','worry','shock'],still=matchMedia('(prefers-reduced-motion:reduce)').matches
export const COACHS=[
 {id:'mona',n:'Mona',f:1,r:'Calme et bienveillante. Elle garde la tête froide pour deux.',hi:'Salut, moi c’est Mona.',go:'On regarde cette partie ensemble.',dash:'J’ai relu tes parties.'},
 {id:'marcel',n:'Marcel',r:'Pilier des échiquiers du jardin du Luxembourg. Bougon, mais juste.',hi:'Bon. Moi, c’est Marcel.',go:'Allez, assieds-toi, on refait la partie.',dash:'Bon, j’ai mis mes lunettes et j’ai tout relu.',q:{
  brilliant:['Ah ! Ça, c’est du jeu d’échecs.','J’en ai fait tomber ma casquette.','Même au Luxembourg, on n’en voit pas tous les dimanches.'],great:['Bon. Là, rien à redire.','Tiens, tiens. Pas mal du tout.','Voilà un coup qui mérite un café.'],
  best:['Correct.','C’est propre.','Voilà, on joue sérieusement.'],good:['Ça se tient.','Mouais, ça ira.'],inaccuracy:['Mouais.','On peut faire plus soigné.','Un peu pressé, ce coup.'],mistake:['Ah non, non, non.','On réfléchit avant de toucher la pièce.','Ça, je ne laisse pas passer.'],
  miss:['C’était là, sous le nez !','Et voilà, on regardait ailleurs.','J’ai failli renverser mon café.'],blunder:['Mais enfin !','Trente ans que je vois ce coup, trente ans qu’il perd.','Et après, on s’étonne de perdre.'],
  bad:['Il dort, celui d’en face.','Un cadeau. Ça ne se refuse pas.','Il a joué trop vite, ton voisin.'],nice:['Il connaît son affaire, celui-là.','Attention, il n’est pas venu pour rien.']}},
 {id:'zoe',n:'Zoé',f:1,r:'Elle joue en bullet, en direct, et commente tout haut.',hi:'Coucou, moi c’est Zoé !',go:'Allez, on lance le replay.',dash:'Re ! J’ai regardé tes parties en accéléré.',q:{
  brilliant:['Attends, QUOI ?!','Clip ! Quelqu’un a clippé ça ?','Non mais ce coup est indécent.'],great:['Trop fort, ça.','Oh, joli joli joli.','Celui-là, je le mets en miniature.'],best:['Pile dedans.','Allez, on enchaîne.','Rapide et juste, j’adore.'],good:['Ça passe.','OK, on prend.'],
  inaccuracy:['Hmm, bof.','Bon, on a vu mieux.','C’était un pré-coup ou quoi ?'],mistake:['Aïe aïe aïe.','Nooon, pas ça.','Le tchat s’affole.'],miss:['Stop, retour arrière !','C’était cadeau, et c’est parti à la poubelle.','Oh non, la belle occasion.'],blunder:['OUCH.','Bon, on coupe le direct ?','Non. Non non non. Non.'],
  bad:['Oh, cadeau !','Il a fait QUOI ?','Merci, c’est gentil.'],nice:['Pas mal, en face.','OK, respect.']}},
 {id:'naim',n:'Naïm',r:'Le prodige nonchalant. Il gagne en ayant l’air de s’ennuyer.',hi:'Salut. Naïm.',go:'Vas-y, montre.',dash:'J’ai regardé vite fait.',q:{
  brilliant:['Ah ouais. Là, je me redresse.','Bon, j’avoue, c’est beau.','OK, ça m’a réveillé.'],great:['Propre.','Voilà, c’était le coup.','Bien vu, sérieux.'],best:['Normal.','Logique.','Ouais, évidemment.'],good:['Ça va.','Tranquille.'],
  inaccuracy:['Bof.','Mouais, pas fan.','C’est un peu mou.'],mistake:['Hmm. Non.','Ça, ça se paie.','Je me rendormais, et puis ça.'],miss:['C’était gratuit, pourtant.','Il suffisait de se baisser.','Dommage, c’était servi.'],blunder:['Aïe. Même moi, ça me fait mal.','Ouais… non.','On va dire que ce n’est jamais arrivé.'],
  bad:['Il donne, on prend.','Merci bien.','Voilà, il craque.'],nice:['Il se défend, en face.','Ah, enfin un adversaire.']}},
 {id:'baron',n:'Le Baron',r:'Un romantique de 1851. Il donnerait sa dame pour une belle partie.',hi:'Enchanté. On m’appelle le Baron.',go:'Voyons cette bataille, mon cher.',dash:'Mon cher, j’ai étudié tes batailles.',q:{
  brilliant:['Sublime ! Qu’on sonne les trompettes !','Voilà comme on jouait en 1851 !','Un sacrifice ! Mon monocle en tremble.'],great:['Quelle élégance.','Magnifique, tout simplement.','Voilà un coup de grand seigneur.'],best:['Fort bien.','Excellent, poursuivons.','Cela a de l’allure.'],good:['Convenable.','Soit.'],
  inaccuracy:['Un peu timide, ce coup.','Cela manque de panache.','Hum. Passons.'],mistake:['Diable !','Quelle imprudence !','Voilà qui est fâcheux.'],miss:['Une si belle occasion, gâchée !','La gloire était à portée de main !','Quel dommage, quel dommage !'],blunder:['Mes sels ! Vite, mes sels !','Ciel !','Une catastrophe, et sans même un beau sacrifice.'],
  bad:['Ha ! L’adversaire chancelle.','Quelle maladresse de sa part !'],nice:['Un adversaire de qualité, enfin.','Bien joué, je le salue.']}},
 {id:'enzo',n:'Enzo',r:'Coach sportif. Pour lui, une partie se gagne à l’entraînement.',hi:'Salut champion, moi c’est Enzo !',go:'Échauffement terminé, on y va.',dash:'J’ai regardé tes dernières séances.',q:{
  brilliant:['Ouais ! Quelle puissance !','Record personnel, ça !','Là, tu portes lourd.'],great:['Solide, très solide.','Belle exécution.','Ça, c’est l’entraînement qui paie.'],best:['Geste parfait.','On garde ce rythme.','Bonne posture.'],good:['Allez, on continue.','Bonne répétition.'],
  inaccuracy:['Attention à la posture.','Un petit relâchement.','Reste gainé.'],mistake:['Oh là, mauvais appui.','On souffle et on se reconcentre.','Aïe, ça tire.'],miss:['Il fallait pousser, là !','Il restait une répétition !','Oh, juste à portée de main.'],blunder:['Claquage !','Ouh. Ça, on le retravaille demain.','On pose la barre et on respire.'],
  bad:['Il fatigue, en face.','Il a lâché la barre.'],nice:['Il s’est entraîné, lui aussi.','Costaud, en face.']}},
 {id:'victoria',n:'Victoria',f:1,r:'Frimeuse assumée. Elle gagne, et elle te le fait savoir.',hi:'Victoria. Oui, comme la victoire.',go:'Regarde et prends des notes.',dash:'Tu as de la chance, j’avais cinq minutes.',q:{
  brilliant:['Pas mal. On dirait moi.','J’applaudis, et c’est rare.','OK, là, tu brilles presque autant que moi.'],great:['Je l’avais vu, évidemment.','Très chic.','Tu apprends vite, avec moi.'],best:['Je n’aurais pas fait mieux. Enfin, si.','Parfait, comme mes boucles d’oreilles.','La classe.'],good:['Mignon.','Ça ira.'],
  inaccuracy:['Bof. Je fais mieux les yeux fermés.','Un peu fade, non ?','Moi, j’aurais visé plus haut.'],mistake:['Oh non, pas comme ça.','Je vais faire semblant de ne pas avoir vu.','Ça, c’est pas mon style.'],miss:['Moi, je l’avais vu tout de suite.','Tu avais la couronne sous la main.','Servi sur un plateau, et rien.'],blunder:['Pitié, ne dis à personne que je te coache.','J’en ai le chignon qui se défait.','Même en me recoiffant, je ne jouais pas ça.'],
  bad:['Il s’est vu trop beau.','Trop facile. Vas-y, brille.'],nice:['Pas mal. Mais il n’a pas mon allure.','Tiens, il a du style.']}}]
let cur=COACHS[0]
export const coach=()=>cur,setCoach=id=>{cur=COACHS.find(c=>c.id===id)||COACHS[0]}
let T=[]
export function face(mood='calm',k,o={}){const c=o.who||cur,e=h('div.face',{role:'img','aria-label':o.who?c.n:`${c.n}, ${c.f?'ta':'ton'} coach`,style:`--w:${COACHS.indexOf(c)};--m:${Math.max(0,MOODS.indexOf(mood))}${k?`;--fk:var(--${k})`:''}`},h('i'))
  if(!still){T=T.filter(t=>t.e.isConnected||(clearInterval(t.i),false));let n=o.quiet?11+COACHS.indexOf(c)*5:0;const f=()=>{n++;const talk=n<11,blink=!talk&&n%26===0;e.style.setProperty('--f',talk?n%2:blink?2:0)};T.push({e,i:setInterval(f,130)});f()}
  return e}
/* Répliques par situation (voices.txt) : « clé: français = anglais ¦ … », ajoutées aux répliques de base */
{let c;for(const l of VOICES.split('\n')){if(l[0]==='@'){c=COACHS.find(x=>x.id===l.slice(1).trim());c.q??={};continue}
  const i=l.indexOf(':');if(i<1)continue;(c.q[l.slice(0,i)]??=[]).push(...l.slice(i+1).split('¦').map(x=>x.split(' = ')[EN?1:0].trim()))}}
const BAD=['mistake','miss','blunder'],TOP=['best','great','brilliant','excellent'],last=(L,n)=>L[((n%L.length)+L.length)%L.length]
const seedOf=t=>{let h=7;for(const c of String(t))h=(h*31+c.charCodeAt(0))%9973;return h}
/* Ce qui se passe à chaque coup, du plus marquant au plus banal. me = ta couleur, ou null si on ne sait pas. */
function scene(g,i,me,S){const M=g.moves,m=M[i],r=g.rev.moves[i],p=g.rev.moves[i-1],own=!me||m.color===me,end=i===M.length-1,bad=BAD.includes(r.k),q=a=>M[a]?.san&&S.cap[a]==='q',sq=a=>M[a]?.uci.slice(2,4)
  if(own){S.run=TOP.includes(r.k)?S.run+1:r.k==='book'||r.k==='forced'?S.run:0;if(r.k==='blunder')S.bl++;S.min=Math.min(S.min,r.after)}
  const once=k=>!S[k]&&(S[k]=1),lone=q(i)&&!q(i-1)&&!q(i+1)&&!(S.cap[i+1]&&sq(i+1)===sq(i)) // dame prise sans rien rendre
  if(end&&g.end==='mate')return me?(own?'mat':'mated'):'mat'
  if(end&&me){const R=g.h.Result;if(R==='1/2-1/2')return'draw';if(R==='1-0'||R==='0-1')return(R==='1-0')===(me==='w')?'won':'lost'}
  if(own){
    const e=g.evals[i],f=g.evals[i+1],w=m.color==='w'?1:-1
    if(bad&&e?.mate*w>0&&!(f?.mate*w>0))return'missmate'
    if(r.k==='blunder'&&S.bl>1)return'again'
    if(bad)return r.k
    if(m.san.includes('='))return'promo'
    if(r.k==='brilliant'||r.k==='great')return r.k
    if(lone&&r.after>40)return'qwin'
    if(m.clk<20&&once('clock'))return'clock'
    if(S.min<=10&&r.after>=50&&once('back'))return'back'
    if(me&&r.after>=90&&once('lead'))return'lead'
    if(me&&r.after<=10&&once('behind'))return'behind'
    if(/^O-O/.test(m.san))return'castle'
    if(S.run>=6){S.run=-6;return'streak'}
    if(r.phase==='fin'&&once('end'))return'end'
    if(TOP.includes(r.k)&&m.san.endsWith('+')&&i-(S.chk??-9)>8){S.chk=i;return'check'}
    if(r.k==='inaccuracy')return r.k
    S.n++;return r.k==='best'&&S.n%3===0?'best':(r.k==='excellent'||r.k==='good')&&S.n%4===0?'good':null}
  if(lone&&r.after>40)return'qlost'
  if(r.k==='blunder'&&p&&['blunder','mistake'].includes(p.k))return'luck'
  return bad?'bad':['brilliant','great'].includes(r.k)?'nice':null}
const memo=new Map
/* Répliques de toute une partie, choisies à la suite : aucune ne revient avant que toutes celles de la situation aient servi */
export function quips(g,me){const id=[g.id,cur.id,me,g.rev.v].join();if(memo.has(id))return memo.get(id);const S={run:0,bl:0,min:100,n:0,cap:g.moves.map((m,i)=>takes(i?g.moves[i-1].fen:g.start,m.uci))},used={},s0=seedOf(g.id),out=g.moves.map((_,i)=>{const k=scene(g,i,me,S),L=k&&cur.q[k];if(!L)return null;used[k]=(used[k]??s0)+1;return last(L,used[k])})
  if(memo.size>60)memo.clear();memo.set(id,out);return out}
const takes=(fen,uci)=>{const rows=fen.split(' ')[0].split('/'),x=uci.charCodeAt(2)-97,row=rows[8-uci[3]].replace(/\d/g,d=>'.'.repeat(d));return row[x]==='.'?null:row[x].toLowerCase()}
/* Coup libre : on juge seulement le coup */
export const quipFree=(k,own,n)=>{const L=cur.q[own?(k==='excellent'?'good':k):BAD.includes(k)?'bad':['brilliant','great'].includes(k)?'nice':''];return L?last(L,n):null}
/* Au début d'une partie, et sur le tableau de bord. runs = +3 après trois victoires de suite, −3 après trois défaites */
export const opener=(g,me)=>{const R=g.h.Result,k=!me?null:R==='1/2-1/2'?'sd':R==='1-0'||R==='0-1'?((R==='1-0')===(me==='w')?'sw':'sl'):null;return k&&cur.q[k]?cur.q[k][0]:cur.go}
export const greet=run=>{const n=Math.floor(Date.now()/36e5),k=run>=3?'dhot':run<=-3?'dcold':'d',L=k==='d'?[cur.dash,...cur.q.d]:cur.q[k];return last(L,n)}
/* Choix du coach : un visage par personnage, et un exemple de ce qu'il dirait d'une gaffe */
export function coachPick(id,on){const box=h('div.cpick'),paint=()=>{const c=COACHS.find(x=>x.id===id)||COACHS[0]
    box.replaceChildren(h('div.cps',{role:'group','aria-label':'Choix du coach'},COACHS.map(x=>h('button',{type:'button','aria-pressed':String(x===c),onclick:()=>{id=x.id;paint();on(id);box.querySelector('[aria-pressed=true]').focus()}},face(x===c?'smile':'calm',null,{who:x,quiet:x!==c}),h('span',{},x.n)))),
      h('p.dim',{},c.r,` Devant une gaffe : « ${c.q.blunder[0]} »`))}
  paint();return box}
