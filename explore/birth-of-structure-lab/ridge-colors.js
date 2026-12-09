'use strict';
// The ridge test is the original Lab test: four opposite-neighbour pairs,
// fixed prominence of .02 in raw S, no smoothing or colour-dependent selection.
const RidgeColors=(()=>{
  const BLACK=0xff000000, WHITE=0xffffffff, GRAY=0xffb0b0b0, TAU=2*Math.PI;
  const modes=['ridges','ridgephase','ridgemagnitude'];
  const clamp=x=>Math.max(0,Math.min(1,x));
  const rgb=(r,g,b)=>(BLACK|(Math.round(b)<<16)|(Math.round(g)<<8)|Math.round(r))>>>0;
  function mask(L){
    const {W,H,S}=L, out=new Uint8Array(W*H);
    const wrapped=!!L.ring&&(!L.logPolar||L.logAngleSpan>=TAU-1e-9);
    for(let y=1;y<H-1;y++)for(let x=wrapped?0:1;x<(wrapped?W:W-1);x++){
      const i=y*W+x,v=S[i];if(!Number.isFinite(v))continue;
      const l=(x+W-1)%W,r=(x+1)%W;
      const pairs=[[y*W+l,y*W+r],[(y-1)*W+x,(y+1)*W+x],[(y-1)*W+l,(y+1)*W+r],[(y-1)*W+r,(y+1)*W+l]];
      if(pairs.some(([a,b])=>Number.isFinite(S[a])&&Number.isFinite(S[b])&&v>=S[a]&&v>=S[b]&&v-(S[a]+S[b])/2>=.02)
        &&(!L.bottcher||Number.isFinite(L.F[i])))out[i]=1;
    }
    return out;
  }
  function range(S,M){
    const values=[];for(let i=0;i<M.length;i++)if(M[i])values.push(S[i]);
    if(!values.length)return null;
    values.sort((a,b)=>a-b);
    const quantile=p=>{const x=(values.length-1)*p,k=Math.floor(x),f=x-k;return values[k]*(1-f)+values[Math.min(k+1,values.length-1)]*f;};
    return [quantile(.02),quantile(.98)];
  }
  const validRange=r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=r[0];
  const normalize=(v,r)=>r[0]===r[1]?(v===r[0]?.5:v<r[0]?0:1):clamp((v-r[0])/(r[1]-r[0]));
  // Fixed lightness in OKLCH, reducing chroma only if the hue exceeds sRGB gamut.
  function phaseRGB(h){
    const L=.78;
    for(let C=.15;C>=0;C-=.005){
      const a=C*Math.cos(h),b=C*Math.sin(h);
      const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
      const v=[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];
      if(v.every(x=>x>=0&&x<=1))return rgb(...v.map(x=>255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)));
    }
    return GRAY;
  }
  const phase=Uint32Array.from({length:1024},(_,i)=>phaseRGB(TAU*i/1024));
  const stops=[[104,80,155],[66,105,189],[85,196,198],[242,212,119],[255,244,206]];
  const magnitude=Uint32Array.from({length:1024},(_,i)=>{
    const x=i/1023*(stops.length-1),k=Math.min(stops.length-2,Math.floor(x)),f=x-k;
    return rgb(...stops[k].map((a,j)=>a+(stops[k+1][j]-a)*f));
  });
  function phaseColor(a){return Number.isFinite(a)?phase[Math.floor(((a%TAU+TAU)%TAU)/TAU*1024)%1024]:GRAY;}
  function paint(L,mode,locked=null){
    const M=L.g?(L.g.ridgeMask??=mask(L)):mask(L),o=new Uint32Array(M.length).fill(BLACK);
    const r=mode==='ridgemagnitude'?(validRange(locked)?locked:(L.g?(L.g.ridgeRange??=range(L.S,M)):range(L.S,M))):mode==='ridgephase'?[0,TAU]:[0,1];
    for(let i=0;i<M.length;i++)if(M[i])o[i]=mode==='ridgephase'?(L.S[i]>0?phaseColor(L.A?.[i]):GRAY):mode==='ridgemagnitude'&&r?magnitude[Math.round(1023*normalize(L.S[i],r))]:WHITE;
    return {o,rng:r};
  }
  return {modes,mask,range,validRange,normalize,phaseColor,phase,magnitude,paint,BLACK,GRAY};
})();
if(typeof module!=='undefined')module.exports=RidgeColors;
