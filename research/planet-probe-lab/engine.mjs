export function perm(n,...cycles){const p=Array.from({length:n},(_,i)=>i);for(const c of cycles)for(let i=0;i<c.length;i++)p[c[i]-1]=c[(i+1)%c.length]-1;return p}

export function masks(n,k){const out=[];for(let b=0;b<2**n;b++){let v=b,c=0;while(v){v&=v-1;c++}if(c===k)out.push(b)}return out}

export function move(b,p){let q=0;for(let i=0;i<p.length;i++)if(b&(1<<i))q|=1<<p[i];return q}

export function orbit(start,generators,act,key){const out=[start],seen=new Set([key(start)]);for(let i=0;i<out.length;i++)for(const g of generators){const v=act(out[i],g),k=key(v);if(!seen.has(k)){seen.add(k);out.push(v)}}return out}

export function subsetOrbits(n,k,gens){const remaining=new Set(masks(n,k)),out=[];while(remaining.size){const first=remaining.values().next().value,o=orbit(first,gens,move,String);for(const b of o)remaining.delete(b);out.push(o.sort((a,b)=>a-b))}return out.sort((a,b)=>a.length-b.length)}

export function validateDesign(blocks,n,t){return masks(n,t).every(s=>blocks.filter(b=>(b&s)===s).length===1)}

export function random(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296}}

export function noise(planet,seed){const rnd=random(seed),all=masks(planet.points,planet.degree);for(let i=all.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[all[i],all[j]]=[all[j],all[i]]}return {...planet,id:planet.id+"-noise-"+seed,label:planet.label+" noise",seed,blocks:all.slice(0,planet.blocks.length).sort((a,b)=>a-b)}}

export function run(planet,probe){if(planet.ambient!==probe.ambient)throw Error("Incompatible actions: ambient degrees differ");const blocks=planet.blocks.slice().sort((a,b)=>a-b),base=new Set(blocks);const orbits=orbit(blocks,probe.generators,(v,p)=>v.map(b=>move(b,p)).sort((a,b)=>a-b),v=>v.join(","));if(probe.order%orbits.length)throw Error("Orbit does not divide group order");const stabilizer=probe.order/orbits.length,hist={};for(const o of orbits){const overlap=o.reduce((a,b)=>a+Number(base.has(b)),0);hist[overlap]=(hist[overlap]||0)+stabilizer}return {planet:planet.id,probe:probe.id,action:"squarefree-permutation-v1",measurement:"exact-support-overlap-v1",seed:planet.seed??null,order:probe.order,orbitSize:orbits.length,stabilizer,acceptance:stabilizer/probe.order,terms:blocks.length,histogram:hist,orthogonalCopies:orbits.filter(o=>o.every(b=>!base.has(b))).length}}
