import DICT from'i18n-en'
/* Deux réglages indépendants : la langue des textes, et les lettres des pièces dans les coups (Cf3 ou Nf3).
   La compilation (i18n/scan.mjs) remplace chaque phrase du code par $t(…) ou $f(…). */
const get=k=>{try{return localStorage.getItem(k)}catch{return null}},ok=x=>x==='fr'||x==='en'
const auto=/^fr/i.test(navigator.language||'fr')?'fr':'en'
export const LANG=ok(get('contrecoup-lang'))?get('contrecoup-lang'):auto,NOTE=ok(get('contrecoup-coups'))?get('contrecoup-coups'):LANG,EN=LANG==='en'
/* Garde le choix pour le prochain chargement ; renvoie vrai si la page doit être rechargée */
export function keep(lang,note){try{localStorage.setItem('contrecoup-lang',lang);localStorage.setItem('contrecoup-coups',note)}catch{return false}
  return get('contrecoup-lang')===lang&&get('contrecoup-coups')===note&&(lang!==LANG||note!==NOTE)}
const F={K:'R',Q:'D',R:'T',B:'F',N:'C'},E={R:'K',D:'Q',T:'R',F:'B',C:'N'}
export const fr=s=>!s?'':NOTE==='en'?s:s.replace(/[KQRBN]/g,c=>F[c])
/* Les coups cités dans une phrase, écrite avec les lettres de sa langue */
export const prose=NOTE===LANG?s=>s:s=>EN?s.replace(/(^|[^A-Za-zÀ-ÿ])([KQRBN])(?=[a-h]?[1-8]?x?[a-h][1-8])/g,(_,a,b)=>a+F[b]):s.replace(/(^|[^A-Za-zÀ-ÿ])([RDTFC])(?=[a-h]?[1-8]?x?[a-h][1-8])/g,(_,a,b)=>a+E[b])
const memo=new Map
export function $t(k,sec){const id=(sec||'')+'\0'+k;let v=memo.get(id);if(v==null){v=prose(EN?(sec&&DICT[sec]?.[k])??DICT[''][k]??k:k);memo.set(id,v)}return v}
export const $f=(k,a,sec)=>$t(k,sec).replace(/\{(\d+)\}/g,(_,i)=>a[i])
/* Textes des leçons : seuls les titres et les commentaires { } sont convertis, pas les coups à jouer */
export function lessonText(id){const t=document.getElementById(EN?id+'-en':id).textContent;return NOTE===LANG?t:t.split('\n').map(l=>/^[#%!@=] /.test(l)?prose(l):l.replace(/\{[^}]*\}/g,prose)).join('\n')}
