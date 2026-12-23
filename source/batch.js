const ECBatch=(()=>{
 const node=typeof module!=='undefined'
 const engine=node?require('./geometry'):EC
 const make=node?require('./eda').project:project
 const getLink=()=>node?require('./link'):ECLink
 function suite(wired=false){
  return Object.entries(engine.types).map(([type,spec],i)=>{
   const p={...engine.defaults,type,n:spec.n||engine.defaults.n}
   if(wired==='board'){
    p.contacts=engine.terminals(type)
    p.board={...engine.boardDefaults,mark:type}
   }else if(wired)p.coupon=true
   const row=engine.design(p)
   if(row.problems.length)throw Error(type+' '+row.problems.join(' / '))
   return {p,id:type+'-00'+(i+1),ordinal:i+1,names:{title:'',nets:{}},area:row.area?.total,state:'排队中'}
  })
 }
 function localCheck(a,fromDisk){
  const row=engine.design(a.p),link=getLink()
  const {files}=fromDisk||make([row],a.names,a.ordinal)
  const pcb=link.decode(files[Object.keys(files).find(k=>k.endsWith('.epcb2'))])
  const expected=row.lines.map(t=>({net:t.net,x:t.x/25.4,X:t.X/25.4,y:-t.y/25.4,Y:-t.Y/25.4,d:t.d/25.4}))
  const diff=link.compare(expected,pcb.lines)
  const pads=link.comparePads((row.pads||[]).map(t=>({...t,x:t.x/25.4,y:-t.y/25.4,w:t.w/25.4,h:t.h/25.4,rect:true})),pcb.pads)
  const layer=row.board?link.checkBoard(row.board,pcb.layers):null
  const ok=(!layer||layer.ok)&&expected.length>0&&!diff.missing&&!diff.extra&&pads.ok
  return {...a,state:ok?'通过':'待复核',lines:diff.matched+'/'+expected.length,pads:pads.expected?pads.matched+'/'+pads.expected:'—',layers:layer?(layer.ok?'通过':'待复核'):'—',drc:'未运行',note:ok?'':(layer?.text||'')+'缺少 '+diff.missing+' 条，多出 '+diff.extra+' 条，焊盘 '+pcb.pads.length+' 个',data:{diff}}
 }
 function judge(item,v){
  const link=getLink(),row=engine.design(item.p)
  const {files}=make([row],item.names,item.ordinal)
  const target=link.decode(files[Object.keys(files).find(k=>k.endsWith('.epcb2'))])
  const c=link.compare(target.lines,v.lines||[])
  const pads=link.comparePads(target.pads,v.pads,true)
  const drc=link.status(v.drc)
  const errors=[v.error,v.reason,v.readError,v.padError].filter(Boolean)
  if(!v.uuid||!v.checked||!v.project)errors.push('缺少工程或检查信息')
  if(v.format?.error!==0)errors.push('文件校验未通过')
  if(c.missing||c.extra)errors.push('少 '+c.missing+' 条，多 '+c.extra+' 条')
  if(!pads.ok)errors.push(pads.text)
  if(row.board&&!v.fileBoard?.ok)errors.push(v.fileBoard?.text||'未核对文件图层')
  if(drc!=='DRC 通过'){
   const types=new Map()
   for(const v0 of v.drc?.violations||[]){const k=v0?.errorType||'其他';types.set(k,1+(types.get(k)||0))}
   errors.push([drc,...Array.from(types,([k,n])=>k+' × '+n)].join(' · '))
  }
  return {state:errors.length?'待复核':'通过',lines:c.matched+'/'+target.lines.length,pads:pads.ok?(pads.expected?pads.matched+'/'+pads.expected+(pads.rounded?' 取整':''):'—'):'待核对',layers:row.board?v.fileBoard?.ok?'通过':'待核对':'—',drc,note:errors.join(' · '),padDetails:pads.details}
 }
 async function run(items,send,paint,stop){
  for(const a of items){
   if(stop()){a.state='未执行';continue}
   a.state='检查中';paint()
   try{
    const v=await send({action:'send',settings:a.p,names:a.names,ordinal:a.ordinal})
    const {ref,file,...data}=v
    a.data=data
    Object.assign(a,judge(a,v))
   }catch(e){a.state='失败';a.note=e.message}
   paint()
  }
 }
 const heads=['样品','净距 μm','走线匹配','焊盘','文件图层','DRC','结果','指宽/线宽 μm','数量参数','投影面积 mm²','工程','PCB','检查时间','说明']
 const fields=a=>[a.id,a.p.g,a.lines,a.pads,a.layers,a.drc,a.state,a.p.w,a.p.n,a.area,a.data?.project,a.data?.title,a.data?.checked,a.note]
 const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const cells=(a,n)=>fields(a).slice(0,n).map(x=>'<td>'+esc(x??'—')+'</td>').join('')
 const csv=items=>'\uFEFF'+[heads,...items.map(fields)].map(r=>r.map(x=>'"'+String(x??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"').join(',')).join('\r\n')
 function summary(items){
  return items.filter(a=>a.state==='通过').length+' / '+items.length+' 组通过 · '+items.filter(a=>['待复核','失败'].includes(a.state)).length+' 组需检查 · '+items.filter(a=>a.state==='未执行').length+' 组未执行'
 }
 function plate(a){
  if(!a.p.board)return ''
  const r=engine.design(a.p),b=r.board
  const nets=[...new Set(r.lines.map(t=>t.net))]
  const color=t=>['#ffc17c','#54decc','#a7bfff','#ffa6ba','#c6a5ff','#7fd2ff'][nets.indexOf(t.net)%6]
  const tracks=r.lines.map(t=>'<line x1="'+t.x+'" y1="'+t.y+'" x2="'+t.X+'" y2="'+t.Y+'" stroke="'+color(t)+'" stroke-width="'+t.d+'"/>').join('')
  const pads=r.pads.map(t=>'<rect x="'+(t.x-t.w/2)+'" y="'+(t.y-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" fill="'+color(t)+'"/>').join('')
  return '<div style="break-inside:avoid"><b>'+esc(a.id)+'　'+esc(engine.types[a.p.type].name)+'</b><svg style="display:block;width:100%;background:#11263a;border-radius:8px" viewBox="'+[-b.W*.54,-b.H*.55,b.W*1.08,b.H*1.1].join(' ')+'" stroke-linecap="round">'+engine.boardSvg(b)+tracks+pads+'</svg>开窗 '+(b.mw/1000).toFixed(2)+' × '+(b.mh/1000).toFixed(2)+' mm　焊盘 '+r.pads.length+' 个</div>'
 }
 function report(items,time){
  const table=items.map(a=>'<tr>'+cells(a,10)+'</tr>').join('')
  return '<!doctype html><meta charset="utf-8"><title>ElectrodeCraft 批量验证</title><style>body{font:14px/1.65 system-ui;color:#173346;margin:4%}h1,h3{color:#08796c}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px;border-bottom:1px solid #cdd}th{background:#e6f5ef}section{break-inside:avoid}pre{white-space:pre-wrap}@page{size:landscape}</style><h1>ElectrodeCraft　批量验证报告</h1><p>'+esc(time)+'　'+summary(items)+'</p><table><tr>'+heads.slice(0,10).map(h=>'<th>'+h+'</th>').join('')+'</tr>'+table+'</table>'+(items.some(a=>a.p.board)?'<h2>制板设计预览</h2><p>紫线为板框，绿色虚线为阻焊开窗。图形从设计参数重绘，实际检查状态见上表。</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:16px">'+items.map(plate).join('')+'</div>':'')+'<p>文件自检核对生成文件与设计的顶层直线、矩形焊盘及制板文件图层，未执行 DRC。圆形按折线段核对。走线按顶层直线核对，焊盘允许 0.1 mil 取整。文件图层只核对制板模式的板框、开窗与丝印。DRC 仅代表检查时的 PCB。投影面积为设计计算值。制板前请复查 Gerber。</p>'+items.map(a=>'<section><h3>'+a.id+' · '+a.p.g+' μm　'+a.state+'</h3><pre>'+esc([a.data?.project,a.data?.title,a.data?.checked,a.note,...(a.padDetails||[]),...(a.data?.drc?.violations||[]).slice(0,20).filter(Boolean).map(getLink().describe),JSON.stringify({settings:a.p,names:a.names})].filter(Boolean).join('\n'))+'</pre></section>').join('')
 }
 function mount(token,lock,finished=()=>{}){
  let scope='当前设计',items=[],running=false,stop=false,stamp='',time=''
  const wired=()=>$('qKind').value==='board'?'board':$('qKind').value==='wired'
  const kind=()=>wired()==='board'?'制板':wired()?'带焊盘':'仅电极'
  const key=()=>JSON.stringify([rows.map(r=>r.p),currentNames()])
  globalThis.ecBatchSnapshot=()=>({time,items,running,stale:scope!=='当前设计'||stamp!==key()})
  function paint(){
   $('qTable').hidden=!items.length
   $('qRows').innerHTML=items.map(a=>'<tr>'+cells(a,7)+'</tr>'+(a.note?'<tr><td colspan="7" style="white-space:normal;color:#994719">'+esc(a.note)+'</td></tr>':'')).join('')
   $('qTools').hidden=running||!items.length
   $('qStop').hidden=!running
   $('qStop').disabled=stop
   $('qState').textContent=items.length?scope+' · '+(scope==='当前设计'&&stamp!==key()?'参数已改变，以下记录与下载仍属于原批次。 ':'')+(running?(stop?'停止中… ':'正在检查 '+(items.find(a=>a.state==='检查中')?.id||'')+'　'):'')+summary(items):''
  }
  function refresh(busy){
   globalThis.studyRefresh?.(busy,token)
   const ok=rows.length>=2&&rows.length<=8&&!rows.some(r=>r.problems.length)
   $('qCount').textContent=rows.length+' 组 · '+(token?'嘉立创联动':'离线预览')
   $('qRun').disabled=!token||busy||!ok
   $('qLocal').disabled=running
   $('qKind').disabled=running||busy
   $('qLive').disabled=!token||busy||running
   $('qLive').textContent=!token?'离线版 · 请运行 Start-EDA.cmd':busy?'联动处理中…':'发送六组到嘉立创'
   $('qLive').title=token?'逐组发送选定样品':'请用联动启动器打开'
   $('qDemo').disabled=busy
   $('qHelp').textContent=!token?'请用完整包的「启动嘉立创联动.cmd」执行批量检查。离线可用顶部按钮导出多板工程。':!ok?'请载入示例，或在左侧开启间距对照，设置 2–8 组几何合格样品。':'每组新建一个独立工程并打开窗口，按顺序执行。检查期间请勿切换 PCB。'
   paint()
  }
  $('qDemo').onclick=()=>apply({...defaults,type:'IDE',many:true,start:200,end:500,step:100,contacts:{...contactDefaults},board:{...EC.boardDefaults}})
  $('qStop').onclick=()=>{stop=true;paint()}
  $('qZip').onclick=()=>{
   const all={}
   for(const a of suite(wired()))Object.assign(all,make([engine.design(a.p)],a.names,a.ordinal).files)
   download('EC-Six-'+($('qKind').value||'bare')+'.zip',archive(all))
  }
  $('qLocal').onclick=()=>{
   if(running||$('qLocal').disabled)return
   if(items.length&&!confirm('文件自检将替换表格中的上一批结果，继续？'))return
   const samples=suite(wired())
   items=samples.map(a=>{try{return localCheck(a)}catch(e){return {...a,state:'失败',drc:'未运行',note:e.message}}})
   scope=kind()+' · 六结构文件自检 · 未运行嘉立创 DRC'
   time=new Date().toISOString();paint()
  }
  $('qRun').onclick=()=>start(false)
  $('qLive').onclick=()=>start(true)
  globalThis.sendStudy=group=>start(true,group)
  async function start(mixed,group){
   if(group&&(!token||group.length<2||group.length>8||group.some(a=>a.note||engine.design(a.p).problems.length)))return
   if(running||$(mixed?'qLive':'qRun').disabled)return
   if(items.length&&!confirm('开始新批次将替换当前结果表。请先下载需要保留的记录，继续吗？'))return
   if(mixed){
    lock(true)
    $('qState').textContent='正在确认嘉立创连接…'
    let reason=''
    try{
     const res=await fetch('/eda',{method:'POST',headers:{'X-EC-Key':token,'Content-Type':'application/json'},body:JSON.stringify({action:'probe'})})
     const v=await res.json()
     if(!res.ok||v.ready!==true)throw Error(v.error||'未确认嘉立创已连接')
    }catch(e){reason=e instanceof TypeError?'本地服务已断开，请重新运行 Start-EDA.cmd 并使用新打开的页面。':e.message||'连接失败'}finally{lock(false)}
    if(reason){$('qState').textContent='未发送任何工程。'+reason+(items.length?' 下表保留上次结果。':'');return}
   }
   const names=JSON.parse(JSON.stringify(currentNames()))
   scope=group?'科研实验组 · 嘉立创联动':mixed?kind()+' · 六结构嘉立创联动':'当前设计'
   items=group?group:mixed?suite(wired()):rows.map((r,i)=>({ordinal:i+1,id:code(i),p:JSON.parse(JSON.stringify(r.p)),names,area:r.area?.total,state:'排队中'}))
   const links=[]
   stamp=key();time=new Date().toISOString();running=true;stop=false;lock(true)
   try{
    await run(items,async body=>{
     const res=await fetch('/eda',{method:'POST',headers:{'X-EC-Key':token,'Content-Type':'application/json'},body:JSON.stringify(body)})
     const v=await res.json()
     if(!res.ok)throw Error(v.error||'连接失败')
     if(v.ref&&v.checked&&v.uuid&&!v.error)links.push({title:v.project+' / '+v.title,ref:v.ref})
     return v
    },paint,()=>stop)
   }finally{running=false;lock(false);finished(links)}
  }
  const save=(ext,data,type)=>download('EC-Batch-'+time.replaceAll(':','-')+'.'+ext,new Blob([data],{type}))
  $('qCSV').onclick=()=>save('csv',csv(items.map(a=>({...a,note:scope+' '+(a.note||'')}))),'text/csv;charset=utf-8')
  $('qReport').onclick=()=>save('html',report(items,scope+' · '+time),'text/html;charset=utf-8')
  $('qRaw').onclick=()=>save('json',JSON.stringify({version:'1.9',scope,time,items},null,2),'application/json')
  return {refresh}
 }
 return {suite,localCheck,run,judge,mount,csv,report}
})()
if(typeof module!=='undefined')module.exports=ECBatch

