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
ids.windows.add=o=>linked.push(o)
const {project}=require('./eda'),{decode,checkBoard}=require('./link'),EC=require('./geometry')
let sent=0
ctx.fetch=async(url,opt)=>{
 const b=JSON.parse(opt.body)
 if(['sessions','probe'].includes(b.action))return {ok:false,json:async()=>({error:'模拟启动超时'})}
 sent++
 const row=EC.design(b.settings)
 const {files}=project([row],b.names,b.ordinal)
 const v=decode(files[Object.keys(files).find(k=>k.endsWith('.epcb2'))])
 if(sent===1){ids.w.value=180;aside.oninput()}
 return {ok:true,json:async()=>({...v,format:{error:0},ref:'private-ref-'+sent,project:'demo',uuid:'test',checked:'today',fileBoard:checkBoard(row.board,v.layers),drc:{state:'passed',totalCount:0,failedItems:0,violations:[]}})}
}
vm.runInNewContext([...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'),ctx)
async function check(){
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(ids.mode.textContent,/窗口列表获取失败/)
 ids.qDemo.onclick()
 assert.equal(ids.qRun.disabled,false)
 await ids.qRun.onclick()
 assert.equal(sent,4)
 assert.equal(linked.length,4)
 assert.match(ids.mode.textContent,/本批已回读 4/)
 assert.match(ids.linkInfo.textContent,/模拟启动超时/)
 assert.equal(ids.verdict.textContent,'未单独检查')
 assert.match(ids.qState.textContent,/参数已改变.*4 \/ 4/)
 ids.qRaw.onclick()
 const list=JSON.parse(await bodies.at(-1).text()).items
 assert.ok(!JSON.stringify(list).includes('private-ref'))
 assert.deepEqual(list.map(a=>a.p.g),[200,300,400,500])
 assert.ok(list.every(a=>a.p.w===200))
 ids.qReport.onclick()
 assert.match(await bodies.at(-1).text(),/IDE-004-g500/)
 ids.qCSV.onclick()
 assert.equal((await bodies.at(-1).text()).split('\r\n').length,5)
 ids.labDialog.showModal=()=>{}
 ids.showCurrent.onclick()
 assert.match(ids.labBody.innerHTML,/已排除旧批次/)
 assert.doesNotMatch(ids.labBody.innerHTML,/4 \/ 4 组通过/)
 ids.w.value=200;aside.oninput()
 ids.showCurrent.onclick()
 assert.match(ids.labBody.innerHTML,/4 \/ 4 组通过/)
 ids.showDemo.onclick()
 assert.equal(sent,4)
 assert.match(ids.labBody.innerHTML,/历史记录/)
 ids.labSave.onclick()
 const pageText=await bodies.at(-1).text()
 assert.doesNotMatch(pageText,/private-ref|<script|undefined|NaN/)
 assert.match(pageText,/pcb → board/)
 assert.equal(JSON.parse((await (async()=>{ids.qRaw.onclick();return bodies.at(-1).text()})())).version,'1.9')
 ids.qZip.onclick()
 assert.equal(files.at(-1),'EC-Six-bare.zip')
 ids.qLocal.onclick()
 assert.equal(sent,4)
 assert.match(ids.qState.textContent,/未运行嘉立创 DRC.*6 \/ 6/)
 ids.qRaw.onclick()
 const local=JSON.parse(await bodies.at(-1).text())
 assert.deepEqual(local.items.map(a=>a.lines),['22/22','3/3','163/163','23/23','440/440','6/6'])
 assert.ok(local.items.every(a=>a.drc==='未运行'))
 ids.qReport.onclick()
 assert.match(await bodies.at(-1).text(),/六结构文件自检/)
 ids.showCurrent.onclick()
 assert.doesNotMatch(ids.labBody.innerHTML,/6 \/ 6 组通过/)
 await ids.qLive.onclick()
 assert.equal(sent,4)
 assert.match(ids.qState.textContent,/未发送任何工程/)
 ids.qKind.value='wired'
 ids.qLocal.onclick()
 ids.qRaw.onclick()
 assert.deepEqual(JSON.parse(await bodies.at(-1).text()).items.map(a=>a.pads),['2/2','3/3','3/3','2/2','2/2','6/6'])
 ids.qKind.value='board'
 ids.qLocal.onclick()
 ids.qRaw.onclick()
 const boards=JSON.parse(await bodies.at(-1).text()).items
 assert.ok(boards.every(a=>a.layers==='通过'&&a.drc==='未运行'&&a.state==='通过'))
 ids.qReport.onclick()
 assert.equal((await bodies.at(-1).text()).split('<svg').length,7)
 const mock=ctx.fetch
 ctx.fetch=async(url,opt)=>JSON.parse(opt.body).action==='probe'?{ok:true,json:async()=>({ready:true})}:mock(url,opt)
 await ids.qLive.onclick()
 assert.equal(sent,10)
 assert.match(ids.qState.textContent,/六结构嘉立创联动.*6 \/ 6/)
 ids.sAxis.value='all';ids.sW.value='200,250';ids.sG.value='200,300';ids.sN.value='12,16';ids.sRep.value='3'
 ids.sBuild.onclick()
 assert.match(ids.sStatus.textContent,/8 组 · 24 条/)
 assert.equal(ids.sSend.disabled,false)
 ids.sCSV.onclick()
 assert.equal((await bodies.at(-1).text()).split('\r\n').length,25)
 ids.sZip.onclick()
 assert.equal(files.at(-1),'EC-Study.zip')
 await ids.sSend.onclick()
 assert.equal(sent,18)
 assert.match(ids.qState.textContent,/科研实验组.*8 \/ 8/)
 ids.mDemo.onclick()
 assert.match(ids.mView.innerHTML,/模拟数据/)
 ids.mReport.onclick()
 assert.match(await bodies.at(-1).text(),/分水平均值/)
 ids.mFile.files=[{text:async()=> 'bad'}]
 await ids.mFile.onchange()
 assert.equal(ids.mReport.disabled,true)
 ids.mDemo.onclick()
 ids.sW.value='300';ids.study.oninput()
 assert.equal(ids.mReport.disabled,true)
 assert.equal(ids.sSend.disabled,true)
 console.log('Batch UI, snapshot isolation, report download OK')
}
check().catch(e=>{console.error(e);process.exitCode=1})
