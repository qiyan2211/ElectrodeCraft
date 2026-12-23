// Local launcher. Only fixed commands and a fixed editor script are accepted.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {execFile}=require('node:child_process')
const EC=require('./geometry'),{project}=require('./eda'),{unpackNames}=require('./names')
const key=crypto.randomUUID()
const editor=async function(){
 const {uuid,file}=__CLI__.args
 if(uuid){
  const active=async()=>{
   const doc=await eda.dmt_SelectControl.getCurrentDocumentInfo()
   return doc?.uuid===uuid?doc.tabId||uuid:null
  }
  let tab=await active().catch(()=>null)
  for(let i=0;i<4&&!tab;i++){
   let ready=false
   try{ready=await eda.dmt_Project.waitForReady(file,5000)}catch{}
   tab=await active().catch(()=>null)
   if(tab)break
   let listed=false
   try{listed=(await eda.dmt_Pcb.getAllPcbsInfo()).some(p=>p.uuid===uuid)}catch{}
   if(ready||listed){
    try{tab=await eda.dmt_EditorControl.openDocument(uuid)}catch{}
    if(tab&&!await eda.dmt_EditorControl.activateDocument(tab))tab=await active()
   }
   if(!tab&&i<3)await new Promise(resolve=>setTimeout(resolve,500))
  }
  if(!tab)throw Error('未定位到目标 PCB。请在对应工程中双击 PCB，待图形显示后点「重试原工程」。')
  if(!await eda.dmt_EditorControl.waitForDocumentReady(tab,25000))throw Error('PCB 加载超时，请在图形显示后重试原工程')
 }else{
  const doc=await eda.dmt_SelectControl.getCurrentDocumentInfo()
  if(!doc?.uuid)throw Error('请先在所选窗口打开 PCB')
  if(doc.tabId&&!await eda.dmt_EditorControl.waitForDocumentReady(doc.tabId,25000))throw Error('所选窗口文档未就绪')
 }
 const pcb=await eda.dmt_Pcb.getCurrentPcbInfo()
 async function verify(){
  const doc=await eda.dmt_SelectControl.getCurrentDocumentInfo()
  if(!pcb?.uuid||doc?.uuid!==pcb.uuid||(uuid&&pcb.uuid!==uuid))throw Error('请在所选窗口打开目标 PCB，检查时不要切换标签页')
 }
 await verify()
 let drc=null,reason=''
 try{drc=await eda.pcb_Drc.checkDetailed({includeGroups:true})}
 catch(e){reason=String(e.code||e.message||e).slice(0,200)}
 await verify()
 let lines=[],readError=''
 try{
  const all=(await eda.pcb_PrimitiveLine.getAll()).filter(t=>t.getState_Layer()===1)
  if(all.length>10000)throw Error('顶层直线超过 10000 条，请用较小的独立电极工程')
  lines=all.map(t=>({net:t.getState_Net(),x:t.getState_StartX(),y:t.getState_StartY(),X:t.getState_EndX(),Y:t.getState_EndY(),d:t.getState_LineWidth()}))
 }catch(e){readError=String(e.message||e).slice(0,180)}
 await verify()
 let pads=null,padError=''
 try{
  const list=await eda.pcb_PrimitivePad.getAll(1)
  if(list.length>10000)throw Error('焊盘过多')
  pads=list.map(t=>{
   const shape=t.getState_Pad()||[]
   return {net:t.getState_Net(),num:t.getState_PadNumber(),x:t.getState_X(),y:t.getState_Y(),w:shape[1],h:shape[2],rect:shape[0]==='RECT'&&!shape[3]&&!t.getState_Rotation()&&!t.getState_Hole()}
  })
 }catch(e){padError='未读取焊盘 · '+String(e.message||e).slice(0,120)}
 await verify()
 return {pads,padError,title:pcb.name,uuid:pcb.uuid,lines,readError,reason,drc}
}
const childEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^EC_AI_/i.test(k)))
function native(exe){
 return args=>new Promise((resolve,reject)=>{
  execFile(exe,args,{env:childEnv,windowsHide:true,timeout:args[0]==='invoke'?125000:args[0]==='doctor'?10000:45000,maxBuffer:24*1024*1024},(err,out)=>{
   let r
   try{r=JSON.parse(out.trim().replace(/^\uFEFF/,''))}
   catch{return reject(Error(err?.code==='ENOENT'?'找不到嘉立创程序，请检查启动器中的安装路径。':err?.killed?'嘉立创命令超时。请打开专业版，等开始页出现，确保启动器和编辑器权限一致，再重试。':'嘉立创未返回可读取的结果，请检查 CLI 版本和运行权限。'))}
   if(err||!r?.ok)return reject(Error(String(r.error?.message||r.error?.code||'嘉立创执行失败').slice(0,300)))
   resolve(r.value)
  })
 })
}
function integration(call,root){
 const sessions=new Map()
 function register(id,uuid='',file=''){
  if(typeof id!=='string'||!id||id.startsWith('-'))throw Error('未取得会话编号')
  const ref=crypto.randomUUID()
  sessions.set(ref,{id,uuid,file})
  return ref
 }
 async function invoke(ref){
  if(!sessions.has(ref))throw Error('请刷新窗口列表并选择目标 PCB')
  const {id,uuid,file}=sessions.get(ref)
  const v=await call(['invoke','--session',id,'--args',JSON.stringify({uuid,file}),'--code','return await ('+editor.toString()+')()','--timeout','115000'])
  if(!v?.uuid||(uuid&&uuid!==v.uuid))throw Error('目标 PCB 不匹配，已放弃结果')
  return {...v,ref,project:file?path.basename(file,'.eprj3'):'',checked:new Date().toISOString()}
 }
 async function send(input){
  const raw=input.settings
  if(!raw||typeof raw.type!=='string'||!Object.hasOwn(EC.types,raw.type))throw Error('无效的电极模板')
  const p=Object.fromEntries(Object.keys(EC.defaults).map(k=>[k,raw[k]]))
  if(raw.coupon===true)p.coupon=true
  if(raw.board!=null)p.board=raw.board
  if(raw.contacts!=null)p.contacts=raw.contacts
  const row=EC.design(p),names=unpackNames(input.names)
  if(row.problems.length)throw Error(row.problems.join(' / '))
  const {files,name}=project([row],names,input.ordinal)
  fs.mkdirSync(root,{recursive:true})
  const directory=path.join(root,name)
  fs.mkdirSync(directory)
  fs.mkdirSync(path.join(directory,'pcb'))
  for(const [file,data] of Object.entries(files))fs.writeFileSync(path.join(root,file),data,{flag:'wx'})
  const index=name+'/'+name+'.eprj3',file=path.join(root,index)
  const pcb=Object.keys(files).find(f=>f.endsWith('.epcb2'))
  const uuid=Object.keys(JSON.parse(files[index]).profile.pcbs)[0]
  const lines=files[pcb].trim().split('\n')
  const head=JSON.parse(lines[0].split('||')[1].slice(0,-1))
  const meta=JSON.parse(lines[1].split('||')[1].slice(0,-1))
  const profile=JSON.parse(files[index]).profile
  if(head.uuid!==uuid||meta.board!==profile.pcbs[uuid].board||!profile.boards[meta.board])throw Error('工程索引校验失败')
  const result={file,uuid,project:name,title:meta.title}
  if(row.board){
   const link=require('./link')
   result.fileBoard=link.checkBoard(row.board,link.decode(fs.readFileSync(path.join(root,pcb),'utf8')).layers)
   if(!result.fileBoard.ok)return {...result,error:result.fileBoard.text}
  }
  try{
   const validation=await call(['format','validate','--file',path.join(root,pcb).replaceAll('\\','/')])
   result.format=validation?.summary
   if(result.format?.error!==0)throw Error('文件格式校验未通过，已停止打开')
   const opened=await call(['open','--path',file.replaceAll('\\','/')])
   result.ref=register(opened.sessionId,uuid,file.replaceAll('\\','/'))
   return {...result,...await invoke(result.ref)}
  }catch(e){return {...result,error:e.message}}
 }
 return async payload=>{
  if(['providers','compare'].includes(payload.action))return require('./providers.cjs')(payload)
  if(['models','propose'].includes(payload.action))return require('./local-ai.cjs')(payload)
  if(['probe','sessions'].includes(payload.action)){
   const d=await call(['doctor'])
   if(!d?.connected||d.versionMatch===false||d.resultChannel===false)throw Error('嘉立创未连接或版本不匹配，请先启动专业版并保持相同权限。')
   if(payload.action==='probe')return {ready:true,version:d.bridgeVersion}
   const list=await call(['session','list'])
   if(!Array.isArray(list))throw Error('当前版本的会话格式不支持')
   return {version:d.bridgeVersion,sessions:list.map((s,i)=>({ref:register(s.sessionId||s.id),title:s.title||s.windowTitle||s.path||'窗口 '+(i+1)}))}
  }
  if(payload.action==='send')return send(payload)
  if(payload.action==='inspect')return invoke(payload.ref)
  throw Error('未知操作')
 }
}
function server(run,page){
 let busy=false
 const app=http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+app.address().port
  const reply=(code,v)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(v))}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  if(req.headers.host!==host)return reply(403,{})
  if(req.url==='/'&&req.method==='GET'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
   return res.end(page.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta name="ec-key" content="'+key+'">'))
  }
  if(req.url!=='/eda'||req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-ec-key']!==key)return reply(403,{})
  if(busy)return reply(409,{error:'请等待上一条命令结束'})
  busy=true
  try{
   let body=''
   req.setEncoding('utf8')
   for await(const piece of req){body+=piece;if(body.length>20000)throw Error('请求过大')}
   reply(200,await run(JSON.parse(body)))
  }catch(e){reply(400,{error:e.message})}finally{busy=false}
 })
 return app
}
if(require.main===module){
 const exe=process.env.LCEDA_EXE||'E:/lceda-pro/lceda-pro.exe'
 const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace(/<script src="([\w.]+)"><\/script>/g,(_,f)=>'<script>'+fs.readFileSync(path.join(__dirname,f),'utf8')+'</script>')
 const app=server(integration(native(exe),path.join(__dirname,'out','projects')),page)
 app.once('error',err=>{
  if(err.code!=='EADDRINUSE')throw err
  app.listen(0,'127.0.0.1')
 })
 app.once('listening',()=>{
  const url='http://127.0.0.1:'+app.address().port+'/'
  console.log('ElectrodeCraft · 嘉立创联动版\n'+url+'\n请保持本窗口运行，按 Ctrl+C 停止。\n工程目录 '+path.join(__dirname,'out','projects'))
  if(process.platform==='win32'&&!process.argv.includes('--no-browser'))execFile('explorer.exe',[url],{env:childEnv,windowsHide:true},()=>{})
 })
 app.listen(63217,'127.0.0.1')
}
module.exports={native,integration,server}
