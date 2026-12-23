const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const html=fs.readFileSync(__dirname+'/index.html','utf8')
const el={},ctx=new Proxy({},{get:()=>()=>{}})
for(const [,id] of html.matchAll(/ id=(\w+)/g))el[id]={style:{},selectedIndex:0,getContext:()=>ctx}
let tick
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],{
 document:{getElementById:id=>el[id],addEventListener(){}},
 clearInterval(id){if(id===1)tick=null},setInterval(f){tick=f;return 1}
})
function report(n,j){assert.ok(el.stats.innerHTML.includes(n+" / "));assert.equal(el.jval.textContent,j)}
el.end.onclick();report(1157,"j = 1728")
el.force.selectedIndex=1;el.force.oninput();report(5069,"j = 1728")
el.middle.onclick();report(719,"j ≈ 582.8509")
el.edge.selectedIndex=2;el.a.textContent='1.50';el.a.onclick();el.triangle.onclick();report(2665,"j = 0")
el.sweep.onclick()
for(let i=0;i<60;i++){tick();assert.match(el.info.textContent,/100.00% mass/)}
assert.equal(tick,null)
for(const mode of [3,4]){el.mode.selectedIndex=mode;el.mode.onchange();assert.match(el.stats.innerHTML,/60° 97.4%/)}
