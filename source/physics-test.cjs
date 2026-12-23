const a=require('node:assert/strict'),{model,field,draw,K}=require('./physics'),p=require('./geometry').defaults
const m=model(p,.1,10,4,1)
a.equal(m.R,4150)
a.equal(model(p,.1,20,4,1).R,2075)
a.ok(Math.abs(K(Math.SQRT1_2)-1.8540746773)<1e-9)
a.ok(Math.abs(m.C-2.981762)<1e-6)
a.equal(model({...p,n:3},.1,10,4,1).C,null)
a.ok(model({...p,g:500},.1,10,4,1).C<m.C)
a.equal(model({...p,l:p.l*2},.1,10,4,1).C,2*m.C)
a.throws(()=>model(p,0,1,1,1))
for(let z of [.02,.1,.5]){
 const left=field(m,.2,z),right=field(m,.8,z)
 a.ok(Math.abs(left[1]-right[1])<1e-10)
}
let drop=0
for(let i=0;i<20000;i++)drop+=field(m,(i+.5)/20000,0)[0]*m.P/20000
a.ok(Math.abs(drop-1)<.01)
for(const pot of [true,false]){
 let data
 draw({width:800,height:300,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:v=>data=v.data})},m,pot)
 a.equal(data.length,960000)
 a.equal(data[3],255)
 a.ok(data.some(x=>x===169))
}
console.log('Physics OK')
const fs=require('fs'),vm=require('vm')
const els={},$=k=>els[k]??={style:{}}
Object.assign($('phCanvas'),{width:160,height:60,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})
$('physics').open=true
;['phRho','phT','phEr','phV'].forEach((k,i)=>$(k).value=[.1,10,4,1][i])
let result
const ctx={document:{querySelectorAll(){}},$,active:0,rows:[200,300,400,500].map(g=>({p:{...p,g},problems:[]})),code:i=>'IDE-00'+(i+1),Blob,download:(n,b)=>result=b}
vm.runInNewContext(fs.readFileSync('physics.js','utf8'),ctx)
ctx.refreshPhysics()
a.match($('phMetrics').innerHTML,/4100/)
ctx.active=1
ctx.refreshPhysics()
a.match($('phMetrics').innerHTML,/4150/)
$('phExport').onclick()
result.text().then(s=>a.equal(s.split('\r\n').length,5))
$('phT').value=''
ctx.refreshPhysics()
a.ok($('phExport').disabled)
