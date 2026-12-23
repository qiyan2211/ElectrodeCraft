const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const intent=require('./source/intent'),batch=require('./source/batch'),eda=require('./source/eda')
const input=intent.example
const {samples}=intent.plan(intent.parse(input))
assert.deepEqual(samples.map(s=>s.p.g),[200,300,400,500])
const out=path.join(__dirname,'out')
fs.mkdirSync(out,{recursive:true})
const root=fs.mkdtempSync(path.join(out,'IDE-'))
console.log(input)
const items=samples.map((row,i)=>{
 assert.equal(row.problems.length,0)
 const a={id:'IDE-00'+(i+1),ordinal:i+1,names:{title:'',nets:{}},p:row.p}
 const generated=eda.project([row],a.names,a.ordinal)
 const files={}
 for(const [rel,data] of Object.entries(generated.files)){
  const dest=path.join(root,rel)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.writeFileSync(dest,data,{flag:'wx'})
  files[rel]=fs.readFileSync(dest,'utf8')
 }
 const checked=batch.localCheck(a,{files})
 assert.equal(checked.state,'通过')
 assert.equal(checked.lines,'24/24')
 assert.equal(checked.pads,'2/2')
 assert.equal(checked.layers,'通过')
 if(i===0){
  const pcb=Object.keys(files).find(k=>k.endsWith('.epcb2'))
  const altered=files[pcb].split('\n')
  const idx=altered.findIndex(line=>line.includes('"LINE"'))
  assert.ok(idx>=0)
  altered.splice(idx,1)
  assert.notEqual(batch.localCheck(a,{files:{[pcb]:altered.join('\n')}}).state,'通过')
 }
 console.log(a.id,row.p.g,checked.lines,checked.pads,checked.layers,generated.name)
 return {id:a.id,settings:a.p,project:generated.name,lines:checked.lines,pads:checked.pads,layers:checked.layers,drc:'未运行'}
})
fs.writeFileSync(path.join(root,'check.json'),JSON.stringify({input,parser:'offline rules',items},null,2))
console.log('文件回读通过，内存中删除一条线的副本已被识别。未运行嘉立创 DRC。',root)
