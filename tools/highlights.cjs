// Supplement the reel with the rival, shield, repair, night run and drone
// sequence. Input and frame indices are deterministic and use a fresh save.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs')
const {setup,macChrome,pics,offline}=require('./check.cjs')
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||(fs.existsSync(macChrome)?macChrome:undefined),args:['--enable-unsafe-swiftshader']})
 try{
    const {p,play,click,key,start,finish}=await setup(browser,false)
    await p.setViewportSize({width:1600,height:900})
    await p.evaluate(async offline=>{
       const root=offline?'mini4wd/src/':'./src/'
       window.app=(await import(root+'main.js')).app
       window.Circuit=(await import(root+'track.js')).Circuit
       app.settings.quality=1
       app.settings.sound=false
       app.resize()
    },offline)
    await play(8);await click('#openKit');await play(22);await click('#buildKit');await play(81);await start()
    const reset=async(model,course,weather,seed,offset)=>{
       await p.evaluate(([model,course,weather,seed,offset])=>{
          const a=app
          a.clear();a.director.hide();a.pick(model,true)
          const tr=a.tr=new Circuit(course)
          const g=a.g=new a.g.constructor({model,course,circuit:tr,weather,seed})
          if(offset>200){
             while(g.p.s<offset||g.p.rebuild||g.p.fall){
                g.advance(.05,{gas:true})
                g.events.length=0
             }
          }else g.advance(offset,{gas:true})
          g.events.length=0;a.lastWreck=-3
          a.world.setup(g);a.hud.load(model,tr);a.goto('run');a.grid=0
          a.world.follow(g,a.w,a.h,1,0,0);a.draw(0)
       },[model,course,weather,seed,offset])
       await p.keyboard.up('w');await p.keyboard.down('w')
    }
    const seq=async steps=>{
       let passed=0
       for(const [frame,name,input] of steps){
          if(frame>passed)await play(frame-passed,1000/60)
          if(name)await pics(p,name)
          if(input)await input()
          passed=frame
       }
    }
    await reset(0,4,1,150,5.85)
    await seq([[65,'duel'],[83,'keyboard-defense'],[88,null,()=>key('q')],[98,'counter'],[172,'shield']])
    assert(await p.evaluate(()=>app.g.stats.parries>0))
    await reset(7,4,1,9,5.5)
    await seq([[200,'rebuild'],[259,'revive'],[350]])
    assert(await p.evaluate(()=>app.g.stats.revives===1&&!app.g.p.rebuild))
    await reset(4,4,1,149,808)
    await seq([[72,null,()=>key('Space')],[97,'drone'],[146]])
    assert(await p.evaluate(()=>app.g.stats.drones===1))
    await reset(6,3,1,1,1197)
    await seq([[36,null,async()=>{await p.keyboard.down('a');await p.keyboard.down('e')}],
       [73,'night-blue'],[96,'night-purple'],[144,'night-gold'],
       [157,null,async()=>{await p.keyboard.up('e');await p.keyboard.up('a')}],[179,'night-jet']])
    assert(await p.evaluate(()=>app.g.stats.goldDrifts===1))
    await finish()
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,630));process.exitCode=1})
