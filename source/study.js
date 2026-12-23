const ECStudy=(()=>{
 const g=typeof module==='undefined'?EC:require('./geometry')
 const qty={IDE:'指条总数',TRI:'',CTR:'',SER:'平行段数',RING:'环层数',ARRAY:'工作通道数'}
 const label=(type,k)=>k==='n'?qty[type]:k==='g'?'净距':type==='IDE'?'指宽':'线宽'
 function values(s){
  const parts=String(s).trim().split(/[,，、\s]+/)
  if(!parts.every(v=>/^\d+$/.test(v)&&Number(v)>0&&Number(v)<=1000000))throw Error('请输入正整数，用逗号分隔。尺寸单位为 μm。')
  const a=parts.map(Number)
  if(new Set(a).size!==a.length)throw Error('同一变量的水平不能重复')
  return a
 }
 function plan(base,names,axes,reps){
  if(!Number.isInteger(reps)||reps<1||reps>20)throw Error('重复测量次数限 1–20')
  const keys=Object.keys(axes)
  if(!keys.length||keys.some(k=>!['w','g','n'].includes(k)||!label(base.type,k)))throw Error('该结构不支持所选变量')
  let combos=[{}]
  for(const k of keys){
   const a=values(axes[k])
   if(combos.length*a.length>8)throw Error('最多 8 组，请减少水平数或改用单因素')
   combos=combos.flatMap(o=>a.map(v=>({...o,[k]:v})))
  }
  if(combos.length<2)throw Error('至少设置两个不同水平')
  const items=combos.map((combo,i)=>{
   const p={...base,...combo,many:false}
   const num=String(i+1).padStart(2,'0')
   if(p.board)p.board={...p.board,mark:p.board.mark+'-'+num}
   const item={id:p.type+'-0'+num,ordinal:i+1,p,names,state:'排队中',note:''}
   try{
    if(base.board&&base.board.mark.length>9)throw Error('请将丝印前缀缩至 9 位以内，留出样品编号')
    const r=g.design(p)
    item.note=r.problems.join(' · ')
    item.area=r.area?.total
    item.silk=r.board?.text
    item.width=r.width;item.height=r.height
    item.padCount=r.pads?.length||0
   }catch(e){item.note=e.message}
   return item
  })
  return {items,reps,keys,ok:items.every(a=>!a.note)}
 }
 function csv(plan){
  const q=v=>'"'+String(v??'').replace(/^(?=\s*[=+@\-\t\r])/,"'").replaceAll('"','""')+'"'
  const lines=[['样品','设计名','模式','丝印','线宽 μm','净距 μm',qty[plan.items[0].p.type]||'数量（不适用）','线长参数 μm','投影 mm²','几何预检','测量序号','测量指标','单位','实测值','备注']]
  for(const a of plan.items)for(let n=1;n<=plan.reps;n++){
   const p=a.p
   lines.push([a.id,a.names.title||g.types[p.type].name,p.board?'制板':p.contacts?'接线':'仅电极',a.silk,p.w,p.g,qty[p.type]?p.n:'',p.l,a.area,a.note||'通过',n,'','','',''])
  }
  return '\uFEFF'+lines.map(r=>r.map(q).join(',')).join('\r\n')
 }
 return {plan,csv,label,qty}
})()
if(typeof module!=='undefined')module.exports=ECStudy
else {
 let lastType='',study=null,stamp='',busy=false,connected=false
 const snapshot=()=>JSON.stringify([rows[active]?.p,currentNames(),...['sAxis','sW','sG','sN','sRep'].map(k=>$(k).value)])
 const gTitle=p=>EC.types[p.type].name+' · '+(p.board?'制板':p.contacts?'接线':'仅电极')
 function updateStudy(){
  const type=$('type').value,axis=$('sAxis').value,count=ECStudy.qty[type]
  if(type!==lastType){
   lastType=type
   $('sN').value=({IDE:'12, 16',ARRAY:'2, 4',RING:'4, 6',SER:'8, 12'})[type]||''
   if(!count&&axis==='n'){$('sAxis').value='g';return updateStudy()}
  }
  $('sNLabel').textContent=count||'数量不适用'
  $('sWLabel').textContent=ECStudy.label(type,'w')+' μm'
  for(const k of ['W','G','N'])$('s'+k+'Box').hidden=(axis!=='all'&&axis!==k.toLowerCase())||(k==='N'&&!count)
  $('sCountOpt').disabled=!count
  const stale=study&&stamp!==snapshot()
  $('measurePanel').hidden=!study?.ok||!!stale
  if(stale&&analysis)resetAnalysis()
  $('sZip').disabled=!study?.ok||stale
  $('sCSV').disabled=!study||stale
  $('sSend').disabled=!connected||busy||$('sZip').disabled
  $('sSend').textContent=connected?'发送实验组并检查':'联动需运行 Start-EDA.cmd'
  if(study)$('sStatus').textContent=stale?'参数已变化，请重新生成。下表为旧方案。':gTitle(study.items[0].p)+' · '+study.items.length+' 组 · '+study.items.length*study.reps+' 条计划读数 · '+(study.ok?'几何预检通过，DRC 结果见「EDA 验证」':'请调整未通过项后重新生成')
 }
 let analysis='',revision=0
 function resetAnalysis(){
  revision++;analysis=''
  $('mView').innerHTML='';$('measureMsg').textContent=''
  $('mReport').disabled=true
 }
 function showMeasurement(text,demo){
  if(!study?.ok||stamp!==snapshot())throw Error('请重新生成实验组')
  const data=ECMeasure.analyze(study,text)
  analysis=ECMeasure.render(data,demo)
  $('mView').innerHTML=analysis
  $('mReport').disabled=false
  $('measureMsg').textContent=demo?'以下为模拟读数，仅用于展示分析功能。':'测量表核对完成。'
 }
 $('mLoad').onclick=()=>$('mFile').click()
 $('mFile').onchange=async()=>{
  const file=$('mFile').files[0]
  if(!file)return
  $('mFile').value=''
  resetAnalysis()
  const r=revision
  try{
   if(file.size>1048576)throw Error('文件上限为 1 MB')
   const text=await file.text()
   if(r===revision)showMeasurement(text,false)
  }catch(e){if(r===revision)$('measureMsg').textContent=e.message}
 }
 $('mDemo').onclick=()=>{
  resetAnalysis()
  try{showMeasurement(ECMeasure.demoCSV(study),true)}catch(e){$('measureMsg').textContent=e.message}
 }
 $('mReport').onclick=()=>{
  if(analysis&&stamp===snapshot())download('EC-Measurement.html',new Blob([ECMeasure.page(analysis)],{type:'text/html;charset=utf-8'}))
 }
 globalThis.studyRefresh=(b,t)=>{busy=b;connected=!!t;updateStudy()}
 $('study').oninput=updateStudy
 $('sPreset').onclick=()=>{
  $('sAxis').value='all'
  $('sW').value='200, 250';$('sG').value='200, 300'
  lastType='';updateStudy()
  $('sBuild').onclick()
 }
 $('sBuild').onclick=()=>{
  resetAnalysis();study=null;$('sResults').innerHTML=''
  try{
   const base=rows[active]?.p
   if(!base)throw Error('请先修正左侧参数')
   const axis=$('sAxis').value
   const keys=axis==='all'?(ECStudy.qty[base.type]?['w','g','n']:['w','g']):[axis]
   const axes=Object.fromEntries(keys.map(k=>[k,$('s'+k.toUpperCase()).value]))
   study=ECStudy.plan(base,JSON.parse(JSON.stringify(currentNames())),axes,Number($('sRep').value))
   stamp=snapshot()
   $('sResults').innerHTML='<table><thead><tr><th>样品</th><th>线宽</th><th>净距</th><th>'+(ECStudy.qty[base.type]||'数量')+'</th><th>投影 mm²</th><th>丝印</th><th>几何预检</th></tr></thead><tbody>'+study.items.map(a=>'<tr><td>'+a.id+'</td><td>'+a.p.w+'</td><td>'+a.p.g+'</td><td>'+(ECStudy.qty[base.type]?a.p.n:'—')+'</td><td>'+fmt(a.area)+'</td><td>'+escapeText(a.silk||'—')+'</td><td class="'+(a.note?'sBad':'sGood')+'">'+escapeText(a.note||'通过')+'</td></tr>').join('')+'</tbody></table>'
   const headers=['','线宽 μm','净距 μm',ECStudy.qty[base.type]||'数量','投影 mm²','丝印','预检']
   $('sResults').querySelectorAll?.('tbody td').forEach((td,i)=>td.setAttribute('data-key',headers[i%7]))
  }catch(e){$('sStatus').textContent=e.message}
  updateStudy()
 }
 $('sCSV').onclick=()=>{updateStudy();if(!$('sCSV').disabled)download('EC-Study.csv',new Blob([ECStudy.csv(study)],{type:'text/csv;charset=utf-8'}))}
 $('sZip').onclick=()=>{
  updateStudy();if($('sZip').disabled)return
  const files={'measurements.csv':ECStudy.csv(study),'study.json':JSON.stringify(study,null,2)}
  for(const a of study.items)Object.assign(files,project([EC.design(a.p)],a.names,a.ordinal).files)
  download('EC-Study.zip',archive(files))
 }
 $('sSend').onclick=()=>{
  updateStudy();if($('sSend').disabled)return
  $('queue').open=true;globalThis.ecNavigate?.('eda')
  return globalThis.sendStudy(JSON.parse(JSON.stringify(study.items)))
 }
 updateStudy()
}
