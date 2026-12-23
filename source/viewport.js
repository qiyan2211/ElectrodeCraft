// Screen-space annotations stay legible at every zoom. Exports use the original SVG.
function viewport(el){
 let row,shapes,scale=1,zoom=1,x=0,y=0,pan=null,detail=false
 function draw(){
  if(!row)return
  const W=el.clientWidth||700,H=el.clientHeight||400
  const {width,height,p,lines}=row
  const base=$('base').checked
  const fit=Math.min((Math.max(W,180)-104)/Math.max(width,base?p.W:0),(H-88)/Math.max(height,base?p.H:0))
  scale=fit*zoom
  let marks=''
  function dim(a,b,c,label,vert=false,red=false){
   const mid=(a+b)/2,color=red?'#ff966a':'#d6e9f5'
   const L=label.length*7.5+16
   marks+='<g transform="'+(vert?'translate('+c+',0) rotate(90)':'translate(0,'+c+')')+'">'+
    '<path d="M'+a+' -6v12m0 -6H'+b+'m0 -6v12" stroke="'+color+'" fill="none"/>'+
    '<rect x="'+(mid-L/2)+'" y="-24" width="'+L+'" height="19" rx="4" fill="#19394e"/>'+
    '<text x="'+mid+'" y="-10" text-anchor="middle" fill="'+color+'" font-size="12" font-family="monospace">'+label+'</text></g>'
  }
  const cx=W/2-x*scale,cy=H/2-y*scale
  if($('marks').checked){
   if(!detail){
    dim(cx-width*scale/2,cx+width*scale/2,cy-height*scale/2-12,mm(width)+' mm')
    dim(cy-height*scale/2,cy+height*scale/2,cx+width*scale/2+12,mm(height)+' mm',true)
   }else{
    const ide=row.focus?.vertical??(p.type==='IDE')
    const a=row.focus?(ide?cy+row.focus.y*scale:cx+row.focus.x*scale)-(p.w+p.g)*scale/2:(ide?cy+lines[2].y*scale:cx+lines[0].x*scale)
    const b=a+p.w*scale/2,c=b+p.g*scale
    const pos=row.focus?(ide?cx+row.focus.x*scale:cy+row.focus.y*scale):(ide?W/2:H/2)
    const offset=row.focus?0:40
    dim(b,c,pos+offset,p.g+' μm',ide,p.g<p.minG)
    dim(a-p.w*scale/2,b,pos-offset,p.w+' μm',ide,p.w<p.minW)
   }
  }
  el.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'"><g transform="translate('+cx+' '+cy+') scale('+scale+')">'+shapes+'</g>'+marks+'</svg>'
  $('ratio').textContent=Math.round(zoom*100)+'%'
  $('focusGap').textContent=detail?'返回全图':'查看间距'
 }
 function reset(){zoom=1;x=y=0;detail=false;draw()}
 function change(f,dx=0,dy=0){
  if(!row)return
  const next=Math.max(.5,Math.min(Math.max(zoom,20000000),zoom*f))
  x+=dx*(1-zoom/next)/scale;y+=dy*(1-zoom/next)/scale
  zoom=next;draw()
 }
 $('focusGap').onclick=()=>{
  if(!row||detail)return reset()
  reset()
  const {p,lines}=row,ide=row.focus?.vertical??(p.type==='IDE')
  detail=true
  if(row.focus){x=row.focus.x;y=row.focus.y}
  else if(ide)y=(lines[2].y+lines[3].y)/2
  else x=(lines[0].x+lines[1].x)/2
  zoom=Math.max(1,(ide?(el.clientHeight||400):(el.clientWidth||700))*.65/((2*p.w+p.g)*scale))
  draw()
 }
 $('fit').onclick=reset
 $('plus').onclick=()=>change(1.4)
 $('minus').onclick=()=>change(1/1.4)
 $('marks').onchange=draw
 el.onwheel=e=>{
  if(!row)return
  e.preventDefault()
  const r=el.getBoundingClientRect()
  change(e.deltaY<0?1.18:1/1.18,e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
 }
 el.onpointerdown=e=>{
  if(!row||e.button!==0)return
  el.setPointerCapture(e.pointerId)
  pan=[e.clientX,e.clientY,x,y]
 }
 el.onpointermove=e=>{
  if(!pan)return
  x=pan[2]-(e.clientX-pan[0])/scale;y=pan[3]-(e.clientY-pan[1])/scale
  draw()
 }
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>{pan=null}
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(draw).observe(el)
 return (r,s)=>{row=r;shapes=s;pan=null;reset();if(!row){el.innerHTML='';$('ratio').textContent='—';$('focusGap').textContent='查看间距'}}
}
