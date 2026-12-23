// All dimensions in micrometres. A segment includes round end caps.
const EC = (() => {
  const defaults = {type:'IDE',w:200,g:300,n:20,l:8000,b:800,W:30000,H:20000,minW:150,minG:180}
  // Projected union of the capsules in these two templates. Units in mm².
  function projection(p,lines,width,height){
    const {type,b,w,g,n,l,W,H}=p
    const nets={}
    if(type==='TRI'){
      for(const t of lines)nets[t.net]=(l*t.d+Math.PI*t.d*t.d/4)/1e6
    }else{
      if(b<w||l<w)return null
      const R=b/2,r=w/2
      const bus=b*(n-1)*(w+g)+Math.PI*R*R
      const finger=w*(l+g-r)+Math.PI*r*r/2
      // First and last fingers touch rounded bus ends. Integrate R-sqrt(R²-y²) from 0 to r.
      const edge=R*r-(r*Math.sqrt(R*R-r*r)+R*R*Math.asin(r/R))/2
      nets.A=nets.B=bus
      for(let i=0;i<n;i++)nets[i%2?'B':'A']+=finger+((i===0||i===n-1)?edge:0)
      nets.A/=1e6
      nets.B/=1e6
    }
    const total=Object.values(nets).reduce((a,b)=>a+b,0)
    return {nets,total,coverage:width>W||height>H?null:total*1e8/(W*H)}
  }
  const types={
    IDE:{name:'叉指电极',note:'两组交替指条，分别连接左右汇流条。'},
    TRI:{name:'平面三电极',note:'WE、RE、CE 平行排列，可单独调整 CE 宽度。',hide:['n'],labels:{w:'WE / RE 宽',b:'CE 宽',l:'条带中心线长'}},
    CTR:{advanced:true,name:'圆形三电极',note:'内圈为环形 WE，右、左外弧分别为 RE、CE。三条线等宽。',hide:['n','b'],labels:{w:'环线宽',l:'内圈中心线直径'}},
    SER:{advanced:true,name:'蛇形电极',note:'一条连续折返的导线。净距指相邻平行段的边缘间距。',hide:['b'],labels:{w:'走线宽',n:'平行段数',l:'直段中心线长'},n:12},
    RING:{advanced:true,name:'环形叉指电极',note:'开口环交替接入左右母线。2–16 层，内圈中心线直径至少为线宽的 8 倍。',hide:['b'],labels:{w:'环线宽',n:'开口环层数',l:'内圈中心线直径'},n:6},
    ARRAY:{advanced:true,name:'多通道电极阵列',note:'2–16 路独立工作电极，共用一条 RE 和一条 CE。',labels:{w:'工作电极 / RE 宽',b:'CE 宽',l:'条带中心线长',n:'工作通道数'},n:4}
  }
  // Distance between two arbitrary round-ended segments, including crossings.
  function clearance(lines,single){
    function point(x,y,t){
      const a=t.X-t.x,b=t.Y-t.y
      const h=Math.max(0,Math.min(1,((x-t.x)*a+(y-t.y)*b)/(a*a+b*b)))
      return Math.hypot(x-t.x-h*a,y-t.y-h*b)
    }
    function side(t,x,y){return (t.X-t.x)*(y-t.y)-(t.Y-t.y)*(x-t.x)}
    let best=Infinity
    const boxes=lines.map((t,i)=>({t,i,x:Math.min(t.x,t.X)-t.d/2,X:Math.max(t.x,t.X)+t.d/2,y:Math.min(t.y,t.Y)-t.d/2,Y:Math.max(t.y,t.Y)+t.d/2})).sort((a,b)=>a.x-b.x)
    for(let i=0;i<boxes.length;i++){
      const a=boxes[i],t=a.t
      for(let j=i+1;j<boxes.length;j++){
        const b=boxes[j],u=b.t
        if(b.x-a.X>=best)break
        if((single?Math.abs(a.i-b.i)<2:t.net===u.net)||b.y-a.Y>=best||a.y-b.Y>=best)continue
        if(side(t,u.x,u.y)*side(t,u.X,u.Y)<0&&side(u,t.x,t.y)*side(u,t.X,t.Y)<0)return 0
        best=Math.min(best,Math.min(point(t.x,t.y,u),point(t.X,t.Y,u),point(u.x,u.y,t),point(u.X,u.Y,t))-(t.d+u.d)/2)
        if(best<=0)return 0
      }
    }
    return Math.round(best*1e6)/1e6
  }

  function advanced(p){
    const {type,w,g,n,l,b,W,H}=p,lines=[],problems=[],nets={}
    const r=w/2, pitch=w+g, R=l/2, pi=Math.PI
    const add=(net,x,y,X,Y,d=w)=>lines.push({net,x,y,X,Y,d})
    let focus,trace=0
    const vertical=(x,y)=>({x,y,vertical:true})
    const horizontal=(x,y)=>({x,y,vertical:false})
    if(type==='ARRAY'){
      if(n<2||n>16)throw Error('工作通道数限 2–16')
      for(let i=0;i<n+2;i++){
        const net=i<n?'WE'+(i+1):i===n?'RE':'CE',d=i===n+1?b:w
        const x=i*pitch+(d-w)/2
        add(net,x,-l/2,x,l/2,d)
        nets[net]=l*d+pi*d*d/4
      }
      focus=horizontal(pitch/2,0)
    }else if(type==='SER'){
      if(n<2||n>120)throw Error('平行段数限 2–120')
      if(l<pitch)throw Error('直段长度须至少为走线宽与间距之和')
      for(let i=0;i<n;i++){
        const a=i%2?l:0,y=i*pitch
        add('S',a,y,l-a,y)
        if(i<n-1)add('S',l-a,y,l-a,y+pitch)
      }
      trace=n*l+(n-1)*pitch
      // Each right turn rounds the outside and overlaps on the inside.
      nets.S=w*trace+pi*r*r-2*(n-1)*r*r*(1-pi/4)
      focus=vertical(l/2,pitch/2)
    }else{
      const ring=type==='RING'
      if(ring&&(n<2||n>16))throw Error('开口环层数限 2–16')
      if(R<4*w)throw Error('内圈中心线直径须至少为环线宽的 8 倍')
      if(ring&&pitch>R/2)throw Error('请增大内圈直径至至少 '+4*pitch+' μm，给母线留出间隙')
      const step=pi/48
      // Circumscribed polygon, with a wider flat facet at each bus junction.
      const skip=ring?Math.ceil(2*Math.atan(r/R)/step):1
      function arc(net,radius,start,end,closed=false){
        const normals=[]
        for(let j=start;j<=end;j++){
          const dist=Math.abs(j-48*Math.round(j/48))
          if(!dist||dist>=skip)normals.push(j*step)
        }
        const point=(a,d=radius)=>[d*Math.cos(a),d*Math.sin(a)].map(v=>Math.abs(v)<1e-8?0:v)
        const pts=[point(normals[0])]
        let excess=0,len=0
        for(let j=1;j<normals.length;j++){
          const a=normals[j-1],h=(normals[j]-a)/2
          pts.push(point(a+h,radius/Math.cos(h)))
          excess+=Math.tan(h)-h
        }
        pts.push(closed?pts[0]:point(normals.at(-1)))
        for(let j=1;j<pts.length;j++){
          const [x,y]=pts[j-1],[X,Y]=pts[j]
          add(net,x,y,X,Y)
          len+=Math.hypot(X-x,Y-y)
        }
        nets[net]=(nets[net]||0)+w*len-r*r*excess+(closed?0:pi*r*r)
      }
      if(ring){
        for(let i=0;i<n;i++){
          const j=i%2? -36:12
          arc(i%2?'B':'A',R+i*pitch,j,j+72)
        }
        for(let i=0;i<2;i++){
          const count=Math.ceil((n-i)/2),a=R+i*pitch,s=i?1:-1,net=i?'B':'A'
          if(count>1){
            const span=(count-1)*2*pitch
            add(net,s*a,0,s*(a+span),0)
            nets[net]+=w*(span-(count-1)*w)
          }
        }
        focus=vertical(0,R+pitch/2)
      }else{
        arc('WE',R,0,96,true)
        arc('RE',R+pitch,-16,16)
        arc('CE',R+pitch,32,64)
        focus=horizontal(R+pitch/2,0)
      }
    }
    const bounds=(a,b,s)=>Math.max(...lines.map(t=>Math.max(t[a]*s,t[b]*s)+t.d/2))
    const left=bounds('x','X',-1),top=bounds('y','Y',-1)
    let width=left+bounds('x','X',1),height=top+bounds('y','Y',1)
    const dx=left-width/2,dy=top-height/2
    for(const t of lines){t.x+=dx;t.X+=dx;t.y+=dy;t.Y+=dy}
    focus.x+=dx;focus.y+=dy
    const outside=width>W+1e-7||height>H+1e-7
    if(outside)problems.push('超出基底，至少需要 '+Math.ceil(width-1e-7)+' × '+Math.ceil(height-1e-7)+' μm')
    if(lines.some(t=>t.d<p.minW))problems.push('最小线宽低于设定值 '+p.minW+' μm')
    const gap=clearance(lines,type==='SER')
    if(gap<=0)problems.push('电极线段发生非预期接触')
    else if(gap<p.minG)problems.push('净间距 '+gap+' μm 低于设定值 '+p.minG+' μm')
    for(const k of Object.keys(nets))nets[k]/=1e6
    const total=Object.values(nets).reduce((a,b)=>a+b,0)
    return {p,lines,width,height,gap,focus,trace,problems,area:{nets,total,coverage:outside?null:total*1e8/(W*H)}}
  }

  const boardDefaults={edge:500,expand:100,mark:'IDE'}
  function layout(p,width,height,problems,active){
    const {edge,expand,mark}=p.board
    if(!Number.isSafeInteger(edge)||edge<1||edge>1000000||!Number.isSafeInteger(expand)||expand<0||expand>1000000)throw Error('板边最小间距须为正整数，开窗外扩须为非负整数（μm）')
    if(typeof mark!=='string'||!/^[A-Za-z0-9_-]{1,12}$/.test(mark))throw Error('丝印前缀请用 1–12 位字母、数字、下划线或短横线')
    const mw=(active?.width??p.l)+2*expand,mh=(active?.height??(p.n*p.w+(p.n-1)*p.g))+2*expand
    const copper=Math.min((p.W-width)/2,(p.H-height)/2)
    const mask=Math.min((p.W-mw)/2,(p.H-mh)/2)
    const text=mark+'-G'+p.g
    const silkY=p.H/2-edge-750
    const room=silkY-750-Math.max(height,mh)/2
    if(copper<edge)problems.push('铜到板边 '+copper+' μm，含两侧留边至少需 '+(width+2*edge)+' × '+(height+2*edge)+' μm')
    if(!active&&expand>=p.g)problems.push('开窗外扩须小于指间距，避免露出汇流条')
    if(mask<edge)problems.push('开窗距板边不足，请减小外扩或增大基底')
    if(room<300)problems.push('顶部丝印空间不足，基底高至少需 '+(Math.max(height,mh)+2*(edge+1800))+' μm')
    if(text.length*1200>p.W-2*edge)problems.push('丝印预留宽度不足，请缩短前缀或加宽基底')
    return {W:p.W,H:p.H,mw,mh,copper,mask,text,silkY,room}
  }
  function boardSvg(b){
    if(!b)return ''
    return '<rect x="'+(-b.W/2)+'" y="'+(-b.H/2)+'" width="'+b.W+'" height="'+b.H+'" fill="none" stroke="#c48aff" stroke-width="95"/><rect x="'+(-b.mw/2)+'" y="'+(-b.mh/2)+'" width="'+b.mw+'" height="'+b.mh+'" fill="#5deaa8" fill-opacity=".11" stroke="#51cf98" stroke-dasharray="225 140" stroke-width="65"/><text x="0" y="'+(-b.silkY)+'" font-family="monospace" font-size="1000" fill="#b8c9d9" text-anchor="middle" dominant-baseline="central">'+b.text+'</text>'
  }
  // Fixed test coupons only. The original drawing stays unchanged.
  function wiredCoupon(p){
    const {coupon,...base}=p
    const fixed={...defaults,type:p.type,n:types[p.type]?.n||defaults.n}
    if(!types[p.type]||base.contacts||base.board||Object.keys(fixed).some(k=>base[k]!==fixed[k]))throw Error('接线对照只适用于固定样品')
    const r=design(base),pads=[],lines=r.lines.slice()
    function add(net,x,y,X,Y){
      const anchor=lines.find(t=>t.net===net&&Math.abs((x-t.x)*(t.Y-t.y)-(y-t.y)*(t.X-t.x))<1e-4&&
       (x-t.x)*(x-t.X)+(y-t.y)*(y-t.Y)<=1e-5)
      if(!anchor)throw Error('引出点未接入 '+net)
      lines.push({net,x,y,X,Y,d:200})
      pads.push({net,num:String(pads.length+1),x:X,y:Y,w:1600,h:1600})
    }
    switch(p.type){
     case 'IDE':add('A',-4700,0,-8500,0);add('B',4700,0,8500,0);break
     case 'TRI':case 'ARRAY':
      r.lines.forEach((t,i)=>{
       const s=i%2?1:-1
       add(t.net,t.x,4000*s,(Math.floor(i/2)-(p.type==='TRI'?(i===1?0:0.5):1))*2500,8000*s)
      });break
     case 'CTR':add('WE',0,4000,0,8000);add('RE',4500,0,8500,0);add('CE',-4500,0,-8500,0);break
     case 'RING':add('A',-6250,0,-9500,0);add('B',6250,0,9500,0);break
     case 'SER':add('S',-4000,-2750,-8000,-2750);add('S',-4000,2750,-8000,2750);break
    }
    // Enclose each square pad in a capsule, for conservative spacing checks.
    const boxes=pads.map(t=>({net:t.net,x:t.x-0.01,X:t.x+0.01,y:t.y,Y:t.y,d:Math.hypot(t.w,t.h)}))
    if(clearance([...lines,...boxes],false)<p.minG-1e-5)throw Error('接线间距不足')
    if(pads.some(t=>2*Math.abs(t.x)+t.w>p.W||2*Math.abs(t.y)+t.h>p.H))throw Error('焊盘超出基底')
    return {...r,p,lines,pads,area:null,width:Math.max(r.width,...pads.map(t=>2*Math.abs(t.x)+t.w)),height:Math.max(r.height,...pads.map(t=>2*Math.abs(t.y)+t.h))}
  }
  function terminals(type){
    return type==='IDE'?{pw:2000,ph:2000,lead:2000,lw:400,offset:0}:{pw:1600,ph:1600,lead:1500,lw:200,offset:0}
  }
  function route(p){
    const {contacts:c,board:fab,...base}=p
    const {pw,ph,lead,lw,offset}=c
    if(offset!==0)throw Error('非叉指模板请将偏移设为零')
    if(lw>Math.min(pw,ph))throw Error('引线宽度不能超过焊盘短边')
    const r=design(base),lines=r.lines.slice(),pads=[],problems=r.problems.slice()
    if(lw<p.minW)problems.push('引线宽度低于最小线宽')
    const hx=(r.width+pw)/2+lead,hy=(r.height+ph)/2+lead
    function add(net,x,y,X,Y){
      if(!r.lines.some(t=>t.net===net&&Math.abs((x-t.x)*(t.Y-t.y)-(y-t.y)*(t.X-t.x))<0.001&&(x-t.x)*(x-t.X)+(y-t.y)*(y-t.Y)<=0.001))throw Error('无法定位接线点 '+net)
      if(p.type==='ARRAY'||p.type==='TRI'){
        const tip=Math.sign(y)*(r.height/2+Math.min(lead/2,p.minG+lw/2))
        lines.push({net,x,y,X:x,Y:tip,d:lw})
        y=tip
      }
      lines.push({net,x,y,X,Y,d:lw})
      pads.push({net,num:String(pads.length+1),x:X,y:Y,w:pw,h:ph})
    }
    if(p.type==='ARRAY'||p.type==='TRI'){
      r.lines.forEach((t,i)=>{
        const s=i%2?1:-1,count=Math.floor((r.lines.length+1-i%2)/2)
        const pitch=Math.ceil(Math.hypot(pw,ph))+Math.max(p.minG,p.g)
        add(t.net,t.x,s*p.l/2,(Math.floor(i/2)-(count-1)/2)*pitch,s*hy)
      })
    }else if(p.type==='SER'){
      const a=r.lines[0],z=r.lines.at(-1)
      add('S',a.x,a.y,-hx,a.y);add('S',z.X,z.Y,Math.sign(z.X)*hx,z.Y)
    }else{
      for(const [net,sign] of p.type==='CTR'?[['RE',1],['CE',-1]]:[['A',-1],['B',1]]){
        const x=sign*Math.max(...r.lines.filter(t=>t.net===net).flatMap(t=>[sign*t.x,sign*t.X]))
        add(net,x,0,sign*hx,0)
      }
      if(p.type==='CTR')add('WE',0,p.l/2,0,hy)
    }
    // Circumscribed discs bound the rectangles, so close cases are rejected conservatively.
    const bounds=pads.map(t=>({net:t.net,x:t.x-.001,X:t.x+.001,y:t.y,Y:t.y,d:Math.hypot(pw,ph)}))
    const check=[...lines,...bounds]
    if(p.type==='SER'){
      // Keep the two same-net terminals apart and clear of the other turns.
      const [a,b]=lines.slice(-2)
      for(const [i,t] of [a,b].entries()){
        const others=r.lines.slice(i?0:1,i?-1:undefined)
        const sep=clearance([...others,{...t,net:'end'},{...bounds[i],net:'end'},i?a:b,bounds[1-i]],false)
        if(sep<p.minG-1e-6)problems.push('蛇形端子间距不足，请减小焊盘或增加段间距')
      }
    }
    const gap=Math.min(r.gap,clearance(check,false))
    if(gap<p.minG-1e-6)problems.push('引线或焊盘安全包络间距不足，请缩小焊盘、减小线宽或加长引线')
    const width=Math.max(r.width,...pads.map(t=>2*Math.abs(t.x)+pw))
    const height=Math.max(r.height,...pads.map(t=>2*Math.abs(t.y)+ph))
    if(width>p.W||height>p.H)problems.push('含端子需居中空间 '+Math.ceil(width)+' × '+Math.ceil(height)+' μm')
    const board=fab?layout(p,width,height,problems,r):null
    if(board&&lead<=fab.expand)problems.push('开窗外扩须小于引出长度，避免连到焊盘')
    return {...r,p,lines,pads,problems:[...new Set(problems)],width,height,board,area:null}
  }
  function design(p){
    if(p.coupon===true)return wiredCoupon(p)
    if(p.board!=null&&(!p.contacts||typeof p.board!=='object'))throw Error('制板模式需要接线参数')
    if (!Object.hasOwn(types,p.type)) throw Error('模板无效')
    for(const key of Object.keys(defaults).slice(1)){
      if(!Number.isSafeInteger(p[key]) || p[key]<1 || p[key]>1000000) throw Error('尺寸须为 1–1,000,000 μm 的整数')
    }
    if(p.contacts!=null){

      const c=p.contacts
      for(const k of ['pw','ph','lead','lw','offset']){
        if(!Number.isSafeInteger(c[k])||Math.abs(c[k])>1000000||(k!=='offset'&&c[k]<1))throw Error('接线尺寸须为正整数，偏移可为零或负整数（μm）')
      }
      if(p.type!=='IDE')return route(p)
      if(c.lw>Math.min(p.b,c.pw,c.ph))throw Error('引出线宽不能超过汇流条宽或焊盘短边')
      if(2*Math.abs(c.offset)+c.lw>(p.n-1)*(p.w+p.g))throw Error('偏移过大，请将引出线移回汇流条直线段')
    }
    if(types[p.type].advanced)return advanced(p)
    if(p.n<2||p.n>120) throw Error('叉指总数限 2–120')
    const {w,g,n,l,b,W,H}=p, lines=[], problems=[]
    function add(net,x,y,X,Y,d){ lines.push({net,x,y,X,Y,d}) }
    if (p.type==='IDE'){
      // l is the overlapping length of adjacent fingers.
      const a=(l+2*g+b)/2, h=(n-1)*(w+g)/2
      for(const s of [-1,1]) add(s<0?'A':'B',s*a,-h,s*a,h,b)
      for(let i=0;i<n;i++){
        const s=i%2?1:-1, y=i*(w+g)-h
        add(s<0?'A':'B',s*a,y,-s*(l-w)/2,y,w)
      }
      if(b<w)problems.push('汇流条宽度须至少等于指宽')
      if(l<w)problems.push('交叠长度须至少等于指宽')
    }else{
      // WE, RE and CE are layout labels only. b is the CE width.
      add('WE',-w-g,-l/2,-w-g,l/2,w)
      add('RE',0,-l/2,0,l/2,w)
      const x=(w+b)/2+g
      add('CE',x,-l/2,x,l/2,b)
    }
    const extent=(u,v,s)=>Math.max(...lines.map(t=>Math.max(s*t[u],s*t[v])+t.d/2))
    const left=extent('x','X',-1),top=extent('y','Y',-1)
    let width=left+extent('x','X',1),height=top+extent('y','Y',1)
    for(const t of lines){
      for(const k of ['x','X'])t[k]+=left-width/2
      for(const k of ['y','Y'])t[k]+=top-height/2
    }
    if(width>W||height>H)problems.push('超出基底，至少需要 '+width+' × '+height+' μm')
    if(Math.min(w,b)<p.minW) problems.push('最小线宽低于设定值 '+p.minW+' μm')
    // Exact distance between axis-aligned segment capsules on different nets.
    function sep(a,A,b,B){return Math.max(0,Math.min(a,A)-Math.max(b,B),Math.min(b,B)-Math.max(a,A))}
    let gap=Infinity
    lines.forEach((a,i)=>lines.slice(i+1).forEach(c=>{
      if(c.net===a.net)return
      const dx=sep(a.x,a.X,c.x,c.X),dy=sep(a.y,a.Y,c.y,c.Y)
      gap=Math.min(gap,Math.hypot(dx,dy)-(a.d+c.d)/2)
    }))
    if(gap<=0)problems.push('不同电极发生短接')
    else if(gap<p.minG)problems.push('净间距 '+gap+' μm 低于设定值 '+p.minG+' μm')
    const pads=[],area=projection(p,lines,width,height)
    if(p.contacts){
      const {pw,ph,lead,lw,offset}=p.contacts
      const half=width/2
      for(const sign of [-1,1]){
        const net=sign<0?'A':'B',x=sign*(half+lead+pw/2),y=sign*offset
        add(net,sign*(half-b/2),y,x,y,lw)
        pads.push({net,num:sign<0?'1':'2',x,y,w:pw,h:ph})
        if(area)area.nets[net]+=(lead*lw+pw*ph)/1e6
      }
      width+=2*(lead+pw);height=Math.max(height,2*Math.abs(offset)+ph)
      if(lw<p.minW)problems.push('引出线宽低于最小线宽')
      if(width>W||height>H)problems.push('含焊盘至少需 '+width+' × '+height+' μm 基底')
      if(area){
        area.total=area.nets.A+area.nets.B
        area.coverage=width>W||height>H?null:area.total*1e8/(W*H)
      }
    }
    const board=p.board?layout(p,width,height,problems):null
    return {p,lines,pads,width,height,gap,problems,area,board}
  }
  function batch(p,start,end,step){
    if(![start,end,step].every(x=>Number.isSafeInteger(x)&&x>0&&x<=1000000)||end<start||(end-start)%step|| (end-start)/step>=50)
      throw Error('请输入正整数，终点须按步长到达，最多 50 组')
    return Array.from({length:1+(end-start)/step},(_,i)=>{
      const g=start+i*step
      try{return design({...p,g})}
      catch(e){throw Error(p.type+'-'+String(i+1).padStart(3,'0')+'（净距 '+g+' μm）'+e.message)}
    })
  }
  return {defaults,terminals,design,batch,types,boardDefaults,boardSvg}
})()
if(typeof module!=='undefined')module.exports=EC

