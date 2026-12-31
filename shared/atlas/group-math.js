'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GroupMath=api;})(globalThis,()=>{
const TAU=2*Math.PI, phi=(1+Math.sqrt(5))/2;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), norm=a=>Math.hypot(...a), scale=(a,k)=>a.map(x=>x*k), sub=(a,b)=>a.map((x,i)=>x-b[i]), unit=a=>scale(a,1/norm(a)), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const near=(a,b)=>norm(sub(a,b))<1e-8, angle=(k,n)=>[Math.cos(TAU*k/n),Math.sin(TAU*k/n)];
const signed=(a,b)=>a.flatMap(x=>b.map(y=>[x,y]));
const vertices=id=>{
 if(id==='a4')return [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(unit);
 if(id==='s4')return [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 return signed([-1,1],[-phi,phi]).flatMap(([a,b])=>[[0,a,b],[a,b,0],[b,0,a]]).map(unit);
};
function spatial(id){
 const vs=vertices(id), a=vs[0], b=vs.find(v=>Math.abs(dot(a,v))<.999), frame=(a,b)=>{const u=unit(a),v=unit(sub(b,scale(u,dot(u,b))));return [u,v,cross(u,v)];}, from=frame(a,b), gs=[];
 for(const x of vs)for(const y of vs){
  if(Math.abs(dot(x,y)-dot(a,b))>1e-8)continue;
  const to=frame(x,y), apply=p=>[0,1,2].map(i=>to.reduce((s,v,j)=>s+v[i]*dot(from[j],p),0));
  const perm=vs.map(v=>vs.findIndex(w=>near(w,apply(v))));
  if(perm.includes(-1))continue;
  gs.push({key:perm.join(','),perm,apply});
 }
 const keys=new Map(gs.map(g=>[g.key,g])), e=keys.get(vs.map((_,i)=>i).join(','));
 const mul=(a,b)=>keys.get(b.perm.map(i=>a.perm[i]).join(','));
 const min=Math.min(...vs.flatMap((a,i)=>vs.slice(i+1).map(b=>norm(sub(a,b))))), edges=[];
 vs.forEach((a,i)=>vs.forEach((b,j)=>{if(j>i&&Math.abs(norm(sub(a,b))-min)<1e-8)edges.push([i,j]);}));
 return {gs,e,mul,vertices:vs,edges,dimension:3};
}
function planar(id,n){
 const v=id==='v4', d=id==='dn', size=v?4:d?2*n:n, gs=Array.from({length:size},(_,i)=>{
  const k=v?i%2:i%n, s=v?i>>1:Math.floor(i/n), [c,t]=angle(k,v?2:n);
  return {key:String(i),k,s,apply:([x,y])=>v?[(k?-1:1)*x,(s?-1:1)*y]:[c*x-t*(s?-y:y),t*x+c*(s?-y:y)]};
 });
 const mul=(a,b)=>v?gs[(+a.key)^ (+b.key)]:gs[((a.k+(a.s?-b.k:b.k))%n+n)%n+((a.s^b.s)*n)];
 const vs=v?[[.72,.48],[-.72,.48],[-.72,-.48],[.72,-.48]]:Array.from({length:n},(_,i)=>angle(i,n));
 return {gs,e:gs[0],mul,vertices:vs,edges:vs.map((_,i)=>[i,(i+1)%vs.length]),dimension:2};
}
function quaternion(){
 const gs=Array.from({length:8},(_,i)=>({key:String(i),axis:i%4,sign:i<4?1:-1})), table=[[1,2,3,4],[2,-1,4,-3],[3,-4,-1,2],[4,3,-2,-1]];
 const mul=(a,b)=>{let p=table[a.axis][b.axis]*a.sign*b.sign;return gs[Math.abs(p)-1+(p<0?4:0)];};
 return {gs,e:gs[0],mul,dimension:4};
}
function build(id,n=4){
 const g=['cn','dn','v4'].includes(id)?planar(id,n):id==='q8'?quaternion():spatial(id);
 const {gs,e,mul}=g;
 const order=a=>{let x=a,k=1;while(x!==e&&k<=gs.length){x=mul(x,a);k++;}return k;};
 const closure=gens=>{const seen=new Set([e]),queue=[e]; for(let i=0;i<queue.length;i++)for(const a of gens){const b=mul(queue[i],a);if(!seen.has(b)){seen.add(b);queue.push(b);}}return queue;};
 const generators=[];
 for(const a of gs.filter(a=>a!==e).sort((a,b)=>order(b)-order(a))){if(closure(generators).includes(a))continue;generators.push(a);if(closure(generators).length===gs.length)break;}
 // Prefer the standard rotation/reflection pair for the planar families.
 if(id==='cn')generators.splice(0,generators.length,gs[1]);
 if(id==='dn')generators.splice(0,generators.length,gs[1],gs[n]);
 return {...g,order,closure,generators};
}
const rotateProjection=v=>{if(v.length===2)return v;const x=unit([1,.31,-.42]),y=unit(cross(unit([.2,1,1]),x));return [dot(v,x),dot(v,y)];};
function action(g,p){const points=[];let stabilizer=0;for(const a of g.gs){const q=a.apply(p);if(near(p,q))stabilizer++;let hit=points.find(v=>near(v,q));if(!hit)points.push(q);}return {points,stabilizer};}
const real=x=>[x,0];
function characters(id,n){
 let rows;
 if(id==='cn')rows=Array.from({length:n},(_,j)=>Array.from({length:n},(_,k)=>angle(j*k,n)));
 else if(id==='dn'){
  const classes=Array.from({length:Math.floor(n/2)+1},(_,k)=>k);
  rows=[...([1,...(n%2?[]:[-1])].flatMap(r=>[1,-1].map(s=>[...classes.map(k=>real(r**k)),real(s),...(n%2?[]:[real(r*s)])]))),...Array.from({length:Math.floor((n-1)/2)},(_,j)=>[...classes.map(k=>real(2*Math.cos(TAU*(j+1)*k/n))),real(0),...(n%2?[]:[real(0)])])];
 }else if(id==='v4')rows=[[1,1,1,1],[1,1,-1,-1],[1,-1,1,-1],[1,-1,-1,1]].map(r=>r.map(real));
 else if(id==='q8')rows=[[1,1,1,1,1],[1,1,1,-1,-1],[1,1,-1,1,-1],[1,1,-1,-1,1],[2,-2,0,0,0]].map(r=>r.map(real));
 else if(id==='a4')rows=[[real(1),real(1),real(1),real(1)],[real(1),real(1),angle(1,3),angle(2,3)],[real(1),real(1),angle(2,3),angle(1,3)],[real(3),real(-1),real(0),real(0)]];
 else if(id==='s4')rows=[[1,1,1,1,1],[1,-1,1,1,-1],[2,0,2,-1,0],[3,1,-1,0,-1],[3,-1,-1,0,1]].map(r=>r.map(real));
 else if(id==='a5')rows=[[1,1,1,1,1],[3,-1,0,phi,1-phi],[3,-1,0,1-phi,phi],[4,0,1,-1,-1],[5,1,-1,0,0]].map(r=>r.map(real));
 else return [];
 return aggregate(rows);
}
function aggregate(rows,classes=[]){const points=[];rows.forEach((row,i)=>row.forEach((v,j)=>{let p=points.find(p=>near(p.xy,v));if(!p){p={xy:v,entries:[]};points.push(p);}p.entries.push({representation:i+1,class:classes[j]||j+1});}));return points;}
function imported(t){
 // Preserve exact integer strings and the source's algebraic labels; numerical
 // coordinates of non-integer character values are supplied by the table.
 const map=new Map();
 t.chars.forEach((row,i)=>row.forEach((v,j)=>{
  const integer=typeof v==='number'||typeof v==='string'&&/^-?\d+$/.test(v);
  const label=String(v), xy=integer?[Number(v),0]:t.labels[v];
  if(!Array.isArray(xy)||xy.length!==2||!xy.every(Number.isFinite))throw Error('Missing character coordinate: '+label);
  const key=integer?'I:'+BigInt(v):'C:'+xy.join(',');
  let p=map.get(key);if(!p){p={xy,entries:[],labels:[]};map.set(key,p);}
  if(!p.labels.includes(label))p.labels.push(label);
  p.entries.push({representation:i+1,class:t.classes[j].name});
 }));
 return [...map.values()];
}
function importedOrders(t){const out=new Map();for(const c of t.classes){const k=parseInt(c.name,10);if(!k)throw Error('Unknown class order '+c.name);out.set(k,(out.get(k)||0n)+BigInt(t.order)/BigInt(c.cent));}return [...out].sort((a,b)=>a[0]-b[0]);}
return {build,action,characters,imported,importedOrders,rotateProjection,angle,near,phi};
});
