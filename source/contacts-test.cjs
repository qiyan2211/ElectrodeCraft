const assert=require('node:assert/strict')
const ec=require('./geometry'),link=require('./link'),{project}=require('./eda')
const contacts={pw:2000,ph:2000,lw:400,lead:2000,offset:0}
const p={...ec.defaults,contacts}
const row=ec.design(p)
assert.deepEqual([row.lines.length,row.pads.length,row.width,row.height,row.gap],[24,2,18200,10300,300])
assert.ok(Math.abs(row.area.total-ec.design(ec.defaults).area.total-9.6)<1e-8)
assert.ok(ec.design({...p,W:18199}).problems.length)
assert.ok(ec.design({...p,minW:180,contacts:{...contacts,lw:170}}).problems.length)
for(const bad of [{pw:0},{ph:-1},{lw:900},{offset:4800},{lead:0}])assert.throws(()=>ec.design({...p,contacts:{...contacts,...bad}}))
assert.deepEqual(ec.design({...p,type:'TRI'}).pads.map(t=>t.net),['WE','RE','CE'])
for(const offset of [-900,0,900]){
 const rows=ec.batch({...p,contacts:{...contacts,offset}},200,400,100)
 const {files}=project(rows,{nets:{A:'left',B:'right'}})
 for(const [key,text] of Object.entries(files)){
  if(!key.endsWith('.epcb2'))continue
  const {pads,lines}=link.decode(text)
  assert.equal(pads.length,2)
  for(const [i,pad] of pads.entries()){
   const t=lines[22+i]
   assert.ok(pad.rect)
   assert.equal(t.net,pad.net)
   assert.equal(t.X,pad.x)
   assert.equal(t.Y,pad.y)
   assert.equal(lines[i].x,t.x)
   assert.equal(pad.num,String(i+1))
  }
  assert.ok(link.comparePads(pads,[...pads].reverse()).ok)
  assert.ok(!link.comparePads(pads,pads.slice(1)).ok)
  assert.ok(!link.comparePads(pads,pads.map(t=>({...t,x:t.x+1}))).ok)
  assert.ok(!link.comparePads(pads,null).ok)
  assert.equal(link.draw(lines,[],pads).html.split('<rect ').length,3)
 }
}
console.log('Contacts, limits, projection, aliases and 9 PCB round trips OK')

const expected=link.decode(Object.values(project([row]).files)[0]).pads
const actual=expected.map(t=>({...t,x:Math.round(t.x*10)/10,w:78.7,h:78.7}))
assert.equal(link.comparePads(expected,actual).ok,false)
assert.equal(link.comparePads(expected,actual,true).rounded,2)
for(const bad of [{num:'3'},{net:'wrong'},{rect:false},{w:78.8},{x:-318.91},{h:78.69}]){
 assert.equal(link.comparePads(expected,[{...actual[0],...bad},actual[1]],true).ok,false)
}
console.log('Pad precision and mismatches OK')
