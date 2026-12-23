const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path')
const cwd=path.join(__dirname,'source')
const tests=[...fs.readdirSync(cwd).filter(x=>x.endsWith('test.cjs')),'smoke.cjs','area.cjs','templates.cjs']
for(const t of ['build.cjs',...tests]){
 const r=cp.spawnSync(process.execPath,[t],{cwd,encoding:'utf8',timeout:90000})
 if(r.status!==0)throw Error(t+' '+(r.error||r.stderr||r.stdout))
 console.log('OK',t)
}
console.log(tests.length+' checks passed')
