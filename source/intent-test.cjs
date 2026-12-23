// Test the packaged scripts with minimal DOM substitutes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const page=fs.readFileSync('out/ElectrodeCraft.html','utf8')
const ids={},files=[],bodies=[]
const urls={createObjectURL(b){bodies.push(b);return 'test'},revokeObjectURL(){}}
function element(){return {children:[],parentElement:{},previousElementSibling:{},checked:false,click(){files.push(this.download)}}}
for(const m of page.matchAll(/ id="(\w+)"/g)) ids[m[1]]=element()
for(const k of 'w g n l b W H minW minG start end step'.split(' '))ids[k]=element()
ids.gallery.children=['IDE','TRI','CTR','SER','RING','ARRAY'].map(key=>({dataset:{key},setAttribute(k,v){this[k]=v}}))
const aside={}
const document={getElementById:id=>ids[id],querySelector:()=>aside,createElement:element}
const ctx={document,URL:urls,Blob,crypto,TextEncoder,setTimeout:fn=>fn(),confirm:()=>true,Option:class{}}
ctx.window=ctx
aside.content='test'
ids.windows.replaceChildren=()=>{}
const {project}=require('./eda'),{decode,checkBoard}=require('./link'),EC=require('./geometry')
const intent=require('./intent'),ai=require('./local-ai.cjs')
const parse=t=>intent.plan(intent.parse(t))
for(const [name,id] of Object.entries({'叉指电极':'IDE','平面三电极':'TRI','圆形三电极':'CTR','蛇形电极':'SER','环形叉指电极':'RING','多通道电极阵列':'ARRAY'})){
 assert.equal(parse(name).p.type,id)
}
for(const t of ['叉指电极，间距200','叉指电极，间距0.5微米','叉指电极，间距200微米，间距300微米','叉指电极，间距200到500微米，步长80微米','叉指电极，四组，间距200到500微米，步长50微米','叉指电极，温度25度','叉指电极，不要开窗','蛇形电极，4通道','叉指电极，直径8mm','叉指，间距1到52微米，步长1微米'])assert.throws(()=>parse(t),t)
assert.equal(parse('圆形三电极带焊盘').samples[0].pads.length,3)
const plan=parse('四组叉指电极，指宽0.2mm，间距200到500微米，二十根指条，板框30×20mm')
assert.deepEqual(plan.samples.map(r=>r.p.g),[200,300,400,500])
assert.deepEqual(plan.p,parse(intent.example).p)
assert.ok(plan.samples.every(r=>r.board&&r.lines.length===24&&r.pads.length===2&&!r.problems.length))
assert.throws(()=>intent.plan({type:'IDE',minG:1}))
const fake=async(url,init)=>({ok:true,json:async()=>init.body?{done:true,response:'{"type":"SER","n":6}'}:{models:[{name:'test'},{name:'test-cloud'}]}})
ctx.fetch=async(url,o)=>{
 const body=JSON.parse(o.body)
 if(body.action==='sessions')return {ok:true,json:async()=>({sessions:[]})}
 assert.equal(body.action,'propose')
 return {ok:true,json:()=>ai(body,fake)}
}
vm.runInNewContext([...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'),ctx)
async function test(){
 assert.deepEqual((await ai({action:'models'},fake)).models,['test'])
 await assert.rejects(ai({action:'propose',model:'test-cloud',text:'test'},fake))
 await assert.rejects(ai({action:'propose',model:'test',text:intent.example},fake),/不一致/)
 ids.modelChoice.value=''
 for(const id of ['fillArray','fillSer','fillIDE']){
  ids[id].onclick()
  await ids.propose.onclick()
  assert.equal(ids.acceptPlan.disabled,false,ids.proposalMsg.textContent)
  assert.match(ids.candidateImg.innerHTML,/<svg/)
  assert.doesNotMatch(ids.candidateImg.innerHTML,/NaN|undefined/)
 }
 assert.equal(ids.many.checked,false)
 ids.acceptPlan.onclick()
 assert.equal(ids.many.checked,true)
 assert.equal(ids.contactMode.value,'board')
 assert.match(ids.count.textContent,/4 组/)
 ids.brief.value='叉指电极，间距100微米'
 await ids.propose.onclick()
 assert.equal(ids.acceptPlan.disabled,true)
 assert.match(ids.proposalMsg.textContent,/180/)
 assert.equal(ids.many.checked,true)
 ids.fillArray.onclick()
 await ids.propose.onclick()
 ids.minW.value=175
 ids.acceptPlan.onclick()
 assert.match(ids.proposalMsg.textContent,/变化/)
 assert.equal(ids.type.value,'IDE')
 ids.modelChoice.value='test'
 ids.brief.value='六段蛇形电极'
 await ids.propose.onclick()
 assert.match(ids.candidateText.textContent,/模型 test/)
 ids.acceptPlan.onclick()
 assert.equal(ids.type.value,'SER')
 assert.equal(ids.n.value,6)
 assert.equal(ids.minW.value,175)
 console.log('Intent, 6 templates, sample parity, safeguards and simulated AI UI OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})
