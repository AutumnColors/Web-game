'use strict';
/* Spaces (families) of the Mathematical Atlas: names, order, groups and coordinate schemas. Presentation and coordinates only.
   Formulas, evaluation, layers and defaults stay in the engines (family-kernels.js, geometry.js, exponential-math.js);
   shared/atlas/atlas.test.cjs checks that every engine family has exactly one space here and the other way round. */
(function(root,factory){ if(typeof module==='object'&&module.exports)module.exports=factory(); else root.AtlasSpaces=factory(); })(typeof globalThis!=='undefined'?globalThis:this,function(){
const c=(key,label)=>({key,label,type:'complex'}), n=(key,label,extra={})=>({key,label,type:'number',...extra}), i=(key,label,min,max)=>({key,label,type:'int',min,max}), s=(key,label,options)=>({key,label,type:'select',options});
// `vary` is the coordinate of the parameter plane. An `optional` coordinate is left out of an object when it is exactly 0, so objects
// and identities from before it existed stay as they were; `fullFormula` is shown when it is present. `offsetSlice` names an optional
// coordinate that has a parameter plane of its own (every other coordinate fixed). `kernel` spaces share their id and coordinates with FamilyKernels.FAMILIES.
const SPACES=[
 {id:'unicritical',lab:'polynomial',title:'Unicritical polynomials',launcherTitle:'Polynomial',formula:'zᵈ + c',group:'Polynomials',featured:true,vary:'c',coords:[i('d','Degree d',2,10),c('c','Parameter c')],about:'One critical point, 0. Degree 2 is the Mandelbrot and Julia family.'},
 {id:'general',lab:'general',kernel:true,title:'General polynomials',launcherTitle:'General Polynomial',formula:'Σ aₖ zᵏ',group:'Polynomials',vary:'lambda',coords:[{key:'coeff',label:'Coefficients',type:'coefficients'}],about:'Any polynomial up to degree 32 with complex coefficients.'},
 {id:'cubic',lab:'cubic',kernel:true,title:'Symmetric cubics',launcherTitle:'Symmetric cubic',formula:'z³ + az',group:'Polynomials',vary:'lambda',coords:[c('lambda','Parameter a')],about:'Odd cubics with two symmetric critical points.'},
 {id:'anti',lab:'anti',kernel:true,title:'Antiholomorphic',formula:'conj(z)ⁿ + c',group:'Polynomials',vary:'c',coords:[i('n','Degree n',2,8),c('c','Parameter c')],about:'Tricorn and Multicorns.'},
 {id:'exponential',lab:'exponential',title:'Exponential',formula:'λeᶻ · λ(eᶻ − 1)',group:'Transcendental',vary:'lambda',coords:[s('map','Map',[['classical','λeᶻ'],['centered','λ(eᶻ − 1)'],['bridge','λ[(1 + z/n)ⁿ − 1]'],['poly','λz + az²']]),n('n','Bridge degree n',{when:['map','bridge'],int:true,min:2,max:4096}),c('lambda','Parameter λ'),{...c('a','Quadratic coefficient a'),when:['map','poly'],default:{re:1,im:0}}],about:'Exponential maps, and polynomials that approach them.'},
 {id:'sine',lab:'sine',kernel:true,title:'Sine',formula:'λ sin z',group:'Transcendental',vary:'lambda',coords:[c('lambda','Parameter λ')],about:'Two critical values, ±λ.'},
 {id:'tangent',lab:'tangent',kernel:true,title:'Tangent',formula:'λ tan z',group:'Transcendental',vary:'lambda',coords:[c('lambda','Parameter λ')],about:'Asymptotic values ±λi and infinitely many poles.'},
 {id:'expinversion',lab:'expinversion',kernel:true,title:'Exponential Inversion',formula:'λ exp(1/zᵐ) + c',group:'Transcendental',featured:true,vary:'c',coords:[i('m','Inverse power m',1,8),c('lambda','Coefficient λ'),c('c','Parameter c')],about:'Zero is an essential singularity for λ ≠ 0; c is its finite asymptotic value. Phase and numerical orbit geometry.'},
 {id:'composition',lab:'composition',kernel:true,title:'Composition',formula:'a exp(z²) + (1 − a) exp(2z)',group:'Transcendental',vary:'lambda',coords:[c('lambda','Mixing parameter a')],about:'Squaring before or after the exponential, and everything between.'},
 {id:'zeta',lab:'zeta',kernel:true,title:'Riemann zeta',launcherTitle:'Riemann Zeta',formula:'z → ζ(z)',group:'Transcendental',vary:null,coords:[],about:'Iteration of the zeta function itself.'},
 {id:'rational',lab:'rational',kernel:true,title:'Rational quadratics',launcherTitle:'Rational quadratic',formula:'(z² + c)/(1 + bz²)',group:'Rational',vary:'c',coords:[c('b','Family parameter b'),c('c','Parameter c')],about:'Quadratic polynomials at b = 0, deformed by a pole pair.'},
 {id:'joukowski',lab:'joukowski',kernel:true,title:'Joukowsky',formula:'zⁿ + 1/zⁿ + c',group:'Rational',featured:true,vary:'c',coords:[{...i('n','Exponent n (degree 2n)',1,5),default:1},c('c','Parameter c')],about:'Reciprocal symmetry, degree 2n, 2n finite simple critical points and just two free critical values c ± 2. Infinity is parabolic for n = 1 and superattracting for higher n.'},
 {id:'mcmullen',lab:'mcmullen',kernel:true,title:'McMullen',formula:'zⁿ + λ/zᵐ',group:'Rational',featured:true,vary:'lambda',coords:[i('n','Degree n',2,8),i('m','Pole order m',1,8),c('lambda','Parameter λ'),{...c('c','Added constant c'),optional:true,default:{re:0,im:0}}],offsetSlice:'c',fullFormula:'zⁿ + λ/zᵐ + c',about:'Cantor sets, Cantor circles and Sierpiński curves.'},
 {id:'newton',lab:'newton',kernel:true,title:'Newton (cubics)',launcherTitle:'Newton',formula:'Newton for (z − 1)[(z + ½)² − λ²]',group:'Rational',vary:'lambda',coords:[c('lambda','Parameter λ (roots 1, −½ ± λ)')],about:'Root finding as a dynamical system.'},
 {id:'feignewton',lab:'feignewton',kernel:true,title:'Feigenbaum Newton',launcherTitle:'Feigenbaum Newton · quadratic',formula:'z − λ g₂(z)/g₂′(z)',group:'Rational',vary:'lambda',coords:[c('lambda','Relaxation λ')],about:'Relaxed Newton iteration for the zeros of the Feigenbaum function.'},
 {id:'elliptic',lab:'elliptic',kernel:true,title:'Elliptic',formula:'℘_Λ(z) + c',group:'Lattices & modular',vary:'c',coords:[s('lattice','Lattice',[['square','Square'],['triangular','Triangular'],['custom','Custom']]),{...c('tau','Period ratio τ'),when:['lattice','custom']},n('scale','Lattice scale',{positive:true}),n('angle','Lattice orientation (°)'),c('c','Parameter c')],about:'Weierstrass ℘ on a chosen lattice.'},
 {id:'moonshine',lab:'moonshine',kernel:true,title:'Moonshine Newton',formula:'τ − (j(τ) − C)/j′(τ)',group:'Lattices & modular',vary:'c',coords:[c('c','Target C')],about:'Newton iteration for j(τ) = C.'},
 {id:'modular',lab:'modular',title:'Modular Worlds',formula:'Λ = ℤ + τℤ',group:'Lattices & modular',vary:null,coords:[],about:'Lattice shapes τ and their modular functions. Opens its own viewer inside the Lab.'},
 {id:'universal',lab:'universality',title:'Universal functions',launcherTitle:'Universality',formula:'g = α · g ∘ g(z/α)',group:'Universality',featured:true,vary:null,coords:[],about:'Finite models of renormalization fixed points, iterated as maps.'},
 {id:'henon',lab:'henon',kernel:true,title:'Complex Hénon',formula:'(z,w) → (z² + c − aw, z)',group:'Two dimensions & physics',vary:'c',coords:[n('memory','Memory a'),c('w','Initial previous state w'),c('c','Parameter c')],about:'A quadratic map that remembers its previous state.'},
 {id:'ikeda',lab:'ikeda',kernel:true,title:'Optical cavity (Ikeda)',launcherTitle:'Optical cavity · Ikeda',formula:'c + ρ z exp(i(θ − κ|z|²))',group:'Two dimensions & physics',vary:'c',coords:[n('retention','Field retention ρ',{min:0,max:1}),n('theta','Detuning θ (rad)'),n('kappa','Nonlinearity κ'),c('c','Input field c')],about:'Light circulating in a nonlinear ring cavity.'},
 {id:'geometry',lab:null,title:'Geometric constructions',formula:'K = ⋃ Sⱼ(K)',group:'Geometry',vary:null,coords:[],about:'Fractals built by repeating exact geometric maps.'}
];
const byId=Object.fromEntries(SPACES.map(x=>[x.id,x]));
// Lab family → space. The fixed-point families of the Lab are models of one space.
const fromLab=id=>SPACES.find(x=>x.lab===id)||(/fp$/.test(id)?byId.universal:null);
return {SPACES,byId,fromLab,groups:[...new Set(SPACES.map(x=>x.group))]};
});

