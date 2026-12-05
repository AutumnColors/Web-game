/* Common API for real period-doubling reference classes. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./decoder.js'),require('./spectrum.js'),()=>Promise.resolve(require('./classes.json')));
 else {const script=new URL(document.currentScript.src),url=new URL('classes.json',script);url.search=script.search;root.Universality=factory(root.UniversalityDecoderMath,root.UniversalitySpectrumMath,async()=>{const r=await fetch(url);if(!r.ok)throw Error('Universality HTTP '+r.status);return r.json()});}
})(globalThis,(math,spectral,read)=>{
'use strict';
const orders=Object.freeze([8,10,12,16,24,32,48,64]);
const spectra=new WeakMap();
let pending=null,rawPending=null;
function readSaved(){if(!rawPending)rawPending=read().catch(e=>{rawPending=null;throw e});return rawPending}
async function getMandelbrotPoints(){
 const d=await readSaved();
 if(d.schemaVersion!==1||!Array.isArray(d.mandelbrotPoints)||!d.mandelbrotPoints.length)throw Error("Missing Mandelbrot dictionary");
 return d.mandelbrotPoints;
}
function mandelbrotMemberRelation(c,m){
 if(m.mandelbrot)return m.mandelbrot;
 if(c.criticalOrder!==2)return {relation:'excluded',reason:'Critical order '+c.criticalOrder+' differs from quadratic order 2; no corresponding quadratic accumulation parameter.'};
 return {relation:'unmapped',reason:'No verified quadratic parameter mapping is recorded for this member.'};
}
function mandelbrotAtlasRelation(e,member='Polynomial'){
 if(e.kind==='circle'){
  const id=['','golden-rotation','silver-rotation','bronze-rotation'][e.k];
  return id?{relation:'rotation-counterpart',pointIds:[id],reason:'Same rotation number on the quadratic main cardioid, not an identification of the order-'+e.d+' circle-map universality class.'}:{relation:'unmapped',pointIds:[],reason:'No recorded quadratic rotation counterpart.'};
 }
 if(e.d!==2)return {relation:'excluded',pointIds:[],reason:'Different critical order; this class has no direct quadratic Mandelbrot accumulation.'};
 if(e.p===2)return {relation:member==='Sine'?'representative':member==='Logistic'?'affine':'direct',pointIds:['doubling'],reason:member==='Sine'?'Quadratic universality representative only; no exact parameter conjugacy.':member==='Logistic'?'Exact affine conjugacy c=r(2−r)/4.':'Same quadratic period-doubling accumulation.'};
 if(e.p===4)return {relation:'alias',pointIds:['doubling-grouped'],reason:'Every second doubling step; same endpoint, δ².'};
 if(e.p===3)return {relation:'complex-counterpart',pointIds:['tripling-upper','tripling-lower'],reason:'Complex quadratic tripling is verified; the real atlas root-search candidate is not identified with it.'};
 return {relation:'unmapped',pointIds:[],reason:'No verified quadratic parameter mapping.'};
}
function createDataset(saved,requested=orders){
 if(saved?.schemaVersion!==1||!Array.isArray(saved.classes))throw Error('Unsupported universality schema');
 const classes=saved.classes.filter(c=>c.returnMultiplier===2&&c.criticalOrder%2===0&&c.function.coefficients.every((a,i)=>a.power===i*c.criticalOrder)).map(c=>({...c,experimental:!!c.experimental,method:saved.method}));
 const failures=[];
 for(const d of requested){if(classes.some(c=>c.criticalOrder===d))continue;try{classes.push(math.generate(d))}catch(e){failures.push({criticalOrder:d,message:e.message})}}
 classes.sort((a,b)=>a.criticalOrder-b.criticalOrder);
 return {...saved,classes,failures};
}
function load(){if(!pending)pending=readSaved().then(d=>createDataset(d)).catch(e=>{pending=null;throw e});return pending}
async function getClasses(){return (await load()).classes}
async function getClass(d,m=2){return (await getClasses()).find(c=>c.criticalOrder===d&&c.returnMultiplier===m)??null}
async function getScaling(d,m=2){const c=await getClass(d,m);return c?{id:c.id,alpha:c.alpha,delta:c.delta,experimental:c.experimental,method:c.method,fitError:c.function.sampledFitError,levelDrift:c.function.levelDrift}:null}
async function getPolynomial(d,m=2){return (await getClass(d,m))?.function??null}
function spectrumFor(c,n){if(!Number.isInteger(n)||n<1||n>4)throw Error('Retain 1–4 nonconstant coefficients');if(!spectra.has(c))spectra.set(c,new Map());const cache=spectra.get(c);if(!cache.has(n))cache.set(n,spectral.taylorSpectrum(c,n));return cache.get(n)}
async function getSpectrum(d,m=2,n=4){const c=await getClass(d,m);return c?spectrumFor(c,n):null}
return {load,getMandelbrotPoints,mandelbrotMemberRelation,mandelbrotAtlasRelation,createDataset,getClasses,getClass,getScaling,getPolynomial,getSpectrum,spectrumFor,decode:math.decode,orders};
});
