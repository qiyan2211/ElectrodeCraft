const ECLab=(()=>{
 const node=typeof module!=='undefined'
 const ec=node?require('./geometry'):EC
 const ex=node?require('./demo'):ECExample
 const safe=x=>String(x??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const fixed=(v,n=2)=>Number.isFinite(v)?Number(v.toFixed(n)):'—'
 const style='<style>'+
 '.lab{max-width:1480px;margin:auto;font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;color:#16334a;background:#eff4f6;padding:18px 2.5%;overflow-wrap:anywhere}.lab *{box-sizing:border-box}.lab h1{font-size:clamp(22px,2.2vw,32px);line-height:1.25;margin:8px 0}.lab h2{font-size:16px;margin:0 0 8px}.lab p{margin:5px 0;color:#48647a}.lab .flag{font-weight:700;font-size:12px;letter-spacing:1px;color:#077463}.lab .grid4,.lab .dual{display:grid;gap:12px;margin:14px 0;grid-template-columns:repeat(4,minmax(0,1fr))}.lab .dual{grid-template-columns:1.1fr 1fr}.lab .card,.lab .tile{background:white;padding:16px;border:1px solid #dbe4ea;border-radius:12px;min-width:0;break-inside:avoid}.lab .tile{padding:12px;background:#102b40;color:white;border:0}.tile .cap{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}.lab .tile b{color:#6ae1c7}.lab .tile small{color:#c4d7e4;font-size:12px}.lab svg{display:block;width:100%}.lab .tile svg{height:auto;aspect-ratio:1.7}.lab .plot{max-height:245px}.lab .track{background:#eaf0f3;border-radius:5px;overflow:hidden;height:10px;margin:4px 0 10px}.lab .track div{height:100%;background:#098675}.lab .bartext{display:flex;justify-content:space-between}.lab .scroll{overflow:auto}.lab table{width:100%;font:13px/1.4 system-ui;border-collapse:collapse}.lab th,.lab td{white-space:nowrap;text-align:left;padding:8px;border-bottom:1px solid #e0ebef}.lab th{background:#f2f7f9;color:#465f71}.lab tr{cursor:default}.lab .ok{color:#007261;font-weight:650}.lab .warn{color:#994400}.lab .muted{font-size:12px;color:#526c7d}.lab .foot{margin:15px 0 2px}.lab .block{margin:12px 0}.lab .detail{white-space:normal}.lab .serial{color:#028572;font-weight:700;margin-right:9px}'+
 '@media(max-width:860px){.lab .grid4{grid-template-columns:repeat(2,minmax(0,1fr))}.lab .dual{grid-template-columns:1fr}}@media(max-width:480px){.lab .grid4{grid-template-columns:1fr}}@page{size:A4 landscape;margin:10mm}@media print{.lab{print-color-adjust:exact;-webkit-print-color-adjust:exact;background:white;padding:0}.lab .grid4{grid-template-columns:repeat(4,1fr)}.lab .dual{grid-template-columns:1fr 1fr}.lab .scroll{overflow:visible}.lab td,.lab th{white-space:normal;font-size:10px;padding:4px}.lab .card{break-inside:auto}.lab tr,.lab .dual{break-inside:avoid}.lab .tile{border:1px solid #aaa}.lab .tile small,.lab .tile .cap{color:#60899b}}'+
 '</style>'
 function demo(){
  const p=ex.p
  return {historical:true,designs:ec.batch(p,p.start,p.end,p.step),title:'叉指电极间距对照',time:ex.time,checks:ex.checks,models:ex.models}
 }
 function current(){
  const batch=globalThis.ecBatchSnapshot?.()
  const show=batch?.items.length&&!batch.running&&!batch.stale
  return {designs:rows,title:rows.length?designName():'当前设计',time:show?batch.time:null,checks:show?batch.items:[],models:globalThis.ecModelSnapshot?.(),note:batch?.running?'批量检查尚未结束。':batch?.items.length&&batch.stale?'参数已变化，已排除旧批次结果。':'当前设计暂无批量验证记录。'}
 }
 function thumb(row,id,w,h){
  const p=row.p
  const ns=[...new Set(row.lines.map(t=>t.net))]
  const color=n=>['#ffb36c','#60ddc4','#a2bfff','#f5d96e'][ns.indexOf(n)%4]||'#fff'
  const lines=row.lines.map(t=>'<line x1="'+t.x+'" x2="'+t.X+'" y1="'+t.y+'" y2="'+t.Y+'" stroke="'+color(t.net)+'" stroke-width="'+t.d+'"/>').join('')
  const pads=(row.pads||[]).map(t=>'<rect x="'+(t.x-t.w/2)+'" y="'+(t.y-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" fill="'+color(t.net)+'"/>').join('')
  return '<div class="tile"><div class="cap"><strong>'+id+'</strong><b>'+p.g+' μm</b></div><svg role="img" aria-label="'+id+' 铜图" viewBox="'+[-w/2,-h/2,w,h].join(' ')+'" stroke-linecap="round">'+lines+pads+'</svg><small>投影 '+fixed(row.area?.total,3)+' mm²　'+(row.problems.length?'需调整':'几何通过')+'</small></div>'
 }
 function curve(rows){
  const values=rows.map(r=>[r.p.g,r.area?.total])
  if(values.some(v=>!Number.isFinite(v[1])))return '<p>有样品缺少面积数据，暂不绘图。</p>'
  if(values.length<2)return '<p>当前只有一组样品。开启「间距对照」后可查看面积变化曲线。</p>'
  const a=values.map(v=>v[1]),lo=Math.min(...a),hi=Math.max(...a),delta=a.at(-1)-a[0]
  const points=values.map(([g,v],i)=>[72+450*i/(a.length-1),hi===lo?95:159-125*(v-lo)/(hi-lo)])
  let svg='<svg class="plot" viewBox="0 0 590 215" role="img" aria-label="设定净距与设计投影面积曲线"><g font-size="13" fill="#48647a">'
  for(let i=0;i<=(hi===lo?0:4);i++){
   const y=hi===lo?95:159-125*i/4
   svg+='<path stroke="#deeaee" d="M65 '+y+'H535"/><text x="60" y="'+(y+4)+'" text-anchor="end">'+fixed(lo+(hi-lo)*i/4)+'</text>'
  }
  svg+='<polyline points="'+points.map(v=>v.join(',')).join(' ')+'" fill="none" stroke="#007d70" stroke-width="3"/>'
  points.forEach(([x,y],i)=>{
   const [g,v]=values[i]
   svg+='<circle cx="'+x+'" cy="'+y+'" r="4" fill="#087f73"><title>'+g+' μm · '+fixed(v,4)+' mm²</title></circle>'
   if(a.length<=7||i===0||i===a.length-1)svg+='<text x="'+x+'" y="184" text-anchor="middle">'+g+'</text><text font-weight="bold" fill="#075d57" x="'+x+'" y="'+(y-11)+'" text-anchor="middle">'+fixed(v,3)+'</text>'
  })
  return svg+'<text x="295" y="210" text-anchor="middle">设定净距（μm）</text></g></svg><p>首末组投影面积变化 <b>'+(delta>0?'+':'')+fixed(delta,4)+' mm²</b>。'+(delta>0&&rows[0].p.type==='IDE'?'指条间距增大时，连接指条的汇流条随之加长。':'')+'</p>'
 }
 function table(cols,lines){
  return '<div class="scroll"><table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+lines.map(line=>'<tr>'+line.map(v=>'<td class="'+(['通过','一致','DRC 通过'].includes(v)?'ok':['需调整','有差异','待复核','失败'].includes(v)?'warn':'')+'">'+safe(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 }
 function modelBlock(m,historical){
  if(!m?.records?.length)return '<p>暂无本轮模型回答。请在「多模型对照」中添加记录。</p>'
  const sets=[['上轮',m.previous?.records],['本轮',m.records]].filter(([,r])=>r?.length)
  const rates=sets.map(([name,r],i)=>{
   const n=r.filter(x=>x.match==='一致').length
   const checked=r.filter(x=>['一致','有差异','空回答'].includes(x.match)).length
   const pct=fixed(100*n/r.length,1)
   if(!checked)return '<p>'+name+' · 无可自动核对的回答</p>'
   return '<div class="bartext">'+name+' · '+n+' / '+r.length+' 条一致 <b>'+pct+'%</b></div><div class="track"><div style="width:'+pct+'%;background:'+(name==='上轮'?'#8198ac':'#098675')+'"></div></div>'
  }).join('')
  if(historical){
   const sides=m.previous.records.map(a=>{
    const b=m.records.find(r=>r.name===a.name)
    return [a.name,a.match,b.match,a.x.mode+' → '+b.x.mode]
   })
   return rates+'<p class="muted">本题五份手动导入回答，两轮几何预检各 5 / 5 通过。</p>'+table(['模型','上轮','本轮','输出模式'],sides)
  }
  const lines=sets.flatMap(([round,rs])=>rs.map(r=>[round,r.name,r.source,r.x?.mode,r.match||'未核对',r.geometry||'未执行']))
  return rates+'<p class="muted">以各轮全部记录为分母。手动来源由填写人提供，统计仅适用于本题。</p>'+table(['轮次','模型','来源','模式','参数','几何'],lines)
 }
 function render(t){
  const {historical,designs:d,models:m,checks:c}=t
  const flag=historical?'比赛演示　/　2026.12.22 历史记录 · 未重新运行':'当前设计快照　/　'+new Date().toLocaleString('zh-CN')
  let s=style+'<div class="lab"><div class="flag">ELECTRODECRAFT　1.9　·　'+flag+'</div><h1>'+safe(t.title)+'</h1>'
  if(!d.length)return s+'<p>当前参数无效，请返回设计台调整。</p></div>'
  const p=d[0].p,spec=ec.types[p.type]
  const label=k=>spec.labels?.[k]||({w:'指宽',n:'指条总数',l:'交叠长度',b:'汇流条宽'})[k]
  const dim=['w','n','l','b'].filter(k=>!spec.hide?.includes(k)).map(k=>label(k)+' '+p[k]+(k==='n'?'':' μm')).join('　')
  const id=i=>p.type+'-'+String(i+1).padStart(3,'0')
  const W=Math.max(...d.map(r=>r.width))*1.09,H=Math.max(...d.map(r=>r.height))*1.09
  s+='<p>'+d.length+' 组　'+safe(dim)+'　基底 '+p.W/1000+' × '+p.H/1000+' mm</p><div class="grid4">'+d.map((r,i)=>thumb(r,id(i),W,H)).join('')+'</div>'
  s+='<p class="muted">同尺度铜图 · 标注为设定净距。叉指接线面积包含引出线和焊盘，其他接线模板暂不计算面积，仅用于几何比较，不代表电化学活性面积或传感性能。</p>'
  s+='<div class="dual"><div class="card"><h2><span class="serial">01</span>净距与投影面积（mm²）</h2>'+curve(d)+'<p class="muted">最小线宽 '+p.minW+' μm　最小净距 '+p.minG+' μm</p>'
  if(p.contacts)s+='<p>焊盘 '+p.contacts.pw+' × '+p.contacts.ph+' μm　引出线 '+p.contacts.lead+' × '+p.contacts.lw+' μm</p>'
  if(p.board)s+='<p>开窗外扩 '+p.board.expand+' μm　板边预留 '+p.board.edge+' μm</p>'
  s+='</div><div class="card"><h2><span class="serial">02</span>模型参数一致率</h2>'
  if(m?.text)s+='<p class="muted">'+safe(m.text)+'</p>'
  if(historical)s+='<p>两轮提示词不同。豆包从 pcb 改为 board，补齐了开窗要求。</p>'
  else if(m?.records?.length)s+='<p>独立模型任务，未关联到具体 PCB。</p>'
  s+=modelBlock(m,historical)+'</div></div><div class="card block"><h2><span class="serial">03</span>样品尺寸与几何预检</h2>'
  s+=table(['样品','设定净距 μm','主体几何净距 μm','铜图尺寸 mm','投影 mm²','开窗 mm','丝印','几何'],d.map((r,i)=>[id(i),r.p.g,fixed(r.gap,3),fixed(r.width/1000,3)+' × '+fixed(r.height/1000,3),fixed(r.area?.total,5),r.board?fixed(r.board.mw/1000,3)+' × '+fixed(r.board.mh/1000,3):'—',r.board?.text,r.problems.length?'需调整':'通过']))
  d.forEach((r,i)=>{if(r.problems.length)s+='<p class="warn">'+id(i)+'　'+safe(r.problems.join(' / '))+'</p>'})
  s+='</div><div class="card block"><h2><span class="serial">04</span>嘉立创 EDA · 批量回读与 DRC</h2>'
  if(c.length){
   s+='<p>'+c.filter(a=>a.state==='通过').length+' / '+c.length+' 组通过　批次时间 '+safe(t.time)+'</p>'
   s+=table(['样品','顶层直线','焊盘','文件图层','DRC','违规 / 失败规则','格式提示','结果'],c.map(a=>{
    const v=a.data?.drc
    return [a.id,a.lines,a.pads,a.layers,a.drc,v?v.totalCount+' / '+v.failedItems:'—',a.data?.format?.info,a.state]
   }))
   for(const a of c)if(a.note)s+='<p>'+safe(a.id+' · '+a.note)+'</p>'
   if(c.some(a=>a.data?.format?.byCode?.REF_UNVERIFIABLE))s+='<p>格式校验包含 REF_UNVERIFIABLE 引用提示，请复核工程索引。焊盘取整匹配按 0.1 mil 计算。</p>'
  }else s+='<p>'+safe(t.note)+' 未据此判定 DRC 通过。</p>'
  return s+'</div><p class="foot muted">'+(historical?'样品按历史参数重绘，结果取自用户导出的两轮模型记录及四组工程验证记录。':'当前报告不包含单板检查结果。')+'文件图层核对不替代 Gerber 审查及实物测试。</p></div>'
 }
 function page(content){return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ElectrodeCraft 1.9 · 工程验证报告</title><body style="margin:0;background:#eff4f6">'+content+'</body></html>'}
 return {demo,current,render,page}
})()
if(typeof module!=='undefined')module.exports=ECLab
else{
 const openLab=demo=>{
  const content=ECLab.render(demo?ECLab.demo():ECLab.current())
  $('labBody').innerHTML=content
  $('labSave').onclick=()=>download(demo?'EC-Demo-1.9.html':'EC-Report-1.9.html',new Blob([ECLab.page(content)],{type:'text/html;charset=utf-8'}))
  $('labDialog').showModal()
  $('labDialog').scrollTop=0
 }
 $('showDemo').onclick=()=>openLab(true)
 $('showCurrent').onclick=()=>openLab(false)
 $('labClose').onclick=()=>$('labDialog').close()
}
