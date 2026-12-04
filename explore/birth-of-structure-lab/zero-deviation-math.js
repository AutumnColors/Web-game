/* Pure zero/deviation experiment numerics. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZeroDeviationMath=api;})(globalThis,function factory(){
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],scale=(a,k)=>[a[0]*k,a[1]*k],abs=a=>Math.hypot(...a),step=(z,c)=>add(mul(z,z),[c,0]);
 function root([x,y]){const r=Math.hypot(x,y);if(x>=0){const u=Math.sqrt((r+x)/2);return [u,u?y/(2*u):0]}const v=(y<0?-1:1)*Math.sqrt((r-x)/2);return [y/(2*v),v]}
 function repeller(c){return [(1+Math.sqrt(1-4*c))/2,0]}
 function deviation(c,z,d,n){let a=z.slice(),h=d.slice();for(let k=0;k<n;k++){h=add(scale(mul(a,h),2),mul(h,h));a=step(a,c);if(!Number.isFinite(abs(h))||abs(h)>1e6)break;}return h}
 function preimages(c,z,n){let a=[z];for(let k=0;k<n;k++){const b=[];for(const p of a){const q=root([p[0]-c,p[1]]);b.push(q,scale(q,-1))}a=b}return a}
 function escape(c,z,n){for(let k=0;k<=n;k++){if(abs(z)>2)return k;if(k<n)z=step(z,c)}return -1}
 return {add,mul,scale,abs,step,root,repeller,deviation,preimages,escape};
});
