const assert=require('node:assert/strict'),g=require('./geometry'),b=require('./batch')
for(const a of b.suite('board')){
 const p=a.p
 for(const mode of ['print','pcb','board']){
  const x=structuredClone(p)
  if(mode!=='board')delete x.board
  if(mode==='print')delete x.contacts
  const r=g.design(x)
  assert.deepEqual(r.problems,[])
  assert.equal(b.localCheck({...a,p:x}).state,'通过')
 }
 const edited={...p,contacts:{...p.contacts,pw:1300,ph:1400,lead:1700,lw:180},board:{...p.board,expand:80,mark:'T'}}
 const v=g.design(edited)
 assert.ok(v.pads.every(t=>t.w===1300&&t.h===1400))
 assert.equal(v.board.text,'T-G300')
 assert.equal(b.localCheck({...a,p:edited}).state,'通过')
 assert.deepEqual(v.problems,[])
 assert.ok(g.design({...p,contacts:{...p.contacts,lead:25000}}).problems.length)
 assert.ok(g.design({...p,contacts:{...p.contacts,lw:80}}).problems.length)
 assert.ok(g.design({...p,board:{...p.board,expand:2000}}).problems.length)
}
const ser=b.suite('board').find(a=>a.p.type==='SER').p
assert.ok(g.design({...ser,n:2}).problems.length)
assert.equal(g.design({...ser,n:11}).pads[1].x>0,true)
console.log('Six templates, three modes, edited inputs, limits and terminal checks OK')
