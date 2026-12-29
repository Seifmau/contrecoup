// Assemble les cours : node outils/cours.mjs [banque brute]   data/cours/*.txt (français¦anglais) → src/cours.txt et i18n/cours.en.txt
import fs from'fs';import{createRequire}from'module';const{Chess}=createRequire('/home/claude/app/')('chess.js')
const P=new Map(JSON.parse(fs.readFileSync(process.argv[2]||'/home/claude/puz/raw.json')).map(p=>[p.PuzzleId,p])),out={fr:[],en:[]};let sol=null,err=0
for(const f of fs.readdirSync('data/cours').sort())for(const L of fs.readFileSync('data/cours/'+f,'utf8').split('\n')){if(!L.trim())continue
  let l=L;if(l[0]==='&'){const p=P.get(l.slice(1).trim());if(!p){console.log('puzzle inconnu',l);err++;continue}const c=new Chess(p.FEN),u=p.Moves.split(' '),mv=x=>c.move({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]});mv(u[0]);l=`@${c.fen()}|${u[0]}|${p.GameUrl.replace('https://lichess.org/','')}`;sol=u.slice(1).map(x=>mv(x).san).join(' ')}
  else if(l[0]==='@')sol=null
  else if(l.startsWith('?|')){if(!sol){console.log('pas de solution',l);err++}l='?'+sol+l.slice(1)}
  const S=l[0]==='@'||l[0]==='!'?null:l.split('|').map(x=>x.split('¦'));if(S)for(const x of S)if(x.length>2){console.log('trop de ¦',l.slice(0,90));err++}
  // les coups de pièces cités dans le texte passent entre accolades : l'app les écrit dans la notation choisie
  if(S)S.forEach((x,i)=>{if(i||'>q'.includes(l[0]))for(let j=0;j<x.length;j++)x[j]=x[j].replace(/(\{[^}]*\}|\[[^\]]*\])|(?<![\w{])((?:\.\.\.)?[KQRBN][a-h1-8]?x?[a-h][1-8][+#]?)(?!\w)/g,(m,k,v)=>k||`{${v}}`)})
  if(S&&S.some(x=>x.length===1&&/[a-zà-ÿ]{4,} [a-zà-ÿ]{2,}/i.test(x[0]))){console.log('traduction manquante',l.slice(0,140));err++}
  out.fr.push(S?S.map(x=>x[0]).join('|'):l);out.en.push(S?S.map(x=>x[1]&&x[0][0]==='*'&&x[1][0]!=='*'?'*'+x[1]:(l[0]==='>'&&x[1]?(/^>(\[[^\]]*\]\s*)?/.exec(x[0])[0]+x[1]):l[0]==='q'&&x===S[0]&&x[1]?'q'+x[1]:x[1]??x[0])).join('|'):l)}
fs.writeFileSync('src/cours.txt',out.fr.join('\n')+'\n');fs.writeFileSync('i18n/cours.en.txt',out.en.join('\n')+'\n');console.log(out.fr.length,'lignes',err,'problèmes')
