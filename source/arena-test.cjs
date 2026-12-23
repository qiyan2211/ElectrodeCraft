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
const linked=[]
ids.windows.replaceChildren=()=>{linked.length=0}
const http=require('node:http'),route=require('./providers.cjs'),arena=require('./arena'),intent=require('./intent'),protocol=require('./protocol')
const text=intent.example,request=intent.parse(text),limits={minG:180,minW:150}
const task={text,request,limits,reference:arena.describe(request,limits),records:[]}
const pass=arena.evaluate(task,request)
assert.ok(pass.usable)
const missing={...request};delete missing.w;assert.equal(arena.evaluate(task,missing).usable,false)
const wrong=arena.evaluate(task,{...request,w:210})
assert.equal(wrong.geometry,'通过')
assert.equal(wrong.usable,false)
assert.equal(arena.evaluate(task,{...request,w:100}).geometry,'需调整')
assert.equal(arena.evaluate({limits},request).match,'待人工核对')
assert.throws(()=>arena.evaluate(task,{...request,action:'send'}))
assert.throws(()=>protocol.decode('<script>'))
assert.deepEqual(protocol.decode('\x60\x60\x60json\n'+JSON.stringify(request)+'\n\x60\x60\x60'),request)
assert.doesNotMatch(arena.html({...task,records:[{...pass,name:'<script>'}]}),/<script>/)
const received=[]
const server=http.createServer(async(req,res)=>{
 let s=''
 for await(const piece of req)s+=piece
 const b=JSON.parse(s)
 received.push({b,auth:req.headers.authorization})
 if(b.model==='reject'){res.writeHead(429);return res.end('secret')}
 res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(request)}}]}))
})
async function test(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 try{
  const url='http://127.0.0.1:'+server.address().port+'/v1/chat/completions'
  const env={EC_AI_1_URL:url,EC_AI_1_MODEL:'test',EC_AI_1_KEY:'secret',EC_AI_2_MODEL:'reject',EC_AI_2_URL:url}
  const fake=(u,opts)=>u.includes('/api/tags')?Promise.resolve({ok:true,json:async()=>({models:[{name:'sample'}]})}):fetch(u,opts)
  const catalog=await route({action:'providers'},fake,env)
  assert.equal(catalog.options.length,3)
  assert.doesNotMatch(JSON.stringify(catalog),/secret/)
  await assert.rejects(route({action:'compare',text,id:'chat:3'},fake,env))
  await assert.rejects(route({action:'compare',text,id:'chat:2'},fake,env),/429/)
  const result=await route({action:'compare',text,id:'chat:1'},fake,env)
  assert.deepEqual(result.proposal,request)
  assert.equal(received[1].auth,'Bearer secret')
  assert.equal(received[1].b.messages[1].content,text)
  assert.equal(received[0].auth,undefined)
  await assert.rejects(route({action:'providers'},fake,{...env,EC_AI_1_URL:'http://example.org'}))
 }finally{server.close()}
 ctx.fetch=async(url,o)=>{
  const b=JSON.parse(o.body)
  if(b.action==='sessions')return {ok:true,json:async()=>({sessions:[]})}
  if(b.action==='providers')return {ok:true,json:async()=>({options:[{id:'local:x',model:'x',host:'local'},{id:'local:y',model:'y',host:'local'}]})}
  assert.equal(b.action,'compare')
  assert.equal(b.text,text)
  return {ok:b.id==='local:y',json:async()=>b.id==='local:y'?{proposal:request}:{error:'API error'}}
 }
 vm.runInNewContext([...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'),ctx)
 ids.aExample.onclick()
 ids.aName.value='test'
 ids.aAnswer.value=JSON.stringify(request)
 ids.aImport.onclick()
 assert.match(ids.aRows.innerHTML,/手动导入/)
 ids.aRows.onclick({target:{dataset:{index:'0'}}})
 assert.equal(ids.candidate.hidden,false)
 assert.equal(ids.many.checked,false)
 ids.acceptPlan.onclick()
 assert.equal(ids.many.checked,true)
 await ids.aDiscover.onclick()
 ids.aOptions.querySelectorAll=()=>[{value:0},{value:1}]
 await ids.aRun.onclick()
 ids.aExport.onclick()
 const report=JSON.parse(await bodies.at(-1).text())
 assert.equal(report.records.length,3)
 assert.equal(report.records[1].error,'API error')
 assert.ok(report.records[2].usable)
 assert.equal(report.records[0].ms,undefined)
 ids.aHTML.onclick()
 assert.match(await bodies.at(-1).text(),/API error/)
 const old={version:'1.1',text,limits,prompt:'old',records:[{name:'A',source:'手动导入',x:{...request,mode:'pcb'}}]}
 const load=async data=>ids.aHistory.onchange({target:{files:[{size:500,text:async()=>JSON.stringify(data)}]}})
 await load(old)
 assert.match(ids.aPast.innerHTML,/缺少板框和阻焊开窗/)
 await load({...old,text:'other'})
 assert.match(ids.aMsg.textContent,/导入失败/)
 ids.aName.value='B';ids.aAnswer.value='{}';ids.aImport.onclick()
 assert.match(ids.aCount.textContent,/空回答 1/)
 ids.aExport.onclick()
 const out=JSON.parse(await bodies.at(-1).text())
 assert.equal(out.previous.records[0].match,'有差异')
 assert.equal(out.previous.records[0].geometry,'通过')
 assert.equal(out.records.length,4)
 assert.equal(out.records[3].usable,false)
 assert.match(out.prompt,/同时提到焊盘与开窗/)
 ids.aHTML.onclick()
 assert.match(await bodies.at(-1).text(),/两轮提示词不同/)
 console.log('Manual comparison, failed request recovery, local mock HTTP, preview, HTML & JSON OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})

