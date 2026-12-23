/* Correspondance chess.com ↔ Lichess, d'après l'enquête publique de ChessGoals (juillet 2026). Repère : classement blitz chess.com. */
const B=[500,700,900,1100,1300,1500,1700,1900,2100,2300,2600,3000]
const CC={Blitz:B,Bullet:[550,685,840,1010,1195,1385,1590,1795,2005,2215,2530,2915],Rapide:[815,995,1170,1340,1500,1655,1800,1935,2055,2165,2300,2430]}
const LI={Blitz:[1090,1225,1360,1490,1620,1755,1885,2015,2145,2275,2475,2745],Bullet:[1060,1180,1305,1445,1585,1735,1890,2050,2215,2380,2635,2970],Rapide:[1290,1425,1555,1680,1795,1905,2015,2115,2215,2310,2445,2615]}
const T=s=>CC[s]?s:'Rapide'
function map(x,a,b){const n=a.length;let i=0;while(i<n-2&&x>a[i+1])i++;return b[i]+(x-a[i])*(b[i+1]-b[i])/(a[i+1]-a[i])}
export const toLi=(r,speed)=>Math.max(400,map(r,CC[T(speed)],LI[T(speed)]))
export const toCc=(r,speed)=>Math.max(100,map(r,LI[T(speed)],CC[T(speed)]))
