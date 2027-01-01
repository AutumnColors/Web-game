/* Numerical principal-domain exploration. A sampled connected first-return
 * component, not a certified puzzle boundary. Coordinates always native z. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DomainRenormalization=api;})(globalThis,()=>{
'use strict';
const MAX_TIME=4096, SIZE=257;
function disk(radius){if(!Number.isFinite(radius)||radius<=0||radius>4)throw Error('Choose a radius in (0, 4].');return {radius,period:0,level:0,mask:null,size:0,count:null};}
function inside(d,x,y){
 if(!d.mask)return x*x+y*y<d.radius*d.radius;
 const s=d.size,h=d.radius,i=Math.round((x/h+1)*(s-1)/2),j=Math.round((1-y/h)*(s-1)/2);
 return Math.abs(x)<=h&&Math.abs(y)<=h&&i>=0&&i<s&&j>=0&&j<s&&d.mask[j*s+i]===1;
}
function firstReturn(c,d,x,y,limit=MAX_TIME){
 if(!inside(d,x,y))return 0;
 const bound=Math.max(4,c.re*c.re+c.im*c.im);
 for(let t=1;t<=limit;t++){const nx=x*x-y*y+c.re;y=2*x*y+c.im;x=nx;
  if(!Number.isFinite(x)||!Number.isFinite(y)||x*x+y*y>bound)return -2;
  if(inside(d,x,y))return t;
 }
 return -1;
}
function component(mask,s){
 const root=(s*s-1)/2;if(!mask[root])throw Error('The critical point was not resolved on the grid.');
 const out=new Uint8Array(s*s),queue=new Int32Array(s*s);let n=1,read=0,extent=0;queue[0]=root;out[root]=1;
 const mid=(s-1)/2;
 while(read<n){const k=queue[read++],i=k%s,j=Math.floor(k/s);extent=Math.max(extent,Math.abs(i-mid),Math.abs(j-mid));
  for(const a of [i>0?k-1:-1,i<s-1?k+1:-1,j>0?k-s:-1,j<s-1?k+s:-1])if(a>=0&&mask[a]&&!out[a]){out[a]=1;queue[n++]=a;}
 }
 return {mask:out,count:n,extent,touches:extent===mid};
}
function sample(c,parent,period,radius,s){
 const mask=new Uint8Array(s*s),m=(s-1)/2;
 for(let j=0;j<s;j++)for(let i=0;i<s;i++){const x=(i-m)*radius/m,y=(m-j)*radius/m;if(firstReturn(c,parent,x,y,period)===period)mask[j*s+i]=1;}
 return component(mask,s);
}
function next(c,parent,{size=SIZE,maxTime=MAX_TIME}={}){
 if(!Number.isInteger(size)||size<33||size>513||size%2!==1)throw Error('Use an odd grid size from 33 to 513.');
 if(!Number.isFinite(c?.re)||!Number.isFinite(c?.im))throw Error('No finite Julia parameter.');
 if(parent.radius<1e-12)throw Error('Native coordinate precision limit reached.');
 const period=firstReturn(c,parent,0,0,maxTime);
 if(period<=0)throw Error('No critical first return resolved within '+maxTime+' native steps.');
 if(size*size*period>180000000)throw Error('Return exceeds the sampling budget; no domain was accepted.');
 const m=(size-1)/2;let radius=parent.radius,co=sample(c,parent,period,radius,size);
 // Probe at finer scales when the critical component is only a few pixels wide.
 for(let i=0;i<6&&co.extent<8;i++){radius/=4;co=sample(c,parent,period,radius,size);if(co.touches){radius*=2;co=sample(c,parent,period,radius,size);break;}}
 if(co.touches)throw Error('Component touches the sampling boundary; choose a larger initial domain or stop.');
 if(co.extent<3)throw Error('Critical component is below the sampling resolution.');
 // Resample directly from the previous domain, not from the coarse child mask.
 radius=Math.min(parent.radius,radius*(co.extent+4)/m*1.12);
 co=sample(c,parent,period,radius,size);
 if(co.touches||co.extent<3)throw Error('Component could not be enclosed at the refined resolution.');
 const ratio=parent.radius/radius;
 if(!(ratio>1.005))throw Error('No smaller critical component resolved. Try a different initial radius.');
 return {radius,period,level:parent.level+1,size,mask:co.mask,count:co.count,ratio};
}
return {MAX_TIME,SIZE,disk,inside,firstReturn,component,next};
});
