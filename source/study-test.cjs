const assert=require('node:assert/strict'),s=require('./study'),g=require('./geometry'),b=require('./batch')
const names={title:'',nets:{}}
for(const {p} of b.suite('board')){
 const group=s.plan(p,names,{g:'200，300'},3)
 assert.equal(group.items.length,2)
 assert.equal(group.items[1].p.w,p.w)
 assert.equal(s.csv(group).split('\r\n').length,7)
 assert.ok(group.items.every(a=>b.localCheck(a).state==='通过'))
}
const p=b.suite('board')[0].p
const x=s.plan(p,names,{w:'200,250',g:'200,300',n:'12,16'},3)
assert.ok(x.ok)
assert.equal(x.items.length,8)
assert.equal(new Set(x.items.map(a=>a.silk)).size,8)
assert.ok(x.items.every(a=>b.localCheck(a).state==='通过'))
for(const v of ['1','1,1','1,2.5','0,200','1 2 3 4 5 6 7 8 9'])assert.throws(()=>s.plan(p,names,{w:v},1))
assert.equal(s.plan(p,names,{g:'100,300'},1).ok,false)
assert.throws(()=>s.plan({...p,type:'CTR'},names,{n:'3,4'},1))
console.log('Study OK')
