const assert=require('node:assert/strict')
const EC=require('./geometry'),{project}=require('./eda'),link=require('./link')
const base={...EC.defaults,contacts:{pw:2000,ph:2000,lead:2000,lw:400,offset:0},board:EC.boardDefaults}
const d=EC.design(base)
assert.deepEqual([d.board.mw,d.board.mh,d.board.copper,d.board.text],[8200,9900,4850,'IDE-G300'])
assert.equal(d.problems.length,0)
for(const changes of [{W:19000},{H:12000},{board:{...base.board,expand:300}},{board:{...base.board,edge:5000}}]){
 const bad=EC.design({...base,...changes})
 assert.ok(bad.problems.length)
 assert.throws(()=>project([bad]))
}
assert.throws(()=>EC.design({...base,board:{...base.board,mark:'<script>'}}))
assert.throws(()=>EC.design({...base,contacts:null}))
for(const offset of [-1000,0,1000]){
 const rows=EC.batch({...base,contacts:{...base.contacts,offset}},200,400,100)
 const files=Object.values(project(rows).files).filter(s=>s.includes('DOCHEAD'))
 assert.equal(files.length,3)
 for(const [i,text] of files.entries()){
  const v=link.decode(text),b=rows[i].board
  assert.ok(link.checkBoard(b,v.layers).ok)
  assert.equal(v.lines.length,24);assert.equal(v.pads.length,2)
  for(const k of ['outline','window','silk']){
   const broken=structuredClone(v.layers);broken[k]=[]
   assert.equal(link.checkBoard(b,broken).ok,false)
  }
  assert.equal(v.layers.silk[0].text,'IDE-G'+(200+100*i))
  v.layers.window[0].path[0][3]+=1
  assert.equal(link.checkBoard(b,v.layers).ok,false)
 }
}
for(const p of [EC.defaults,{...base,board:undefined}]){
 const t=Object.values(project([EC.design(p)]).files)[0]
 assert.doesNotMatch(t,/"type":"(FILL|BOARD|STRING)"/)
}
console.log('Board geometry, 9 files, layer mismatches and legacy modes OK')
