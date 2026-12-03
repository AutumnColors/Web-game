/* Two independent traced strips, with reversible chart transport.
 * No merging, amplitude normalization or inferred closed orbit. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornDualAxis=api;})(globalThis,function(){
'use strict';
function trace(points){return points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1).map(p=>({x:p.x,y:p.y})).sort((a,b)=>a.y-b.y).filter((p,i,a)=>i===a.length-1||p.y!==a[i+1].y);}
function axisAt(p,y){if(!p.length||y<p[0].y-1e-12||y>p.at(-1).y+1e-12)return null;if(y<=p[0].y)return p[0].x;for(let i=1;i<p.length;i++)if(y<=p[i].y){const a=p[i-1],b=p[i];return a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y)}return p.at(-1).x;}
function frame(g,points,width){const p=trace(points);if(p.length<2||!(width>0)||!(g.logSpan>0&&g.angleSpan>0))return null;const start=p[0],end=p.at(-1);return {p,start,end,length:(end.y-start.y)*g.logSpan,width,logSpan:g.logSpan,angleSpan:g.angleSpan};}
// d = logarithmic distance outward from each independently chosen inward endpoint; t = angular offset.
function inverse(f,d,t,parity=false){if(!f||d<0||d>f.length+1e-12||Math.abs(t)>f.width+1e-12)return null;const y=f.end.y-d/f.logSpan,x=axisAt(f.p,y);if(x===null)return null;const q=[x+(parity?-t:t)/f.angleSpan,y];return q.every(v=>v>=0&&v<=1)?q:null;}
function forward(f,x,y,parity=false){const a=axisAt(f.p,y);if(a===null)return null;const t=(x-a)*f.angleSpan*(parity?-1:1);if(Math.abs(t)>f.width+1e-12)return null;return {d:(f.end.y-y)*f.logSpan,t};}
function sample(g,q,field,potential){if(!q)return null;const [x,y]=q;if(!Number.isFinite(x+y)||x<0||x>1||y<0||y>1)return null;
 if(field==='potential'){if(!potential)return null;const i=Math.min(potential.W-1,Math.floor(x*potential.W))+Math.min(potential.H-1,Math.floor(y*potential.H))*potential.W,v=potential.values[i];return Number.isFinite(v)?v:null;}
 const i=Math.min(g.W-1,Math.floor(x*g.W))+Math.min(g.H-1,Math.floor(y*g.H))*g.W;
 const v=g.S?.[i];return g.T[i]!==65535&&Number.isFinite(v)?v:null;
}
function compare(g,a,b,field,potential,parity=false,N=64,ratio=1){if(!a||!b||!(ratio>0))return null;const L=Math.min(a.length,b.length/ratio),T=Math.min(a.width,b.width),values=new Float64Array(N*N);values.fill(NaN);let sum=0,energy=0,count=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const d=(i+.5)/N*L,t=(.5-(j+.5)/N)*2*T,v=sample(g,inverse(a,d,t),field,potential),w=sample(g,inverse(b,d*ratio,t,parity),field,potential);if(v===null||w===null)continue;const e=v-w;values[j*N+i]=e;sum+=e*e;energy+=v*v+w*w;count++}
 return {values,N,L,T,coverage:count/(N*N),rms:count?Math.sqrt(sum/count):null,relative:count&&energy>0?Math.sqrt(sum/energy):null};}
function endpoint(g,f,chartToZ,potential){if(!f)return null;const q=[f.end.x,f.end.y];return {z:chartToZ(g,...q),sensitivity:sample(g,q,'sensitivity'),potential:sample(g,q,'potential',potential)};}
return {trace,axisAt,frame,inverse,forward,sample,compare,endpoint};
});
