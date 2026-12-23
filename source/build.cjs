const fs=require('node:fs')
const page=fs.readFileSync('index.html','utf8').replace(/<script src="([\w.]+)"><\/script>/g,(_,file)=>'<script>'+fs.readFileSync(file,'utf8')+'</script>')
fs.mkdirSync('out',{recursive:true})
fs.writeFileSync('out/ElectrodeCraft.html',page)
