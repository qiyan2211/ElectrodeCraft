const ECMeasure=(()=>{
 const study=typeof module==='undefined'?ECStudy:require('./study')
 function parse(text){
  const rows=[]
  let row=[],field='',quoted=false,closed=false
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n'
  for(let i=0;i<text.length;i++){
   const c=text[i]
   if(quoted){
    if(c!=='"')field+=c
    else if(text[i+1]==='"'){field+='"';i++}
    else{quoted=false;closed=true}
   }else if(c===','||c==='\n'){
    row.push(field.trim());field='';closed=false
    if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
   }else if(closed)throw Error('引号后出现多余字符')
   else if(c==='"'&&!field)quoted=true
   else if(c==='"')throw Error('CSV 引号格式错误')
   else field+=c
  }
  if(quoted)throw Error('CSV 引号未闭合')
  return rows
 }
 function stats(values){
  const n=values.length
  if(!n)return {n}
  const mean=values.reduce((s,v)=>s+v,0)/n
  const sd=n>1?Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/(n-1)):null
  const cv=mean>0&&sd!=null?100*sd/mean:null
  if([mean,sd,cv].some(x=>x!=null&&!Number.isFinite(x)))throw Error('测量值超出统计范围')
  return {n,mean,sd,cv}
 }
 function analyze(plan,text){
  const [header,...rows]=parse(text),[expected,...template]=parse(study.csv(plan))
  if(JSON.stringify(header)!==JSON.stringify(expected))throw Error('请使用当前实验组导出的 UTF-8 测量表，保留原始表头和列顺序。')
  const key=r=>r[0]+'#'+r[10],lookup=new Map(template.map(r=>[key(r),r])),seen=new Set()
  let metric='',unit='',count=0
  const groups=plan.items.map(a=>({id:a.id,p:a.p,values:[]}))
  for(const [i,r] of rows.entries()){
   const err=m=>{throw Error('数据行 '+(i+1)+' · '+m)}
   if(r.length!==header.length)err('列数不符')
   const target=lookup.get(key(r))
   if(!target)err('样品或测量序号与当前方案不符')
   if(seen.has(key(r)))err('样品和测量序号重复')
   seen.add(key(r))
   for(let k=0;k<10;k++){
    if(r[k]===target[k])continue
    if(k===8&&target[k]&&r[k]&&Math.abs(Number(r[k])-Number(target[k]))<0.000001)continue
    err(header[k]+' 与当前方案不符')
   }
   if(!r[13])continue
   if(!r[11]||!r[12])err('请填写测量指标和单位，无量纲填 1')
   if(metric&&(metric!==r[11]||unit!==r[12]))err('同一份表只比较一种指标和单位')
   metric=r[11];unit=r[12]
   if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(r[13])||!Number.isFinite(Number(r[13])))err('实测值应为有限数字')
   groups.find(g=>g.id===r[0]).values.push(Number(r[13]));count++
  }
  if(!count)throw Error('还没有实测值。请填写测量指标、单位和实测值，空白不计入统计。')
  for(const g of groups)Object.assign(g,stats(g.values))
  const effects=[]
  for(const k of plan.keys){
   const levels=[...new Set(groups.map(g=>g.p[k]))].sort((a,b)=>a-b)
   if(levels.length<2)continue
   const points=levels.map(level=>{
    const set=groups.filter(g=>g.p[k]===level)
    return {level,mean:set.every(g=>g.n)?stats(set.map(g=>g.mean)).mean:null}
   })
   effects.push({name:study.label(groups[0].p.type,k)+(k==='n'?'':' μm'),points})
  }
  return {groups,metric,unit,count,total:template.length,effects}
 }
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const fmt=x=>x==null?'—':String(+x.toPrecision(6))
 const style='.ecm{color:#19394b;font:14px/1.6 system-ui;overflow-wrap:anywhere}.ecm h3{margin:16px 0 5px;color:#086b61}.ecm .chart{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:6px 10px;font-variant-numeric:tabular-nums}.ecm .track{background:#e5efef;position:relative;height:11px;border-radius:3px}.ecm .track span{position:absolute;background:#10877b;height:100%;border-radius:3px}.ecm .track b{position:absolute;border-left:1px solid #526575;height:100%}.ecm table{width:100%;border-collapse:collapse;font-size:13px}.ecm th,.ecm td{padding:6px 4px;border-bottom:1px solid #dbe6e9;text-align:right}.ecm td:first-child,.ecm th:first-child{text-align:left}.ecm .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}.ecm article{padding:12px;background:#f5f9fa;border-radius:10px;break-inside:avoid}.ecm article h3{margin-top:0}.ecm tr{cursor:default}.ecm small{color:#516574}'
 function chart(points){
  const nums=points.map(p=>p.mean).filter(Number.isFinite)
  const lo=Math.min(0,...nums),hi=Math.max(0,...nums),range=hi-lo||1
  const zero=-lo/range*100
  return '<div class="chart">'+points.map(({level,mean})=>{
   const width=Math.abs(mean||0)/range*100
   return '<span>'+esc(level)+'</span><div class="track"><span style="left:'+(mean<0?zero-width:zero)+'%;width:'+width+'%"></span><b style="left:'+zero+'%"></b></div><strong>'+fmt(mean)+'</strong>'
  }).join('')+'</div>'
 }
 function render(a,demo=false){
  const title=esc(a.metric)+'（'+esc(a.unit)+'）'
  const p=a.groups[0].p
  return '<style>'+style+'</style><div class="ecm"><h3>'+(demo?'模拟数据 · 仅供演示':'导入数据')+'　'+title+'</h3><p>'+p.type+' · '+(p.board?'制板':p.contacts?'接线':'仅电极')+'　有效读数 '+a.count+' / '+a.total+'　缺测 '+(a.total-a.count)+'</p>'+
  chart(a.groups.map(g=>({level:g.id,mean:g.mean})))+
  '<h3>各样品重复测量统计</h3><div style="overflow:auto"><table><thead><tr><th>样品</th><th>宽 / 距 μm</th><th>'+(study.qty[p.type]||'数量')+'</th><th>次数</th><th>均值</th><th>SD</th><th>CV %</th></tr></thead><tbody>'+
  a.groups.map(g=>'<tr><td>'+esc(g.id)+'</td><td>'+g.p.w+' / '+g.p.g+'</td><td>'+(study.qty[p.type]?g.p.n:'—')+'</td><td>'+g.n+'</td><td>'+fmt(g.mean)+'</td><td>'+fmt(g.sd)+'</td><td>'+fmt(g.cv)+'</td></tr>').join('')+
  '</tbody></table></div><p><small>空白不计，零值保留。少于两次不计算样本标准差 SD，均值非正时不显示 CV。CV 仅适合有真实零点的比率尺度。</small></p><div class="grid">'+
  a.effects.map(e=>'<article><h3>'+e.name+' · 分水平均值</h3>'+chart(e.points)+'</article>').join('')+
  '</div><p><small>各水平按样品均值等权汇总，有整组缺测时该水平显示 —。重复读数来自同一样品，不能当作独立器件。图表仅描述本批数据，不推断显著性或因果关系。</small></p></div>'
 }
 function demoCSV(plan){
  return study.csv(plan).split('\r\n').map((line,i)=>i?line.replace(/"","","",""$/,()=>'"模拟电阻","Ω","'+(100+Math.floor((i-1)/plan.reps)*7+((i-1)%plan.reps)*2)+'","演示"'):line).join('\r\n')
 }
 function page(html){return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ElectrodeCraft · 测量报告</title><body style="margin:4% auto;padding:0 4%;max-width:940px;font-family:system-ui;color:#17384d"><strong>ElectrodeCraft　/　测量报告　v1.9</strong>'+html+'</body></html>'}
 return {analyze,render,page,demoCSV,parse,stats}
})()
if(typeof module!=='undefined')module.exports=ECMeasure
