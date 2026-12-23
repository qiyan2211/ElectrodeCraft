const ECIntent=(()=>{
 const ec=typeof module==='undefined'?EC:require('./geometry')
 const example='帮我设计4组叉指电极，指宽200微米，间距从200到500微米，每次增加100微米，20根指条，带焊盘和阻焊开窗。'
 const types={IDE:/叉指(?:电极)?|ide/i,TRI:/平面三电极/,CTR:/圆形三电极/,RING:/环形叉指(?:电极)?/,SER:/蛇形(?:电极)?/,ARRAY:/多通道(?:电极)?(?:阵列)?|工作电极阵列/}
 function parse(input){
  if(typeof input!=='string'||input.length>1000)throw Error('描述限 1000 字以内')
  let s=input.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/微米|um/g,'μm').replace(/毫米/g,'mm').replace(/厘米/g,'cm')
  if(/不要|不含|不用|取消|去掉|不带|无需|不需要|或者|至少|最多|大于|小于/.test(s))throw Error('请直接写需要的结构和确定尺寸，省略不需要的功能。')
  if(/(?:最小|最大|阈值|工艺要求)/.test(s))throw Error('请在左侧几何检查中设置工艺阈值。')
  const board=/开窗|制板|板框/.test(s)
  const digit=c=>'零一二三四五六七八九'.indexOf(c)
  s=s.replace(/两(?=组|根|层|路|段|通道)/g,'二').replace(/([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])(?=组|根|层|路|段|通道)/g,t=>{
   if(!t.includes('十'))return digit(t)
   const [a,b]=t.split('十')
   return 10*(a?digit(a):1)+(b?digit(b):0)
  })
  const x={}
  const put=(k,v)=>{if(Object.hasOwn(x,k)&&x[k]!==v)throw Error('同一参数有多个值，请明确一个数值或使用间距范围');x[k]=v}
  function um(n,u){
   if(!u)throw Error('请标明尺寸单位，例如 200 μm 或 0.2 mm')
   const v=Number(n)*({'μm':1,mm:1000,cm:10000}[u])
   if(!(v>0)||Math.abs(v-Math.round(v))>1e-7)throw Error('尺寸须能换算为正整数微米')
   return Math.round(v)
  }
  const take=(re,fn)=>{s=s.replace(re,(...a)=>{fn(...a);return ','})}
  s=s.replace(/叉指总数/g,'总数')
  for(const k of ['RING','CTR','TRI','ARRAY','IDE','SER'])take(types[k],()=>put('type',k))
  if(x.type!=='ARRAY'&&/\d+(?:路|通道)/.test(s))throw Error('通道数仅适用于多通道电极阵列')
  if(x.type!=='RING'&&/\d+层/.test(s))throw Error('层数仅适用于环形叉指')
  if(!['RING','CTR'].includes(x.type)&&s.includes('直径'))throw Error('直径仅适用于圆形或环形模板')
  take(/(\d+)组/g,(_,n)=>put('groups',+n))
  take(/(?:叉指总数|总数|指条数量|指条数|通道数|层数|平行段数|指数量|指数)(?:为|=|:)?(\d+)(?:根|路|层|段)?/g,(_,n)=>put('n',+n))
  take(/(\d+)(?:根(?:指条|叉指)?|条指条|层|段|路|通道)/g,(_,n)=>put('n',+n))

  take(/(?:基底|板框|板子)(?:尺寸|大小)?(?:为|=|:)?(\d+(?:\.\d+)?)(μm|mm|cm)?[x×*](\d+(?:\.\d+)?)(μm|mm|cm)?/g,(_,a,u,b,v)=>{put('W',um(a,u||v));put('H',um(b,v||u))})
  take(/(?:净间距|指间距|间距|净距|间隙)(?:为|=|:|从)?(\d+(?:\.\d+)?)(μm|mm|cm)?(?:到|至|~|–|-)(\d+(?:\.\d+)?)(μm|mm|cm)?/g,(_,a,u,b,v)=>{put('start',um(a,u||v));put('end',um(b,v||u))})
  const fields={step:'每次增加|每次递增|步长|每隔|递增',b:'汇流条宽度?|母线宽度?|ce宽度?',W:'板宽|基底宽度?',H:'板高|基底高度?',l:'交叠长度?|重叠长度?|内圈直径|直径|直段长|长度',w:'指条宽度?|指宽|线宽|走线宽|环线宽|条带宽',g:'净间距|指间距|间距|净距|间隙'}
  for(const [k,names] of Object.entries(fields))take(new RegExp('(?:'+names+')(?:为|=|:)?(\\d+(?:\\.\\d+)?)(μm|mm|cm)?','g'),(_,n,u)=>put(k,um(n,u)))
  if(board)x.mode='board'
  else if(/焊盘|引出线|pcb/.test(s))x.mode='pcb'
  s=s.replace(/阻焊开窗|开窗|引出线|焊盘|制板|板框|pcb|帮我|请|生成|创建|设计|制作|一套|一个|一款|做|带有|带|加上|需要|和|与|并|的|共|[,;、。:！!]/g,'')
  if(s)throw Error('还有未识别内容「'+s.slice(0,44)+'」。请改用示例写法，或在左侧手动设置。')
  return x
 }
 function plan(x,limits){
  if(!x||typeof x.type!=='string'||!Object.hasOwn(ec.types,x.type))throw Error('请指定电极类型，例如叉指电极、平面三电极、圆形三电极、蛇形电极、环形叉指或多通道阵列。')
  const spec=ec.types[x.type],mode=x.mode??'print'
  if(!['print','pcb','board'].includes(mode))throw Error('输出模式无效。')
  for(const [k,v] of Object.entries(x)){
   if(['mode','type'].includes(k))continue
   if(!'w g n l b W H start end step groups'.split(' ').includes(k)||spec.hide?.includes(k))throw Error('当前模板不支持参数 '+k)
   if(!Number.isSafeInteger(v)||v<=0||v>1e6)throw Error('参数 '+k+' 需要正整数，尺寸单位为 μm')
  }
  const p={...ec.defaults,n:spec.n??ec.defaults.n,type:x.type,many:false,start:200,end:500,step:100}
  if(limits){p.minG=limits.minG;p.minW=limits.minW}
  for(const k of ['w','g','n','l','b','W','H'])if(x[k]!=null)p[k]=x[k]
  if(mode!=='print')p.contacts=ec.terminals(x.type)
  if(mode==='board')p.board={...ec.boardDefaults,mark:x.type}
  if(x.start||x.end||x.step||x.groups>1){
   if(x.g||!x.start||!x.end||x.end<=x.start)throw Error('多组请写完整的递增间距范围，例如间距从 200 到 500 μm，步长 100 μm')
   const step=x.step||(x.groups>1?(x.end-x.start)/(x.groups-1):0)
   if(!Number.isInteger(step)||step<1||(x.end-x.start)%step!==0)throw Error('请给出能整除间距范围的步长或组数')
   const count=1+(x.end-x.start)/step
   if(x.groups&&x.groups!==count)throw Error('按此范围和步长得到 '+count+' 组，与要求的 '+x.groups+' 组不符。')
   Object.assign(p,{many:true,start:x.start,end:x.end,step})
  }
  const samples=p.many?ec.batch(p,p.start,p.end,p.step):[ec.design(p)]
  return {p,samples}
 }
 return {parse,plan,example}
})()
if(typeof module!=='undefined')module.exports=ECIntent
