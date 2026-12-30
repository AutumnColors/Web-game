'use strict';
/* One answer to "is this layer or overlay defined for this configuration, and why not?" (Milestone A of
   FAMILY-CAPABILITY-ARCHITECTURE.md). Pure: no DOM, no globals, no computation of a picture.

   The mathematics stays with its owners (family-kernels.js, geometry.js, orbit-history.js, …), which are passed to create().
   Covered: base layers `layer:<mode>`, overlays below, and the optional renormalization tool. See CAPABILITIES.md.

   resolve(c,id) -> {status:'available'|'experimental'|'unavailable', adapterId?, reason?}. "Available" means the measurement is defined here. It does
   not promise that a computation succeeds, finds anything or proves anything. */
(function(root,factory){ if(typeof module==='object'&&module.exports)module.exports=factory(); else root.CapabilityResolver=factory(); })(typeof globalThis!=='undefined'?globalThis:this,function(){
const lens=c=>['even','angle','split'].includes(c.degreeLens), julia=c=>c.fractal==='julia';
const yes=adapterId=>({status:'available',adapterId}), no=reason=>({status:'unavailable',reason});
// Complex maps with a Cartesian finite-iterate kernel. Not Hénon (two coordinates), chart lifts or budgeted analytic models.
const RETURN_CONTOUR_FAMILIES=Object.freeze(['sine','cubic','general','universality','anti','tangent','mcmullen','rational','composition','newton']);
const CYCLES='Native Cartesian zᵈ+c only (integer degree 2–64); raw coordinates required.', BANDS='Quadratic Cartesian Julia views only.';

function create(deps){
  const {layerAllowed,isGeometry,coordinateMode,coordinateSpaceSupported,orbitHistory,fibonacciReturn,families,returnMapLayers,maxCycleDegree,renormalization}=deps;

  /* ---------- base layers ---------- */
  function layer(c,m){
    const undefinedHere=()=>no('This measurement is not defined for the selected fractal.');
    if(orbitHistory.isMode(m))return layerAllowed(c.fractal,m)&&orbitHistory.supports(c)?yes('orbit-history'):no('Orbit history requires a supported native dynamical plane.');
    if(m==='none')return isGeometry(c.fractal)?undefinedHere():lens(c)?no('Not defined for this degree lens.'):yes('no-layer');
    if(m==='firstReturn')return fibonacciReturn.spec(c)?yes('fibonacci-return'):no('First return is available at a verified Fibonacci level with two return times.');
    if((m==='hbasin'||m==='htime')&&!families.isHMap(c))return no('Defined only for the universal function H.');
    if(lens(c)&&m!=='escape')return no('Only the escape layer is defined for this degree lens.');
    if(coordinateMode(m)&&!coordinateSpaceSupported(c))return no('Requires the native Mandelbrot plane or a Julia set of integer degree 2–10.');
    if(!layerAllowed(c.fractal,m))return undefinedHere();
    if(julia(c)&&c.returnMap&&!returnMapLayers.includes(m)||families.returnOf(c)&&!families.RETURN_LAYERS.has(m))return no('This layer describes f itself and is not defined for its return map.');
    return yes(isGeometry(c.fractal)?'geometry':families.SPACES[c.fractal]?'family-kernel':['exponential','expparam'].includes(c.fractal)?'exponential':'polynomial');
  }

  /* ---------- overlays ----------
     check: the mathematical restrictions. offered: whether the panel shows the control at all (it may be shown disabled). */
  const OVERLAYS={
    returnContours:{
      check(c){
        if(c.polar||c.bottcher||c.expCoord||c.relativeBranch)return no('Requires the native Cartesian plane.');
        if(c.mode==='compare')return no('Not drawn in the four-panel comparison.');
        if(lens(c))return no('Not defined for this degree lens.');
        if(julia(c))return Number.isInteger(c.juliaPower)&&c.juliaPower>=2&&c.juliaPower<=16?yes('polynomial-return'):no('Requires an integer degree from 2 to 16.');
        return RETURN_CONTOUR_FAMILIES.includes(c.fractal)?yes('family-return'):no('This plane has no native Cartesian finite return.');
      },
      offered:c=>available(c,'overlay:returnContours')
    },
    periodicCycles:{
      note:CYCLES,
      check:c=>julia(c)&&Number.isInteger(c.juliaPower)&&c.juliaPower>=2&&c.juliaPower<=maxCycleDegree()&&!c.polar&&!c.logPolar&&!c.bottcher&&!c.expCoord&&!c.degreeMode&&!c.returnMap&&!c.renorm?yes('polynomial-cycles'):no(CYCLES),
      offered:julia
    },
    // A normalized return map is allowed: the bands are transformed into its coordinate.
    chaoticBands:{
      note:BANDS,
      check:c=>julia(c)&&c.juliaPower===2&&!c.polar&&!c.logPolar&&!c.bottcher&&!c.expCoord&&!c.degreeMode?yes('quadratic-bands'):no(BANDS),
      offered:c=>julia(c)&&c.juliaPower===2
    }
  };
  function resolve(c,id){
    const cut=id.indexOf(':'), kind=id.slice(0,cut), name=id.slice(cut+1);
    if(kind==='layer'&&name)return layer(c,name);
    if(kind==='overlay'&&Object.hasOwn(OVERLAYS,name))return OVERLAYS[name].check(c);
    if(kind==='tool'&&name==='renormalization')return renormalization?renormalization(c):no('No renormalization capability provider is registered.');
    return no('Unknown capability '+id+'.');
  }
  const available=(c,id)=>['available','experimental'].includes(resolve(c,id).status);
  // Clean view hides overlays without changing whether they are defined.
  const drawn=(c,id)=>!c.clean&&available(c,id);
  const offered=(c,id)=>{ if(id==='tool:renormalization')return available(c,id); const name=id.replace(/^overlay:/,''); return Object.hasOwn(OVERLAYS,name)&&OVERLAYS[name].offered(c); };
  const note=id=>OVERLAYS[id.replace(/^overlay:/,'')]?.note||'';   // the standing restriction, whatever the current state
  return {resolve,available,drawn,offered,note,overlays:Object.keys(OVERLAYS).map(k=>'overlay:'+k)};
}
return {create,RETURN_CONTOUR_FAMILIES};
});
