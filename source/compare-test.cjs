const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {compare,decode}=require('./link')
const {project}=require('./eda')
const EC=require('./geometry')
for(const type of Object.keys(EC.types)){
 const row=EC.design({...EC.defaults,type,n:4})
 const text=Object.entries(project([row]).files).find(([k])=>k.endsWith('.epcb2'))[1]
 const lines=decode(text).lines
 const link=require('./link')
 const issues=[{position:{x:-21.6535433,y:0}},{position:{x:21.6535433,y:0}}]
 const svg=link.draw(lines,issues).html
 assert.doesNotMatch(svg,/NaN|Infinity/)
 const [x,y,w,h]=svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
 for(const t of lines)for(const [a,b] of [[t.x,-t.y],[t.X,-t.Y]])assert.ok(a-t.d/2>=x&&a+t.d/2<=x+w&&b-t.d/2>=y&&b+t.d/2<=y+h)
 if(type==='IDE')assert.equal(svg.split('<circle').length-1,2)
 assert.match(link.describe(issues[0]),/-0.550/)
 const reverse=lines.map(t=>({...t,x:t.X,y:t.Y,X:t.x,Y:t.y})).reverse()
 assert.equal(compare(lines,reverse).matched,lines.length)
 assert.equal(compare(lines,[...lines,lines[0]]).extra,1)
 reverse[0].net='different'
 assert.equal(compare(lines,reverse).missing,1)
}
const page=fs.readFileSync('out/ElectrodeCraft.html','utf8')
const sample=g=>fs.readFileSync((fs.existsSync('../samples')?'../samples/':'out/review05/samples/')+'EC-IDE-30d545bd/pcb/IDE-00'+(g===300?2:1)+'-g'+g+'.epcb2','utf8')
const ids={},files=[],bodies=[]
function element(){return {children:[],parentElement:{},previousElementSibling:{},checked:false,click(){files.push(this.download)},replaceChildren(){},append(){},add(){}}}
for(const m of page.matchAll(/ id="(\w+)"/g))ids[m[1]]=element()
for(const k of 'w g n l b W H minW minG start end step'.split(' '))ids[k]=element()
ids.gallery.children=Object.keys(EC.types).map(key=>({dataset:{key},setAttribute(k,v){this[k]=v}}))
const document={getElementById:id=>ids[id],querySelector:q=>q.startsWith('meta')?{content:'fake'}:{},createElement:element}
const ctx={document,URL:{createObjectURL(b){bodies.push(b);return 'test'},revokeObjectURL(){}},Blob,crypto,TextEncoder,setTimeout:fn=>fn(),Option:function(){},fetch:async(_,opts)=>({ok:true,json:async()=>JSON.parse(opts.body).action==='sessions'?{sessions:[{ref:'test',title:'test'}]}:{lines:decode(sample(300)).lines,drc:{state:'failed',totalCount:1,failedItems:0,violations:[{explanation:'游离导线'}]}}})}
ctx.window=ctx
vm.runInNewContext([...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'),ctx)
setImmediate(async()=>{
 assert.match(ids.mode.textContent,/已连接/)
 for(const g of [200,300]){
  await ids.readPcb.onchange({target:{files:[{size:10,text:async()=>sample(g)}]}})
  console.log(ids.comparison.textContent,ids.linkInfo.textContent)
  assert.match(ids.verdict.textContent,g===200?/差异/:/一致/)
  assert.match(ids.verdict.textContent,/未执行/)
 }
 ids.windows.value='test'
 await ids.inspectBoard.onclick()
 assert.match(ids.verdict.textContent,/DRC 未通过/)
 vm.runInNewContext("$('g').value=400;render()",ctx)
 assert.match(ids.verdict.textContent,/样品已变化/)
 ids.saveCheck.onclick()
 const rec=JSON.parse(await bodies.at(-1).text())
 assert.equal(rec.design.p.g,300)
 assert.equal(rec.drc.totalCount,1)
 console.log('Comparison, stale state and DRC snapshot OK')
})
