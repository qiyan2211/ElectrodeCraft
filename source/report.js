// Browser and CLI share the same diagnostics and standalone print report.
const ECReport=(()=>{
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const num=x=>x==null?'—':String(Number(x.toFixed(6)))
 function explain(row){
  const {p,lines,gap,width,height,problems}=row
  const advice=[]
  const push=(code,text)=>advice.push({code,text})
  if(gap<=0)push('CONTACT','检查交叉点和电极接触，重新设置间距。')
  if(gap<p.minG)push('GAP','将净间距从 '+p.g+' 提至至少 '+(p.g+Math.ceil(p.minG-gap))+' μm，再检查外形。')
  if(lines.some(t=>t.d<p.minW))push('WIDTH','将过细的走线或汇流条加宽至至少 '+p.minW+' μm。')
  if(p.type==='IDE'&&p.b<p.w)push('BUS','汇流条宽至少设为 '+Math.max(p.w,p.minW)+' μm。')
  if(p.type==='IDE'&&p.l<p.w)push('LENGTH','交叠长度至少设为 '+Math.max(p.w,p.minW)+' μm。')
  if(width>p.W+1e-7||height>p.H+1e-7)push('BOUNDS','按当前图形，基底至少需 '+Math.ceil(width-1e-7)+' × '+Math.ceil(height-1e-7)+' μm。基底固定时请缩小图形。')
  return problems.length?advice:[]
 }
 function summarize(rows,names,template){
  const first=rows[0],p=first.p
  const samples=rows.map((r,i)=>({
   id:p.type+'-'+String(i+1).padStart(3,'0'),ok:!r.problems.length,
   board:r.board||null,contacts:r.p.contacts||null,targetUm:r.p.g,gapUm:r.gap,widthUm:r.width,heightUm:r.height,
   areaMm2:r.area?.total??null,byNetMm2:r.area?.nets??null,coveragePercent:r.area?.coverage??null,
   problems:r.problems,advice:explain(r)
  }))
  const failed=samples.filter(s=>!s.ok).length
  const nets=Object.fromEntries([...new Set(first.lines.map(t=>t.net))].map(k=>[k,names.nets[k]||k]))
  return {version:1,title:names.title||template,type:p.type,template,nets,minGapUm:p.minG,minWidthUm:p.minW,
   count:rows.length,failed,ok:failed===0,samples}
 }
 function csv(report){
  const cell=v=>{const s=String(v??'');return '"'+(/^[=+@\-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
  return '\uFEFF'+[['样品','名称','设定间距 μm','最小净距 μm','宽 μm','高 μm','投影 mm²','覆盖率 %','结果','原因','建议','开窗宽 μm','开窗高 μm','铜到板边 μm','丝印'],
   ...report.samples.map(s=>[s.id,report.title,s.targetUm,s.gapUm,s.widthUm,s.heightUm,s.areaMm2,s.coveragePercent,s.ok?'通过':'需调整',s.problems.join(' / '),s.advice.map(a=>a.text).join(' / '),s.board?.mw,s.board?.mh,s.board?.copper,s.board?.text])]
   .map(row=>row.map(cell).join(',')).join('\r\n')
 }
 function html(report,rows){
  const r=report
  const idx=Math.max(0,r.samples.findIndex(s=>!s.ok)),sample=rows[idx]
  const col=['#ffba7b','#62dbc2','#bbaaff','#7dc5ff','#fa98bc']
  const keys=Object.keys(r.nets)
  const {lines,p,board}=sample
  const w=board?board.W+500:sample.width,h=board?board.H+500:sample.height
  const terminals=(sample.pads||[]).map(t=>'<rect x="'+(t.x-t.w/2)+'" y="'+(t.y-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" fill="'+col[keys.indexOf(t.net)%col.length]+'"/>').join('')
  const drawing=(board?(typeof EC!=='undefined'?EC:require('./geometry')).boardSvg(board):'')+terminals+lines.map(t=>'<line x1="'+t.x+'" y1="'+t.y+'" x2="'+t.X+'" y2="'+t.Y+'" stroke="'+col[keys.indexOf(t.net)%col.length]+'" stroke-width="'+t.d+'"/>').join('')
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.title)} · 几何检查报告</title>
<style>*{box-sizing:border-box}body{margin:0 auto;max-width:1060px;padding:30px;color:#1d3645;font:15px/1.6 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}header{color:#067363;font-weight:bold;border-bottom:2px solid;padding-bottom:10px}h1{margin:18px 0 6px;font-size:26px}article{display:flex;gap:25px;align-items:center;margin:20px 0;flex-wrap:wrap}figure{margin:0;width:min(340px,100%);background:#132e40;padding:14px;border-radius:12px;color:white;text-align:center}article div{flex:1;min-width:220px}svg{width:100%;height:178px}strong{color:#007663}.bad{color:#a2430e}section{overflow:auto}table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:10px;border-bottom:1px solid #dde6ec;text-align:left}th{background:#edf4f6}td:first-child{white-space:nowrap}footer,small{color:#546e80}footer{margin-top:20px}tr{break-inside:avoid}@media print{body{padding:0}figure{print-color-adjust:exact}section{overflow:visible}}</style>
<header>ElectrodeCraft　/　几何检查报告　·　v0.8</header>
<h1>${esc(r.title)}</h1>${esc(r.template)} · 共 ${r.count} 组　<strong class="${r.ok?'':'bad'}">${r.ok?'全部通过':r.failed+' 组需调整，整批暂停工程导出'}</strong>
<article><figure><svg viewBox="${-w/2} ${-h/2} ${w} ${h}" stroke-linecap="round">${drawing}</svg><figcaption>${r.samples[idx].id} · ${sample.gap} μm</figcaption></figure>
<div><b>检查条件</b>${board?'<p>开窗 '+board.mw+' × '+board.mh+' μm · 铜到板边 '+board.copper+' μm · 丝印 '+esc(board.text)+'</p>':''}<p>最小线宽 ${r.minWidthUm} μm　最小净距 ${r.minGapUm} μm<br>基底 ${p.W} × ${p.H} μm　线宽 ${p.w} μm</p>
${p.contacts?'<p>焊盘 '+p.contacts.pw+' × '+p.contacts.ph+' μm，非叉指接线样品不统计面积</p>':''}<b>电极编号</b><p>${keys.map(k=>esc(k===r.nets[k]?k:k+' · '+r.nets[k])).join('　')}</p>
<small>左图展示${r.ok?'第一组':'首个需调整的样品'}。请在修改参数后重新检查全部样品。</small></div></article>
<section><table><thead><tr><th>样品</th><th>净距 μm</th><th>外形 mm</th><th>面积 mm²</th><th>检查结果与建议</th></tr></thead><tbody>
${r.samples.map(s=>`<tr><td>${s.id}</td><td>${s.gapUm}</td><td>${num(s.widthUm/1000)} × ${num(s.heightUm/1000)}</td><td>${num(s.areaMm2)}</td><td>${s.ok?'<strong>通过</strong>':'<strong class="bad">'+esc(s.problems.join(' / '))+'</strong><br>'+s.advice.map(a=>esc(a.text)).join('<br>')}</td></tr>`).join('')}
</tbody></table></section><footer>按用户给定阈值检查顶层图元。面积为几何投影。制板预检按设计尺寸估算，丝印按预留区域检查。未核验材料、电学性能、完整 DRC 或制造条件。</footer></html>`
 }
 return {summarize,csv,html}
})()
if(typeof module!=='undefined')module.exports=ECReport
