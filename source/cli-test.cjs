const {spawnSync}=require('node:child_process')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {types}=require('./geometry')
fs.mkdirSync('out',{recursive:true})
const tmp=fs.mkdtempSync(path.resolve('out','test-'))
let tests=0
function run(args,status=0,input=''){
 const r=spawnSync(process.execPath,[path.resolve('cli.cjs'),...args.split(' '),'--json'],{input,cwd:tmp,encoding:'utf8'})
 assert.equal(r.status,status,r.stdout+r.stderr)
 tests++
 return JSON.parse(r.stdout)
}
assert.deepEqual(Object.keys(run('templates')),Object.keys(types))
for(const type of Object.keys(types)){
 const batch=run('check --type '+type+' --sweep 100:500:50',2)
 assert.deepEqual(batch.samples.filter(s=>!s.ok).map(s=>s.gapUm),[100,150])
 assert.equal(batch.samples[0].advice[0].code,'GAP')
}
assert.equal(fs.readdirSync(tmp).length,0)
const bad=run('build --W 1000 --w 100 --g 100 --out blocked',2)
assert.equal(bad.project,null)
assert.deepEqual(bad.samples[0].advice.map(a=>a.code),['GAP','WIDTH','BOUNDS'])
assert.deepEqual(fs.readdirSync(bad.directory).sort(),['design.json','report.csv','report.html','report.json'])
const read=(r,f)=>fs.readFileSync(path.join(r.directory,f),'utf8')
const ok=run('build --type ARRAY --sweep 200:400:100 --title 多离子阵列 --out valid')
assert.equal(ok.count,3)
const meta=JSON.parse(read(ok,ok.project)),folder=path.dirname(ok.project)
assert.equal(meta.pcb_count,3)
for(const [uuid,pcb] of Object.entries(meta.profile.pcbs)){
 const [head,b]=read(ok,folder+'/pcb/'+pcb.title+'.epcb2').split('\n').map(s=>s&&JSON.parse(s.split('||')[1].slice(0,-1)))
 assert.equal(head.uuid,uuid)
 assert.ok(meta.profile.boards[b.board])
 assert.equal(b.board,pcb.board)
}
const loaded=run('check --input valid/design.json')
assert.deepEqual(loaded.samples,ok.samples)
const design=JSON.parse(read(ok,'design.json'))
design.names.nets.WE1='钾离子'
design.names.title='<img>&'
const single=run('check --input - --g 350 --out single',0,JSON.stringify(design))
assert.equal(single.nets.WE1,'钾离子')
assert.equal(single.count,1)
assert.match(read(single,'report.html'),/&lt;img&gt;&amp;/)
assert.match(run('build --out valid',1).error,/已存在/)
assert.match(run('check --type SER --l 500 --sweep 200:400:100',1).error,/SER-003/)
for(const arg of ['--g 1.5','--type bad','--n 3 --n 4','--g 30 --sweep 1:3:1','--sweep 1:51:1','--type CTR --b 500','--input -','--sweep 100:200:0','--wrong 100'])assert.equal(run('check '+arg,1).ok,false)
console.log(tests+' CLI process checks OK')
