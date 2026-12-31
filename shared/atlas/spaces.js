'use strict';
/* Spaces (families) of the Mathematical Atlas: names, order, groups and coordinate schemas. Presentation and coordinates only.
   Native coordinate fields are projected from the trusted FamilyKernels registry, not declared twice.
   Evaluation, runtime validation and numerical defaults remain in the engines. Atlas uses only the metadata projection. */
(function(root,factory){ if(typeof module==='object'&&module.exports)module.exports=factory(require('../../explore/birth-of-structure-lab/family-kernels.js')); else root.AtlasSpaces=factory(root.FamilyKernels); })(typeof globalThis!=='undefined'?globalThis:this,function(FK){
const c=(key,label)=>({key,label,type:'complex'}), n=(key,label,extra={})=>({key,label,type:'number',...extra}), i=(key,label,min,max)=>({key,label,type:'int',min,max}), s=(key,label,options)=>({key,label,type:'select',options});
// `vary` is the coordinate of the parameter plane. An `optional` coordinate is left out of an object when it is exactly 0, so objects
// and identities from before it existed stay as they were; `fullFormula` is shown when it is present. `offsetSlice` names an optional
// coordinate that has a parameter plane of its own (every other coordinate fixed). `kernel` spaces share their id and coordinates with FamilyKernels.FAMILIES.
const SPACES=[
 {id:'unicritical',lab:'polynomial',title:'Unicritical polynomials',launcherTitle:'Polynomial',formula:'zᵈ + c',group:'Polynomials',featured:true,vary:'c',coords:[i('d','Degree d',2,10),c('c','Parameter c')],about:'One critical point, 0. Degree 2 is the Mandelbrot and Julia family.'},
 {id:'general',lab:'general',kernel:true,title:'General polynomials',launcherTitle:'General Polynomial',formula:'Σ aₖ zᵏ',group:'Polynomials',about:'Any polynomial up to degree 32 with complex coefficients.'},
 {id:'cubic',lab:'cubic',kernel:true,title:'Symmetric cubics',launcherTitle:'Symmetric cubic',formula:'z³ + az',group:'Polynomials',about:'Odd cubics with two symmetric critical points.'},
 {id:'anti',lab:'anti',kernel:true,title:'Antiholomorphic',formula:'conj(z)ⁿ + c',group:'Polynomials',about:'Tricorn and Multicorns.'},
 {id:'exponential',lab:'exponential',title:'Exponential',formula:'λeᶻ · λ(eᶻ − 1)',group:'Transcendental',vary:'lambda',coords:[s('map','Map',[['classical','λeᶻ'],['centered','λ(eᶻ − 1)'],['bridge','λ[(1 + z/n)ⁿ − 1]'],['poly','λz + az²']]),n('n','Bridge degree n',{when:['map','bridge'],int:true,min:2,max:4096}),c('lambda','Parameter λ'),{...c('a','Quadratic coefficient a'),when:['map','poly'],default:{re:1,im:0}}],about:'Exponential maps, and polynomials that approach them.'},
 {id:'sine',lab:'sine',kernel:true,title:'Sine',formula:'λ sin z',group:'Transcendental',about:'Two critical values, ±λ.'},
 {id:'tangent',lab:'tangent',kernel:true,title:'Tangent',formula:'λ tan z',group:'Transcendental',about:'Asymptotic values ±λi and infinitely many poles.'},
 {id:'logarithm',lab:'logarithm',kernel:true,title:'Logarithm',formula:'Log z + c',group:'Non-renormalizable functions',featured:true,about:'Principal logarithm on the slit plane, with no finite critical points. The parameter portrait tracks the fixed probe 1 after its first image c.'},
 {id:'logsquared',lab:'logsquared',kernel:true,title:'Squared logarithm',formula:'(Log z)² + c',group:'Non-renormalizable functions',featured:true,about:'Squaring creates the critical point 1 with critical value c. Principal logarithm on the slit plane.'},
 {id:'logsine',lab:'logsine',kernel:true,title:'Logarithmic sine',formula:'sin(Log z) + c',group:'Non-renormalizable functions',featured:true,about:'Scale-invariant comparison on the principal logarithm slit plane. Critical values c ± 1; parameter plane follows c + 1.'},
 {id:'logchirp',lab:'logchirp',kernel:true,title:'Logarithmic chirp map',formula:'sin((Log z)²) + c',group:'Non-renormalizable functions',featured:true,about:'Complex iteration with accelerating radial phase. Critical values c ± 1 and c; parameter plane follows c + 1. Scale-breaking candidate, not a proof of non-renormalizability.'},
 {id:'competinglogs',lab:'competinglogs',kernel:true,title:'Competing scales',formula:'sin(Log z) + sin(√2 Log z) + c',group:'Non-renormalizable functions',about:'Two incommensurate logarithmic frequencies; no common exact dilation. Research candidate; not a proof of non-renormalizability.'},
 {id:'breathingchirp',lab:'breathingchirp',kernel:true,title:'Breathing chirp',formula:'sin(Log z · sin(Log z)) + c',group:'Non-renormalizable functions',about:'Logarithmic phase with changing and reversing frequency. Research candidate; not a proof of non-renormalizability.'},
 {id:'inversechirp',lab:'inversechirp',kernel:true,title:'Inverse chirp',formula:'sin(1/z) + c',group:'Non-renormalizable functions',about:'Inverse-distance oscillations at an essential singularity. Research candidate; not a proof of non-renormalizability.'},
 {id:'exponentialchirp',lab:'exponentialchirp',kernel:true,title:'Exponential chirp',formula:'sin(exp(1/z)) + c',group:'Non-renormalizable functions',about:'Nested exponential phase near an essential singularity. Research candidate; not a proof of non-renormalizability.'},
 {id:'scalecollision',lab:'scalecollision',kernel:true,title:'Collision of scales',formula:'sin(Log z) · sin(1/z) + c',group:'Non-renormalizable functions',about:'Discrete-scale oscillations multiplied by inverse-distance oscillations. Research candidate; not a proof of non-renormalizability.'},
 {id:'expinversion',lab:'expinversion',kernel:true,title:'Exponential Inversion',formula:'λ exp(1/zᵐ) + c',group:'Non-renormalizable functions',featured:true,about:'Zero is an essential singularity for λ ≠ 0; c is its finite asymptotic value. Phase and numerical orbit geometry.'},
 {id:'composition',lab:'composition',kernel:true,title:'Composition',formula:'a exp(z²) + (1 − a) exp(2z)',group:'Transcendental',about:'Squaring before or after the exponential, and everything between.'},
 {id:'zeta',lab:'zeta',kernel:true,title:'Riemann zeta',launcherTitle:'Riemann Zeta',formula:'z → ζ(z)',group:'Transcendental',about:'Iteration of the zeta function itself.'},
 {id:'rational',lab:'rational',kernel:true,title:'Rational quadratics',launcherTitle:'Rational quadratic',formula:'(z² + c)/(1 + bz²)',group:'Rational',about:'Quadratic polynomials at b = 0, deformed by a pole pair.'},
 {id:'laurent',lab:'laurent',kernel:true,title:'Laurent rational maps',formula:'a zⁿ + b/zᵐ + c',group:'Rational',about:'Independent polynomial and pole coefficients, with an exact polynomial limit. The parameter plane follows one distinguished orbit.'},
 {id:'joukowski',lab:'joukowski',kernel:true,title:'Joukowsky',formula:'zⁿ + 1/zⁿ + c',group:'Rational',featured:true,about:'Reciprocal symmetry, degree 2n, 2n finite simple critical points and just two free critical values c ± 2. Infinity is parabolic for n = 1 and superattracting for higher n.'},
 {id:'mcmullen',lab:'mcmullen',kernel:true,title:'McMullen',formula:'zⁿ + λ/zᵐ',group:'Rational',featured:true,offsetSlice:'c',fullFormula:'zⁿ + λ/zᵐ + c',about:'Cantor sets, Cantor circles and Sierpiński curves.'},
 {id:'newton',lab:'newton',kernel:true,title:'Newton (cubics)',launcherTitle:'Newton',formula:'Newton for (z − 1)[(z + ½)² − λ²]',group:'Rational',about:'Root finding as a dynamical system.'},
 {id:'feignewton',lab:'feignewton',kernel:true,title:'Feigenbaum Newton',launcherTitle:'Feigenbaum Newton · quadratic',formula:'z − λ g₂(z)/g₂′(z)',group:'Rational',about:'Relaxed Newton iteration for the zeros of the Feigenbaum function.'},
 {id:'elliptic',lab:'elliptic',kernel:true,title:'Elliptic',formula:'℘_Λ(z) + c',group:'Lattices & modular',about:'Weierstrass ℘ on a chosen lattice.'},
 {id:'moonshine',lab:'moonshine',kernel:true,title:'Moonshine Newton',formula:'τ − (j(τ) − C)/j′(τ)',group:'Lattices & modular',about:'Newton iteration for j(τ) = C.'},
 {id:'modular',lab:'modular',title:'Modular Worlds',formula:'Λ = ℤ + τℤ',group:'Lattices & modular',vary:null,coords:[],about:'Lattice shapes τ and their modular functions. Opens its own viewer inside the Lab.'},
 {id:'universal',lab:'universality',title:'Universal functions',launcherTitle:'Universality',formula:'g = α · g ∘ g(z/α)',group:'Universality',featured:true,vary:null,coords:[],about:'Finite models of renormalization fixed points, iterated as maps.'},
 {id:'henon',lab:'henon',kernel:true,title:'Complex Hénon',formula:'(z,w) → (z² + c − aw, z)',group:'Two dimensions & physics',about:'A quadratic map that remembers its previous state.'},
 {id:'ikeda',lab:'ikeda',kernel:true,title:'Optical cavity (Ikeda)',launcherTitle:'Optical cavity · Ikeda',formula:'c + ρ z exp(i(θ − κ|z|²))',group:'Two dimensions & physics',about:'Light circulating in a nonlinear ring cavity.'},
 {id:'log-wave',lab:null,scalar:'invariant',title:'Logarithmic wave',formula:'sin(log |z|)',group:'Scalar fields',vary:null,coords:[],about:'Radial scalar field on the punctured plane. Exact discrete scale invariance under z → e⁻²π z; not an iterated map.'},
 {id:'log-chirp',lab:null,scalar:'changing',title:'Logarithmic chirp',formula:'sin((log |z|)²)',group:'Scalar fields',vary:null,coords:[],about:'Radial scalar field on the punctured plane. Oscillations accelerate toward zero in logarithmic radius; no nontrivial constant dilation reproduces the full field.'},
 {id:'geometry',lab:null,title:'Geometric constructions',formula:'K = ⋃ Sⱼ(K)',group:'Geometry',vary:null,coords:[],about:'Fractals built by repeating exact geometric maps.'}
];
// Project only declarative identity/field metadata: never copy UI predicates or
// run a map. Atlas-only rules preserve existing conditional, optional and exact
// coordinate storage, even for objects an instrument currently refuses to run.
function nativeSchema(id){
  const f=FK.FAMILIES[id];
  if(!f)throw Error('Unknown native family '+id);
  const fields=f.atlasCoordinates||[
    ...f.params.filter(d=>d.atlas!==false).map(d=>{
      const coord={key:d.key,label:d.label,type:d.type};
      for(const k of ['min','max','options','int','positive','when','optional','default'])if(d[k]!==undefined)coord[k]=d[k];
      return {...coord,...d.atlas};
    }),
    ...(f.atlasExtra||[])
  ];
  return {vary:f.spaces.parameter?FK.paramKey(id):null,coords:JSON.parse(JSON.stringify(fields))};
}
for(const def of SPACES)if(def.kernel)Object.assign(def,nativeSchema(def.id));
const byId=Object.fromEntries(SPACES.map(x=>[x.id,x]));
// Lab family → space. The fixed-point families of the Lab are models of one space.
const fromLab=id=>SPACES.find(x=>x.lab===id)||(/fp$/.test(id)?byId.universal:null);
return {SPACES,byId,fromLab,nativeSchema,groups:[...new Set(SPACES.map(x=>x.group))]};
});

