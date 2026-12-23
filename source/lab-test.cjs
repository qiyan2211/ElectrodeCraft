const lab=require('./lab'),ec=require('./geometry'),assert=require('node:assert/strict')
const d=lab.demo(),s=lab.render(d)
assert.deepEqual(d.designs.map(r=>r.area.total.toFixed(4)),['55.4803','58.9203','62.3603','65.8003'])
for(const term of ['80%','100%','10.32 mm²','pcb → board','4 / 4 组通过','REF_UNVERIFIABLE'])assert.ok(s.includes(term),term)
const view=[...s.matchAll(/铜图" viewBox="([^"]+)/g)].map(m=>m[1])
assert.equal(view.length,4)
assert.equal(new Set(view).size,1)
for(const [type,t] of Object.entries(ec.types)){
 const designs=ec.batch({...ec.defaults,type,n:t.n||20},200,400,100)
 const report=lab.page(lab.render({title:'<script>unsafe',designs,checks:[],note:'未检查'}))
 assert.doesNotMatch(report,/NaN|undefined|<script|DRC 通过<\/td>/)
}
console.log('Lab: area, scale, 6 templates, history, escaping OK')
