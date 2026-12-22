const {chromium,webkit}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
const base=process.argv[2]||'http://127.0.0.1:8955/'
const n=Number(process.env.SEATS||3)
const time=Number(process.env.DURATION||5600)
const chromePath=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const launch=()=>chromium.launch({headless:true,executablePath:fs.existsSync(chromePath)?chromePath:undefined,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const a=[],errors=[],browsers=[]
;(async()=>{
 try{
   const browser=await launch(),other=process.env.WEBKIT?await webkit.launch({headless:true}):await launch()
   browsers.push(browser,other)
   async function load(i){
      const p=await (i%2?other:browser).newPage()
      await p.route('**/favicon.ico',route=>route.fulfill({status:204}))
      p.on('pageerror',e=>errors.push(e.message.slice(0,110)))
      p.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,135))})
      p.setDefaultTimeout(28000)
      await p.goto(new URL('game.css',base).href)
      await p.evaluate(async({base,i,rtc})=>{
          const {RoomClient}=await import(base+'src/room-service.js')
          const {NetworkHeat}=await import(base+'src/network-heat.js')
          window.last=[]
          window.r=new RoomClient({rtc,change:()=>{if(!window.heat&&r.racing)window.heat=new NetworkHeat(r.info,r.members,r.seat,r.logs)},notice:s=>last.push(s),closed:s=>last.push(s)})
          window.tick=setInterval(()=>{
              if(!r.racing||!window.heat||r.frame<=heat.tick)return
              const f=r.frame,prev=heat.tick,button=prev<27&&f>=27&&i===0?1024:prev<192&&f>=192&&i===1?512:0
              r.sample(f,{gas:true,turn:Math.floor(f/48+i)%3-1},button)
              heat.runThrough(f);heat.g.events.length=0
          },17)
      },{i,base,rtc:!process.env.RELAY})
      a[i]=p
   }
   await Promise.all(Array.from({length:n+1},(_,i)=>load(i)))
   const code=await a[0].evaluate(async()=>{await r.connect('open',{course:4,weather:0,name:'雷霆',spec:0});return r.id})
   assert(code.length===8)
   await Promise.all(a.slice(1,n).map((p,i)=>p.evaluate(async({i,code})=>{await r.connect('join',{code,name:'飞驰'+(i+1),spec:(i+1)%8})},{i,code})))
   const group=a.slice(0,n)
   const all=fn=>Promise.all(group.map((p,i)=>fn(p,i)))
   const wait=fn=>all(p=>p.waitForFunction(fn,null,{timeout:24000}))
   await a[0].waitForFunction(n=>r.members.length===n,n)
   if(n===10){
       const msg=await a[n].evaluate(async code=>{try{await r.connect('join',{code,name:'后备',spec:2});return 'admitted'}catch(e){return e.message}},code)
       assert.equal(msg,'full')
   }
   console.log('grid',n,'remote sessions',n,'11th refused',n===10)
   await a[0].evaluate(()=>r.request('prep',{course:4,weather:0}))
   await wait(()=>r.info.phase==='prep')
   if(!process.env.RELAY)await a[0].waitForFunction(()=>r.lines.fast,null,{timeout:11500}).catch(()=>{})
   console.log('room',await a[0].evaluate(()=>[r.info.phase,r.members.map(m=>m.direct),r.left.toFixed(),r.lines.fast]))
   await all((p,i)=>p.evaluate(i=>r.request('kit',{spec:i%8,ready:true}),i))
   await wait(()=>!!window.heat&&r.racing)
   await wait(()=>window.heat.tick>0)
   console.log('start ticks',await all(p=>p.evaluate(()=>heat.tick)))
   await a[0].waitForTimeout(time)
   const snap=await all(p=>p.evaluate(()=>({slot:r.seat,fast:r.lines.fast,ack:r.logs.ack.slice(0,r.members.length),rtt:r.rtt,rewinds:heat.rollbackCount,issues:last,ko:heat.actors[0].stats.wrecks,total:heat.actors.length})))
   console.log(JSON.stringify(snap.slice(0,2)))
   console.log('rtc',snap.filter(s=>s.fast).length,'/',n)
   assert(snap.every(s=>s.total===n&&s.ack.every(t=>t>=time*.055)&&!s.issues.length))
   if(process.env.MUSTDIRECT)assert(snap.every(s=>s.fast))
   if(process.env.RELAY)assert(!snap.some(s=>s.fast))
   await all(p=>p.evaluate(()=>clearInterval(window.tick)))
   await a[0].waitForTimeout(2500)
   const finish=await all(p=>p.evaluate(()=>{
       heat.runThrough(1450)
       return [r.logs.counts(),heat.scores(),heat.actors.map(g=>Math.round(g.p.s*100))]
   }))
   for(const row of finish)assert.deepEqual(row,finish[0])
   assert.deepEqual(errors,[])
   console.log('PASS · same positions, counts and scores in independent browsers')
 }finally{
   for(const p of a)if(p)await p.evaluate(()=>window.r?.leave()).catch(()=>{})
   await Promise.all(browsers.map(b=>b.close()))
 }
})().catch(e=>{console.error(e.stack?.slice(0,830));process.exitCode=1})
