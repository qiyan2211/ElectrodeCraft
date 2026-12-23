const {defaults:p,design,batch}=require('./geometry'),{project,archive}=require('./eda')
const fs=require('node:fs'),assert=require('node:assert/strict')
assert.throws(()=>project([design({...p,g:100})]))
async function check(rows){
 const {files,name}=project(rows)
 for(const [path,text] of Object.entries(files)){
   if(!path.endsWith('.epcb2'))continue
   const index=Number(path.split('-').at(-2))-1
   const lines=text.trim().split('\n').filter(x=>x.startsWith('{"type":"LINE"')).map(x=>JSON.parse(x.split('||')[1].slice(0,-1)))
   assert.equal(lines.length,rows[index].lines.length)
   lines.forEach((t,i)=>{
     const a=rows[index].lines[i]
     assert.equal(a.net,t.netName)
     for(const [x,y] of [[a.d,t.width],[a.x,t.startX],[a.y,-t.startY],[a.X,t.endX],[a.Y,-t.endY]])assert.ok(Math.abs(x-y*25.4)<1e-5)
   })
 }
 fs.mkdirSync('out',{recursive:true})
 fs.writeFileSync('out/'+name+'.zip',Buffer.from(await archive(files).arrayBuffer()))
 console.log(name,rows.length,'PCB roundtrip OK')
}
for(const [type,t] of Object.entries(require('./geometry').types))check(batch({...p,type,n:t.n||20},200,400,100))

