// Exercise the actual garage, menus, keyboard and touch controls. Advance
// uneventful laps with the normal simulation. Never grant stars artificially.
const assert=require('node:assert/strict')
const {chromium,webkit}=require('playwright')
const {setup,pics,macChrome,offline,safari}=require('./check.cjs')
const fs=require('node:fs')

async function test(browser,phone){
 const {p,center,click,text,state,shown,key,play,ready,check,finish}=await setup(browser,phone)
 const ss=async name=>{
    await p.evaluate(()=>window.natural())
    await pics(p,(phone?'phone-':'')+name)
 }
 const attach=async()=>{
    await p.evaluate(async offline=>{
       const base=offline?'mini4wd/src/':'./src/'
       window.a=(await import(base+'main.js')).app
       window.standings=(await import(base+'career.js')).board
    },offline)
    await play(8)
 }
 const select=async sel=>{
    await p.locator(sel).first().evaluate(b=>b.scrollIntoView({block:'nearest',behavior:'instant'}))
    await click(sel)
 }
 const action=async label=>{
    await select('#content [data-action='+label+']')
    await play(3)
 }
 const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('mini4wd-save-v3')))
 const controls=()=>p.locator('#controls .ability').evaluateAll(ns=>ns.map(n=>n.getAttribute('aria-keyshortcuts')))
 const keyboardLayouts=async armed=>{
    const original=p.viewportSize()
    for(const [width,height] of [[640,360],[800,600],[850,490],[1024,450],[1120,768],[768,1024],[390,844],[1366,768]]){
       await p.setViewportSize({width,height})
       await p.evaluate(()=>window.natural())
       await play(1,0)
       assert(await shown('#driftKey'))
       assert.match(await text('#driftKey'),/E.*漂移/)
       const ids=['#meter','#controls','.key-help']
       const bounds=await p.evaluate(ids=>ids.map(s=>document.querySelector(s).getBoundingClientRect().toJSON()),ids)
       for(const [i,r] of bounds.entries()){
          const why=ids[i]+' at '+width+'×'+height+' '+JSON.stringify(r)
          assert(r.left>=-.5&&r.right<=width+.5&&r.top>=0&&r.bottom<=height+.5,why)
          for(const q of bounds.slice(i+1)){
             assert(Math.min(q.right,r.right)-Math.max(q.left,r.left)<1||Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)<1,why+' overlaps '+JSON.stringify(q))
          }
       }
       if(width===800||width===768||width===640)await ss((armed?'armed-':'stock-')+width)
    }
    await p.setViewportSize(original)
    await play(1,0)
 }
 const grid=async(sel)=>{
    await select(sel)
    for(let i=0;i<190;i++){
       await play(1)
       if(!await shown('#boot'))break
       if(i===1)await ss('load')
       await p.waitForTimeout(67)
    }
    assert.equal(await state(),'grid')
    await play(3)
    await check()
 }
 const podium=async()=>{
    const report=await p.evaluate(()=>({
       actual:[...document.querySelectorAll('.ceremony li')].sort((x,y)=>x.dataset.rank-y.dataset.rank).map(x=>+x.dataset.driver),
       expected:(a.heatResult?.final?standings(a.settings.career.cup):a.g.order).slice(0,3).map(c=>c.id)
    }))
    assert.equal(report.actual.length,3)
    assert.deepEqual(report.actual,report.expected)
    assert(await shown('#rostrum'))
    assert(await shown('[data-action=tryCar]'))
 }
 const runToFlag=async name=>{
    const res=await p.evaluate(()=>{
       const g=a.g
       for(let j=0;!g.ended&&j<4100;j++){
          if(!g.cut&&!g.lock){
             if(g.link.ready&&!g.link.guided&&g.link.age>.445)g.command(3)
             if(!g.powers[3].left)g.command(3)
             if(g.weapon&&!g.powers[1].left)g.command(1)
             if(!g.powers[0].left&&g.time>6)g.command(0)
             if(!g.powers[2].left&&g.time>10)g.command(2)
          }
          g.advance(.071,{gas:true,turn:0})
          if(j%75===0)g.events.length=0
       }
       if(!g.ended)throw Error('Timed out')
       a.tick(.015);a.draw(.015)
       return {model:g.model,rank:g.p.rank,casts:g.stats.casts,links:g.stats.chases,
         distance:g.p.s,trial:g.trial?g.ticks-g.trial.from*120:0,stars:g.award?.total,heats:a.settings.career.cup?.rounds.length}
    })
    console.log(name,JSON.stringify(res))
    await play(36);await check()
    assert.equal(await state(),'results')
    if(!res.trial)await podium()
    await ss(name)
    return res
 }
 await attach()
 await click('#roster .option[data-id="5"]');await play(14)
 await click('#openKit');await play(19);await click('#buildKit');await play(78)
 assert.equal(await text('#weaponName'),'大钢牙')
 assert.match(await text('#weaponState'),/2 星解锁/)
 await click('#armory');await play(5);await ss('locked');await check()
 assert.match(await text('#fitWeapon'),/查看专属挑战/)
 await select('#fitWeapon');await play(2)
 assert.equal(await text('#title'),'专属挑战')
 await click('#close')
 await click('#start');await click('#cupCar');await grid('#content [data-action=heat]')
 assert.deepEqual(await controls(),['Shift 1','Q 3','F 4'])
 if(!phone){
    await keyboardLayouts(false)
    assert.match(await text('.weapon-preview'),/大钢牙/)
    await click('.weapon-preview');assert.match(await text('#toast'),/2 星解锁/)
    await key('x');await key('2');await key('g');await key('5')
    assert.equal(await p.evaluate(()=>a.hud.guide.queued),-1)
    await key('f')
    await p.keyboard.down('e')
    assert.deepEqual(await p.evaluate(()=>[a.input().drift,a.hud.guide.queued]),[true,3])
    assert(await p.locator('#driftKey').evaluate(e=>e.classList.contains('held')))
    await p.keyboard.down('j')
    await p.keyboard.up('e')
    assert.match(await text('#driftKey'),/J.*漂移/)
    assert.deepEqual(await p.evaluate(()=>[a.input().drift,a.hud.guide.queued]),[true,3])
    await p.keyboard.up('j')
    assert.match(await text('#driftKey'),/E.*漂移/)
    assert.deepEqual(await p.evaluate(()=>[a.input().drift,a.hud.guide.queued]),[false,3])
 }
 await play(41)
 assert.equal(await state(),'run')
 if(phone)await click('.ability[data-id="3"]')
 const first=await runToFlag('podium')
 assert(first.heats===1&&first.stars>=2&&first.links>0&&first.casts[1]===0)
 assert.match(await text('.prize-line'),/大钢牙/)
 const score=(await stored()).career
 const places=await text('.ceremony')
 await action('loans')
 assert.equal(await p.locator('.loans button').count(),7)
 await ss('loans')
 await grid('.loans [data-action=tryCar][data-id="6"]')
 await play(25)
 assert.equal(await state(),'run')
 assert.deepEqual(await controls(),['Shift 1','Q 3','F 4'])
 assert(!await shown('.weapon-preview'))
 await ss('trial')
 const trial=await runToFlag('trial-result')
 assert(trial.model===6&&Math.abs(trial.trial-2400)<1e-7)
 assert.deepEqual((await stored()).career,score)
 await action('raceRecord')
 await podium()
 assert.equal(await text('.ceremony'),places)
 await action('fitPrize');await play(12)
 assert.equal(await text('#weaponState'),'可装备')
 assert.equal(await text('#title'),'武器改装')
 await check();await ss('armory')
 await select('#fitWeapon');await play(12)
 assert.equal(await text('#weaponState'),'已装备')
 await click('#armory');await play(2);await select('#fitWeapon');await play(12)
 assert.equal(await text('#weaponState'),'可装备')
 if(!phone){
    const x=await center('#armory'),y=await center('#spin')
    await p.mouse.move(x.x,x.y);await p.mouse.down()
    await p.mouse.move(y.x,y.y,{steps:10});await play(4);await ss('drag')
    await p.mouse.up()
 }else{
    await click('#armory');await play(4);await select('#fitWeapon')
 }
 await play(16)
 assert.equal(await text('#weaponState'),'已装备')
 assert((await stored()).career.garage[5].weapon)
 await click('.socket[data-id="2"]');await play(16)
 assert.equal((await stored()).career.garage[5].loadout[0],2)
 await p.reload({waitUntil:'load'});await ready();await attach()
 await click('#roster .option[data-id="5"]');await play(9)
 await click('#useKit');await play(17);await check();await ss('workshop')
 assert.equal(await text('#weaponState'),'已装备')
 assert.equal(await p.locator('.socket[data-id="2"]').getAttribute('aria-pressed'),'true')
 await click('#start');await click('#cupCar');await grid('#content [data-action=heat]')
 assert.deepEqual(await controls(),['Shift 1','X 2','Q 3','F 4'])
 assert(!await shown('.weapon-preview'))
 await ss('armed-grid')
 if(phone){
    await play(36)
    await click('.ability[data-id="1"]')
 }else{
    await keyboardLayouts(true)
    assert.match(await text('#skillCue'),/大钢牙/)
    await key('2');await play(2)
    assert.equal(await p.evaluate(()=>a.hud.guide.queued),1)
    await key('x')
    assert.equal(await p.evaluate(()=>a.hud.guide.queued),-1)
    await p.keyboard.down('x')
    assert.deepEqual(await p.evaluate(()=>[a.hud.guide.queued,a.input().drift]),[1,false])
    await p.keyboard.up('x');await play(35)
 }
 await play(4)
 assert(await p.evaluate(()=>a.g.cut?.weapon))
 await ss('fang-cut')
 await play(17)
 assert.equal(await p.evaluate(()=>a.g.stats.casts[1]),1)
 await ss('fang')
 await play(13)
 assert(!await p.evaluate(()=>a.input().drift))
 await play(56)
 await ss('armed-race');await check()
 if(phone){
    for(const [width,height] of [[320,568],[768,1024],[1024,768],[844,390],[667,375],[1366,1024],[412,915],[390,844]]){
       await p.setViewportSize({width,height});await p.waitForTimeout(145);await play(4);await check()
       if(width===844)await ss('landscape')
    }
 }
 const second=await runToFlag('second')
 assert(second.heats===2&&second.casts[1]>0)
 await grid('#content [data-action=heat]');await play(39)
 const third=await runToFlag('cup')
 assert.equal(third.heats,3)
 assert.equal((await stored()).career.seasons,1)
 assert.match(await text('#content'),/锦标赛总排名/)
 await action('home');await play(7)
 await click('#armory');await play(4);await select('#fitWeapon');await play(8)
 assert.equal((await stored()).career.garage[5].weapon,false)
 await click('#start');await click('#route');await grid('#launch')
 assert.deepEqual(await controls(),['Shift 1','Q 3','F 4'])
 await finish()
}
;(async()=>{
 const browser=safari?await webkit.launch():await chromium.launch({headless:true,
    executablePath:process.env.CHROME||(fs.existsSync(macChrome)?macChrome:undefined),args:['--enable-unsafe-swiftshader']})
 try{
   if(!process.env.PHONE)await test(browser,false)
   if(!process.env.DESKTOP)await test(browser,true)
 }finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,1500));process.exitCode=1})
