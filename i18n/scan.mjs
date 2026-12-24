/* Repère toutes les phrases du code : chaque texte français devient une clé, les ${…} deviennent {0}, {1}… */
import{parse}from'acorn';import{ancestor}from'acorn-walk'
export function scan(src){const out=[]
  ancestor(parse(src,{ecmaVersion:'latest',sourceType:'module'}),{
    Literal(n,_,A){if(typeof n.value!=='string')return;const p=A[A.length-2]
      if(/^(Import|Export)/.test(p.type)||(p.type==='Property'&&p.key===n&&!p.computed)||(p.type==='MemberExpression'&&p.property===n))return
      if(p.type==='CallExpression'&&['h','$','S','D'].includes(p.callee.name)&&p.arguments[0]===n)return
      out.push({n,key:n.value,t:0})},
    TemplateLiteral(n,_,A){if(A[A.length-2].type==='TaggedTemplateExpression')return;let k='';n.quasis.forEach((q,i)=>{k+=q.value.cooked+(i<n.expressions.length?`{${i}}`:'')});out.push({n,key:k,t:1})}})
  return out}
export function rewrite(src,has,sec){const E=[],z=sec?`,${JSON.stringify(sec)}`:''
  for(const{n,key,t}of scan(src)){if(!has(key))continue
    if(!t){E.push([n.start,n.end,`$t(${JSON.stringify(key)}${z})`]);continue}
    const X=n.expressions;if(!X.length){E.push([n.start,n.end,`$t(${JSON.stringify(key)}${z})`]);continue}
    E.push([n.start,X[0].start,`$f(${JSON.stringify(key)},[`]);for(let i=1;i<X.length;i++)E.push([X[i-1].end,X[i].start,',']);E.push([X.at(-1).end,n.end,`]${z})`])}
  E.sort((a,b)=>b[0]-a[0]);let s=src;for(const[a,b,r]of E)s=s.slice(0,a)+(r[0]==='$'&&/[\w$]/.test(s[a-1]||'')?' ':'')+r+s.slice(b);return s}
