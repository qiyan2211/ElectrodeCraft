;(()=>{
 if(!document.querySelectorAll)return
 const buttons=[...document.querySelectorAll('#workNav button')]
 const panels={design:[],ai:['assistantBox'],plan:['study'],eda:['queue','bridge'],data:[]}
 const update=()=>{
  const mode=$('contactMode').selectedOptions?.[0]?.textContent||''
  $('wsSample').textContent=($('title').textContent||'当前设计')+'　·　'+mode
 }
 function navigate(key,initial=false){
  if(!Object.hasOwn(panels,key))return
  document.body.dataset.work=key
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.go===key)))
  for(const id of panels[key])$(id).open=true
  update()
  if(!initial)window.scrollTo(0,0)
 }
 globalThis.ecNavigate=navigate
 for(const button of document.querySelectorAll('[data-go]'))button.onclick=()=>navigate(button.dataset.go)
 $('mCSV').onclick=()=>$('sCSV').click()
 $('wsMode').textContent=document.querySelector('meta[name="ec-key"]')?'本机联动版':'离线版'
 if(typeof MutationObserver!=='undefined')new MutationObserver(update).observe($('title'),{childList:true,subtree:true,characterData:true})
 document.querySelector('aside').addEventListener('change',update)
 navigate('design',true)
})()
