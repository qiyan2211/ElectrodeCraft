const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const {integration,server}=require('./bridge.cjs'),{decode,draw,status}=require('./link')
const EC=require('./geometry')
fs.mkdirSync('out',{recursive:true})
const root=fs.mkdtempSync(path.resolve('out','bridge-test-'))
let success=false
let waitPath,loadLag=false,pcb,wrong=false,incomplete=false,broken=false,opens=0
async function fake(args){
 const param=k=>args[args.indexOf(k)+1]
 switch(args[0]){
  case 'doctor':return {connected:true,versionMatch:true,resultChannel:true}
  case 'session':return [{sessionId:'test',title:'模拟窗口'}]
  case 'format':{
   const file=param('--file')
   const text=fs.readFileSync(file,'utf8')
   pcb=decode(text)
   pcb.uuid=JSON.parse(text.split('\n')[0].split('||')[1].slice(0,-1)).uuid
   return {summary:{error:Number(broken),warning:0,info:1}}
  }
  case 'open':{
   opens++
   const index=JSON.parse(fs.readFileSync(param('--path'),'utf8'))
   assert.ok(index.profile.pcbs[pcb.uuid])
   return {sessionId:'test'}
  }
  case 'invoke':{
   assert.equal(param('--session'),'test')
   const eda={
    dmt_Project:{waitForReady:file=>{waitPath=file;return !loadLag}},
    dmt_EditorControl:{openDocument:id=>id===pcb.uuid?'tab':null,activateDocument:()=>true,waitForDocumentReady:()=>true},
    dmt_Pcb:{getCurrentPcbInfo:()=>({uuid:pcb.uuid,name:pcb.title})},
    dmt_SelectControl:{getCurrentDocumentInfo:()=>({uuid:wrong||loadLag?'other':pcb.uuid})},
    pcb_Drc:{checkDetailed(){
     if(success)return {state:'passed',totalCount:0,failedItems:0,violations:[]}
     if(incomplete)throw Error('INCOMPLETE_RESULT')
     return {state:'failed',totalCount:2,failedItems:0,violations:[{explanation:'游离的导线 A'},{explanation:'游离的导线 B'}]}
    }},
    pcb_PrimitivePad:{getAll:()=>pcb.pads.map(t=>({getState_Pad:()=>['RECT',t.w,t.h,0],getState_X:()=>t.x,getState_Y:()=>t.y,getState_PadNumber:()=>t.num,getState_Net:()=>t.net,getState_Hole:()=>null,getState_Rotation:()=>0}))},
    pcb_PrimitiveLine:{getAll:()=>pcb.lines.map(t=>({getState_Layer:()=>1,getState_Net:()=>t.net,getState_StartX:()=>t.x,getState_StartY:()=>t.y,getState_EndX:()=>t.X,getState_EndY:()=>t.Y,getState_LineWidth:()=>t.d}))}
   }
   const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor
   return new AsyncFunction('eda','__CLI__',param('--code'))(eda,{args:JSON.parse(param('--args'))})
  }
 }
 throw Error('Unexpected command')
}
async function test(){
 const run=integration(fake,root)
 for(const [type,info] of Object.entries(EC.types)){
  const settings={...EC.defaults,type,n:info.n||20}
  const r=await run({action:'send',settings})
  assert.equal(r.error,undefined)
  assert.equal(r.lines.length,EC.design(settings).lines.length)
  assert.ok(!/NaN/.test(draw(r.lines).html))
  assert.equal(status(r.drc),'DRC 未通过')
 }
 const {sessions}=await run({action:'sessions'})
 const inspect={action:'inspect',ref:sessions[0].ref}
 incomplete=true
 const partial=await run(inspect)
 assert.equal(partial.reason,'INCOMPLETE_RESULT')
 assert.ok(status(partial.drc).includes('未取得'))
 loadLag=true
 const late=await run({action:'send',settings:EC.defaults})
 assert.equal(waitPath,late.file.split(path.sep).join('/'))
 assert.match(late.error,/重试原工程/)
 loadLag=false
 const recovered=await run({action:'inspect',ref:late.ref})
 assert.equal(recovered.uuid,late.uuid)
 assert.equal(recovered.lines.length,22)
 assert.equal(opens,7)
 wrong=true
 await assert.rejects(run(inspect),/标签页/)
 broken=true
 const result=await run({action:'send',settings:EC.defaults})
 assert.match(result.error,/格式校验未通过/)
 assert.equal(opens,7)
 await assert.rejects(run({action:'send',settings:{...EC.defaults,g:10}}))
 await assert.rejects(run({action:'inspect',ref:'arbitrary'}))
 assert.throws(()=>decode('not a pcb'))
 assert.equal(status({state:'passed',totalCount:0,violations:[],failedItems:0}),'DRC 通过')
 assert.notEqual(status({state:'passed',totalCount:0,violations:[],failedItems:1}),'DRC 通过')
 broken=false;wrong=false;incomplete=false
 const wired=await run({action:'send',settings:{...EC.defaults,contacts:{pw:2000,ph:2000,lw:400,lead:2000,offset:600}}})
 assert.equal(wired.error,undefined)
 assert.equal(wired.lines.length,24)
 assert.equal(wired.pads.length,2)
 assert.equal(wired.pads[0].y,wired.lines.at(-2).Y)
 const fab=await run({action:'send',settings:{...EC.defaults,board:EC.boardDefaults,contacts:{pw:2000,ph:2000,lw:400,lead:2000,offset:0}}})
 assert.ok(fab.fileBoard.ok)
 assert.equal(fab.error,undefined)
 const batch=require('./batch')
 const coupons=batch.suite(true)
 await batch.run(coupons,run,()=>{},()=>false)
 assert.deepEqual(coupons.map(a=>a.data.lines.length),[24,6,166,25,442,12])
 assert.deepEqual(coupons.map(a=>a.data.pads.length),[2,3,3,2,2,6])
 assert.ok(coupons.every(a=>a.state==='待复核'&&a.note.includes('DRC 未通过')))
 success=true
 await batch.run(coupons,run,()=>{},()=>false)
 assert.ok(coupons.every(a=>a.state==='通过'))
 const boards=batch.suite('board')
 await batch.run(boards,run,()=>{},()=>false)
 assert.ok(boards.every(a=>a.state==='通过'&&a.layers==='通过'))
 assert.equal(batch.report(boards,'test').split('<svg').length,7)
 const items=EC.batch({...EC.defaults,contacts:{pw:2000,ph:2000,lw:400,lead:2000,offset:0},board:EC.boardDefaults},200,500,100)
 .map(({p},i)=>({id:'IDE-00'+(i+1),ordinal:i+1,names:{title:'',nets:{}},p}))
 success=true
 await batch.run(items,run,()=>{},()=>false)
 for(const a of items){
  assert.equal(a.state,'通过',a.note)
  assert.equal(a.data.title,a.id+'-g'+a.p.g)
  assert.equal(a.lines,'24/24')
  assert.equal(a.pads,'2/2')
  assert.ok(a.data.fileBoard.ok)
  assert.ok(!a.data.ref)
 }
 assert.equal(new Set(items.map(a=>a.data.uuid)).size,4)
 const a=items[0]
 for(const bad of [{drc:null},{fileBoard:null},{pads:[]},{lines:a.data.lines.slice(1)},{format:{error:1}},{drc:fab.drc}]){
  assert.equal(batch.judge(a,{...a.data,...bad}).state,'待复核')
 }
 assert.match(batch.report(items,'test'),/4 \/ 4 组通过/)
 assert.equal(batch.csv(items).split('\r\n').length,5)
 let count=0
 const next=items.map(({id,ordinal,names,p})=>({id,ordinal,names,p}))
 await batch.run(next,b=>{if(++count===1)throw Error('<script>');return run(b)},()=>{},()=>count===2)
 assert.deepEqual(next.map(x=>x.state),['失败','通过','未执行','未执行'])
 assert.doesNotMatch(batch.report(next,'test'),/<script>/)
 console.log('Batch bridge: 4 projects, mismatch, interruption and reporting OK')
 const app=server(run,fs.readFileSync('out/ElectrodeCraft.html','utf8'))
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
 try{
  const origin='http://127.0.0.1:'+app.address().port
  const page=await (await fetch(origin)).text()
  const token=page.match(/name="ec-key" content="([^"]+)"/)[1]
  const post=(key,action)=>fetch(origin+'/eda',{method:'POST',headers:{origin,'x-ec-key':key},body:JSON.stringify({action})})
  assert.equal((await post('','sessions')).status,403)
  assert.equal((await post(token,'sessions')).status,200)
  assert.equal((await post(token,'invoke')).status,400)
 }finally{app.close()}
 console.log('Six templates, simulated editor invocation, error handling and local HTTP checks OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})
