import{parseTree}from'./tree.js'
import{START,epd}from'./core.js'
/* Répertoire : un arbre par couleur, une seule réponse par position. */
export function parseRep(txt){
  const T=[];for(const b of txt.trim().split(/\n(?== )/)){const[h,...r]=b.split('\n'),[id,side,name,sub]=h.slice(2).split('|')
    T.push({id,side,name,sub,steps:r.join('\n').split(/^% /m).slice(1).map(x=>{const[t,...m]=x.split('\n'),[sid,sn]=t.split('|'),body=m.join('\n'),idea=(/^! (.*)$/m.exec(body)||[])[1]||''
      return{id:sid,name:sn,idea,lines:body.split(/^# /m).slice(1).map((y,i)=>{const[n,...mv]=y.split('\n'),tr=parseTree(mv.join(' ')),moves=[];let c=tr;while(c.kids[0]){c=c.kids[0];moves.push({san:c.san,uci:c.uci,fen:c.fen,color:c.color,note:c.note})}
        return{id:sid+'.'+i,name:n.trim(),moves}})}})})}
  // Fusion : cartes (position -> coup attendu) et notes partagées
  const M={w:{},b:{}},bad=[]
  for(const t of T)for(const s of t.steps)for(const l of s.lines){l.side=t.side;l.track=t.id;l.step=s.id;let f=START
    l.moves.forEach((m,i)=>{const k=epd(f);m.key=k;m.from=f;const n=M[t.side][k]??={fen:f,side:f.split(' ')[1],kids:{},step:s.id,track:t.id};const c=n.kids[m.uci]??={san:m.san,uci:m.uci,fen:m.fen,note:''};if(m.note&&!c.note)c.note=m.note
      if(m.color===t.side){if(n.mv&&n.mv!==m.uci)bad.push(`${l.name}: ${m.san} contre ${n.kids[n.mv].san}`);n.mv??=m.uci}f=m.fen})}
  for(const t of T)for(const s of t.steps)for(const l of s.lines)l.moves.forEach(m=>m.note=m.note||M[t.side][m.key].kids[m.uci].note)
  return{tracks:T,map:M,bad}}
