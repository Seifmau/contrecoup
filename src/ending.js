import{Chess}from'chess.js'
import{epd}from'./core.js'
/* Comment la partie s'est terminée, d'après le site (balise Termination) et la position finale. */
const T={mat:'Échec et mat',abandon:'Abandon',temps:'Perdu au temps',quit:'Partie quittée',regle:'Règle du site',pat:'Pat',rep:'Répétition',mater:'Matériel insuffisant',c50:'Règle des 50 coups',accord:'Nulle par accord',tempsnul:'Temps écoulé, nulle',nulle:'Nulle'}
const P={mat:'par mat',abandon:'par abandon',temps:'au temps',quit:'partie quittée',regle:'règle du site'}
const memo=new WeakMap
export function ending(g){if(memo.has(g))return memo.get(g);const o=find(g);memo.set(g,o);return o}
function find(g){const t=(g.h.Termination||'').toLowerCase(),r=g.h.Result,n=Math.ceil(g.moves.length/2),out=k=>k&&{k,t:T[k],p:P[k],n}
  if(g.end==='mate')return out('mat')
  if(r==='1/2-1/2'){if(/repetition/.test(t))return out('rep');if(/stalemate/.test(t))return out('pat');if(/agreement/.test(t))return out('accord');if(/50|fifty/.test(t))return out('c50');if(/time/.test(t))return out('tempsnul');if(/insufficient/.test(t))return out('mater')
    try{const f=g.moves.at(-1).fen,c=new Chess(f);if(c.isStalemate())return out('pat');if(c.isInsufficientMaterial())return out('mater');const s={};for(const m of g.moves){const k=epd(m.fen);s[k]=(s[k]||0)+1}if(s[epd(f)]>=3)return out('rep');if(+f.split(' ')[4]>=100)return out('c50')}catch{}
    return out(t?'accord':'nulle')}
  if(r!=='1-0'&&r!=='0-1')return null
  if(/time/.test(t))return out('temps');if(/abandon/.test(t))return out('quit');if(/rules/.test(t))return out('regle');if(/resign/.test(t)||t==='normal'||g.side)return out('abandon')
  return{k:'?',t:'',p:'',n}}
