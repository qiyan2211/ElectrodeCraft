const ECLink=(()=>{
 function decode(text){
  const lines=[],pads=[],layers={outline:[],window:[],silk:[]}
  let title='',boards=0
  for(const record of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
   if(!record.trim())continue
   const pos=record.indexOf('||')
   if(pos<0||!record.endsWith('|'))throw Error('请打开文件夹工程的 pcb 目录下的 .epcb2 文件')
   const h=JSON.parse(record.slice(0,pos)),v=JSON.parse(record.slice(pos+2,-1))
   if(h.type==='DOCHEAD'&&v.docType==='PCB')boards++
   if(h.type==='BOARD')layers.outline.push({id:h.id,path:v.path})
   if(h.type==='FILL'&&v.layerId===5)layers.window.push(v)
   if(h.type==='STRING'&&v.layerId===3)layers.silk.push(v)
   if(h.type==='META')title=v.title
   if(h.type==='PAD'&&v.layerId===1){
    const shape=v.defaultPad||{}
    pads.push({net:v.netName,num:v.num,x:v.centerX,y:v.centerY,w:shape.width,h:shape.height,rect:shape.padType==='RECT'&&!shape.radius&&!v.padAngle&&!v.hole})
   }
   if(h.type==='LINE'&&v.layerId===1)lines.push({net:v.netName,x:v.startX,y:v.startY,X:v.endX,Y:v.endY,d:v.width})
  }
  if(boards!==1||!lines.length)throw Error('需要一份包含顶层 LINE 走线的 PCB 文件。')
  return {lines,pads,title,layers}
 }
 function status(r){
  if(!r||!Array.isArray(r.violations)||!Number.isInteger(r.failedItems)||!Number.isInteger(r.totalCount)||r.totalCount<0)return '未取得完整 DRC 结果'
  if(r.failedItems>0)return 'DRC 不完整，有规则执行失败'
  if(r.state==='failed')return 'DRC 未通过'
  if(r.state==='passed'&&r.totalCount===0&&r.failedItems===0&&!r.violations.length)return 'DRC 通过'
  if(r.state==='passed'&&r.totalCount>0&&r.failedItems===0&&!r.violations.length)return 'DRC 已返回 passed，请核对总数'
  return 'DRC 未完成，请在嘉立创复查'
 }
 function point(a){
  const p=a?.position
  return Number.isFinite(p?.x)&&Number.isFinite(p?.y)?p:null
 }
 function describe(a){
  const p=point(a)
  return [a.ruleName,a.errorType,a.explanation,p?'报告位置 ('+(p.x*.0254).toFixed(3)+', '+(p.y*.0254).toFixed(3)+') mm':'',a.obj1Type,a.obj1,a.obj2Type,a.obj2].filter(Boolean).join(' · ')
 }
 function draw(lines,issues=[],pads=[]){
  if(!Array.isArray(lines)||!lines.length||lines.length>10000)throw Error('仅支持 1–10000 条顶层直线')
  let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
  const nets=new Map()
  for(const t of lines){
   if(![t.x,t.X,t.y,t.Y,t.d].every(v=>Number.isFinite(v)&&Math.abs(v)<1e9)||t.d<=0)throw Error('走线坐标或宽度无效')
   left=Math.min(left,t.x-t.d/2,t.X-t.d/2);right=Math.max(right,t.x+t.d/2,t.X+t.d/2)
   top=Math.max(top,t.y+t.d/2,t.Y+t.d/2);bottom=Math.min(bottom,t.y-t.d/2,t.Y-t.d/2)
   if(!nets.has(t.net))nets.set(t.net,nets.size)
  }
  const paths=lines.map(t=>'<line x1="'+t.x+'" y1="'+(-t.y)+'" x2="'+t.X+'" y2="'+(-t.Y)+'" stroke-width="'+t.d+'" stroke="hsl('+((nets.get(t.net)*137+30)%360)+',80%,70%)"/>').join('')
  const terminals=(pads||[]).filter(t=>t.rect&&[t.x,t.y,t.w,t.h].every(Number.isFinite)&&t.w>0&&t.h>0).map(t=>{
   left=Math.min(left,t.x-t.w/2);right=Math.max(right,t.x+t.w/2)
   top=Math.max(top,t.y+t.h/2);bottom=Math.min(bottom,t.y-t.h/2)
   const hue=((nets.get(t.net)||0)*137+30)%360
   return '<rect x="'+(t.x-t.w/2)+'" y="'+(-t.y-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" fill="hsl('+hue+',80%,70%)"/>'
  }).join('')
  const pad=Math.max(right-left,top-bottom)*.055
  const spots=Array.isArray(issues)?issues.slice(0,100).map((a,i)=>{
   const p=point(a)
   if(!p||p.x<left||p.x>right||p.y<bottom||p.y>top)return ''
   return '<circle cx="'+p.x+'" cy="'+(-p.y)+'" r="'+pad*.48+'" fill="none" stroke="#ff6371" stroke-width="'+pad*.15+'"><title>DRC '+(i+1)+'</title></circle>'
  }).join(''):''
  return {html:'<svg width="100%" height="245" preserveAspectRatio="xMidYMid meet" viewBox="'+[left-pad,-top-pad,right-left+2*pad,top-bottom+2*pad].join(' ')+'" stroke-linecap="round">'+paths+terminals+spots+'</svg>',nets:[...nets.keys()]}
 }
 function compare(expected,actual){
  // PCB endpoints and widths in mil, rounded to 0.01 micrometres.
  const q=x=>Math.round(x*2540)
  const key=t=>JSON.stringify([t.net??'',q(t.d),...[[q(t.x),q(t.y)],[q(t.X),q(t.Y)]].sort()])
  const counts=new Map()
  for(const t of expected){const k=key(t);counts.set(k,(counts.get(k)||0)+1)}
  let matched=0
  for(const t of actual){const k=key(t);if(counts.get(k)>0){matched++;counts.set(k,counts.get(k)-1)}}
  return {matched,missing:expected.length-matched,extra:actual.length-matched}
 }
 function comparePads(expected,actual,allowRounded=false){
  if(!Array.isArray(actual))return {ok:false,text:'未取得焊盘数据'}
  const key=t=>JSON.stringify([t.net,String(t.num),t.rect,...[t.x,t.y,t.w,t.h].map(v=>Math.round(v*2540))])
  let rounded=0,maxDeltaUm=0
  const numeric=['x','y','w','h']
  const compatible=(a,t)=>a.rect===true&&t.rect===true&&a.net===t.net&&String(a.num)===String(t.num)&&numeric.every(k=>Number.isFinite(a[k])&&Math.abs(a[k]*10-Math.round(t[k]*10))<1e-7&&Math.abs(a[k]-t[k])<=0.05000001)
  const details=[]
  const keys=actual.map(key)
  const left=actual.slice(),missing=[]
  const label=v=>v==null||v===''?'空':String(v)
  const mm=v=>Number.isFinite(v)?Number((v*.0254).toFixed(6))+' mm':'未返回'
  let matched=0
  for(const t of expected){
   const i=keys.indexOf(key(t))
   if(i>=0){matched++;keys.splice(i,1);left.splice(i,1)}else missing.push(t)
  }
  for(const t of missing.slice(0,20)){
   const tag='焊盘 '+label(t.num)+' ('+label(t.net)+')'
   if(!left.length){details.push(tag+' · 缺失');continue}
   const distance=a=>Math.hypot(a.x-t.x,a.y-t.y)
   let j=0
   for(let k=1;k<left.length;k++)if(distance(left[k])<distance(left[j]))j=k
   const index=allowRounded?left.findIndex(a=>compatible(a,t)):-1
   const a=left.splice(index>=0?index:j,1)[0]
   if(index>=0){
    rounded++
    maxDeltaUm=Math.max(maxDeltaUm,...numeric.map(k=>Math.abs(a[k]-t[k])*25.4))
   }
   const fields=[]
   for(const [k,n] of [['net','网络'],['num','编号'],['rect','无孔直角矩形'],['x','中心 X'],['y','中心 Y'],['w','宽'],['h','高']]){
    const dim=['x','y','w','h'].includes(k)
    const same=dim?Number.isFinite(a[k])&&Math.round(t[k]*2540)===Math.round(a[k]*2540):k==='num'?String(t[k])===String(a[k]):t[k]===a[k]
    const fmt=dim?mm:label
    if(!same)fields.push(n+' '+fmt(t[k])+' → '+fmt(a[k]))
   }
   details.push(tag+(index>=0?'（0.1 mil 取整相符）':'')+' · '+fields.join('，'))
  }
  if(!missing.length&&left.length)details.push('额外焊盘 '+left.length+' 个')
  const exact=matched
  matched+=rounded
  const ok=matched===expected.length&&actual.length===expected.length
  const precision=rounded?' · 严格匹配 '+exact+'，按 0.1 mil 取整匹配 '+rounded+'，最大单项差 '+Number(maxDeltaUm.toFixed(4))+' μm':''
  return {ok,exact,rounded,details,matched,expected:expected.length,actual:actual.length,text:'焊盘匹配 '+matched+'/'+expected.length+'，读到 '+actual.length+' 个'+precision}
 }
 function checkBoard(b,layers){
  const near=(v,u)=>Number.isFinite(v)&&Math.abs(v*25.4-u)<0.01
  const rect=(p,w,h)=>p?.length===1&&Array.isArray(p[0])&&p[0].length===7&&p[0][0]==='R'&&near(p[0][1],-w/2)&&near(p[0][2],h/2)&&near(p[0][3],w)&&near(p[0][4],h)&&p[0][5]===0&&p[0][6]===0
  const o=layers.outline[0],m=layers.window[0],t=layers.silk[0],errors=[]
  if(layers.outline.length!==1||o.id!=='BOARD'||!rect(o.path,b.W,b.H))errors.push('板框')
  if(layers.window.length!==1||m.fillStyle!=='SOLID'||m.width!==0||!rect(m.path,b.mw,b.mh))errors.push('顶层阻焊开窗')
  if(layers.silk.length!==1||t.text!==b.text||!near(t.x,0)||!near(t.y,b.silkY)||!near(t.fontSize,1000)||!near(t.strokeWidth,150)||t.mirror||t.angle!==0||t.origin!=='CENTER_MIDDLE')errors.push('丝印')
  return {ok:!errors.length,text:errors.length?'文件图层待核对 · '+errors.join(' / '):'文件核对通过 · 板框、开窗和丝印'}
 }
 return {decode,status,draw,compare,describe,comparePads,checkBoard}
})()
if(typeof module!=='undefined')module.exports=ECLink
if(typeof window!=='undefined'){
 $('auditFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  const out=$('auditInfo')
  try{
   if(f.size>16000000)throw Error('文件超过 16 MB')
   const r=JSON.parse(await f.text())
   if(!r.design?.p?.contacts||!Array.isArray(r.pads)||r.pads.length>10000||!Array.isArray(r.lines))throw Error('请选择带焊盘的网页核对记录，不是参数文件')
   const files=project([EC.design(r.design.p)],unpackNames(r.design.names)).files
   const target=ECLink.decode(files[Object.keys(files).find(k=>k.endsWith('.epcb2'))])
   const diff=ECLink.comparePads(target.pads,r.pads,r.source!=='本地文件')
   const lines=ECLink.compare(target.lines,r.lines)
   out.textContent=['历史记录 · '+(r.project||r.pcb||'PCB')+' · '+(r.readAt||''),'走线匹配 '+lines.matched+' 条，缺少 '+lines.missing+' 条，多出 '+lines.extra+' 条。'+diff.text,diff.ok&&!diff.rounded?'焊盘一致':'设计 → 回读（保留原始差异）',...(diff.details||[]),'原记录 · '+ECLink.status(r.drc)+'，本次未重新执行 DRC。'].join('\n')
  }catch(err){out.textContent='记录无法核对 · '+err.message}
  finally{e.target.value=''}
 }
 const token=document.querySelector('meta[name="ec-key"]')?.content
 const info=$('linkInfo'),output=$('linkResult'),select=$('windows')
 let target=null,busy=false,base=null,record=null,listError=''
 const mode=$('mode'),badge=$('verdict')
 function snapshot(){
  const row=rows[active]
  return row&&!row.problems.length?JSON.stringify({id:code(active),p:row.p,names:currentNames()}):null
 }
 function reset(){
  base=snapshot();record=null
  $('saveCheck').hidden=true
  $('comparison').textContent=''
  badge.textContent='未单独检查';badge.className=''
  output.replaceChildren()
 }
 function reconcile(v,source){
  const local=source==='本地文件'
  const drc=local?'未执行 DRC':ECLink.status(v.drc)
  const design=base?JSON.parse(base):null
  let diff=null
  if(design&&v.lines?.length){
   const row=EC.design(design.p)
   const files=project([row],design.names).files
   const text=files[Object.keys(files).find(k=>k.endsWith('.epcb2'))]
   const target=ECLink.decode(text)
   diff=ECLink.compare(target.lines,v.lines)
   if(row.board)diff.board=local?ECLink.checkBoard(row.board,v.layers):v.fileBoard||{text:'嘉立创回读仅核对顶层线段和焊盘，请另查板框、开窗和丝印。'}
   if(target.pads.length||v.pads?.length)diff.pads=ECLink.comparePads(target.pads,v.pads,!local)
  }
  const mismatch=diff&&(diff.extra||diff.missing)
  const title=diff?(mismatch?'走线有差异':'顶层直线一致'):'未对照'
  $('comparison').textContent=diff?design.id+' · '+title+'　匹配 '+diff.matched+' 条，缺少 '+diff.missing+' 条，多出 '+diff.extra+' 条。仅比较网络、线宽和绝对端点。':(v.error?'PCB 回读未完成，尚未对照。':'当前样品无效或未读到顶层直线，无法对照。')
  if(diff?.pads)$('comparison').textContent+=' '+diff.pads.text+'（编号、网络、中心、矩形尺寸）。'
  if(diff?.pads?.details?.length)$('comparison').textContent+='\n按最近中心列出差异（设计 → 回读）\n'+diff.pads.details.join('\n')
  if(diff?.board)$('comparison').textContent+='\n'+diff.board.text+(local?'':' · 编辑器内图层仍需复核')
  record={version:'1.9',pads:v.pads,padError:v.padError,project:v.project,pcbId:v.uuid,source,design,pcb:v.title,readAt:v.checked||new Date().toISOString(),comparison:diff,scope:'顶层直线，单位 mil，按 0.01 μm 取整，嘉立创回读的顶层矩形焊盘另列 0.1 mil 取整匹配，不含铜区和圆弧',lines:v.lines||[],format:v.format,drcStatus:drc,drc:local?null:v.drc||null,error:v.error||v.reason||v.readError}
  $('saveCheck').hidden=false
 }
 $('saveCheck').onclick=()=>{if(record)download('EC-'+(record.design?.id||'PCB')+'-核对记录.json',JSON.stringify(record,null,2))}
 
 function controls(){
  queueUI.refresh(busy)
  const stale=record&&base!==snapshot()
  $('oldCheck').textContent=stale?'网页样品已变化，下方保留上次快照。请重新读取或发送。':''
  if(record)badge.textContent=stale?'样品已变化 · 请复查':(record.comparison?(record.comparison.extra||record.comparison.missing?'走线有差异':'顶层直线一致'):'未对照')+(record.comparison?.pads?(record.comparison.pads.ok?(record.comparison.pads.rounded?' · 焊盘按精度匹配':' · 焊盘一致'):' · 焊盘待核对'):'')+' · '+record.drcStatus
  if(record)badge.className=!stale&&record.comparison&&!record.comparison.extra&&!record.comparison.missing&&record.comparison.board?.ok!==false&&record.comparison.pads?.ok!==false&&record.drcStatus==='DRC 通过'?'ok':'warn'
  select.disabled=busy||!token
  $('sendBoard').disabled=!token||busy||!rows[active]||!!rows[active].problems.length
  $('refreshLink').disabled=!token||busy
  $('inspectBoard').disabled=!token||busy||!select.value
  $('retryLink').hidden=!target
  $('retryLink').disabled=busy||!target
  $('readPcb').disabled=busy
 }
 function show(v,source){
  output.replaceChildren()
  function line(s){const el=document.createElement('div');el.textContent=s;output.append(el)}
  line(source+' · '+(v.title||'PCB'))
  if(v.project)line('工程 '+v.project+' · PCB 编号 '+v.uuid)
  if(v.file)line('新工程 '+v.file)
  if(v.format)line('文件校验 · 错误 '+v.format.error+'，警告 '+v.format.warning+'，提示 '+v.format.info)
  if(v.error)line(v.error)
  if(v.lines?.length){
   if(v.padError)line(v.padError)
   const view=ECLink.draw(v.lines,v.drc?.violations,v.pads)
   const picture=document.createElement('div');picture.className='pcbPicture';picture.innerHTML=view.html;output.append(picture)
   line('顶层直线 '+v.lines.length+' 条 · '+view.nets.length+' 个网络标识 · '+view.nets.slice(0,20).map(n=>n||'未命名').join(' / '))
  }else if(!v.error&&(v.readError||v.uuid))line(v.readError||'没有读取到顶层直线')
  reconcile(v,source)
  line(source==='本地文件'?'文件预览未执行 DRC':ECLink.status(v.drc)+(v.reason?' · '+v.reason:''))
  if(v.checked)line('本次回读 '+new Date(v.checked).toLocaleString()+' · 仅代表检查时的 PCB')
  if(Array.isArray(v.drc?.violations)){
   line('违规总数 '+v.drc.totalCount+'，执行失败的规则数 '+v.drc.failedItems)
   if(v.drc.violations.some(a=>/游离|no[ _-]*connection/i.test([a?.ruleName,a?.errorType,a?.explanation].join(' '))))line('未连接提示 · 请在嘉立创中核对关联对象及焊盘。请检查引出线是否连到同网络的焊盘，核实电极末端是否为设计所需。请勿直接忽略此项。')
   if(v.drc.violations.length)line('红圈标出图内报告位置，按接口标注的 mil 换算。位置仅供参考，以嘉立创中的关联对象为准。')
   v.drc.violations.slice(0,100).forEach((a,i)=>{if(a)line((i+1)+'. '+ECLink.describe(a))})
   if(v.drc.violations.length>100)line('仅展示前 100 项，请在嘉立创内查看全部明细。')
  }
 }
 async function request(body,label=''){
  if(busy||!token)return
  if(body.action==='send')target=null
  if(body.action!=='sessions')reset()
  mode.textContent=body.action==='sessions'?'检测连接中…':'检查中…'
  busy=true;controls()
  info.textContent=body.action==='sessions'?'正在连接嘉立创…':'正在调用嘉立创，请勿切换目标窗口中的 PCB。'
  try{
   const res=await fetch('/eda',{method:'POST',headers:{'X-EC-Key':token,'Content-Type':'application/json'},body:JSON.stringify(body)})
   const v=await res.json()
   if(!res.ok)throw Error(v.error||'连接失效，请重新打开联动版')
   if(v.sessions){
    listError=''
    select.replaceChildren(new Option('选择已打开的窗口',''))
    v.sessions.forEach(s=>select.add(new Option(s.title,s.ref)))
    mode.textContent='已连接 · '+v.sessions.length+' 个窗口'
    info.textContent='已连接 '+(v.version||'嘉立创')+' · '+v.sessions.length+' 个窗口'
   }else{
    if(v.ref&&body.action==='send'){
     target={ref:v.ref,project:v.project}
     $('retryLink').textContent='重试原工程 · '+v.project
     select.add(new Option(v.project+' / '+v.title,v.ref));select.value=v.ref
    }
    mode.textContent=v.error?'联动未完成':'已收到 PCB 响应'
    info.textContent=v.error?(v.ref?'工程已生成。请确认工程编号，图形显示后点「重试原工程」，无需再次发送。':'工程已生成，打开失败，请查看下方原因。'):'嘉立创已返回。下方为独立快照，不会覆盖网页设计。'
    show(v,label?'嘉立创 · 来源 '+label:'嘉立创')
   }
   }catch(e){
   mode.textContent=body.action==='sessions'?'窗口列表获取失败 · 可刷新':'单板请求失败 · 展开排查'
   if(body.action==='sessions'){
    listError=e.message
    if(!select.options?.length)select.replaceChildren(new Option('请重新刷新窗口',''))
   }
   info.textContent=e.message+' 请确认联动启动器仍在运行。'}
  finally{busy=false;controls()}
 }
 $('retryLink').onclick=()=>target&&request({action:'inspect',ref:target.ref},target.project)
 $('refreshLink').onclick=()=>request({action:'sessions'})
 $('sendBoard').onclick=()=>{
  const p=rows[active].p
  request({action:'send',settings:p,ordinal:active+1,names:currentNames()},code(active)+' · '+p.g+' μm')
 }
 select.onchange=controls
 $('inspectBoard').onclick=()=>request({action:'inspect',ref:select.value})
 $('readPcb').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  reset();busy=true;controls()
  try{
   if(f.size>16000000)throw Error('文件超过 16 MB')
   const v=ECLink.decode(await f.text())
   show(v,'本地文件');info.textContent='只读预览 · 不改变当前参数'
  }catch(err){output.replaceChildren();info.textContent='读取失败 · '+err.message}
  finally{e.target.value='';busy=false;controls()}
 }
 info.textContent=token?'联动版已启动，发送会新建独立工程。':'单文件模式可读取 PCB。要打开嘉立创并执行 DRC，请解压完整包，双击「启动嘉立创联动.cmd」。'
 mode.textContent=token?'联动版':'单文件模式 · 点击展开'
 const queueUI=ECBatch.mount(token,value=>{busy=value;controls()},links=>{
  if(!links.length)return
  // Keep registered PCB refs in the active page only. No second send or DRC.
  if(!select.value&&!(select.options?.length>1))select.replaceChildren(new Option('选择已回读的工程',''))
  for(const item of links)select.add(new Option(item.title,item.ref))
  mode.textContent='本批已回读 '+links.length+' 个工程'
  info.textContent='批量结果见上表。单独复核时，请先选中对应样品和工程。'+(listError?'上次获取完整窗口列表失败（'+listError+'），可点「刷新窗口」重试。':'')
  if(!record){badge.textContent='未单独检查';badge.className=''}
  controls()
 })
 window.updateLink=controls
 if(token){$('bridge').open=true;request({action:'sessions'})}
 controls()
}
