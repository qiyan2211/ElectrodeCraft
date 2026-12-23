function unpackNames(raw){
 const result={title:'',nets:{}}
 if(raw===undefined)return result
 const valid=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x1f]/.test(s)
 if(!raw||!valid(raw.title,32)||!raw.nets||typeof raw.nets!=='object'||Array.isArray(raw.nets))throw Error('名称配置不正确')
 result.title=raw.title.trim()
 for(const [k,v] of Object.entries(raw.nets)){
  if(!/^(A|B|S|WE(?:[1-9]|1[0-6])?|RE|CE)$/.test(k)||!valid(v,24))throw Error('名称配置不正确')
  if(v.trim()&&v.trim()!==k)result.nets[k]=v.trim()
 }
 return result
}
if(typeof module!=='undefined')module.exports={unpackNames}
