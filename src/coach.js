import{h}from'./ui.js'
/* Les coachs : une planche de 3 images (repos, parle, yeux fermés) × 6 humeurs, un personnage à côté de l'autre.
   Les explications sont les mêmes pour tous : seul le ton change, avec une petite phrase avant l'explication. */
const MOODS=['calm','smile','sly','wow','worry','shock'],still=matchMedia('(prefers-reduced-motion:reduce)').matches
export const COACHS=[
 {id:'mona',n:'Mona',f:1,r:'Calme et précise, elle va droit à l’explication.',hi:'Salut, moi c’est Mona.',go:'On regarde cette partie ensemble.',dash:'J’ai relu tes parties.'},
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
/* La petite phrase du coach avant l'explication. mine = c'est ton coup (ou on ne sait pas qui tu es) ; n = numéro du coup */
export function quip(k,mine,n,c=cur){const q=c.q;if(!q)return null
  const key=mine?{excellent:'good'}[k]||k:['mistake','miss','blunder'].includes(k)?'bad':['brilliant','great'].includes(k)?'nice':null,L=q[key]
  if(!L||(key==='best'&&n%3)||(key==='good'&&n%4))return null
  return L[(n*7+(n>>2))%L.length]}
/* Choix du coach : un visage par personnage, et un exemple de ce qu'il dirait d'une gaffe */
export function coachPick(id,on){const box=h('div.cpick'),paint=()=>{const c=COACHS.find(x=>x.id===id)||COACHS[0]
    box.replaceChildren(h('div.cps',{role:'group','aria-label':'Choix du coach'},COACHS.map(x=>h('button',{type:'button','aria-pressed':String(x===c),onclick:()=>{id=x.id;paint();on(id);box.querySelector('[aria-pressed=true]').focus()}},face(x===c?'smile':'calm',null,{who:x,quiet:x!==c}),h('span',{},x.n)))),
      h('p.dim',{},c.r,c.q&&` Devant une gaffe : « ${c.q.blunder[0]} »`))}
  paint();return box}
