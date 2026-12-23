const ec=require('./geometry'), assert=require('node:assert/strict')
// Independent midpoint integration of horizontal slices through the line capsules.
function integrate(row,net){
 const lines=row.lines.filter(t=>t.net===net)
 let sum=0
 const step=0.05
 for(let j=0;j<row.height/step;j++){
  const y=-row.height/2+(j+.5)*step
  const xs=[]
  for(const t of lines){
   const dy=Math.max(0,t.y-y,y-t.Y)
   if(dy>t.d/2)continue
   const x=Math.sqrt((t.d/2)**2-dy**2)
   xs.push([Math.min(t.x,t.X)-x,Math.max(t.x,t.X)+x])
  }
  let right=-Infinity
  for(const [a,b] of xs.sort((u,v)=>u[0]-v[0])){
   sum+=Math.max(0,b-Math.max(a,right))
   right=Math.max(right,b)
  }
 }
 return sum*step/1e6
}
for(const opt of [{},{type:'TRI'},{n:3,w:201,b:201,g:301},{n:2,l:200},{n:7,b:999,w:333,g:177}]){
 const row=ec.design({...ec.defaults,...opt})
 for(const [net,a] of Object.entries(row.area.nets)){
  const ref=integrate(row,net)
  assert.ok(Math.abs(ref-a)<a*1e-5,JSON.stringify({net,a,ref}))
 }
 console.log(opt,row.area.total)
}
assert.equal(ec.design({...ec.defaults,b:10}).area,null)
assert.equal(ec.design({...ec.defaults,H:10}).area.coverage,null)

