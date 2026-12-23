const ECArena=(()=>{
 const engine=typeof module==='undefined'?ECIntent:require('./intent')
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 function describe(x,limits){
  const {p,samples}=engine.plan(x,limits)
  const params={type:p.type,mode:p.board?'board':p.contacts?'pcb':'print',w:p.w,l:p.l,W:p.W,H:p.H,gaps:samples.map(r=>r.p.g)}
  if(!['TRI','CTR'].includes(p.type))params.n=p.n
  if(!['SER','CTR','RING'].includes(p.type))params.b=p.b
  const problems=samples.flatMap((r,i)=>r.problems.map(v=>'第 '+(i+1)+' 组 '+v))
  return {params,problems}
 }
 function evaluate(task,x){
  if(x&&typeof x==='object'&&!Array.isArray(x)&&!Object.keys(x).length)return {x,usable:false,match:'空回答',geometry:'未执行',error:'模型返回 {}，未提供设计参数。'}
  const {params,problems}=describe(x,task.limits)
  const diff=[],base=task.reference
  const names={type:'模板',mode:'输出模式',n:'数量',w:'线宽',l:'长度或直径',b:'汇流条或 CE 宽',W:'基底宽',H:'基底高',gaps:'净距',g:'净距',start:'起点',end:'终点'}
  if(base){
   for(const [k,v] of Object.entries(base.params)){
    if(String(v)!==String(params[k]))diff.push((names[k]||k)+' 期望 '+v+'，得到 '+params[k])
   }
   for(const k of Object.keys(task.request)){
    if(!Object.hasOwn(x,k)&&!['groups','step'].includes(k))diff.push('未明确返回 '+(names[k]||k))
   }
  }
  if(base?.params.mode==='board'&&params.mode==='pcb')diff.push('pcb 包含焊盘，但缺少板框和阻焊开窗。请按统一提示词复测，原回答保留。')
  return {x,params,problems,diff,match:base?diff.length?'有差异':'一致':'待人工核对',geometry:problems.length?'需调整':'通过',usable:!diff.length&&!problems.length}
 }
 function summary(r){
  return [r.name+' · '+r.source,r.ms==null?'—':(r.ms/1000).toFixed(2)+' s',r.params?r.params.type+' / '+r.params.gaps.join(', ')+' · 线宽 '+r.params.w:'—',r.match||'未核对',r.geometry||'未执行']
 }
 function detail(r){return [r.error,...(r.diff||[]),...(r.problems||[])].filter(Boolean).join(' · ')}
 function count(list){
  return list.length+' 条记录 · 参数一致 '+list.filter(r=>r.match==='一致').length+' · 几何通过 '+list.filter(r=>r.geometry==='通过').length+' · 空回答 '+list.filter(r=>r.match==='空回答').length
 }
 function previous(t,old){
  if(!['1.1','1.1.1','1.2'].includes(old?.version)||old.text!==t.text||old.limits?.minW!==t.limits.minW||old.limits?.minG!==t.limits.minG||!Array.isArray(old.records)||!old.records.length||old.records.length>100||typeof old.prompt!=='string')throw Error('请用同一题目、相同工艺阈值的模型记录 JSON（1–100 条）。')
  const records=old.records.map(r=>{
   if(typeof r.name!=='string'||!['接口','手动导入'].includes(r.source))throw Error('上轮记录来源无效')
   return {name:r.name.slice(0,240),source:r.source,...(r.x?evaluate(t,r.x):{error:'原记录无有效参数'})}
  })
  return {version:old.version,prompt:old.prompt,records}
 }
 function history(t){
  if(!t.previous)return ''
  const old=t.previous
  return '<details open><summary>上轮 v'+esc(old.version)+' · '+count(old.records)+'</summary><p>'+(old.prompt===t.prompt?'两轮记录的提示词相同':'两轮提示词不同，请分开解读')+'</p>'+old.records.map(r=>'<div>'+esc(r.name+' · '+r.source+' · '+(r.match||'未核对')+' · '+(r.geometry||'未执行')+' '+detail(r))+'</div>').join('')+'</details>'
 }
 function html(t){
  return '<!doctype html><meta charset="utf-8"><title>ElectrodeCraft 多模型对照</title><style>body{font:15px/1.7 system-ui;color:#16354a;margin:5%;overflow-wrap:anywhere}h1,h3{color:#076e64}section{border-top:1px solid #bdd7d4;break-inside:avoid}pre{white-space:pre-wrap}</style><h1>ElectrodeCraft 1.2 · 多模型对照</h1>'+history(t)+'<h3>本轮 · '+count(t.records)+'</h3><details><summary>本轮统一提示词</summary><pre>'+esc(t.prompt)+'</pre></details><p>'+esc(t.created)+' · '+esc(t.text)+'</p><p>最小线宽 / 净距 μm　'+t.limits.minW+' / '+t.limits.minG+'</p><p>规则参考参数　'+esc(t.reference?JSON.stringify(t.reference.params):'无，需人工核对')+'</p><p>接口耗时含网络和服务等待。手动来源由用户填写。几何检查未执行嘉立创 DRC。</p>'+t.records.map(r=>'<section><h3>'+esc(r.name)+' · '+esc(r.source)+'</h3><p>耗时 / 模板与净距 μm / 参数核对 / 几何预检　'+esc(summary(r).slice(1).join('　'))+'</p><p>'+esc(detail(r))+'</p><pre>'+esc(r.x?JSON.stringify(r.x):'未收到有效参数')+'</pre></section>').join('')
 }
 function mount({ask,key,previewIntent,limits,input,clear}){
  let t,options=[],running=false,stop=false
  globalThis.ecModelSnapshot=()=>t
  const say=v=>$('aMsg').textContent=v
  function paint(){
   const records=t.records
   $('aPast').innerHTML=history(t)
   $('aHistory').disabled=running
   $('aTable').hidden=!records.length
   $('aCount').textContent='本轮 '+count(records)+' · '+records.filter(r=>r.source==='接口').length+' 次接口请求 · '+records.filter(r=>r.source==='手动导入').length+' 次手动导入'
   $('aRows').innerHTML=records.map((r,i)=>'<tr>'+summary(r).map(v=>'<td>'+esc(v)+'</td>').join('')+'<td>'+(r.usable?'<button data-index="'+i+'">预览</button>':'—')+'</td></tr>'+(detail(r)?'<tr><td class="diff" colspan="6">'+esc(detail(r))+'</td></tr>':'')).join('')
   for(const k of ['aStart','aExample','aImport'])$(k).disabled=running
   for(const k of ['aExport','aHTML'])$(k).disabled=running||!records.length
   $('aDiscover').disabled=running||!key
   $('aRun').disabled=running||!options.length
   $('aStop').hidden=!running
  }
  function start(text){
   if(running)return
   if(!text.trim())return say('请先输入需求，或点击标准题。')
   if(t?.records.length&&!confirm('新建题目将清空当前对照，请先下载需要的记录。继续吗？'))return
   const lim=limits()
   if(![lim.minW,lim.minG].every(v=>Number.isInteger(v)&&v>0&&v<=1000000))return say('请先设置有效工艺阈值。')
   const item={version:'1.2',created:new Date().toISOString(),text,limits:lim,prompt:ECProtocol.prompt(text),records:[]}
   try{item.request=ECIntent.parse(text)}catch{}
   if(item.request?.type){
    try{item.reference=describe(item.request,lim)}catch(e){return say(e.message)}
   }
   t=item; input.value=text;clear()
   $('aTask').hidden=false
   $('aPrompt').value=t.prompt
   $('aAnswer').value='';$('aName').value=''
   $('aText').textContent=text
   const p=t.reference?.params
   $('aBase').textContent=(p?'离线规则参考 · '+p.type+' · 净距 '+p.gaps.join(' / ')+' μm · 线宽 '+p.w+' μm · '+p.mode:'无完整规则参考，请人工核对')+'　最小线宽 / 净距 '+lim.minW+' / '+lim.minG+' μm'
   $('aHint').textContent=key?'仅在点击调用后向所选接口发送本题与解析指令。外部接口可能收费。':'离线文件支持手动导入，直接调用接口请使用联动启动器。'
   $('aManual').open=!options.length
   say('已固定本题和工艺阈值，修改需求后请重新建题。')
   paint()
  }
  $('aHistory').onchange=async e=>{
   const f=e.target.files[0],task=t
   if(!f)return
   try{
    if(f.size>1000000)throw Error('文件超过 1 MB')
    const old=JSON.parse(await f.text())
    if(t!==task)return
    t.previous=previous(t,old)
    paint();say('上轮已导入。请用本轮统一提示词重新测试。')
   }catch(err){say('导入失败 · '+err.message)}
   finally{e.target.value=''}
  }
  $('aStart').onclick=()=>start(input.value)
  $('aExample').onclick=()=>start(ECIntent.example)
  $('aCopy').onclick=async()=>{
   try{await navigator.clipboard.writeText(t.prompt);say('提示词已复制。请在目标模型中粘贴，返回后填写模型名和回答。')}
   catch{$('aPrompt').select();say('已选中，请按 Ctrl+C 复制。')}
  }
  $('aImport').onclick=()=>{
   const name=$('aName').value.trim()
   if(!name)return say('请填写回答来源。')
   try{
    const x=ECProtocol.decode($('aAnswer').value)
    const r=evaluate(t,x)
    t.records.push({name,source:'手动导入',at:new Date().toISOString(),...r})
    $('aName').value='';$('aAnswer').value=''
    paint();say('已加入对照。请核对本行的参数与几何结果。')
   }catch(e){say(e.message)}
  }
  $('aDiscover').onclick=async()=>{
   const task=t
   $('aDiscover').disabled=true; say('正在检查可用接口…')
   try{
    const data=await ask({action:'providers'})
    if(task!==t)return
    options=data.options
    $('aOptions').innerHTML=options.map((o,i)=>'<label><input type="checkbox" value="'+i+'"> '+esc(o.host)+' / '+esc(o.model)+'</label>').join('')
    say(options.length?'选择要对照的模型。各模型按顺序运行。':'未找到配置，可手动导入。')
   }catch(e){say(e.message)}finally{paint()}
  }
  $('aStop').onclick=()=>{stop=true;say('本次响应结束后停止。')}
  $('aRun').onclick=async()=>{
   if(running)return
   const selected=Array.from($('aOptions').querySelectorAll('input:checked'),c=>options[Number(c.value)])
   if(!selected.length||selected.length>10)return say('请勾选 1–10 个模型。')
   if(selected.some(o=>o.id.startsWith('chat:'))&&!confirm('将发送下方题目和解析指令，服务可能收费。确认调用？\n'+selected.map(o=>o.host+' / '+o.model).join('\n')+'\n'+t.text))return
   running=true;stop=false;paint()
   try{
    for(const o of selected){
     if(stop)break
     const record={source:'接口',name:o.host+' / '+o.model,at:new Date().toISOString()}
     say('正在等待 '+record.name)
     const now=Date.now()
     try{
      const {proposal}=await ask({action:'compare',id:o.id,text:t.text})
      record.ms=Date.now()-now
      Object.assign(record,evaluate(t,proposal))
     }catch(e){record.ms=Date.now()-now;record.error=e.message}
     t.records.push(record);paint()
    }
   }finally{running=false;paint();say(stop?'已停止。':'本轮结束，请核对每行结果。')}
  }
  $('aRows').onclick=e=>{
   const r=t.records[e.target.dataset.index]
   if(!r?.usable)return
   if(t.text!==input.value||JSON.stringify(limits())!==JSON.stringify(t.limits))return say('当前输入或工艺阈值已改变，请恢复原设置或重新建题。')
   previewIntent(r.x,r.source+' · '+r.name)
   say('候选预览已生成，请在下方确认。')
  }
  $('aExport').onclick=()=>download('EC-models.json',JSON.stringify(t,null,2))
  $('aHTML').onclick=()=>download('EC-models.html',new Blob([html(t)],{type:'text/html;charset=utf-8'}))
 }
 return {mount,describe,evaluate,html}
})()
if(typeof module!=='undefined')module.exports=ECArena
