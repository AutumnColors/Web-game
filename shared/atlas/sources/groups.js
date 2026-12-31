'use strict';
// Canonical Atlas group metadata. Table frontends and Lab resolve the same IDs.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AtlasGroups=api;})(globalThis,()=>{
const starters=[
 {id:'cn',sym:'Cₙ',name:'Cyclic groups',parameter:true,defaultN:4,abelian:true,feature:'Rotation · roots of unity',relations:'rⁿ = 1'},
 {id:'dn',sym:'Dₙ',name:'Dihedral groups',parameter:true,defaultN:3,abelian:false,feature:'Rotation and reflection',relations:'rⁿ = s² = 1, srs = r⁻¹'},
 {id:'v4',sym:'V₄',name:'Klein four group',order:'4',abelian:true,feature:'Independent binary symmetries',relations:'a² = b² = 1, ab = ba'},
 {id:'q8',sym:'Q₈',name:'Quaternion group',order:'8',abelian:false,feature:'Quaternion multiplication',relations:'i² = j² = k² = ijk = −1'},
 {id:'a4',sym:'A₄',name:'Alternating group A₄',order:'12',abelian:false,feature:'Tetrahedral rotations'},
 {id:'s4',sym:'S₄',name:'Symmetric group S₄',order:'24',abelian:false,feature:'Octahedral rotations'},
 {id:'a5',sym:'A₅',name:'Alternating group A₅',order:'60',abelian:false,feature:'Icosahedral rotations',simple:true,table:'alt5'}
];
const sporadic = [
  { id: 'M11', sym: 'M_{11}', name: 'Mathieu group', gen: 1, f: { 2: 4, 3: 2, 5: 1, 11: 1 }, year: '1861', by: 'Émile Mathieu', rep: 10,
    note: 'The smallest sporadic group. It acts sharply 4-transitively on 11 points: any 4 points can be sent to any other 4, in exactly one way.' },
  { id: 'M12', sym: 'M_{12}', name: 'Mathieu group', gen: 1, f: { 2: 6, 3: 3, 5: 1, 11: 1 }, year: '1861', by: 'Émile Mathieu', rep: 11,
    note: 'Acts sharply 5-transitively on 12 points.' },
  { id: 'M22', sym: 'M_{22}', name: 'Mathieu group', gen: 1, f: { 2: 7, 3: 2, 5: 1, 7: 1, 11: 1 }, year: '1873', by: 'Émile Mathieu', rep: 21,
    note: 'Acts 3-transitively on 22 points. Its Schur multiplier, cyclic of order 12, is the largest of any sporadic group.' },
  { id: 'M23', sym: 'M_{23}', name: 'Mathieu group', gen: 1, f: { 2: 7, 3: 2, 5: 1, 7: 1, 11: 1, 23: 1 }, year: '1873', by: 'Émile Mathieu', rep: 22,
    note: 'Acts 4-transitively on 23 points; it is the stabilizer of one point in M_{24}.' },
  { id: 'M24', sym: 'M_{24}', name: 'Mathieu group', gen: 1, f: { 2: 10, 3: 3, 5: 1, 7: 1, 11: 1, 23: 1 }, year: '1873', by: 'Émile Mathieu', rep: 23,
    note: 'The symmetry group of the extended binary Golay code. Acts 5-transitively on 24 points.' },
  { id: 'Co1', sym: 'Co_{1}', name: 'Conway group', gen: 2, f: { 2: 21, 3: 9, 5: 4, 7: 2, 11: 1, 13: 1, 23: 1 }, year: '1969', by: 'John Conway', rep: 276,
    note: 'The symmetry group of the 24-dimensional Leech lattice, modulo ±1.' },
  { id: 'Co2', sym: 'Co_{2}', name: 'Conway group', gen: 2, f: { 2: 18, 3: 6, 5: 3, 7: 1, 11: 1, 23: 1 }, year: '1969', by: 'John Conway', rep: 23,
    note: 'The stabilizer of a shortest (type 2) vector of the Leech lattice.' },
  { id: 'Co3', sym: 'Co_{3}', name: 'Conway group', gen: 2, f: { 2: 10, 3: 7, 5: 3, 7: 1, 11: 1, 23: 1 }, year: '1969', by: 'John Conway', rep: 23,
    note: 'The stabilizer of a type 3 vector of the Leech lattice.' },
  { id: 'HS', sym: 'HS', name: 'Higman–Sims group', gen: 2, f: { 2: 9, 3: 2, 5: 3, 7: 1, 11: 1 }, year: '1968', by: 'Donald Higman and Charles Sims', rep: 22,
    note: 'An index-2 subgroup of the symmetry group of the 100-vertex Higman–Sims graph.' },
  { id: 'McL', sym: 'McL', name: 'McLaughlin group', gen: 2, f: { 2: 7, 3: 6, 5: 3, 7: 1, 11: 1 }, year: '1969', by: 'Jack McLaughlin', rep: 22,
    note: 'An index-2 subgroup of the symmetry group of the 275-vertex McLaughlin graph.' },
  { id: 'Suz', sym: 'Suz', name: 'Suzuki sporadic group', gen: 2, f: { 2: 13, 3: 7, 5: 2, 7: 1, 11: 1, 13: 1 }, year: '1969', by: 'Michio Suzuki', rep: 143,
    note: 'Acts on a rank-3 graph with 1782 vertices. It tops the Suzuki chain A_{1}(7) < ^{2}A_{2}(3^{2}) < J_{2} < G_{2}(4) < Suz. Not to be confused with the Suzuki family ^{2}B_{2}(q).' },
  { id: 'J2', sym: 'J_{2}', name: 'Hall–Janko group', gen: 2, f: { 2: 7, 3: 3, 5: 2, 7: 1 }, year: '1968', by: 'Zvonimir Janko; built by Marshall Hall and David Wales', rep: 14,
    note: 'Acts on a 100-vertex rank-3 graph, and sits in the middle of the Suzuki chain.' },
  { id: 'He', sym: 'He', name: 'Held group', gen: 3, f: { 2: 10, 3: 3, 5: 2, 7: 3, 17: 1 }, year: '1969', by: 'Dieter Held', rep: 51,
    note: 'Found by studying groups in which an involution has the same centralizer as one in M_{24}.' },
  { id: 'HN', sym: 'HN', name: 'Harada–Norton group', gen: 3, f: { 2: 14, 3: 6, 5: 6, 7: 1, 11: 1, 19: 1 }, year: '1976', by: 'Koichiro Harada and Simon Norton', rep: 133,
    note: 'Inside the Monster, the centralizer of an element of order 5 (class 5A) is 5 × HN.' },
  { id: 'Th', sym: 'Th', name: 'Thompson group', gen: 3, f: { 2: 15, 3: 10, 5: 3, 7: 2, 13: 1, 19: 1, 31: 1 }, year: '1976', by: 'John Thompson', rep: 248,
    note: 'Its 248-dimensional representation matches the Lie algebra of E_{8}, and it embeds in E_{8}(3). Inside the Monster, a 3C element has centralizer 3 × Th.' },
  { id: 'Fi22', sym: 'Fi_{22}', name: 'Fischer group', gen: 3, f: { 2: 17, 3: 9, 5: 2, 7: 1, 11: 1, 13: 1 }, year: '1971', by: 'Bernd Fischer', rep: 78,
    note: 'Generated by 3-transpositions: a class of involutions in which the product of any two has order 1, 2 or 3.' },
  { id: 'Fi23', sym: 'Fi_{23}', name: 'Fischer group', gen: 3, f: { 2: 18, 3: 13, 5: 2, 7: 1, 11: 1, 13: 1, 17: 1, 23: 1 }, year: '1971', by: 'Bernd Fischer', rep: 782,
    note: 'Another of Fischer’s 3-transposition groups.' },
  { id: 'Fi24', sym: 'Fi_{24}′', name: 'Fischer group', gen: 3, f: { 2: 21, 3: 16, 5: 2, 7: 3, 11: 1, 13: 1, 17: 1, 23: 1, 29: 1 }, year: '1971', by: 'Bernd Fischer', rep: 8671,
    note: 'The index-2 subgroup of the 3-transposition group Fi_{24}. Inside the Monster, a 3A element has centralizer 3.Fi_{24}′.' },
  { id: 'B', sym: 'B', name: 'Baby Monster', gen: 3, f: { 2: 41, 3: 13, 5: 6, 7: 2, 11: 1, 13: 1, 17: 1, 19: 1, 23: 1, 31: 1, 47: 1 }, year: '1973', by: 'Bernd Fischer', rep: 4371,
    note: 'The second-largest sporadic group. Inside the Monster, a 2A involution has centralizer 2.B.' },
  { id: 'M', sym: 'M', name: 'Monster', gen: 3, f: { 2: 46, 3: 20, 5: 9, 7: 6, 11: 2, 13: 3, 17: 1, 19: 1, 23: 1, 29: 1, 31: 1, 41: 1, 47: 1, 59: 1, 71: 1 }, year: '1973 (predicted), 1982 (built)', by: 'Bernd Fischer and Robert Griess; constructed by Griess', rep: 196883,
    note: 'The largest sporadic group. Twenty of the 26 sporadics, itself included, are quotients of its subgroups. Its smallest representation, 196,883, is one less than 196,884, a coefficient of the j-function; that coincidence started the study of monstrous moonshine.' },
  { id: 'J1', sym: 'J_{1}', name: 'Janko group', gen: 0, f: { 2: 3, 3: 1, 5: 1, 7: 1, 11: 1, 19: 1 }, year: '1965', by: 'Zvonimir Janko', rep: 56,
    note: 'The first new sporadic group in nearly a century after Mathieu. It is a subgroup of G_{2}(11).' },
  { id: 'J3', sym: 'J_{3}', name: 'Janko group', gen: 0, f: { 2: 7, 3: 5, 5: 1, 17: 1, 19: 1 }, year: '1968', by: 'Zvonimir Janko; built by Graham Higman and John McKay', rep: 85,
    note: 'A pariah: it is not a quotient of any subgroup of the Monster.' },
  { id: 'J4', sym: 'J_{4}', name: 'Janko group', gen: 0, f: { 2: 21, 3: 3, 5: 1, 7: 1, 11: 3, 23: 1, 29: 1, 31: 1, 37: 1, 43: 1 }, year: '1976', by: 'Zvonimir Janko', rep: 1333,
    note: 'First constructed through a 112-dimensional representation over the field with 2 elements.' },
  { id: 'ON', sym: 'O′N', name: 'O’Nan group', gen: 0, f: { 2: 9, 3: 4, 5: 1, 7: 3, 11: 1, 19: 1, 31: 1 }, year: '1976', by: 'Michael O’Nan', rep: 10944,
    note: 'A pariah. Its Schur multiplier is cyclic of order 3.' },
  { id: 'Ru', sym: 'Ru', name: 'Rudvalis group', gen: 0, f: { 2: 14, 3: 3, 5: 3, 7: 1, 13: 1, 29: 1 }, year: '1972', by: 'Arunas Rudvalis', rep: 378,
    note: 'Acts as a rank-3 permutation group on 4060 points.' },
  { id: 'Ly', sym: 'Ly', name: 'Lyons group', gen: 0, f: { 2: 8, 3: 7, 5: 6, 7: 1, 11: 1, 31: 1, 37: 1, 67: 1 }, year: '1972', by: 'Richard Lyons', rep: 2480,
    note: 'First built by Charles Sims on a computer, as permutations of 8,835,156 points. Its smallest matrix representation over a finite field is 111-dimensional, over the field with 5 elements.' },
  { id: 'Tits', sym: '^{2}F_{4}(2)′', name: 'Tits group', gen: -1, f: { 2: 11, 3: 3, 5: 2, 13: 1 }, year: '1964', by: 'Jacques Tits', rep: 26,
    note: 'The index-2 subgroup of ^{2}F_{4}(2), which is not simple itself. It does not fit the ^{2}F_{4}(q) pattern, so it is sometimes counted as a 27th sporadic group.' },
];

const orderOfFactors=f=>Object.entries(f).reduce((n,[p,e])=>n*BigInt(p)**BigInt(e),1n).toString();
const records=[...starters.map(g=>({...g,interactive:true})),...sporadic.map(g=>({...g,order:orderOfFactors(g.f),simple:true,abelian:false,table:g.id,feature:g.id==='Tits'?'Tits group (Lie type)':'Sporadic simple group',interactive:false}))];
const byId=Object.fromEntries(records.map(g=>[g.id,g]));
const nOf=(g,n)=>g.parameter?(Number.isInteger(+n)&&+n>=2&&+n<=32?+n:g.defaultN):null;
const order=(g,n)=>g.parameter?String(nOf(g,n)*(g.id==='dn'?2:1)):g.order;
const instruments=g=>g.interactive?['geometry','generators','characters','orders',...(g.id==='q8'?[]:['action'])]:['characters','orders'];
const hash=(g,n)=>'#group='+encodeURIComponent(g.id)+(g.parameter?'&gn='+nOf(g,n):'');
return {records,byId,sporadic,order,nOf,instruments,hash};
});
