/* Écriture stable : deux carnets identiques donnent toujours le même texte, quel que soit l'ordre des clés */
export const js=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(p=>[p,v[p]])):v)
/* Deux versions d'une même fiche : la plus travaillée l'emporte. À égalité, un choix fixe, le même sur tous les appareils. */
export const top=(a,b)=>!a?b:!b?a:(a.n||0)!==(b.n||0)?((b.n||0)>(a.n||0)?b:a):js(b)>js(a)?b:a
