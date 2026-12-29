/* Format compact des puzzles : voir outils/puzzles.mjs. Les coups sont le rang dans la liste triée des coups légaux. */
export const A62='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
export const THEMES=['mateIn1','mateIn2','mateIn3','mateIn4','mateIn5','backRankMate','smotheredMate','fork','pin','skewer','discoveredAttack','doubleCheck','deflection','attraction','clearance','interference','intermezzo','capturingDefender','hangingPiece','trappedPiece','xRayAttack','sacrifice','quietMove','defensiveMove','zugzwang','promotion','advancedPawn','enPassant','exposedKing','kingsideAttack','queensideAttack','attackingF2F7','pawnEndgame','rookEndgame','bishopEndgame','knightEndgame','queenEndgame','queenRookEndgame','mate','endgame']
export function readBank(u8){const D=new DataView(u8.buffer,u8.byteOffset),n=D.getUint32(0,true),r0=D.getUint32(4,true),np=D.getUint32(8,true);let o=16;const cut=k=>u8.subarray(o,o+=k)
  const dr=cut(n),ids=cut(4*n),occ=cut(8*n),fl=cut(2*n),ln=cut(n),tm=cut(5*n),pcs=cut(np),mv=u8.subarray(o),R=new Uint16Array(n),po=new Uint32Array(n),mo=new Uint32Array(n);let r=r0,p=0,m=0
  const bits=v=>{let c=0;while(v){c+=v&1;v>>=1}return c}
  for(let i=0;i<n;i++){R[i]=r+=dr[i];po[i]=p;mo[i]=m;let k=0;for(let j=0;j<8;j++)k+=bits(occ[8*i+j]);p+=k+1>>1;m+=ln[i]}
  const id=i=>{let v=(ids[4*i]|ids[4*i+1]<<8|ids[4*i+2]<<16)+ids[4*i+3]*16777216,s='';for(let k=0;k<5;k++){s=A62[v%62]+s;v=Math.floor(v/62)}return s}
  let map=null;const find=x=>{if(!map){map=new Map;for(let i=0;i<n;i++)map.set(id(i),i)}return map.get(x)}
  const themes=i=>THEMES.filter((_,k)=>tm[5*i+(k>>3)]>>(k&7)&1)
  const get=i=>{let k=0,f='';for(let y=0;y<8;y++){let e=0;for(let x=0;x<8;x++){if(occ[8*i+y]>>x&1){if(e)f+=e;e=0;const b=pcs[po[i]+(k>>1)];f+='PNBRQKpnbrqk'[k&1?b>>4:b&15];k++}else e++}if(e)f+=e;if(y<7)f+='/'}
    const w=fl[2*i],ep=fl[2*i+1],b=w&1,cas=[...'KQkq'].filter((_,j)=>w>>j+1&1).join('')||'-'
    return{i,id:id(i),r:R[i],th:themes(i),fen:`${f} ${b?'b':'w'} ${cas} ${ep?String.fromCharCode(96+ep)+(b?3:6):'-'} 0 1`,ix:[...mv.subarray(mo[i],mo[i]+ln[i])]}}
  return{n,R,id,find,themes,get}}
