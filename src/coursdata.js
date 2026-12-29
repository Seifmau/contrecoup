/* Le programme des cours, au format texte (voir data/cours et outils/cours.mjs).
   = module, - leçon, @ position, > explication, + coups montrés, ? coup à trouver, ~ un bon coup au choix, x coup qui échoue, c cases à cliquer, q question, ! exercices, p partie contre l'ordinateur */
export function parseCours(t){const M=[];let m,l,o
  for(const raw of t.split('\n')){const L=raw.trimEnd();if(!L)continue;const k=L[0],p=L.slice(1).split('|'),nl=s=>(s||'').replace(/\\n/g,'\n')
    if(k==='=')M.push(m={id:p[0],name:p[1],sub:p[2],lessons:[]})
    else if(k==='-')m.lessons.push(l={id:p[0],name:p[1],min:+p[2],idea:p[3],mod:m.id,steps:[]})
    else if(k==='@'){const f=/^(?:([wb]):)?(.+)$/.exec(p[0]);o={fen:f[2],side:f[1]||f[2].split(' ')[1],last:p[1]||null,game:p[2]||null}}
    else if(k==='>'){const a=/^\[([^\]]*)\]\s*/.exec(p[0]),z=a?a[1].split(' '):[];l.steps.push({t:'say',...o,arrows:z.filter(x=>x.length===4),marks:z.filter(x=>x[2]==='!').map(x=>x.slice(0,2)),text:nl(p[0].slice(a?a[0].length:0))})}
    else if(k==='+')l.steps.push({t:'show',...o,line:p[0].split(' '),text:nl(p[1])})
    else if(k==='?')l.steps.push({t:'ask',...o,line:p[0].split(' ').map(x=>x.split('/')),q:nl(p[1]),ok:nl(p[2]),hint:nl(p[3]),bad:{}})
    else if(k==='~')l.steps.push({t:'soft',...o,good:p[0].split(','),q:nl(p[1]),ok:nl(p[2]),hint:nl(p[3]),bad:{}})
    else if(k==='x'){const s=l.steps.findLast(x=>x.bad);s.bad[p[0]]=nl(p[1])}
    else if(k==='c')l.steps.push({t:'tap',...o,spec:p[0],q:nl(p[1]),ok:nl(p[2])})
    else if(k==='q')l.steps.push({t:'quiz',...o,q:nl(p[0]),a:p.slice(1,-1).map(x=>({ok:x[0]==='*',l:x.replace(/^\*/,'')})),ok:nl(p.at(-1))})
    else if(k==='!'){const[a,n]=p[0].split(' ');l.steps.push({t:'drill',themes:a.split(','),n:+n})}
    else if(k==='p')l.steps.push({t:'play',...o,goal:p[0],text:nl(p[1])})}
  return M}
