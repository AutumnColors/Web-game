const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const script=html.split('<script>')[1].split('</script>')[0];
class Element {
 constructor(){this.value='';this.children=[];this.width=48;this.height=48;this.attrs={};this.ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:im=>{this.pixels=im.data},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){},closePath(){}}}
 append(o){this.children.push(o);if(!this.value&&o.value!==undefined)this.value=o.value}
 replaceChildren(){this.children=[]}
 set innerHTML(v){this.children=[];this.value=''}
 getContext(){return this.ctx}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k];if(k==='href')delete this.href}
}
test('cascade renders and links actual selected systems; normalized maps transfer exactly',async()=>{
 const els=new Map(),get=id=>{if(!els.has(id))els.set(id,new Element());return els.get(id)};
 const ctx=vm.createContext({document:{getElementById:get,createElement:()=>new Element()},setTimeout:fn=>fn(),URLSearchParams,console,UniversalityReturnFamily:require('../../shared/universality/return-family.js'),fetch:async()=>({ok:true,json:async()=>require('../../shared/universality/classes.json')})});
 vm.runInContext(script,ctx);
 const q=id=>new URLSearchParams(get(id).href.split('#')[1]);
 assert.equal(q('paramLink').get('f'),'mandelbrot');
 assert.equal(q('dynLink').get('jp'),'2');
 assert.ok(get('universal').pixels.length);
 assert.ok(get('seriesCanvas').pixels.length);
 assert.match(get('formula').textContent,/G\(z\) = 1/);
 const series=vm.runInContext('rec.maps.filter(f=>f.series).map(f=>({p:f.p,b:f.series.b[1],error:f.series.error,derError:f.series.derError}))',ctx);
 assert.ok(series.length>2);assert.ok(series.every(f=>f.error<=1e-6&&f.derError<=1e-5));
 assert.ok(Math.abs(series.at(-1).b[0]+1.5276)<.01);
 assert.ok(vm.runInContext('seriesCSV().includes("radius_disagreement")',ctx));
 get('gen').value='1';get('gen').onchange();
 assert.equal(JSON.parse(q('universalLink').get('kui')).d,2);
 assert.equal(JSON.parse(q('seriesLink').get('kui')).kind,'series');
 get('zoom').value='5';get('zoom').onchange();
 assert.equal(q('universalLink').get('w'),'10');assert.equal(q('seriesLink').get('w'),'10');
 get('zoomOut').onclick();assert.equal(q('universalLink').get('w'),'20');
 get('zoomIn').onclick();assert.equal(q('universalLink').get('w'),'10');
 get('zoom').value='-1';get('zoom').onchange();assert.equal(q('universalLink').get('w'),'2.8');
 get('zoomReset').onclick();assert.equal(q('universalLink').get('w'),'2.8');

 get('field').value='udphase';get('field').onchange();get('time').value='3';get('time').onchange();
 assert.equal(q('universalLink').get('m'),'udphase');assert.equal(q('universalLink').get('it'),'3');
 get('d').value='6';get('d').onchange();get('n').value='9';get('run').onclick();
 assert.equal(q('paramLink').get('f'),'multibrot');assert.equal(q('paramLink').get('n'),'6');
 assert.equal(JSON.parse(q('universalLink').get('kui')).d,6);
 assert.equal(JSON.parse(q('universalLink').get('kui')).kind,'return');
 assert.ok(vm.runInContext('rec.maps.some(f=>f.accepted)',ctx));
 assert.ok(vm.runInContext('rec.maps.some(f=>f.series)',ctx));
 get('d').value='2';get('d').onchange();get('p0').value='3';get('p0').onchange();get('budget').value='24';get('findCycles').onclick();
 assert.equal(get('cycleChoice').children.length,3);
 get('n').value='4';get('run').onclick();
 assert.deepEqual(Array.from(vm.runInContext('rows.map(r=>r.p)',ctx)),[3,6,12,24,48]);
 get('m').value='3';get('m').onchange();get('n').value='3';get('run').onclick();
 assert.deepEqual(Array.from(vm.runInContext('rows.map(r=>r.p)',ctx)),[3,9,27,81]);
 assert.equal(vm.runInContext('rec.maps[0].p',ctx),3);
 const replay=JSON.parse(new URLSearchParams(get('renormReplay').href.split('?')[1]).get('renorm'));assert.equal(replay.p,3);assert.equal(replay.m,3);assert.equal(replay.d,2);assert.deepEqual(replay.c,Array.from(vm.runInContext('rec.star',ctx)));assert.ok(replay.levels>=1);
 get('cycleChoice').value=String(vm.runInContext('initialCenters.findIndex(r=>r.c[1]<-.7)',ctx));
 get('m').value='7';get('m').onchange();get('k').value='2';get('n').value='9';get('run').onclick();
 assert.deepEqual(Array.from(vm.runInContext('rows.map(r=>r.p)',ctx)),[3,21,147]);
 assert.match(get('recStatus').textContent,/Provisional estimate/);
 assert.ok(vm.runInContext('rec.maps.length>0 && rec.maps.every(f=>!f.accepted)',ctx));
 assert.ok(get('universal').pixels.length);
 assert.equal(JSON.parse(q('universalLink').get('kui')).kind,'return');
 get('constructorFamily').value='sine';get('constructorFamily').onchange();assert.equal(get('polynomialConstructor').hidden,true);get('familyLevels').value='9';await get('familyRun').onclick();
 const sine=JSON.parse(new URLSearchParams(get('familyReplay').href.split('?')[1]).get('renorm'));assert.equal(sine.family,'sine');assert.equal(sine.levels,9);assert.ok(Math.abs(sine.c[0]-.8655792688)<1e-9);assert.equal(get('familyRows').children.length,10);
 get('constructorFamily').value='universal';get('constructorFamily').onchange();await get('familyRun').onclick();
 const model=JSON.parse(new URLSearchParams(get('familyReplay').href.split('?')[1]).get('renorm'));assert.equal(model.family,'universal');assert.equal(model.coefficients.length,6);
 get('constructorFamily').value='fibonacci';get('constructorFamily').onchange();
 assert.equal(get('fibConstructor').hidden,false);assert.equal(get('familyConstructor').hidden,true);
 assert.equal(get('fibRows').children.length,10);assert.ok(get('fibA').pixels.length);assert.ok(get('fibB').pixels.length);
 assert.deepEqual(Array.from(vm.runInContext('fibMaps.map(f=>f.p)',ctx)),[1,2,3,5,8,13,21,34,55,89]);
 assert.ok(vm.runInContext('fibMaps.every((f,i)=>!i||abs(f.a)<abs(fibMaps[i-1].a))',ctx));
 assert.equal(JSON.parse(new URLSearchParams(get('fibReplay').href.split('?')[1]).get('renorm')).recurrence,'fibonacci');
 assert.deepEqual(Array.from(vm.runInContext('(()=>{let z=C(),d=Infinity,records=[];for(let n=1;n<=89;n++){z=ret(fibC,z,1,2);if(abs(z)<d){d=abs(z);records.push(n)}}return records})()',ctx)),[1,2,3,5,8,13,21,34,55,89]);
 get('fibNext').onclick();assert.equal(JSON.parse(q('fibLinkB').get('kui')).p,3);
 get('fibPrev').onclick();assert.equal(JSON.parse(q('fibLinkA').get('kui')).p,1);
 get('fibCoordinates').value='raw';get('fibCoordinates').onchange();assert.ok(get('fibB').pixels.length);
 get('constructorFamily').value='polynomial';get('constructorFamily').onchange();assert.equal(get('polynomialConstructor').hidden,false);

});
