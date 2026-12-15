/* Per-pixel Green potential and external angle for the Yoccoz puzzle overlay (c = i). Never runs when the layer is off. */
importScripts('yoccoz-puzzle-math.js?v=2');
let classify=null;
onmessage=({data})=>{
 const {id,camera:v,W,H,maxIter}=data;
 try{
  if(!classify)classify=YoccozPuzzleMath.makeClassifier(YoccozPuzzleMath.buildSideTest(),{maxIter:maxIter||2000});
  const theta=new Float64Array(W*H),G=new Float32Array(W*H),U=new Float32Array(W*H),kind=new Uint8Array(W*H); // 0 exterior point, 1 Julia set, 2 unresolved
  const s=v.w/W,c=Math.cos(v.a||0),n=Math.sin(v.a||0),px=s;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const ux=(i+.5-W/2)*s,uy=-(j+.5-H/2)*s,x=v.cx+ux*c-uy*n,y=v.cy+ux*n+uy*c,k=j*W+i;
   const r=classify(x,y);
   if(!r.escaped){kind[k]=2;G[k]=0;theta[k]=NaN;continue;}
   G[k]=r.G;theta[k]=r.theta;U[k]=r.uncertainty;
   if(r.de<.5*px)kind[k]=1;
   else if(!(r.G>1e-12))kind[k]=2;
  }
  postMessage({id,W,H,theta,G,U,kind},[theta.buffer,G.buffer,U.buffer,kind.buffer]);
 }catch(e){postMessage({id,error:String(e&&e.message||e)});}
};
