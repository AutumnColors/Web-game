import {characterProbes,charValue,dot,powerIndex} from './characters.mjs';
export const groups=characterProbes.filter(g=>/^char-M/.test(g.id));
export const ids=groups.map(g=>g.table.id);
// GAP tutorial explicitly supplies the two M11->M12 maps. Other maps
// are compatible candidates calculated from centralizer, power and character constraints.
// Known subgroup pairs only; table compatibility does NOT prove a subgroup exists.
export const fusions={
'M11/M12':{maps:[[1,3,4,7,8,10,12,12,15,14],[1,3,4,6,8,10,11,11,14,15]],verified:true,labels:['GAP class 1','GAP class 2']},
'M11/M23':{maps:[[1,2,3,4,5,6,9,9,10,11],[1,2,3,4,5,6,9,9,11,10]]},
'M11/M24':{maps:[[1,2,4,7,9,10,14,14,16,16]]},
'M12/M24':{maps:[[1,3,2,4,5,7,7,9,11,10,14,14,15,16,16]]},
'M22/M23':{maps:[[1,2,3,4,4,5,6,7,8,9,10,11],[1,2,3,4,4,5,6,7,8,9,11,10],[1,2,3,4,4,5,6,8,7,9,10,11],[1,2,3,4,4,5,6,8,7,9,11,10]]},
'M22/M24':{maps:[[1,2,4,7,7,9,10,12,13,14,16,16],[1,2,4,7,7,9,10,13,12,14,16,16]]},
'M23/M24':{maps:[[1,2,4,7,9,10,12,13,14,16,16,19,20,21,22,25,26],[1,2,4,7,9,10,12,13,14,16,16,19,20,21,22,26,25],[1,2,4,7,9,10,12,13,14,16,16,19,20,22,21,25,26],[1,2,4,7,9,10,12,13,14,16,16,19,20,22,21,26,25],[1,2,4,7,9,10,13,12,14,16,16,20,19,21,22,25,26],[1,2,4,7,9,10,13,12,14,16,16,20,19,21,22,26,25],[1,2,4,7,9,10,13,12,14,16,16,20,19,22,21,25,26],[1,2,4,7,9,10,13,12,14,16,16,20,19,22,21,26,25]]}
};
export function options(a,b){if(a===b)return {maps:[groups.find(g=>g.table.id===a).table.classes.map((_,i)=>i+1)],verified:true,labels:['Identity']};return fusions[a+'/'+b]||fusions[b+'/'+a]||null}
export function labels(g){const dims=g.table.chars.map(r=>r[0]);return dims.map((d,i)=>({index:i+1,dimension:d,label:d+' ['+(i+1)+']'}))}
export function transfer(source,target,power=2,variant=0){if(![1,2,3,5,7,11].includes(power))throw Error('Unsupported power');const reverse=ids.indexOf(source)>ids.indexOf(target),a=reverse?target:source,b=reverse?source:target,h=groups.find(g=>g.table.id===a),g=groups.find(g=>g.table.id===b);if(!h||!g)throw Error('Unknown group');const opt=options(a,b);if(!opt||!opt.maps[variant])throw Error('No supported embedding');const ht=h.table,gt=g.table,f=opt.maps[variant].map(i=>i-1),hc=ht.chars.map(r=>r.map(v=>charValue(ht,v))),gc=gt.chars.map(r=>r.map(v=>charValue(gt,v)));const matrix=hc.map(row=>gc.map(col=>{const [re,im]=dot(ht,f.map(k=>col[powerIndex(gt,g.maps,k,power)]),row);if(Math.abs(im)>1e-5||Math.abs(re-Math.round(re))>1e-5)throw Error('Nonintegral response');return Math.round(re)}));for(let j=0;j<gc.length;j++)if(matrix.reduce((s,r,i)=>s+r[j]*ht.chars[i][0],0)!==gt.chars[j][0])throw Error('Dimension check failed');if(power===1&&matrix.some(r=>r.some(v=>v<0)))throw Error('Negative branching');const values=reverse?gc.map((_,j)=>matrix.map(r=>r[j])):matrix;return {source,target,power,variant,verified:!!opt.verified,fusion:opt.maps[variant],rows:labels(reverse?g:h),cols:labels(reverse?h:g),matrix:values,counts:values.flat().reduce((s,v)=>(s[v>0?'positive':v<0?'negative':'zero']++,s),{positive:0,negative:0,zero:0}),direction:reverse?'transpose of restriction response':'restriction response'}}
