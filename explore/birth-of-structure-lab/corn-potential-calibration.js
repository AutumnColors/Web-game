/* Fixed dyadic Green levels and numerically lifted fixed-angle external rays.
 * Unresolved points are omitted. No ray or contour is inferred from sensitivity. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornPotentialCalibration=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
function log2G(x,y,c,limit=1024){
 for(let n=0;n<=limit;n++){const r=Math.hypot(x,y);if(!Number.isFinite(r))return NaN;if(r>1e9)return Math.log2(Math.log(r))-n;const a=x*x-y*y+c;y=2*x*y;x=a;}return NaN;
}
function levels(values,max=12){let lo=Infinity,hi=-Infinity;for(const v of values)if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v);}
 const a=Math.ceil(lo),b=Math.floor(hi);if(!Number.isFinite(a+b)||b<a)return [];const step=Math.max(1,Math.ceil((b-a+1)/max)),out=[];for(let k=Math.ceil(a/step)*step;k<=b;k+=step)out.push(k);return out;
}
function segments(grid,W,H,k){const out=[];for(let y=0;y<H-1;y++)for(let x=0;x<W-1;x++){
 const p=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]],v=p.map(([i,j])=>grid[j*W+i]);if(!v.every(Number.isFinite))continue;
 const hits=[];for(let i=0;i<4;i++){const j=(i+1)%4;if((v[i]>=k)===(v[j]>=k))continue;const t=(k-v[i])/(v[j]-v[i]);hits.push({edge:i,p:[(p[i][0]+t*(p[j][0]-p[i][0]))/(W-1),(p[i][1]+t*(p[j][1]-p[i][1]))/(H-1)]});}
 if(hits.length===2)out.push([hits[0].p,hits[1].p]);else if(hits.length===4){const center=v.reduce((a,b)=>a+b,0)/4,flip=(center>=k)===(v[0]>=k);const pairs=flip?[[0,1],[2,3]]:[[0,3],[1,2]];for(const [i,j] of pairs)out.push([hits[i].p,hits[j].p]);}
 }return out;
}
function build(d,chartToZ,zToChart,inverse){const W=112,H=160,values=new Float64Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const z=chartToZ(d,x/(W-1),y/(H-1));values[y*W+x]=log2G(...z,d.c);}
 const ks=levels(values),contours=ks.map(k=>({k,segments:segments(values,W,H,k)}));const rays=[],angles=new Set(Array.from({length:24},(_,i)=>i/24));angles.add(1/3);angles.add(2/3);
 // Period-doubling characteristic-angle approximants, and their reflections.
 for(let n=4;n<=20;n+=2){let word=0;for(let j=0;j<n;j++){let k=j,parity=0;while(k){parity^=k&1;k>>=1;}word=2*word+parity;}const a=word/(2**n-1);angles.add(a);angles.add(1-a);}
 if(typeof inverse==='function')for(const angle of angles){const state={},paths=[];let path=[];for(let j=0;j<=88;j++){const g=2**(1-j/2),z=inverse(g,angle*2*Math.PI,d.c,0,2,0,state);
 const actual=z&&z.every(Number.isFinite)?log2G(z[0],z[1],d.c):NaN,p=Number.isFinite(actual)&&Math.abs(actual-Math.log2(g))<.008?zToChart(d,z):null;
 if(p&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1)){if(path.length&&Math.hypot(p[0]-path.at(-1)[0],p[1]-path.at(-1)[1])>.18){if(path.length>1)paths.push(path);path=[];}path.push(p);}else{if(path.length>1)paths.push(path);path=[];}}
 if(path.length>1)paths.push(path);if(paths.length)rays.push({angle,paths});}
 return {contours,rays,attempted:angles.size,coverage:values.reduce((n,v)=>n+Number.isFinite(v),0)/values.length};
}
return {log2G,levels,segments,build};
});
