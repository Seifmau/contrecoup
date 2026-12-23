import{Chess}from'chess.js'
import{splitPgn,START}from'./core.js'
const clean=t=>t.replace(/\[%[^\]]*\]/g,'').replace(/\s+/g,' ').trim()
// PGN avec variantes -> arbre {fen, intro, kids:[{san,uci,fen,color,note,kids}]}
export function parseTree(body,start){
  const root={fen:start||START,note:'',kids:[]};let cur=root,prev=null,pre='';const st=[]
  for(const m of body.matchAll(/\{([^}]*)\}|;[^\n]*|\(|\)|\$\d+|[^\s(){};]+/g)){const t=m[0]
    if(t[0]==='{'){const c=clean(m[1]);if(c){if(st.length&&cur===st.at(-1)[2])pre=c;else cur.note=(cur.note?cur.note+' ':'')+c}continue}
    if(t==='('){if(!prev)throw new Error('variante illisible');st.push([cur,prev,prev]);cur=prev;prev=null;continue}
    if(t===')'){[cur,prev]=st.pop();continue}
    if(t[0]===';'||t[0]==='$'||/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t))continue
    const s=t.replace(/^\d+\.+/,'').replace(/[?!]+$/,'');if(!s||/^\.+$/.test(s))continue
    const c=new Chess(cur.fen),v=c.move(s),n={san:v.san,uci:v.from+v.to+(v.promotion||''),fen:c.fen(),color:v.color,note:pre,kids:[]};pre=''
    const same=cur.kids.find(k=>k.uci===n.uci);if(same){prev=cur;cur=same}else{cur.kids.push(n);prev=cur;cur=n}
  }
  return root}
const strip=n=>({san:n.san,uci:n.uci,fen:n.fen,color:n.color,note:n.note})
function lines(root,side,book,cap){
  const out=[];(function go(n,path){
    if(out.length>=cap)return
    if(!n.kids.length){if(path.length)out.push(path);return}
    n.kids.forEach((k,i)=>{if(book&&i)return
      const m=strip(k);if(book&&k.color===side&&n.kids.length>1)m.no=Object.fromEntries(n.kids.slice(1).filter(x=>x.note||x.kids[0]?.note).map(x=>[x.uci,x.note||x.kids[0].note]))
      go(k,[...path,m])})})(root,[])
  return out}
export function studyToCourse(text,meta={}){
  const L=[];let H0={},intro=''
  splitPgn(text+'\n').forEach(({tags,body},ci)=>{const H={};for(const m of tags.matchAll(/\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]/g))H[m[1]]=m[2].replace(/\\(.)/g,'$1')
    if(H.Variant&&!/^(standard|from position)$/i.test(H.Variant))return;if(!H0.StudyName)H0=H
    let t;try{t=parseTree(body,H.FEN)}catch{return}
    const side=H.Orientation==='black'?'b':'w',name=(H.ChapterName||H.Event||'Chapitre '+(ci+1)).trim(),book=H.ChapterMode==='gamebook'
    const ls=lines(t,side,book,40).filter(p=>p.some(m=>m.color===side));if(!ls.length){if(t.note&&!intro)intro=t.note;return}
    ls.forEach((moves,i)=>{const dev=i?moves.findIndex((m,j)=>m.uci!==ls[i-1][j]?.uci):-1,d=moves[dev]
      L.push({id:ci+'.'+i,name:ls.length>1?`${name} (${i+1})`:name,from:d?{ply:dev}:null,side,intro:i?'':t.note,start:t.fen,moves})})})
  if(!L.length)throw new Error("Cette étude ne contient pas de ligne d'ouverture exploitable")
  const n={w:0,b:0};L.forEach(l=>n[l.side]++)
  return{id:meta.id||'e'+Date.now().toString(36),name:meta.name||H0.StudyName||(H0.Event||'Étude').split(':')[0],side:n.b>n.w?'b':'w',intro:meta.intro||'',author:meta.author||(H0.Annotator||'').split('/').pop(),url:meta.url,study:true,lines:L}}
export function builtin(txt){return txt.trim().split(/\n(?=@ )/).map(b=>{const[h,...r]=b.split('\n'),[id,side,name,match,intro]=h.slice(2).split('|')
  return{id,side,name,intro,match:match?match.split(';'):[],lines:r.join('\n').split(/^# /m).slice(1).map((x,i)=>{const[t,...m]=x.split('\n'),[n,s]=t.split('|'),tr=parseTree(m.join(' '))
    return{id:String(i),name:n.trim(),side:s||side,intro:'',start:START,moves:lines(tr,s||side,true,1)[0]}})}})}
