const assert=require('node:assert/strict'),ec=require('./geometry')
const base=(type,extra={})=>({...ec.defaults,type,n:ec.types[type].n||20,...extra})
// Independent integration. Slice each swept disk as a rectangle plus its two end disks.
function measure(row,net,step=.25){
 const bands=new Map()
 function put(y,x,X){
   if(!bands.has(y))bands.set(y,[])
   bands.get(y).push([x,X])
 }
 for(const t of row.lines.filter(t=>t.net===net)){
   const {x,y,X,Y,d}=t,r=d/2,len=Math.hypot(X-x,Y-y)
   const a=(X-x)/len,b=(Y-y)/len
   for(let j=Math.ceil((Math.min(y,Y)-r)/step-.5);(j+.5)*step<Math.max(y,Y)+r;j++){
    const v=(j+.5)*step
    let lo=-Infinity,hi=Infinity
    function clip(c,z,m,M){
      if(Math.abs(c)<1e-12){if(z<m||z>M)lo=Infinity;return}
      const p=(m-z)/c,q=(M-z)/c
      lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q))
    }
    clip(a,b*(v-y),0,len)
    clip(-b,a*(v-y),-r,r)
    if(hi<lo){lo=Infinity;hi=-Infinity}lo+=x;hi+=x
    for(const [u,h] of [[x,y],[X,Y]]){
      if(Math.abs(v-h)>r)continue
      const radius=Math.sqrt(r*r-(v-h)**2)
      lo=Math.min(lo,u-radius);hi=Math.max(hi,u+radius)
    }
    if(hi>lo)put(j,lo,hi)
   }
 }
 let total=0
 for(const intervals of bands.values()){
  let right=-Infinity
  for(const [a,b] of intervals.sort((u,v)=>u[0]-v[0])){
   total+=Math.max(0,b-Math.max(a,right));right=Math.max(b,right)
  }
 }
 return total*step/1e6
}
for(const type of ['RING','SER','CTR','ARRAY']){
 const row=ec.design(base(type))
 assert.deepEqual(row.problems,[])
 for(const [net,v] of Object.entries(row.area.nets)){
   const ref=measure(row,net)
   const error=Math.abs(v-ref)/v
   console.log(type,net,v.toFixed(6),ref.toFixed(6),error.toExponential(2))
   assert.ok(error<.0001)
 }
 for(const g of [100,179,180,300,500]){
   const r=ec.design(base(type,{g}))
   assert.equal(r.gap,g)
   assert.equal(!!r.problems.length,g<180)
 }
 assert.equal(ec.design(base(type,{W:1})).area.coverage,null)
 assert.equal(ec.batch(base(type),100,500,50).filter(r=>r.problems.length).length,2)
}
for(const n of [2,3,7,16]){
 const r=ec.design(base('RING',{n,w:201,l:1608,g:200}))
 assert.equal(r.gap,200)
 for(const [net,v] of Object.entries(r.area.nets))assert.ok(Math.abs(measure(r,net)-v)<v*.0001)
}
assert.throws(()=>ec.design(base('CTR',{l:100})))
assert.throws(()=>ec.design(base('SER',{l:100})))
assert.throws(()=>ec.design(base('ARRAY',{n:17})))
assert.throws(()=>ec.design(base('RING',{n:17})))
console.log('Template checks OK')

