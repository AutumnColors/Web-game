/* Isolated Basilica line/circle mathematics. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LineCircleMath=api;})(globalThis,function factory(){
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],scale=(a,s)=>[a[0]*s,a[1]*s],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],abs=a=>Math.hypot(...a),dist=(a,b)=>abs(add(a,scale(b,-1))),one=[1,0];
 const div=(a,b)=>scale(mul(a,[b[0],-b[1]]),1/(abs(b)**2));
 function sqrt([x,y]){const r=Math.hypot(x,y);if(x>=0){const a=Math.sqrt((r+x)/2);return a?[a,y/(2*a)]:[0,0];}const b=(y<0?-1:1)*Math.sqrt((r-x)/2);return [y/(2*b),b];}
 const B=z=>add(mul(z,z),[-1,0]),F=z=>{const q=mul(z,z);return mul(q,add(q,[-2,0]));};
 function potential(z){let n=0;while(abs(z)<256&&n<160){z=B(z);n++;}return abs(z)>=256?Math.log(abs(z))/2**n:0;}
 function depth(w){const h=Math.abs(Math.log(abs(w)));if(!(h>0))throw Error("Coordinate outside supported domain");return Math.max(0,Math.ceil(Math.log2(20/h)));}
 function inverse(w,inside=false){if(inside&&abs(w)===0)return [0,0];const n=depth(w),ws=[w];for(let i=0;i<n;i++)ws.push(mul(ws[i],ws[i]));let z=inside?scale(ws[n],-.5):ws[n];for(let j=n-1;j>=0;j--){const u=ws[j];if(inside){const v=div(scale(z,-4),mul(mul(u,u),add(one,sqrt(add(one,z)))));z=scale(mul(u,sqrt(v)),-.5);}else{z=mul(u,sqrt(div(add(z,one),mul(u,u))));}}return z;}
 function project(z,w,inside=false){if(inside&&abs(w)===0)return [0,0];const n=depth(w),ws=[w];for(let i=0;i<n;i++){z=inside?F(z):B(z);ws.push(mul(ws[i],ws[i]));}if(inside)z=scale(z,-2);for(let j=n-1;j>=0;j--){z=sqrt(z);if(dist(z,ws[j])>dist(scale(z,-1),ws[j]))z=scale(z,-1);}return z;}
 function roots(n){if(n<4||(n&(n-1)))throw Error("Use a dyadic count");let root=[0,1];for(let k=4;k<n;k*=2)root=sqrt(root);const a=[one];for(let j=1;j<n;j++)a.push(mul(a[j-1],root));return a;}
 function circle(r,n,inside){return roots(n).map(u=>{const w=scale(u,r),z=inverse(w,inside);return {z,w:project(z,w,inside)};});}
 function radial(g,turn,n=80){const u=[Math.cos(2*Math.PI*turn),Math.sin(2*Math.PI*turn)];return Array.from({length:n+1},(_,i)=>{const w=scale(u,Math.exp(g*(.12+2.1*i/n))),z=inverse(w);return {z,w:project(z,w)};});}
 function diameter(r,n=100){return Array.from({length:n+1},(_,i)=>{const w=[r*(2*i/n-1),0],z=inverse(w,true);return {z,w:project(z,w,true)};});}
 function length(a,key,closed=false){let d=0;for(let j=1;j<a.length;j++)d+=dist(a[j][key],a[j-1][key]);if(closed)d+=dist(a[0][key],a.at(-1)[key]);return d;}
 function measurement(r,n){const c=circle(r,n,true),d=diameter(r);return {circle:c,line:d,native:length(c,"z",true)/length(d,"z"),canonical:length(c,"w",true)/length(d,"w"),radiusError:Math.max(...c.map(p=>Math.abs(abs(p.w)-r)))};}
 return {B,F,abs,dist,potential,inverse,project,roots,circle,radial,diameter,length,measurement};
});
