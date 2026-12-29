// Prépare data/puzzles.bin à partir d'une sélection de la base de puzzles Lichess (CC0) : node outils/puzzles.mjs sel.json
import fs from'fs';import zlib from'zlib';import{Chess}from'chess.js'
import{THEMES,A62}from'../src/pzcode.js'
const src=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=[],seen=new Set;let bad=0
for(const[id,fen,mv,r,th]of src){try{
  if(!/^[0-9A-Za-z]{5}$/.test(id)||seen.has(id))throw 0
  const c=new Chess(fen),M=mv.split(' '),ix=[];if(M.length<2||M.length%2)throw 0
  for(const u of M){const L=c.moves({verbose:true}).map(m=>m.from+m.to+(m.promotion||'')).sort(),i=L.indexOf(u);if(i<0)throw 0;ix.push(i);c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}
  if(/mate/.test(th)&&!/backRankMate/.test(th)&&/mateIn/.test(th)&&!c.isCheckmate())throw 0
  seen.add(id);out.push({id,fen,ix,r,th:th.split(' ')})}catch{bad++}}
out.sort((a,b)=>a.r-b.r||(a.id<b.id?-1:1))
const occ=[],pcs=[],fl=[],ln=[],mv=[],ids=[],dr=[],tm=[];let p=out[0].r;const P='PNBRQKpnbrqk'
for(const z of out){const[b,t,cas,ep]=z.fen.split(' ');const sq=[...b.replace(/\//g,'').replace(/\d/g,d=>'.'.repeat(d))],N=[]
  for(let i=0;i<64;i+=8){let v=0;for(let j=0;j<8;j++)if(sq[i+j]!=='.'){v|=1<<j;N.push(P.indexOf(sq[i+j]))}occ.push(v)}
  for(let i=0;i<N.length;i+=2)pcs.push(N[i]|(N[i+1]??0)<<4)
  fl.push((t==='b'?1:0)|[...'KQkq'].reduce((v,c,i)=>v|(cas.includes(c)?2<<i:0),0),ep==='-'?0:ep.charCodeAt(0)-96)
  ln.push(z.ix.length);mv.push(...z.ix);let n=0;for(const c of z.id)n=n*62+A62.indexOf(c);ids.push(n&255,n>>>8&255,n>>>16&255,n>>>24&255)
  dr.push(z.r-p);p=z.r;let m=[0,0,0,0,0];THEMES.forEach((k,i)=>{if(z.th.includes(k))m[i>>3]|=1<<(i&7)});tm.push(...m)}
if(Math.max(...dr)>255||THEMES.length>40)throw'format'
const head=Buffer.alloc(16);head.writeUInt32LE(out.length,0);head.writeUInt32LE(out[0].r,4);head.writeUInt32LE(pcs.length,8);head.writeUInt32LE(mv.length,12)
const raw=Buffer.concat([head,...[dr,ids,occ,fl,ln,tm,pcs,mv].map(a=>Buffer.from(a))]),z=zlib.deflateRawSync(raw,{level:9});fs.writeFileSync('data/puzzles.bin',z)
console.log(out.length,'puzzles, rejetés',bad,'|',(raw.length/1e6).toFixed(2),'Mo →',(z.length/1e6).toFixed(2),'Mo')
