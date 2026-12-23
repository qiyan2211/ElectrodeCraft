const ECPhysics=(()=>{
 const pi=Math.PI
 function K(k){
  let a=1,b=Math.sqrt(1-k*k)
  for(let j=0;j<20&&a-b>1e-15;j++)[a,b]=[(a+b)/2,Math.sqrt(a*b)]
  return pi/(2*a)
 }
 function model(p,rho,t,er,v){
  if(![rho,t,er,v].every(z=>Number.isFinite(z)&&z>0&&z<=1e9&&z>=1e-12)||er<1)throw Error('请输入正数（10⁻¹² 至 10⁹），相对介电常数至少为 1。')
  const {w,g,l,n,type,b}=p,P=w+g
  const [path,length]=({
   IDE:['单指 · 汇流条内侧至指端',l+g],SER:['蛇形 · 全部中心线',n*l+(n-1)*P],
   TRI:['工作电极 · 直线段',l],ARRAY:['单个工作通道 · 直线段',l],
   CTR:['参比电极 · 120° 圆弧',2*pi*(l/2+P)/3],RING:['最内侧 · 270° 圆弧',pi*l*.75]
  })[type]
  const sheet=rho*1e4/t,R=sheet*length/w
  const out={path,length,sheet,R}
  if(type!=='IDE')return out
  const eta=w/P,k=Math.sin(pi*eta/2)
  const unit=8.8541878128e-6*l*(1+er)
  const part=x=>unit*K(x)/K(Math.sqrt(1-x*x))
  const I=part(k),E=part(2*Math.sqrt(eta)/(1+eta))
  return {...out,P,k,v,C:n>=4?(n-3)*I/2+2*I*E/(I+E):null,scale:pi*v/(2*P*K(Math.cos(pi*eta/2)))}
 }
 // Periodic strip solution. x,z in pitches. Real part gives horizontal field.
 function field(m,x,z){
  const u=Math.sin(pi*x)*Math.cosh(pi*z),q=Math.cos(pi*x)*Math.sinh(pi*z)
  const a=u*u-q*q-m.k*m.k,d=Math.hypot(a,2*u*q)
  const mag=m.scale/Math.sqrt(d)
  return [mag*Math.sqrt(Math.max(0,(1+a/d)/2)),mag]
 }
 const fmt=x=>x==null?'—':String(+x.toPrecision(5))
 function draw(canvas,m,potential){
  const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height,img=ctx.createImageData(W,H)
  const colors=[[15,30,55],[32,82,133],[25,169,166],[197,224,140],[255,169,71]]
  const ref=field(m,.5,0)[1]
  for(let y=0;y<H;y++){
   let value=m.v/2
   for(let x=W/2;x<W;x++){
    const [ex,mag]=field(m,(x+.5)/W,(H-y-.5)/W)
    const dv=ex*m.P/W
    for(let j=0;j<2;j++){
     const r=potential?(j?1-(value-dv/2)/m.v:(value-dv/2)/m.v):mag/(2*ref)
     const t=4*Math.max(0,Math.min(1,r)),a=Math.min(3,Math.floor(t)),i=4*(y*W+(j?W-1-x:x))
     for(let c=0;c<3;c++)img.data[i+c]=colors[a][c]+(t-a)*(colors[a+1][c]-colors[a][c])
     img.data[i+3]=255
    }
    value-=dv
   }
  }
  ctx.putImageData(img,0,0)
 }
 return {K,model,field,draw,fmt}
})()
if(typeof module!=='undefined')module.exports=ECPhysics
else if(document.querySelectorAll){
 const {model,field,draw,fmt}=ECPhysics
 const box=$('physics')
 function refresh(){
  if(!box.open)return
  const r=rows[active],p=r?.p
  $('phBody').hidden=true
  $('phNote').textContent=''
  $('phExport').disabled=true
  try{
   if(!r||r.problems.length)throw Error('请先修正当前样品的几何参数。')
   const ide=p.type==='IDE'
   $('phIDE').hidden=$('phVbox').hidden=$('phErbox').hidden=!ide
   const args=['phRho','phT','phEr','phV'].map(k=>Number($(k).value))
   if(!ide){args[2]=1;args[3]=1}
   const calc=p=>model(p,...args),m=calc(p)
   $('phBody').hidden=false
   $('phPath').textContent=code(active)+'　'+m.path+'　'+fmt(m.length/1000)+' mm'
   const center=m=>field(m,.5,0)[1]*1000
   const cards=[['方阻 · Ω/□',m.sheet],['路径电阻 · Ω',m.R]]
   if(ide)cards.push(['叉指电容 · pF',m.C],['间隙中心场强 · V/mm',center(m)])
   $('phMetrics').innerHTML=cards.map(([k,v])=>'<div>'+k+'<b>'+fmt(v)+'</b></div>').join('')
   if(ide){
    const pot=$('phMap').value==='V'
    draw($('phCanvas'),m,pot)
    $('phCap').textContent='A　'+fmt(m.v)+' V　｜　净距 '+p.g+' μm　｜　B　0 V'
    $('phScale').textContent=pot?fmt(m.v)+' V':'≥ '+fmt(center(m)*2)+' V/mm'
    $('phAxis').textContent='横向 '+m.P+' μm · 高度 '+fmt(m.P*.375)+' μm'
    $('phBars').style.width=(50*p.w/m.P)+'%'
    $('phBars2').style.width=$('phBars').style.width
    $('phNote').textContent=[p.n<4?'少于 4 根指条，不估算电容。':'',p.l/m.P<5?'交叠段较短，端部效应可能较大。':'',args[1]>.1*Math.min(p.g,p.w)?'膜厚不可忽略，薄导体近似可能偏差较大。':''].join('')
   }
   const head=['样品','线宽 μm','净距 μm','路径电阻 Ω',...(ide?['电容 pF','中心场强 V/mm']:[])]
   const data=rows.map((row,i)=>{
    const a=row.p,d=row.problems.length?null:calc(a)
    return [code(i),a.w,a.g,d?fmt(d.R):'几何未通过',...(ide?[fmt(d?.C),d?fmt(center(d)):'—']:[])]
   })
   $('phTable').innerHTML=rows.length<2?'':'<table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+data.map((arr,i)=>'<tr class="'+(i===active?'chosen':'')+'">'+arr.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
   $('phExport').disabled=false
   $('phExport').onclick=()=>{
    const lines=[head.concat(['路径','长度 μm','电阻率 Ω·cm','厚度 μm','基底 εr','电压 V','数量参数','交叠或线长参数 μm','说明']),...data.map((a,i)=>a.concat([m.path,fmt(calc(rows[i].p).length),...args.slice(0,2),ide?args[2]:'',ide?args[3]:'',rows[i].p.n,rows[i].p.l,'理论估算 · 不含引线和焊盘']))]
    download('EC-Physics.csv',new Blob(['\uFEFF'+lines.map(a=>a.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
   }
  }catch(e){$('phBody').hidden=true;$('phNote').textContent=e.message}
 }
 box.ontoggle=box.oninput=globalThis.refreshPhysics=refresh
}
