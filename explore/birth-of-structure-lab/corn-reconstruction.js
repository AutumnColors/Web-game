/* Corn Valley reconstruction: external addresses are exact bit strings, not rounded doubles.
 * Ray samples are inverse Böttcher approximations; only the finite sampled exterior is represented. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornReconstruction=api;})(typeof globalThis!=='undefined'?globalThis:this,function math(){
  const stages=['anchor','families','unwrap','connect','emergence'];
  const tm=Array.from({length:1400},(_,i)=>{let p=0;for(let n=i;n;n>>=1)p^=n&1;return p}).join('');
  const reference='0'+tm;
  const conjugate=a=>a.replace(/[01]/g,b=>b==='0'?'1':'0');
  const opposite=a=>(a[0]==='0'?'1':'0')+a.slice(1);
  const map=(z,c)=>[z[0]*z[0]-z[1]*z[1]+c,2*z[0]*z[1]];
  const norm=z=>Math.hypot(...z);
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function ray(c,address,k,extra=3){
    const n=Math.max(0,Math.ceil(k+extra));
    if(n+53>address.length||!Number.isFinite(k))throw Error('External address / potential precision limit');
    let theta=0;for(let j=0;j<53;j++)theta+=Number(address[n+j])*2**(-j-1);
    const R=Math.exp(2**(n-k)),a=2*Math.PI*theta;
    let x=R*Math.cos(a),y=R*Math.sin(a);
    for(let j=n-1;j>=0;j--){
      const u=x-c,v=y,h=Math.hypot(u,v);
      let re,im;if(u>=0){re=Math.sqrt((h+u)/2);im=v/(2*re||1)}else{im=Math.sign(v||1)*Math.sqrt((h-u)/2);re=v/(2*im||1)}
      if((im<0)!==(address[j]==='1')){re=-re;im=-im}x=re;y=im;
    }
    return [x,y];
  }
  function addressFan(k,count=17){
    const bits=Math.max(7,Math.ceil(k)+3),base=BigInt('0b'+reference.slice(0,bits)),mod=1n<<BigInt(bits),tail=reference.slice(bits);
    return Array.from({length:count},(_,i)=>(((base+BigInt(i-Math.floor(count/2)))%mod+mod)%mod).toString(2).padStart(bits,'0')+tail);
  }
  function build(c,width,opts={}){
    if(!Number.isFinite(c)||c< -2||c>0||!(width>0))throw Error('A real quadratic Corn Valley is required');
    let k=4,best=Infinity;const target=width*.3;
    for(let j=4;j<=384;j++){const z=ray(c,reference,j),r=norm(z),score=Math.abs(Math.log(r/target));if(score<best){k=j;best=score}}
    if(best>Math.log(4))throw Error('Reference ray not resolved at this camera scale');
    const anchor=ray(c,reference,k),angle=Math.atan2(anchor[1],anchor[0]),addresses=addressFan(k),N=48;
    const span=4,rows=[],groups=[a=>a,a=>opposite(a),a=>conjugate(a),a=>opposite(conjugate(a))];
    for(let g=0;g<4;g++)for(let j=0;j<addresses.length;j++){
      const a=groups[g](addresses[j]),b=a.slice(1),source=[],dest=[],folded=[];
      for(let i=0;i<=N;i++){const t=i/N,zi=ray(c,a,k+span*(1-t)),w=ray(c,b,k-1-span*t,4);source.push(zi);folded.push(map(zi,c));dest.push(w)}
      rows.push({g,j,a,b,source,folded,dest,error:dist(folded[N],dest[0])});
    }
    const error=Math.max(...rows.map(r=>r.error)),anchorOut=map(anchor,c);
    return {c,width,k,angle,anchor,anchorOut,rows,N,span,error,relativeError:error/Math.max(norm([anchorOut[0]-c,anchorOut[1]]),Number.EPSILON),count:addresses.length};
  }
  return {stages,reference,ray,map,opposite,conjugate,addressFan,build};
});
