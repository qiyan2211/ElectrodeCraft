const local=require('./local-ai.cjs')
const protocol=require('./protocol')
function catalog(env){
 const list=[]
 for(let n=1;n<=10;n++){
  const prefix='EC_AI_'+n+'_'
  const model=env[prefix+'MODEL'],url=env[prefix+'URL']
  if(!model&&!url)continue
  if(!model||!url||model.length>128)throw Error('模型配置不完整，检查第 '+n+' 项')
  let u
  try{u=new URL(url)}catch{throw Error('请检查第 '+n+' 项接口地址')}
  if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)))throw Error('请使用无凭证的 HTTPS 地址或本机地址')
  list.push({id:'chat:'+n,model,host:u.host,url:u.href,key:env[prefix+'KEY']})
 }
 return list
}
module.exports=async function providers(body,request=fetch,env=process.env){
 const list=catalog(env)
 if(body.action==='providers'){
  let models=[],offline=false
  try{models=(await local({action:'models'},request)).models}catch{offline=true}
  return {offline,options:[...models.map(model=>({id:'local:'+model,model,host:'Ollama 本机'})),...list.map(({id,model,host})=>({id,model,host}))]}
 }
 if(typeof body.text!=='string'||!body.text.trim()||body.text.length>1000||typeof body.id!=='string')throw Error('请提供设计任务和模型')
 if(body.id.startsWith('local:'))return local({action:'compare',text:body.text,model:body.id.slice(6)},request)
 const item=list.find(i=>i.id===body.id)
 if(!item)throw Error('未配置此接口')
 const headers={'Content-Type':'application/json'}
 if(item.key)headers.Authorization='Bearer '+item.key
 let res
 try{
  res=await request(item.url,{method:'POST',redirect:'error',headers,signal:AbortSignal.timeout(90000),body:JSON.stringify({model:item.model,messages:[{role:'system',content:protocol.system},{role:'user',content:body.text}],stream:false})})
 }catch{throw Error('接口连接失败或超时')}
 if(!res.ok)throw Error('模型服务返回 HTTP '+res.status)
 let msg
 try{msg=(await res.json()).choices[0].message.content}catch{throw Error('响应不符合 Chat Completions 格式')}
 if(typeof msg!=='string')throw Error('缺少回答正文')
 return {proposal:protocol.decode(msg)}
}
