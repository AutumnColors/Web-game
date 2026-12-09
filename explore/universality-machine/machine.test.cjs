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
test('cascade renders and links actual selected systems; unsupported normalized links are explicit',()=>{
 const els=new Map(),get=id=>{if(!els.has(id))els.set(id,new Element());return els.get(id)};
 const ctx=vm.createContext({document:{getElementById:get,createElement:()=>new Element()},setTimeout:fn=>fn(),URLSearchParams,console});
 vm.runInContext(script,ctx);
 const q=id=>new URLSearchParams(get(id).href.split('#')[1]);
 assert.equal(q('paramLink').get('f'),'mandelbrot');
 assert.equal(q('dynLink').get('jp'),'2');
 assert.ok(get('universal').pixels.length);
 get('gen').value='1';get('gen').onchange();
 assert.equal(q('universalLink').get('rk'),'2');
 assert.ok(q('universalLink').get('rs'));
 get('d').value='6';get('d').onchange();get('n').value='9';get('run').onclick();
 assert.equal(q('paramLink').get('f'),'multibrot');assert.equal(q('paramLink').get('n'),'6');
 assert.equal(q('universalLink').get('jp'),'6');
 assert.equal(q('universalLink').has('rk'),false);
 assert.match(get('universalLink').textContent,/source Julia/);
 assert.ok(vm.runInContext('rec.maps.some(f=>f.accepted)',ctx));
});
