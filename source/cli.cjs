#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path')
const EC=require('./geometry'),report=require('./report'),{project,archive}=require('./eda')
const helpText=String.raw`ElectrodeCraft 1.9 · 需要 Node.js 22 或更新版本
  node cli.cjs build --type IDE --pcb --out wired
  node cli.cjs build --type IDE --board --out board-result
  node cli.cjs templates
  node cli.cjs check --type IDE --sweep 100:500:50 --json
  node cli.cjs build --type ARRAY --n 4 --sweep 200:400:100 --out result
  node cli.cjs build --input design.json --out result2
--type IDE|TRI|CTR|SER|RING|ARRAY   --title 设计名
--w 线宽 --g 净距 --n 数量 --l 长度 --b 汇流条或CE宽 --W 基底宽 --H 基底高
--minW 最小线宽 --minG 最小间距   尺寸 μm
--input 接受网页参数文件或 - 从标准输入读取。--g 改为单样品，--sweep 起点:终点:步长
check 默认只读，指定 --out 写报告。build 输出到新目录，默认 out/ 下自动命名。
退出码 0 通过，2 需调整，1 参数或文件错误。`
const params=Object.keys(EC.defaults).slice(1)
function parse(args){
 const map=Object.create(null)
 while(args.length){
  const token=args.shift(),key=token.slice(2)
  if(!token.startsWith('--')||!['json','pcb','board','out','input','title','sweep','type',...params].includes(key))throw Error('无法识别选项 '+token)
  if(key in map)throw Error('选项重复 '+token)
  const v=(key==='json'||key==='pcb'||key==='board')?true:args.shift()
  if(!v||typeof v==='string'&&v.startsWith('--'))throw Error('缺少参数 '+token)
  map[key]=v
 }
 if(map.g&&map.sweep)throw Error('--g 与 --sweep 只能选一个')
 return map
}
function config(o){
 let data={}
 if(o.input){
  const raw=fs.readFileSync(o.input==='-'?0:o.input,'utf8')
  if(Buffer.byteLength(raw)>50000)throw Error('参数文件超过 50 KB')
  data=JSON.parse(raw.replace(/^\uFEFF/,''))
  if(data?.version!==1||typeof data.settings?.many!=='boolean'||typeof data.settings.type!=='string')throw Error('请使用网页保存的 v1 参数文件')
  if(o.type&&o.type!==data.settings.type)throw Error('模板与导入文件不一致')
 }
 const type=o.type??data.settings?.type??'IDE'
 if(!Object.hasOwn(EC.types,type))throw Error('未知模板 '+type)
 const info=EC.types[type]
 const p={...EC.defaults,type,n:info.n||20,many:false,start:100,end:500,step:50}
 if(o.input)for(const key of Object.keys(p)){
  if(!Object.hasOwn(data.settings,key))throw Error('参数缺失 '+key)
  p[key]=data.settings[key]
 }
 for(const k of params)if(o[k]){
  if(info.hide?.includes(k))throw Error(type+' 不使用 --'+k)
  if(!/^[1-9]\d*$/.test(o[k]))throw Error('--'+k+' 应为正整数')
  p[k]=Number(o[k])
 }
 if(o.g)p.many=false
 if(o.sweep){
  if(!/^\d+:\d+:\d+$/.test(o.sweep))throw Error('间距范围格式为 起点:终点:步长')
  ;[p.start,p.end,p.step]=o.sweep.split(':').map(Number)
  p.many=true
 }
 if(![p.start,p.end,p.step].every(Number.isSafeInteger))throw Error('批量参数无效')
 if(p.many)p.g=EC.defaults.g
 for(const k of params)if(!Number.isSafeInteger(p[k])||p[k]<1||p[k]>1000000)throw Error('--'+k+' 参数超出范围')
 if(data.settings?.contacts!=null)p.contacts=data.settings.contacts
 if(data.settings?.board!=null)p.board=data.settings.board
 if(o.board)p.board??={...EC.boardDefaults,mark:type}
 if(o.pcb||o.board)p.contacts??=EC.terminals(type)
 if(o.input&&Object.keys(data.settings).some(key=>!Object.hasOwn(p,key)))throw Error('参数文件含未知字段')
 const names=unpackNames(data.names)
 if(o.title)names.title=unpackNames({title:o.title,nets:{}}).title
 return {version:1,settings:p,names}
}
async function run(args){
 const cmd=args.shift()
 if(!cmd||['help','--help','-h'].includes(cmd))return console.log(helpText)
 const o=parse(args)
 const print=(v,text)=>console.log(o.json?JSON.stringify(v):text)
 if(cmd==='templates'){
  if(Object.keys(o).some(k=>k!=='json'))throw Error('templates 只接受 --json')
  return print(EC.types,Object.entries(EC.types).map(([k,v])=>k+'  '+v.name+'  '+v.note).join('\n'))
 }
 if(!['check','build'].includes(cmd))throw Error('请选择 templates、check 或 build')
 const data=config(o),p=data.settings
 const rows=p.many?EC.batch(p,p.start,p.end,p.step):[EC.design(p)]
 const result=report.summarize(rows,data.names,EC.types[p.type].name)
 result.project=null
 if(cmd==='build'||o.out){
  const files=new Map()
  if(cmd==='build'&&result.ok){
   const {name,files:eda}=project(rows,data.names)
   for(const [file,body] of Object.entries(eda))files.set(file,body)
   files.set(name+'.zip',Buffer.from(await archive(eda).arrayBuffer()))
   result.project=name+'/'+name+'.eprj3'
  }
  const base=path.resolve(o.out||'out')
  if(!o.out)fs.mkdirSync(base,{recursive:true})
  const dir=o.out?base:fs.mkdtempSync(path.join(base,p.type+'-'))
  if(o.out)fs.mkdirSync(dir)
  result.directory=dir
  files.set('design.json',JSON.stringify(data,null,2))
  files.set('report.html',report.html(result,rows))
  files.set('report.csv',report.csv(result))
  files.set('report.json',JSON.stringify(result,null,2))
  for(const [file,body] of files){
   const target=path.join(dir,file)
   fs.mkdirSync(path.dirname(target),{recursive:true})
   fs.writeFileSync(target,body,{flag:'wx'})
  }
 }
 const details=result.samples.filter(s=>!s.ok).map(s=>s.id+' '+s.problems.join(' / ')+'\n  '+s.advice.map(a=>a.text).join(' '))
 print(result,[result.title+' · '+result.count+' 组 · '+(result.ok?'全部通过':result.failed+' 组需调整，未生成工程'),...details,result.directory,result.project].filter(Boolean).join('\n'))
 process.exitCode=result.ok?0:2
}
const {unpackNames}=require('./names')
run(process.argv.slice(2)).catch(e=>{
 const error=e.code==='EEXIST'?'输出目录已存在，请换一个新目录。':e.message
 if(process.argv.includes('--json'))console.log(JSON.stringify({ok:false,error}))
 else console.error(error)
 process.exitCode=1
})
