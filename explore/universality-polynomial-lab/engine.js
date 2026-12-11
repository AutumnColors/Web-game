(function(root){
'use strict';
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],scale=(a,s)=>[a[0]*s,a[1]*s];
function power(z,n){let v=[1,0];while(n){if(n%2)v=mul(v,z);z=mul(z,z);n=Math.floor(n/2);}return v;}
function evaluate(c,d,z){let w=power(z,d),v=[0,0];for(let i=c.length-1;i>=0;i--)v=add(mul(v,w),[c[i],0]);return v;}
function derivative(c,d,z){return mul(power(z,d-1),evaluate(c.slice(1).map((v,i)=>v*d*(i+1)),d,z));}
function alpha(c){return 1/c.reduce((a,b)=>a+b,0);}
function action(c,d,z,mode,reference){const f=w=>evaluate(c,d,w),v=f(z);if(mode==='derivative')return derivative(c,d,z);if(mode==='square')return f(v);if(mode==='difference')return sub(v,evaluate(reference,d,z));if(mode==='renormalize'||mode==='residual'){const a=alpha(c);if(!Number.isFinite(a)||a===0)return [NaN,NaN];const r=scale(f(f(scale(z,1/a))),a);return mode==='residual'?sub(r,v):r;}return v;}
function records(data){return data.classes.filter(c=>c.returnMultiplier===2&&Number.isInteger(c.criticalOrder)&&c.criticalOrder>0&&c.function?.coefficients?.every((t,i)=>t.power===i*c.criticalOrder&&Number.isFinite(t.value))&&c.function.coefficients.length>1);}
function raster(c,d,reference,mode,sector,radius,W,H){
 const re=new Float64Array(W*H),im=new Float64Array(W*H),mask=new Uint8Array(W*H),out=new Uint8Array(W*H),angle=Math.PI/d;
 const xmax=radius,ymax=sector?radius*Math.sin(angle):radius, xmin=sector?0:-radius,ymin=sector?0:-radius;
 const step=Math.max((xmax-xmin)/(W*.92),(ymax-ymin)/(H*.92)),cx=(xmax+xmin)/2,cy=(ymax+ymin)/2;
 function point(x,y){return [cx+(x+.5-W/2)*step,cy+(H/2-y-.5)*step];}
 const symmetric=sector&&mode!=='derivative';
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,z=point(x,y);if(Math.hypot(...z)>radius||(sector&&(z[1]<0||Math.atan2(z[1],z[0])>angle+1e-12||z[0]<0)))mask[i]=1;const v=action(c,d,z,mode,reference);re[i]=v[0];im[i]=v[1];}
 const crosses=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&(a===0||Math.sign(a)!==Math.sign(b));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(mask[i]||!Number.isFinite(re[i])||!Number.isFinite(im[i])){out[i]=255;continue;}const test=a=>(x+1<W&&crosses(a[i],a[i+1]))||(y+1<H&&crosses(a[i],a[i+W]));out[i]=Number(test(re))+2*Number(test(im));}
 return {out,point};
}
const api={evaluate,derivative,alpha,action,records,raster};if(typeof module==='object'&&module.exports)module.exports=api;else root.PolynomialLab=api;
})(globalThis);
