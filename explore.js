// Explore registry: interactive math pages (no score). Group viewers are listed in groups.js. To add one: create explore/name/index.html, then add an entry here.
window.EXPLORE = [
  {id:'mathematical-atlas',badge:'𝔸',title:'Mathematical Atlas',path:'explore/mathematical-atlas/',added:'2026-12-27'},
  {id:'research-journal',badge:'✎',title:'Research Journal',path:'explore/research-journal/',added:'2026-12-25'},
  {"id":"lattice-gardens","path":"explore/lattice-gardens/","title":"Lattice Gardens","badge":"✺","added":"2026-12-24"},
  {"id":"inward-pressure","path":"explore/inward-pressure/","title":"Inward Pressure","badge":"◎","added":"2026-12-23"},
  {"id":"ideals","path":"explore/ideals/","title":"Ideals, Rank & Class Numbers","badge":"ℤ","added":"2026-12-22"},
  {id:'moonshine',badge:'☾',title:'Moonshine',path:'explore/moonshine/',added:'2026-12-21'},
  {id:'lattice-pendulum',badge:'θ',title:'The Lattice Pendulum',path:'explore/lattice-pendulum/',added:'2026-12-21'},
  {id:'lattice-to-moonshine',badge:'√163',title:'From Lattices to Moonshine',path:'explore/lattice-to-moonshine/',added:'2026-12-21'},
  {id:'lattice-explorer',badge:'⁙',title:'Lattice Explorer',path:'explore/lattice-explorer/',added:'2026-12-19'},
  {id:'modular-function',badge:'j(τ)',title:'Modular function',path:'explore/modular-function/',added:'2026-12-16'},
  {id:'universality-polynomial-lab',badge:'g(z)',title:'Universality Polynomial Lab',path:'explore/universality-polynomial-lab/',added:'2026-12-11'},
  {id:'field-viewer',badge:'E·B',title:'Field Viewer',path:'explore/field-viewer/',added:'2026-12-10'},
  {id:"universality-machine",badge:"αδ",title:"Universality Machine",path:"explore/universality-machine/",added:"2026-12-09"},
  {id:'julia-album',badge:'J',title:'Julia Album (archive)',path:'explore/julia-album/',added:'2026-12-06'},
  {id:'chaos-viewer',badge:'∞',title:'Chaos Viewer',path:'explore/chaos-viewer/',added:'2026-12-02'},
  {id:'periodic-universality',badge:'𝒰',title:'Periodic Table of Universality',path:'explore/periodic-universality/',added:'2026-12-02'},
  {id:'fractal-dictionary',badge:'Sⱼ',title:'Fractal Dictionary Lab',path:'explore/fractal-dictionary/',added:'2026-11-29'},
  {id:'renormalization-atlas',badge:'αδ',title:'Renormalization Atlas',path:'explore/renormalization-atlas/',added:'2026-11-29'},
  {id:'birth-of-structure-lab',badge:'α',title:'Birth of Structure Lab',path:'explore/birth-of-structure-lab/',added:'2026-11-29'},
  {
    id: 'calculus-lab',
    badge: '∇',
    title: 'Calculus Lab',
    path: 'explore/calculus-lab/',
    desc: 'Interactive vector calculus in two dimensions.'
  },
  {
    id: 'rainbow',
    badge: 'RGB',
    title: 'Rainbow vectors',
    path: 'explore/rainbow/',
    desc: 'Every wavelength as an RGB vector. See what falls outside the cube, then rebuild the rainbow from k vectors.'
  },
  {
    id: 'constants',
    badge: '1/α',
    title: 'Scale of Constants',
    path: 'explore/constants/',
    desc: 'π, e, φ and the Standard Model\'s free parameters on one zoomable ruler. Run the force strengths up to the Planck scale.'
  },
  {
    id: 'rubiks-cube',
    badge: '3³',
    title: 'Vector Cube',
    path: 'explore/rubiks-cube/',
    desc: 'A Rubik\'s cube as 54 stickers, each a position, facing and color vector. One rotation rule turns every layer.'
  },
  {
    id: 'galois',
    badge: 'Gal',
    title: 'Galois Workbench',
    path: 'explore/galois/',
    desc: 'From field extensions to the impossible quintic. Watch S₃ permute the roots of x³ − 2, match subgroups to fields, and see why A₅ blocks a formula for x⁵ − x − 1.'
  },
  {
    id: 'constants-table',
    badge: 'cħG',
    title: 'Table of Physical Constants',
    path: 'explore/constants-table/',
    desc: 'c, ħ, G, k_B and k_e as switches. A 5 × 5 table of what each pair of constants builds, opening into a 60-cell table of triples, one per element of A₅, each with its symmetry group.'
  },
  {
    id: 'fractal-map-survey',
    badge: '⌖',
    title: 'Mandelbrot Survey Map',
    path: 'explore/fractal-map-survey/',
    desc: 'The same map with survey tools: a scale bar, twist to rotate with a compass, tap a point to read its coordinates, and screenshots that keep the scale, compass and coordinates.'
  },
  {
    id: 'julia-lab',
    badge: 'Jc',
    title: 'Julia Lab',
    path: 'explore/julia-lab/',
    desc: 'Pick a seed c on the Mandelbrot plane or type it, watch its Julia set change live, then explore it with the survey tools: scale, compass, tap coordinates with the orbit, screenshots that keep the seed.'
  },
  {
    id: 'stopping-lab',
    badge: 'f(z)',
    title: 'Fractal Universe Lab',
    path: 'explore/stopping-lab/',
    desc: 'Extended fractal viewer with Mandelbrot, Julia and Multibrot, stopping experiments, Cartesian, polar, log-polar and Böttcher coordinates.'
  },
  {
    id: 'zeta-map',
    badge: 'ζ',
    title: 'Zeta Map',
    path: 'explore/zeta-map/',
    desc: 'The Riemann zeta function as a map. Colour is the direction of ζ(s), darkness its size; zeros are the points where every colour meets. Drag and pinch anywhere, and where the numbers run out the view comes back.'
  },
  {
    id: 'riemann-explorer',
    badge: 'π(x)',
    title: 'Riemann Explorer',
    path: 'explore/riemann-explorer/',
    desc: 'Five functions behind the primes: the prime count π(x), li(x) and its error against the √x · ln x bound, ζ(s), η(s), and the raw sum of n⁻ˢ with no continuation. Colour or black-and-white styles with adjustable thresholds.'
  },
  {
    id: 'snowflake',
    badge: 'D₆',
    title: 'Snowflake Group',
    path: 'explore/snowflake/',
    desc: 'The Koch snowflake and its 12 symmetries. Tap a rotation or a mirror to apply it, follow the orange wedge and the product g · h, and pinch into the edge down to 3²² before it drifts back.'
  },
  {
    id: 'logistic-lab',
    badge: 'rx',
    title: 'Logistic Map Lab',
    path: 'explore/logistic-lab/',
    desc: 'x → r·x(1 − x). Cobwebs, the bifurcation diagram with its Lyapunov exponent, period doubling down to Feigenbaum\'s δ and α, basins on the line and in the complex plane, and an atlas of landmarks and periodic windows.'
  },
  {
    id: 'logistic-3d-lab',
    badge: 'x·fx',
    title: 'Logistic Map 3D',
    path: 'explore/logistic-3d-lab/',
    desc: 'The pipes and slides lifted to (x, f(x), r). The cascade lies on the sheet y = r·x(1 − x); even and odd slides are mirror images across the glass plane y = x, K0 sits on the glass, and every slice is a cobweb.'
  },
  {
    id: 'sound-of-repetition-lab',
    badge: '♪ⁿ',
    title: 'Sound of Repetition',
    path: 'explore/sound-of-repetition-lab/',
    desc: 'Critical slides split into even and odd families that meet only at the knot K0. Each slide is a voice, even in the left ear and odd in the right, collapsing to one note where the slides cross.'
  }
];
