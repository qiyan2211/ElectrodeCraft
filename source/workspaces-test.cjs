const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const ids={},get=k=>ids[k]??={textContent:'',addEventListener(){}}
const buttons=['design','ai','plan','eda','data'].map(go=>({dataset:{go},setAttribute(k,v){this[k]=v}}))
const document={body:{dataset:{}},querySelectorAll:()=>buttons,querySelector:get}
const ctx={document,$:get,window:{scrollTo(){}}}
vm.runInNewContext(fs.readFileSync('workspaces.js','utf8'),ctx)
get('mView').innerHTML='retained'
for(const button of buttons){
 button.onclick()
 assert.equal(document.body.dataset.work,button.dataset.go)
 assert.equal(buttons.filter(b=>b['aria-pressed']==='true').length,1)
}
assert.ok(ids.study.open&&ids.queue.open&&ids.bridge.open&&ids.assistantBox.open)
assert.equal(ids.mView.innerHTML,'retained')
const html=fs.readFileSync('out/ElectrodeCraft.html','utf8')
for(const key of ['analytics','study','workNav','measurePanel','mView'])assert.equal(html.split('id="'+key+'"').length,2)
console.log('workspace navigation OK')
