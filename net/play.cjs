const {assert,base,launch,player,run,errors,targets}=require('./screen.cjs')
run(async()=>{
 const b=await launch(),second=await launch(!!process.env.WEBKIT)
 const p=await player(b,0,'host','疾风')
 const count=Number(process.env.SEATS||3)
 await p.waitForTimeout(480)
 await p.snap('connect')
 await p.hit('#createRoom');await p.see('#roomCode')
 const code=(await p.read('#roomCode')).replace(/\s/g,'')
 assert.equal(code.length,8)
 await p.hit('[data-action=netCourse][data-id="4"]')
 await p.hit('[data-action=netWeather][data-id="1"]')
 await p.waitForTimeout(680)
 await p.snap('alone')
 assert(await p.locator('#startPrep').isDisabled())
 const link=new URL(base);link.search='?mode=online';link.hash='room='+code
 const q=await player(second,1,'guest','白浪',link.href)
 await q.waitForTimeout(520);await q.snap('invite')
 await q.hit('#joinRoom');await q.see('#roomCode')
 const r=await player(b,2,'tablet','黑曜',base+'?mode=online')
 await r.fill('#inviteInput',code)
 await r.hit('#joinRoom');await r.see('#roomCode')
 const racers=[p,q,r]
 const peers=[]
 if(count>3)await Promise.all(Array.from({length:count-3},async(_,j)=>{
    const tab=await second.newPage()
    peers.push(tab)
    await tab.route('**/favicon.ico',route=>route.fulfill({status:204}))
    tab.on('pageerror',e=>errors.push(e.message.slice(0,185)))
    await tab.goto(base+'game.css')
    await tab.evaluate(async({base,code,j,rtc})=>{
       const {RoomClient}=await import(base+'src/room-service.js')
       const {NetworkHeat}=await import(base+'src/network-heat.js')
       const i=j+1
       const nick=['墨镰','冰河','风暴','爆音','寒山','羽翼','雷队'][j]
       window.room=new RoomClient({rtc,change:old=>{
          if(room.info.phase==='prep'&&old.phase!=='prep'){
             room.request('kit',{spec:i,ready:true})
          }
          if(room.racing&&!window.engine)window.engine=new NetworkHeat(room.info,room.members,room.seat,room.logs)
       }})
       await room.connect('join',{code,name:nick,spec:i})
       const next=()=>setTimeout(frame,28)
       function frame(){
          if(!window.engine||!room.racing||room.frame<=engine.tick){next();return}
          const n=room.frame,button=(engine.tick<i*165&&n>=i*165||Math.floor((n+i*162)/3800)>Math.floor((engine.tick+i*162)/3800))?1024:0
          room.sample(n,{gas:true,turn:Math.sin(Math.floor((n+i*41)/193)*22.1)*.45},button)
          engine.runThrough(n);engine.g.events.length=0
          next()
       }
       frame()
    },{base,code,j,rtc:!process.env.RELAY})
 }))
 await p.waitForFunction(n=>window.a.club.client?.members.length===n,count,{timeout:26000})
 await p.waitForTimeout(1970)
 console.log('lobby',await p.evaluate(()=>[a.club.client.lines.fast,a.club.client.members.map(m=>[m.name,m.direct])]))
 await Promise.all(racers.map(v=>v.snap('lobby')))
 if(process.env.LAYOUT){
   for(let i=0;i<targets.length;i++){await p.size(i);await p.geometry('lobby'+i);await p.snap('lobby'+i)}
   await p.size(0)
 }
 await p.hit('#startPrep')
 await Promise.all(racers.map(v=>v.see('#garageClock')))
 const pitDate=Date.now()
 await q.hit('#roster [data-id="6"]')
 await r.hit('#roster [data-id="7"]')
 await q.waitForTimeout(710)
 await Promise.all(racers.map(async(v,i)=>{
   await v.snap('box')
   await v.hit('#openKit');await v.see('#buildKit')
   await v.waitForTimeout(360)
   await v.snap('tray')
   await v.hit('#buildKit');await v.see('#start')
   await v.waitForTimeout(275)
   await v.snap('pit')
 }))
 await Promise.all(racers.map(v=>v.waitForFunction(()=>a.club.client?.self.spec===a.club.spec)))
 // Change a real stock part, confirm it reached the host, then cancel and
 // re-confirm readiness before the last driver locks in.
 await p.hit('.socket[data-id="1"]')
 await p.waitForFunction(()=>a.settings.career.garage[0].loadout[0]===1)
 await q.waitForFunction(()=>((a.club.client.members[0]?.spec>>3)&3)===1)
 await q.hit('#start');await q.see('#readySeconds');await q.waitForTimeout(730);await q.snap('ready')
 await q.hit('#backToPit')
 await q.waitForFunction(()=>a.club.client?.self.ready===0)
 await q.hit('#start');await q.see('#readySeconds')
 await p.hit('#start')
 if(!process.env.TIMEOUT)await r.hit('#start')
 console.log('ready',Math.round((Date.now()-pitDate)/1000))
 if(process.env.TIMEOUT){
   await r.waitForFunction(()=>a.club.client?.left<4000&&a.club.client.info.phase==='prep')
   await r.snap('countdown')
 }
 await Promise.all(racers.map(v=>v.waitForFunction(()=>a.state==='run'&&!a.busy,null,{timeout:39000})))
 const duration=(Date.now()-pitDate)/1000
 if(process.env.TIMEOUT)assert(duration>=31&&duration<50,'prep and lights '+duration)
 const initial=await Promise.all(racers.map(v=>v.evaluate(()=>[a.g.cars.length,a.g.road.id,a.g.model,a.g.net.tick,a.club.client.lines.fast])))
 console.log('start',duration,initial)
 assert.deepEqual(initial.map(x=>x[2]),[0,6,7])
 for(const v of racers)assert.equal(await v.evaluate(()=>a.g.net.seats[0].loadout[0]),1)
 assert(initial.every(x=>x[0]===count&&x[1]===4))
 await p.keyboard.down('w')
 await p.waitForTimeout(340)
 await Promise.all(racers.map(v=>v.snap('field')))
 await p.keyboard.press('f')
 await p.waitForTimeout(840)
 await Promise.all(racers.map(v=>v.snap('run')))
 await q.waitForTimeout(1160);await q.hit('.ability:last-child')
 await r.waitForTimeout(870);await r.hit('.ability:last-child')
 await p.waitForTimeout(950)
 await Promise.all(racers.map(v=>v.snap('press')))
 await p.keyboard.up('w')
 console.log('early stats',await p.evaluate(()=>a.g.net.actors.map(g=>[g.model,g.stats.wrecks,g.p.v.toFixed(),g.p.s.toFixed()])))
 if(process.env.CHECK_RETURN){
    await q.reload({waitUntil:'domcontentloaded'})
    await q.waitForFunction(()=>document.querySelector('#game')?.dataset.screen==='run',null,{timeout:32000})
    await q.evaluate(async()=>{window.a=(await import('./src/main.js')).app})
    console.log('rejoined',await q.evaluate(()=>[a.club.client.seat,a.g.net.tick,a.g.model]))
    assert.equal(await q.evaluate(()=>a.g.model),6)
 }
 if(process.env.FULL_RACE){
   for(let j=0;j<4;j++){
     await p.waitForTimeout(14700)
     if(await p.evaluate(()=>a.club.view==='result'))break
     if(j%2===0)await r.hit('.ability:last-child')
     else await p.keyboard.press('f')
     await q.hit('.ability:last-child')
     await p.waitForTimeout(980)
     console.log('at',(await p.evaluate(()=>[Math.round(a.g.p.s),a.g.p.rank,a.g.stats.wrecks,a.g.stats.deaths,a.club.client.failures,a.club.client.lines.fast])))
   }
   await Promise.all(racers.map(v=>v.waitForFunction(()=>a.club.view==='result',null,{timeout:183000})))
   await p.waitForTimeout(930)
   await Promise.all(racers.map(v=>v.snap('result')))
   const scores=await Promise.all(racers.map(v=>v.evaluate(()=>a.club.client.info.scores)))
   assert.deepEqual(scores[1],scores[0]);assert.deepEqual(scores[2],scores[0])
   assert.equal(scores[0].length,count)
   assert.equal(await p.locator('.cp-trophy').count(),3)
   assert((await p.read('.cp-personal')).includes('击杀'))
   console.log('scores',JSON.stringify(scores[0]))
   console.log('per driver',await Promise.all(racers.map(v=>v.evaluate(()=>a.club.heat.scores().map(x=>x[1])))))
   if(process.env.LAYOUT){
      for(let i=0;i<targets.length;i++){await p.size(i);await p.geometry('result'+i);await p.snap('result'+i)}
      await p.size(0)
   }
   await p.hit('#raceAgain')
   await Promise.all(racers.map(v=>v.see('#roomCode')))
   await p.waitForTimeout(500)
   assert.equal((await p.read('#roomCode')).replace(/\s/g,''),code)
   console.log('rematch',await p.read('#seatCount'))
 }
 console.log('PASS · 3 interactive views + '+peers.length+' controllers in independent browser sessions')
}).catch(e=>{console.error(e.stack?.slice(0,1040));process.exitCode=1})
