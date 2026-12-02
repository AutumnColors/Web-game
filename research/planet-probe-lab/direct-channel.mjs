import {characterProbes,charValue,dot,integerRound} from './characters.mjs';
const H=characterProbes.find(g=>g.table.id==='alt5').table,G=characterProbes.find(g=>g.table.id==='M11').table;
export const sourceNames=['1','3','3′','4','5'],targetNames=['1','10a','10b','10c','11','16a','16b','44','45','55'];
export const sourceClasses=H.classes.map(c=>c.name),targetClasses=G.classes.map(c=>c.name);
// A5 embeds via PSL(2,11). Each nonidentity order present has a unique M11 class.
// Induced value at g = |C_G(g)| sum_{H classes f(h)=g} chi(h)/|C_H(h)|.
export const fusion=H.classes.map(c=>G.classes.findIndex(d=>parseInt(d.name)===parseInt(c.name)));
export const transmitter=G.classes.map((d,j)=>H.classes.map((c,i)=>fusion[i]===j?Number(d.cent)/Number(c.cent):0));
export const sent=H.chars.map(r=>r.map(x=>{const [re,im]=charValue(H,x);if(im!==0)throw Error('Unexpected complex input');return re}));
export function transmit(v){if(v.length!==5)throw Error('Expected five class values');return transmitter.map(r=>r.reduce((s,x,i)=>s+x*v[i],0))}
export const received=sent.map(transmit);
export const coefficients=received.map(r=>G.chars.map(c=>{const [re,im]=dot(G,r.map(v=>[v,0]),c.map(v=>charValue(G,v)));if(Math.abs(re-Math.round(re))>1e-5||Math.abs(im)>1e-5||re< -1e-5)throw Error('Invalid induced multiplicity');return integerRound(re)}));
export const result={sourceNames,targetNames,sourceClasses,targetClasses,fusion,transmitter,sent,received,coefficients,rank:transmitter.filter(r=>r.some(x=>x!==0)).length,kernelClass:[0,0,0,1,-1],kernelRepresentation:[0,1,-1,0,0]};
