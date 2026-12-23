const $=id=>document.getElementById(id)
const showView=viewport($('view'))
const fmt=n=>n==null?'—':Number(n.toPrecision(6)).toString()
const labels={w:'指宽',g:'净间距',n:'叉指总数（根）',l:'交叠长度',b:'汇流条宽',W:'基底宽',H:'基底高',minW:'最小线宽',minG:'最小间距',start:'起点',end:'终点',step:'步长'}
for(const [group,keys] of Object.entries({dims:'w g n l b W H',limits:'minW minG',sweep:'start end step'})){
 $(group).innerHTML=keys.split(' ').map(k=>'<label><span>'+labels[k]+'</span><input type="number" min="1" id="'+k+'"></label>').join('')
}
const contactDefaults={pw:2000,ph:2000,lead:2000,lw:400,offset:0}
const defaults={...EC.defaults,many:false,start:100,end:500,step:50}
let rows=[],active=0,settings,svgText=''
const colors={S:'#ffc779',A:'#ffb476',B:'#5ad8c8',WE:'#ffb476',RE:'#5ad8c8',CE:'#aeaeff'}
function color(net){
 return colors[net]||'hsl('+((Number(net.slice(2))*137+28)%360)+',80%,69%)'
}
const icons={
 IDE:['M9 5V35M9 6H44M9 14H44M9 22H44M9 30H44','M51 5V35M51 10H16M51 18H16M51 26H16M51 34H16'],
 TRI:['M21 5V35 M30 5V35','M40 5V35 M43 5V35'],
 CTR:['M38 20a8 8 0 1 1-16 0a8 8 0 1 1 16 0','M22 6a16 16 0 0 0 0 28M38 6a16 16 0 0 1 0 28'],
 SER:['M9 5H51V11H9V17H51V23H9V29H51V35H9'],
 RING:['M34 16a6 6 0 1 0 0 8M39 11a13 13 0 1 0 0 18M17 20H24','M23 13a9.5 9.5 0 1 1 0 14M18 8a17 17 0 1 1 0 24M40 20H47'],
 ARRAY:['M13 6V34M19 6V34M25 6V34M31 6V34','M38 6V34M45 6V34M48 6V34']
}
$('gallery').innerHTML=Object.entries(icons).map(([k,paths])=>'<button title="'+EC.types[k].name+'" data-key="'+k+'"><svg viewBox="0 0 60 40" aria-hidden="true">'+paths.map(d=>'<path d="'+d+'"/>').join('')+'</svg>'+({IDE:'叉指',TRI:'平面三极',CTR:'圆形三极',SER:'蛇形',RING:'环形叉指',ARRAY:'多通道'}[k])+'</button>').join('')
for(const btn of $('gallery').children)btn.onclick=()=>{
 if($('type').value===btn.dataset.key)return
 $('type').value=btn.dataset.key
 $('type').oninput()
 render()
}
const book=Object.create(null)
const emptyNames=()=>({title:'',nets:{}})
function currentNames(){return book[$('type').value]??=emptyNames()}
function designName(){return currentNames().title||EC.types[$('type').value].name}
function netLabel(k){
 const label=currentNames().nets[k]
 return label?label+' ('+k+')':k
}
function escapeText(s){
 return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function csvField(s){
 if(/^[=+@\-\t\r]/.test(s))s="'"+s
 return '"'+s.replaceAll('"','""')+'"'
}
function namingPanel(){
 const d=$('designName')
 d.value=designName()
 d.placeholder=EC.types[$('type').value].name
 const nets=[...new Set(rows[0]?.lines.map(t=>t.net)||[])]
 $('aliases').innerHTML=nets.map(k=>'<label>'+k+'<input type="text" maxlength="24" autocomplete="off" data-net="'+k+'" placeholder="'+k+'" value="'+escapeText(currentNames().nets[k]||k)+'"></label>').join('')
}
$('naming').oninput=e=>{
 e.stopPropagation()
 const target=e.target,k=target.dataset.net,v=target.value.trim()
 if(k){
  if(v&&v!==k)currentNames().nets[k]=v
  else delete currentNames().nets[k]
 }else if(target===$('designName')){
  currentNames().title=v===EC.types[$('type').value].name?'':v
 }
 if(rows.length)preview(active,true)
}
$('naming').onfocusout=e=>{
 if(e.target.placeholder)e.target.value=e.target.value.trim()||e.target.placeholder
}
$('restoreNames').onclick=()=>{
 book[$('type').value]=emptyNames()
 namingPanel()
 if(rows.length)preview(active,true)
}

const mm=x=>Number((x/1000).toFixed(5))
const code=i=>settings.type+'-'+String(i+1).padStart(3,'0')
function preview(i,keepView=false){
 active=i
 globalThis.refreshPhysics?.()
 globalThis.updateLink?.()
 const {lines,width,height,gap,p,problems}=rows[i]
 const fab=rows[i].board,show=!!fab||$('base').checked
 const size=Math.max(width,height,show?p.W:0,show?p.H:0),pad=size*.08
 const W=(show?Math.max(width,p.W):width)+2*pad,H=(show?Math.max(height,p.H):height)+2*pad
 const segments=lines.map(t=>`<line x1="${t.x}" y1="${t.y}" x2="${t.X}" y2="${t.Y}" stroke="${color(t.net)}" stroke-width="${t.d}" stroke-linecap="round"/>`).join('')
 const terminals=(rows[i].pads||[]).map(t=>'<rect x="'+(t.x-t.w/2)+'" y="'+(t.y-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" fill="'+color(t.net)+'"/>').join('')
 const box=fab?EC.boardSvg(fab):show?`<rect x="${-p.W/2}" y="${-p.H/2}" width="${p.W}" height="${p.H}" fill="none" stroke="#859aaa" stroke-dasharray="${size/60}" stroke-width="${size/350}"/>`:''
 svgText=`<svg xmlns="http://www.w3.org/2000/svg" width="${W/1000}mm" height="${H/1000}mm" viewBox="${-W/2} ${-H/2} ${W} ${H}"><title>${escapeText(designName()+' · '+code(i))}</title><desc>${escapeText([...new Set(lines.map(t=>t.net))].map(netLabel).join(' / '))}</desc>${box}${segments}${terminals}</svg>`
 if(!keepView)showView(fab?{...rows[i],width:p.W,height:p.H}:rows[i],box+segments+terminals)
 const area=rows[i].area
 const stats=area?[['总投影面积 · mm²',area.total],...Object.entries(area.nets).map(([k,v])=>[escapeText(netLabel(k))+' · mm²',v]),['基底覆盖率 · %',area.coverage]]:[]
 if(p.contacts)stats.push(['顶层焊盘 · 个',rows[i].pads.length])
 if(fab)stats.push(['板框 · mm',mm(fab.W)+' × '+mm(fab.H)],['开窗 · mm',mm(fab.mw)+' × '+mm(fab.mh)],['铜到板边 · mm',mm(fab.copper)],['顶层丝印',fab.text])
 if(rows[i].trace)stats.push(['走线长度 · mm',mm(rows[i].trace)])
 $('stats').innerHTML=stats.length?stats.map(([k,v])=>'<div><small>'+k+'</small><b>'+(typeof v==='string'?escapeText(v):fmt(v))+'</b></div>').join(''):'请先调整汇流条宽和交叠长度，再计算投影面积。'
 $('legend').innerHTML=[...new Set(lines.map(t=>t.net))].map(n=>'<span style="color:'+color(n)+'">● '+escapeText(netLabel(n))+'</span>').join('　　 ')
 $('measure').textContent=mm(width)+' × '+mm(height)+' mm　 /　 电极主体净距 '+gap+' μm'
 if(fab)$('measure').textContent='紫线 · 板框　绿虚线 · 顶层阻焊开窗　铜图形 '+$('measure').textContent
 $('title').textContent=code(i)+' · '+designName()
 $('status').className='tag'+(problems.length?' bad':'')
 $('status').textContent=problems.length?'需调整':'几何检查通过'
 $('msg').className='msg'+(problems.length?' bad':'')
 $('msg').textContent=problems.join(' · ')||(fab?'板框、铜间距、开窗和丝印预留通过几何预检。实际层图形和 DRC 需在嘉立创复核。':'线宽、净间距和基底范围均符合设置。')
 Array.from($('rows').children).forEach((tr,j)=>tr.className=j===i?'chosen':'')
}
function read(){
 const p={type:$('type').value,many:$('many').checked}
 for(const k in labels)p[k]=Number($(k).value)
 if(['pcb','board'].includes($('contactMode').value))p.contacts=Object.fromEntries(Object.keys(contactDefaults).map(k=>[k,Number($(k).value)]))
 if(p.contacts&&$('contactMode').value==='board')p.board={edge:$('edge').value===''?NaN:Number($('edge').value),expand:$('expand').value===''?NaN:Number($('expand').value),mark:$('mark').value.trim()}
 if(p.many)p.g=defaults.g
 for(const k of EC.types[p.type].hide||[])p[k]=defaults[k]
 return p
}
function calculate(p){
 if(typeof p.many!=='boolean')throw Error('批量配置无效')
 if(typeof p.type!=='string'||!Object.hasOwn(EC.types,p.type))throw Error('无效模板')
 const clean=Object.fromEntries(Object.keys(defaults).map(k=>[k,p[k]]))
 if(p.board!=null)clean.board=p.board
 if(p.contacts!=null)clean.contacts=p.contacts
 if(![clean.start,clean.end,clean.step].every(Number.isSafeInteger))throw Error('批量参数无效')
 return clean.many?EC.batch(clean,clean.start,clean.end,clean.step):[EC.design(clean)]
}
function render(){
 const p=read(),spec=EC.types[p.type]
 for(const btn of $('gallery').children)btn.setAttribute('aria-pressed',String(btn.dataset.key===p.type))
 $('contactBox').hidden=false
 $('offset').parentElement.hidden=p.type!=='IDE'
 $('routeHelp').textContent=p.type==='IDE'?'正偏移使左 A 上移、右 B 下移。长度从汇流条外缘量到焊盘近边。':'引出长度为电极外接框到焊盘近边的轴向距离。开窗覆盖原电极外接框及部分引线。接线后不统计投影面积。'
 $('contactFields').hidden=!p.contacts
 $('boardFields').hidden=!p.board
 $('base').disabled=!!p.board
 $('note').textContent=spec.note
 for(const k of ['n','b'])$(k).parentElement.hidden=(spec.hide||[]).includes(k)
 $('g').parentElement.hidden=p.many
 $('sweep').hidden=!p.many
 for(const k of ['w','l','n','b'])$(k).previousElementSibling.textContent=spec.labels?.[k]||labels[k]
 $('warn').textContent=''
 $('focusGap').disabled=false
 try{rows=calculate(p);settings=p}
 catch(err){$('focusGap').disabled=true;rows=[];$('warn').textContent=err.message}
 namingPanel()
 const failed=rows.filter(r=>r.problems.length).length
 $('export').disabled=!rows.length||failed>0
 for(const k of ['save','csv','svg','report'])$(k).disabled=!rows.length
 $('count').textContent=rows.length+' 组样品'+(failed?' · '+failed+' 组需调整后导出工程':'')
 $('rows').innerHTML=rows.map((r,i)=>`<tr><td>${code(i)}</td><td>${r.gap}</td><td>${mm(r.width)} × ${mm(r.height)}</td><td>${fmt(r.area?.total)}</td><td><span class="tag ${r.problems.length?'bad':''}">${r.problems.length?'需调整':'通过'}</span></td></tr>`).join('')
 Array.from($('rows').children).forEach((tr,i)=>tr.onclick=()=>preview(i))
 if(rows.length)preview(Math.min(active,rows.length-1))
 else {globalThis.refreshPhysics?.();globalThis.updateLink?.();showView(null); for(const k of ['title','status','msg','legend','stats','measure'])$(k).textContent=''}
}
function apply(p,names){
 calculate(p)
 for(const k in EC.boardDefaults)$(k).value=p.board?.[k]??(k==='mark'?p.type:EC.boardDefaults[k])
 $('contactMode').value=p.board?'board':p.contacts?'pcb':'print'
 for(const k in contactDefaults)$(k).value=p.contacts?.[k]??EC.terminals(p.type)[k]
 if(names)book[p.type]=names
 for(const k in defaults)if(k==='many')$(k).checked=p[k];else $(k).value=p[k]
 active=0;render()
}
function download(name,body){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(body instanceof Blob?body:new Blob([body],{type:'text/plain;charset=utf-8'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function preset(many){
 const type=$('type').value
 apply({...defaults,type,n:EC.types[type].n||defaults.n,many})
}
$('reset').onclick=()=>preset(false)
$('demo').onclick=()=>preset(true)
$('type').oninput=()=>{active=0;
 const kind=$('type').value
 for(const [k,v] of Object.entries(EC.terminals(kind)))$(k).value=v
 $('mark').value=kind
 $('n').value=EC.types[$('type').value].n||defaults.n}
$('save').onclick=()=>download('EC-'+ecSafe(designName())+'.json',JSON.stringify({version:1,settings,names:currentNames()},null,2))
$('load').onclick=()=>$('file').click()
$('file').onchange=async()=>{
 try{
  const f=$('file').files[0];if(!f)return
  if(f.size>50000)throw Error()
  const data=JSON.parse(await f.text())
  if(data.version!==1)throw Error()
  apply(data.settings,unpackNames(data.names))
 }catch{$('warn').textContent='参数文件无效，保留原设计。'}
 $('file').value=''
}
$('report').onclick=()=>{
 const result=ECReport.summarize(rows,currentNames(),EC.types[settings.type].name)
 download('EC-'+ecSafe(designName())+'-检查报告.html',new Blob([ECReport.html(result,rows)],{type:'text/html;charset=utf-8'}))
}
$('csv').onclick=()=>download('EC-'+ecSafe(designName())+'.csv','\uFEFF编号,间距μm,线宽μm,长度参数μm,汇流条或CE宽μm,指条或层或通道数,外宽μm,外高μm,基底宽μm,基底高μm,最小线宽μm,最小间距μm,总投影面积mm²,A_mm²,B_mm²,WE_mm²,RE_mm²,CE_mm²,基底覆盖率%,模板,设定间距μm,蛇形走线长度μm,通道面积mm²,电极名称,电极与通道,焊盘数,焊盘宽μm,焊盘高μm,引出长度μm,引出宽μm,纵向偏移μm,开窗宽μm,开窗高μm,铜到板边μm,丝印,检查结果\r\n'+rows.map(({p,width,height,problems,area,trace},i)=>[code(i),p.g,p.w,p.l,EC.types[p.type].hide?.includes('b')?'':p.b,EC.types[p.type].hide?.includes('n')?'':p.n,width,height,p.W,p.H,p.minW,p.minG,area?.total,...['A','B','WE','RE','CE'].map(k=>area?.nets[k]),area?.coverage,p.type,p.g,trace||'',Object.entries(area?.nets||{}).filter(([k])=>/^WE[0-9]+$|^S$/.test(k)).map(([k,v])=>k+'='+v).join(' | '),csvField(designName()),csvField([...new Set(rows[i].lines.map(t=>t.net))].map(netLabel).join(' / ')),rows[i].pads?.length||0,...Object.keys(contactDefaults).map(k=>p.contacts?.[k]),rows[i].board?.mw,rows[i].board?.mh,rows[i].board?.copper,csvField(rows[i].board?.text||''),problems.join(' / ')||'通过'].join(',')).join('\r\n'))
$('svg').onclick=()=>download(ecSafe(designName())+'-'+code(active)+'.svg',svgText)
$('export').onclick=()=>{const {files,name}=project(rows,currentNames());download(name+'.zip',archive(files))}
document.querySelector('aside').oninput=render
$('base').onchange=render
apply(defaults)


