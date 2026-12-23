;(()=>{
 const key=document.querySelector('meta[name="ec-key"]')?.content
 const input=$('brief'),model=$('modelChoice'),notice=$('proposalMsg')
 let pending=null
 const limits=()=>({minG:Number($('minG').value),minW:Number($('minW').value)})
 const fingerprint=()=>JSON.stringify([input.value,model.value,read(),currentNames()])
 function clear(msg=''){
  notice.textContent=msg
  pending=null
  $('candidate').hidden=true
 }
 $('aiTip').textContent='未指定的尺寸采用模板默认值，保留左侧工艺阈值。'+(key?'可选本机 Ollama，选中后仅发送输入框文字与解析指令。':'使用联动启动器可检测本机 Ollama。')
 $('listModels').disabled=!key
 input.oninput=()=>clear()
 $('dropPlan').onclick=()=>clear('已放弃，原设计保留。')
 for(const [id,text] of Object.entries({fillIDE:ECIntent.example,fillArray:'4路多通道电极阵列，线宽 200 μm，净距 300 μm，长度 8 mm',fillSer:'蛇形电极，12段，线宽 0.2 mm，间距 0.3 mm，长度 8 mm'})){
  $(id).onclick=()=>{input.value=text;clear()}
 }
 async function ask(body){
  const res=await fetch('/eda',{method:'POST',headers:{'X-EC-Key':key,'Content-Type':'application/json'},body:JSON.stringify(body)})
  const v=await res.json()
  if(!res.ok)throw Error(v.error||'请检查联动启动器')
  return v
 }
 model.onchange=()=>{clear();$('aiMode').textContent=model.value?'本机 AI · '+model.value:'离线规则'}
 $('listModels').onclick=async()=>{
  clear('检测本机 Ollama…')
  $('listModels').disabled=true
  try{
   const {models}=await ask({action:'models'})
   model.replaceChildren(new Option('离线规则',''))
   models.forEach(name=>model.add(new Option(name,name)))
   model.hidden=!models.length
   model.onchange()
   notice.textContent=models.length?'请在下拉菜单选择模型，默认仍使用离线规则。':'未发现本机模型，可继续离线解析。'
  }catch(e){model.value='';model.onchange();notice.textContent='未连接本机 Ollama，可继续离线解析。'}
  finally{$('listModels').disabled=false}
 }
 let ticket=0
 $('propose').onclick=()=>previewIntent()
 async function previewIntent(imported,source){
  const mine=++ticket
  clear()
  if(!input.value.trim())return clear('请输入设计要求，或点击一个示例。')
  const stamp=fingerprint()
  $('propose').disabled=true
  try{
   if(!imported&&model.value)notice.textContent='正在等待本机模型…'
   const x=imported||(model.value?(await ask({action:'propose',text:input.value,model:model.value})).proposal:ECIntent.parse(input.value))
   if(mine!==ticket)return
   if(fingerprint()!==stamp)return clear('输入或设计已变化，请重新生成。')
   const {p,samples}=ECIntent.plan(x,limits())
   const spec=EC.types[p.type]
   const report=ECReport.summarize(samples,emptyNames(),spec.name)
   const errors=report.samples.filter(r=>!r.ok)
   const first=samples[0]
   const fields=['w','n','l','b','W','H'].filter(k=>!spec.hide?.includes(k))
   const items=fields.map(k=>(spec.labels?.[k]||labels[k])+' '+p[k]+(x[k]==null?' (默认)':''))
   const gaps=samples.map(r=>r.p.g)
   const result=[(source||(model.value?'模型 '+model.value:'离线规则'))+' · '+(p.board?'制板，含焊盘、开窗与丝印':p.contacts?'接线，含焊盘':'仅电极')+' · 尺寸单位 μm',
    '净距 '+gaps.join(' / ')+(x.g==null&&!p.many?' (默认)':''),items.join('　'),
    '沿用最小线宽 '+p.minW+'、最小间距 '+p.minG]
   if(p.contacts)result.push('默认焊盘 '+p.contacts.pw+' × '+p.contacts.ph+'，引出长度 '+p.contacts.lead+'、宽 '+p.contacts.lw)
   if(p.board)result.push('默认外扩 100，板边留量 500，首组丝印 '+first.board.text)
   if(samples.length>8)result.push('超过 8 组，可导出多板工程。逐组联动请分批。')
   $('candidateTitle').textContent=spec.name+' · '+samples.length+' 组 · '+(errors.length?errors.length+' 组需调整':'几何预检通过')+'（首组铜图预览）'
   $('candidateText').textContent=result.join('\n')
   const lines=first.lines.map(t=>({net:t.net,x:t.x,y:-t.y,X:t.X,Y:-t.Y,d:t.d}))
   $('candidateImg').innerHTML=ECLink.draw(lines,[],(first.pads||[]).map(t=>({...t,y:-t.y,rect:true}))).html
   $('candidate').hidden=false
   $('acceptPlan').disabled=!!errors.length
   notice.textContent=errors.length?errors.slice(0,3).map(r=>r.id+' · '+[...r.problems,...r.advice.map(a=>a.text)].join(' ')).join('\n'):'请核对尺寸与输出模式。应用将替换当前设计参数，保留该模板的名称，不会发送到嘉立创。'
   if(!errors.length)pending={p,stamp}
  }catch(e){if(mine===ticket)clear((model.value?'模型未生成可用方案 · ':'')+e.message)}
  finally{if(mine===ticket)$('propose').disabled=false}
 }
 ECArena.mount({ask,key,previewIntent,limits,input,clear})
 $('acceptPlan').onclick=()=>{
  if(!pending||pending.stamp!==fingerprint())return clear('设计或输入已变化，请重新生成方案。')
  const p=pending.p
  apply(p)
  globalThis.ecNavigate?.("design")
  $('queue').open=p.many
  $('bridge').open=!p.many&&!!key
  clear(p.many?'已应用。展开批量验证可逐组发送，也可直接导出 EDA 工程。':'已应用。可手动微调、导出工程或在联动面板发送。')
 }
})()
