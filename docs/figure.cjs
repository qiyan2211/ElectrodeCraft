const intent=require('../source/intent'),fs=require('fs')
const {samples}=intent.plan(intent.parse(intent.example))
const color=k=>k==='A'?'#ffbc7d':'#61dcc6'
let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 365" font-family="Arial,sans-serif"><rect width="1200" height="365" fill="#102638" rx="18"/><text x="32" y="44" fill="white" font-size="24" font-weight="bold">ElectrodeCraft</text><text x="1168" y="43" text-anchor="end" font-size="16" fill="#b2c8d9">IDE   /   20 fingers   /   width 200 µm   /   8 mm overlap</text>'
samples.forEach(({lines,pads,p},i)=>{
 svg+='<g transform="translate('+(150+300*i)+' 183)"><g transform="scale(.013)">'
 for(const t of lines)svg+='<line x1="'+t.x+'" y1="'+t.y+'" x2="'+t.X+'" y2="'+t.Y+'" stroke="'+color(t.net)+'" stroke-width="'+t.d+'" stroke-linecap="round"/>'
 for(const t of pads)svg+='<rect x="'+(t.x-t.w/2)+'" y="'+(t.y-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" fill="'+color(t.net)+'"/>'
 svg+='</g><text text-anchor="middle" y="144" fill="#fff" font-size="19">GAP   '+p.g+' µm</text></g>'
})
fs.writeFileSync(__dirname+'/gaps.svg',svg+'</svg>')
