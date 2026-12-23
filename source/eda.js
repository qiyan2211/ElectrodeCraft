// EPRJ3 is a directory. Package index and PCB documents as a stored ZIP.
function archive(files){
  const parts=[],central=[], enc=new TextEncoder()
  let offset=0
  const u16=x=>[x&255,x>>>8&255],u32=x=>[...u16(x),...u16(x>>>16)]
  for(const [path,text] of Object.entries(files)){
    const name=enc.encode(path), data=enc.encode(text)
    let crc=-1
    for(const byte of data){
      crc^=byte
      for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    const shared=[20,0,0,8,0,0,0,0,33,0,...u32(~crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0]
    const header=Uint8Array.from([80,75,3,4,...shared,...name])
    parts.push(header,data)
    central.push(Uint8Array.from([80,75,1,2,20,0,...shared,...Array(10).fill(0),...u32(offset),...name]))
    offset+=header.length+data.length
  }
  const n=u16(central.length)
  return new Blob([...parts,...central,Uint8Array.from([80,75,5,6,0,0,0,0,...n,...n,...u32(central.reduce((s,x)=>s+x.length,0)),...u32(offset),0,0])],{type:'application/zip'})
}
function ecSafe(s){
 return s.normalize('NFC').replace(/[^\p{L}\p{N}_+-]+/gu,'_').slice(0,32)
}
function project(rows,names={},first=1){
  if(!Number.isInteger(first)||first<1||first+rows.length-1>50)throw Error('样品序号超出范围')
  if(!rows.length||rows.some(r=>r.problems.length))throw Error('请先处理未通过检查的样品')
  const id=()=>crypto.randomUUID().replaceAll('-','').slice(0,16)
  const prefix=names.title?ecSafe(names.title)+'-':''
  const netId=k=>names.nets?.[k]?k+'_'+ecSafe(names.nets[k]):k
  const client=id(),name='EC-'+prefix+rows[0].p.type+'-'+client.slice(0,8)
  const files={},boards={},pcbs={},updateTime=Date.now(),version=String(updateTime)
  const mil=x=>Number((x/25.4).toFixed(8))
  rows.forEach(({lines,p,pads=[],board:fab},i)=>{
    const uuid=id(),board=id(),title=prefix+p.type+'-'+String(i+first).padStart(3,'0')+'-g'+p.g
    boards[board]={uuid:board,title:'Board'+(i+1),zIndex:i+1}
    pcbs[uuid]={uuid,title,board,parent_uuid:'',source:'',updateTime,version}
    let ticket=0,text=''
    function add(type,key,v){
      text+=JSON.stringify({type,ticket:++ticket,id:key})+'||'+JSON.stringify(v)+'|\n'
    }
    add('DOCHEAD',undefined,{docType:'PCB',uuid,client,updateTime,version,user:{}})
    add('META','META',{title,parent:'',source:'',board,zIndex:null})
    add('CANVAS','CANVAS',{originX:0,originY:0,unit:'mm',gridXSize:5,gridYSize:5,snapXSize:1,snapYSize:1,gridType:'GRID',multiGridType:'NONE',highlightValue:0.5,layerBrightness:'NORMAL'})
    for(const layerId of [1,2]){
      const top=layerId===1
      add('LAYER',JSON.stringify(['LAYER',layerId]),{layerId,layerType:top?'TOP':'BOTTOM',layerName:top?'Top Layer':'Bottom Layer',use:true,show:true,locked:false,activeColor:top?'#ff0000':'#0000ff',activateTransparency:1,inactiveColor:top?'#7f0000':'#00007f',inactiveTransparency:0.5})
    }
    if(fab){
      const rect=(w,h)=>[['R',mil(-w/2),mil(h/2),mil(w),mil(h),0,0]]
      for(const [layerId,layerType,layerName,activeColor] of [[3,'TOP_SILK','Top Silkscreen Layer','#ffff00'],[5,'TOP_SOLDER_MASK','Top Solder Mask Layer','#00aa00'],[11,'OUTLINE','Board Outline Layer','#aa55ff']]){
        add('LAYER',JSON.stringify(['LAYER',layerId]),{layerId,layerType,layerName,use:true,show:true,locked:false,activeColor,activateTransparency:1,inactiveColor:activeColor,inactiveTransparency:0.5})
      }
      add('BOARD','BOARD',{path:rect(fab.W,fab.H)})
      const common={partitionId:'',groupId:0,locked:false,zIndex:-1}
      add('FILL',id(),{...common,layerId:5,netName:'',width:0,fillStyle:'SOLID',path:rect(fab.mw,fab.mh),isBridgingCopper:false,networkList:[],refs:[]})
      add('STRING',id(),{...common,layerId:3,x:0,y:mil(fab.silkY),text:fab.text,fontFamily:'default',fontSize:mil(1000),strokeWidth:mil(150),bold:false,italic:false,origin:'CENTER_MIDDLE',angle:0,reverse:false,expansion:0,mirror:false})
    }
    for(const net of new Set(lines.map(t=>t.net)))add('NET',JSON.stringify(['NET',netId(net)]),{netType:null,specialColor:null,retLine:true,differentialName:null,isPositiveNet:false,equalLengthGroupName:null})
    for(const t of lines)add('LINE','e'+id(),{partitionId:'',groupId:0,layerId:1,locked:false,zIndex:-1,netName:netId(t.net),startX:mil(t.x),startY:mil(-t.y),endX:mil(t.X),endY:mil(-t.Y),width:mil(t.d)})
    for(const t of pads)add('PAD','e'+id(),{
      partitionId:'',groupId:'',layerId:1,locked:false,zIndex:-1,netName:netId(t.net),num:t.num,
      centerX:mil(t.x),centerY:mil(-t.y),padAngle:0,hole:null,
      defaultPad:{padType:'RECT',width:mil(t.w),height:mil(t.h),radius:0},specialPad:[],
      padOffsetX:0,padOffsetY:0,relativeAngle:0,plated:false,padType:'NORMAL',
      topSolderExpansion:null,bottomSolderExpansion:null,topPasteExpansion:null,bottomPasteExpansion:null,
      connectMode:null,spokeSpace:null,spokeWidth:null,spokeAngle:null,padLen:0
    })
    files[name+'/pcb/'+title+'.epcb2']=text
  })
  files[name+'/'+name+'.eprj3']=JSON.stringify({name,format:'folder',boards:[],pcb_count:rows.length,profile:{boards,pcbs,schematics:{},sheets:{},panels:{},blockSymbols:{},simSchematics:{},simulations:{}},config:{settings:{}}},null,2)
  return {files,name}
}
if(typeof module!=='undefined')module.exports={project,archive}
