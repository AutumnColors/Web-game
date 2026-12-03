/* Leaf observation in the real quadratic connected Julia family.
 * Candidate regions are finite-resolution components, not certified leaves.
 * External angles are binary itinerary intervals, not rounded point angles.
 * No invented curves, no global split or fitted mirror. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornLeafProjection=api;})(globalThis,function(){
'use strict';
const stages=['leaf-discover','leaf-seed','leaf-outline','leaf-project','leaf-holders','leaf-reflect','leaf-alpha'];
const labels={'leaf-discover':'Reveal leaves','leaf-seed':'Find seed and root','leaf-outline':'Trace the leaf','leaf-project':'Green-coordinate projection','leaf-holders':'Attachment points','leaf-reflect':'Compare reflected leaves','leaf-alpha':'Predict next α generation'};
function anglePotential(x,y,c,limit=1024){
 if(!(c>=-2&&c<=.25)||![x,y,c].every(Number.isFinite))return null;
 let e=16*Number.EPSILON*Math.max(1,Math.hypot(x,y)),bits='',uncertain=false;
 for(let n=0;n<=limit;n++){
  const r=Math.hypot(x,y);
  if(!Number.isFinite(r))return null;
  if(r>1e9){
   const u=Math.log2(Math.log(r))-n;
   return {u,bits,potentialReliable:e<r*1e-4,relativeOrbitError:e/r};
  }
  if(!uncertain){if(Math.abs(y)>e)bits+=y<0?'1':'0';else uncertain=true;}
  const ne=(2*r+e)*e+16*Number.EPSILON*(r*r+Math.abs(c)+1);
  const a=x*x-y*y+c;y=2*x*y;x=a;e=ne;
 }
 return null;
}
function prefix(strings){if(!strings.length)return '';let s=strings[0];for(const t of strings){let i=0;while(i<s.length&&i<t.length&&s[i]===t[i])i++;s=s.slice(0,i);}return s;}
function angleInterval(bits,p=''){if(!bits.startsWith(p)||bits.length<=p.length)return null;const tail=bits.slice(p.length, p.length+48);let a=0;for(let i=0;i<tail.length;i++)if(tail[i]==='1')a+=2**(-i-1);const width=2**(-tail.length);return {lo:a,hi:a+width,mid:a+width/2,width};}
function reflectBits(bits){return bits.replace(/[01]/g,b=>b==='0'?'1':'0');}
function candidateRegions(r){const {W,H,mask}=r,blocked=new Uint8Array(mask.length),seen=new Uint8Array(mask.length),out=[];
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(mask[y*W+x])for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)blocked[(y+dy)*W+x+dx]=1;
 for(let k=0;k<mask.length;k++){if(seen[k]||blocked[k])continue;const q=[k];seen[k]=1;let edge=false;
  for(let j=0;j<q.length;j++){const i=q[j],x=i%W,y=Math.floor(i/W);if(x===0||x===W-1||y===0||y===H-1)edge=true;for(const n of [x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1])if(n>=0&&!seen[n]&&!blocked[n]){seen[n]=1;q.push(n);}}
  if(edge||q.length<20||q.length>W*H*.12)continue;
  const boundary=q.filter(i=>[i-1,i+1,i-W,i+W].some(j=>blocked[j]));if(boundary.length<8)continue;
  const xy=i=>[(i%W+.5)/W,(Math.floor(i/W)+.5)/H];
  const root=xy(q.reduce((a,b)=>Math.floor(a/W)>=Math.floor(b/W)?a:b));
  const stride=Math.max(1,Math.ceil(q.length/200)),bs=Math.max(1,Math.ceil(boundary.length/140));
  out.push({root,points:q.filter((_,i)=>i%stride===0).map(xy),boundary:boundary.filter((_,i)=>i%bs===0).map(xy),area:q.length/(W*H),kind:'candidate'});
 }
 return out.sort((a,b)=>b.area-a.area).slice(0,24);
}
function inside(p,poly){let v=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])v=!v;}return v;}
function manual(root,outline){const points=[];if(outline.length>=3){const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);for(let i=0;i<20;i++)for(let j=0;j<20;j++){const p=[x0+(x1-x0)*(i+.5)/20,y0+(y1-y0)*(j+.5)/20];if(inside(p,outline))points.push(p);}}
 return {root,points,boundary:outline.slice(),kind:'manual'};}
function observe(leaf,toZ,c,scale=1){if(!leaf?.root)return null;const evalPoint=p=>{const z=toZ(...p).map(v=>v/scale),v=anglePotential(...z,c);return {p,z,v};};const root=evalPoint(leaf.root),boundary=leaf.boundary.map(evalPoint),points=leaf.points.map(evalPoint);
 const all=[root,...boundary,...points],valid=all.filter(q=>q.v?.bits.length>0),reliable=valid.filter(q=>q.v.potentialReliable).length;
 return {root,boundary,points,valid,coverage:valid.length/all.length,reliableCoverage:reliable/all.length,kind:leaf.kind,scale};}
return {stages,labels,anglePotential,prefix,angleInterval,reflectBits,candidateRegions,manual,observe,inside};
});