(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.SpectrumFamilies=api;})(globalThis,function(){
"use strict";
const minus="−";
function gcd(a,b){while(b){[a,b]=[b,a%b];}return Math.abs(a);}
function radical(d){let f=1,n=Math.abs(d);for(let p=2;p*p<=n;p++)while(n%(p*p)===0){n/=p*p;f*=p;}return {f,n,imag:d<0};}
function quadratic(a,d,sign){const {f,n,imag}=radical(d);const r=(f===1?"":f)+(imag?"i":"")+(n===1?"":"√"+n);return {re:(a+(imag?0:sign*Math.sqrt(d)))/2,im:imag?sign*Math.sqrt(-d)/2:0,label:"("+String(a).replace("-",minus)+(sign<0?minus:"+")+r+")/2"};}
function distinctOdd(n){const out=[];function walk(left,last,parts){if(!left){out.push(parts);return;}for(let p=last+2;p<=left;p+=2)walk(left-p,p,[...parts,p]);}walk(n,-1,[]);return out;}
function alternating(n){const values=[];for(const p of distinctOdd(n)){const a=(-1)**((n-p.length)/2),d=a*p.reduce((x,y)=>x*y,1);for(const s of [-1,1]){const z=quadratic(a,d,s);if(z.im===0&&Number.isInteger(z.re))continue;values.push({...z,proof:"Split class with distinct odd cycle lengths "+p.join("+")});}}return values;}
function cyclic(p){return Array.from({length:p-1},(_,i)=>{const k=i+1;return {re:Math.cos(2*Math.PI*k/p),im:Math.sin(2*Math.PI*k/p),label:"e^(2πi·"+k+"/"+p+")",proof:"Degree-one character on a generator"};}).filter(z=>!(Math.abs(z.im)<1e-10&&Math.abs(z.re-Math.round(z.re))<1e-10));}
function cosLabel(s,k,m){
 if(m===5){const a=-s,b=k===1?s:-s;return "("+String(a).replace("-",minus)+(b<0?minus:"+")+"√5)/2";}
 if(m===10){const a=s,b=k===1?s:-s;return "("+String(a).replace("-",minus)+(b<0?minus:"+")+"√5)/2";}
 if(m===8||m===12){const b=s*(k===1?1:-1);return (b<0?minus:"")+"√"+(m===8?2:3);}
 return (s<0?minus:"")+"2cos(2π·"+k+"/"+m+")";
}
function psl2(q){const values=[],g=q%2?2:1;for(const [m,s] of [[(q-1)/g,1],[(q+1)/g,-1]])for(let k=1;k<=Math.floor(m/2);k++){if(m<3)continue;const v=s*2*Math.cos(2*Math.PI*k/m);if(Math.abs(v-Math.round(v))<1e-10)continue;const h=gcd(k,m);values.push({re:v,im:0,label:cosLabel(s,k/h,m/h),proof:"Semisimple torus of order "+m});}
 if(q%2){const a=q%4===1?1:-1,d=a*q;for(const sign of [-1,1]){const z=quadratic(a,d,sign);if(z.im||!Number.isInteger(z.re))values.push({...z,proof:"Exceptional characters on unipotent classes"});}}return values;}
function symbolic(label,bases){if(label.startsWith("ζ_"))return label.replace(/^ζ_(\d+)\^(\d+)$/,"e^(2πi·$2/$1)");const tokens=[...bases].sort((a,b)=>b.name.length-a.name.length);let s=label.replace(/−/g,"-");const re=new RegExp(tokens.map(b=>b.name.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,"\\$&")).join("|"),"g");if(!tokens.length)return label;
 // Quadratic ATLAS names have a fixed meaning; expand linear combinations without numerical inference.
 const m=s.match(/^([+-]?\d*)(b\d+|r\d+|i\d*|i)(\*)?([+-]\d+)?$/);
 if(m){const base=tokens.find(b=>b.name===m[2]);if(base){let k=m[1]==="-"?-1:m[1]==="+"||m[1]===""?1:Number(m[1]),a=Number(m[4]||0);const type=m[2][0],n=Number(m[2].slice(1)||1),conj=m[3]?-1:1;const imag=type==="i"||(type==="b"&&base.def.includes("i"));const factor=k*conj,rad=(imag?"i":"")+(n===1?"":"√"+n);
 if(type==="b"){const c=2*a-k,abs=Math.abs(factor),term=(abs===1?"":abs)+rad;return "("+(c===0?"":String(c))+(factor<0?minus:c===0?"":"+")+term+")/2";}
 const abs=Math.abs(factor),term=(abs===1?"":abs)+rad;return (a===0?"":String(a))+(factor<0?minus:a===0?"":"+")+term;}}
 // For higher-degree ATLAS symbols, retain their exact root-of-unity definitions and Galois operation.
 const extended=new RegExp(re.source+"(?:\\*(\\d+)?)?","g");
 return s.replace(extended,(v,k)=>{const b=tokens.find(t=>v===t.name||v.startsWith(t.name+"*"));if(!b)return v;let def=b.def;if(v.includes("*")){if(!k)return v;let found=false;def=def.replace(/ζ_\{(\d+)\}(?:\^\{(\d+)\})?/g,(_,N,e)=>{found=true;const x=(Number(e||1)*Number(k))%Number(N);return x===0?"1":"ζ_{"+N+"}"+(x===1?"":"^{"+x+"}");});if(!found)return "σ_"+k+"("+def+")";}return "("+def+")";}).replace(/-/g,minus);
}
return {alternating,cyclic,psl2,symbolic,distinctOdd};
});