// Only explicitly selected, installed local models. No installation or automatic fallback.
const intent=require('./intent')
async function localAI(input,request=fetch){
 async function api(path,body){
  const res=await request('http://127.0.0.1:11434/api/'+path,{redirect:'error',signal:AbortSignal.timeout(body?90000:4000),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
  if(!res.ok)throw Error('Ollama 请求失败，状态 '+res.status)
  return res.json()
 }
 const names=(await api('tags')).models.filter(m=>!m.remote_model&&!m.remote_host&&!/cloud/i.test(m.name)).map(m=>m.name)
 if(input.action==='models')return {models:names}
 if(!names.includes(input.model)||typeof input.text!=='string'||!input.text.trim()||input.text.length>1000)throw Error('请选择本机模型并输入 1–1000 字需求')
 const system=require('./protocol').system
 const data=await api('generate',{model:input.model,system,prompt:input.text,stream:false,format:'json',options:{temperature:0,num_predict:400}})
 if(typeof data.response!=='string'||data.response.length>3000||data.done!==true)throw Error('模型输出不完整，请精简描述')
 const proposal=require('./protocol').decode(data.response)
 if(input.action==='compare')return {proposal}
 const predicted=intent.plan(proposal)
 // When the whole request also matches the offline grammar, require agreement.
 let exact
 try{exact=intent.parse(input.text)}catch{}
 if(exact?.type){
  const baseline=intent.plan(exact)
  if(JSON.stringify(baseline.p)!==JSON.stringify(predicted.p))throw Error('模型结果与离线规则不一致，请切回离线规则核对。')
 }
 return {proposal}
}
module.exports=localAI
