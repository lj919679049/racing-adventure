// Black-box browser tests. Only the frame clock changes. All driving uses
// actual pointer, touch and keyboard events on the same page players use.
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium,webkit}=require('playwright')
const file=path.resolve(__dirname,'../四驱大冒险.html')
const url=process.argv[2]||pathToFileURL(file).href
const offline=url.startsWith('file:')
const safari=process.env.BROWSER==='webkit'
const screenDir=process.env.SCREENSHOTS
const details=!!process.env.DETAIL
const full=!!process.env.FULL
const pics=async(p,name)=>{
 if(!screenDir)return
 fs.mkdirSync(screenDir,{recursive:true})
 await p.screenshot({path:path.join(screenDir,name+'.jpg'),quality:93})
}
const move=['冲锋龙卷风','音速风刃','烈焰飞墙','电光跑法','真空蜘蛛网','重锤震地','死亡之舞','合体气流']
const envChrome=process.env.CHROME
const macChrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
async function setup(browser,phone){
 const ctx=await browser.newContext({
   viewport:phone?{width:390,height:844}:{width:1366,height:768},
   hasTouch:phone,isMobile:phone,deviceScaleFactor:1,offline:offline&&!safari
 })
 if(offline&&safari)await ctx.route(/^https?:/,r=>r.abort())
 const errors=[],network=[]
 const p=await ctx.newPage()
 p.setDefaultTimeout(18000)
 p.on('pageerror',e=>errors.push(e.stack?.slice(0,430)||String(e)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,340))})
 p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())})
 await p.addInitScript(()=>{
   let f=0,n=1000,next=new Map()
   const raf=requestAnimationFrame
   window.natural=()=>new Promise(r=>raf(r))
   window.requestAnimationFrame=fn=>{next.set(++f,fn);return f}
   window.cancelAnimationFrame=id=>next.delete(id)
   window.play=(frames,dt=80)=>{
     for(let i=0;i<frames;i++){
       n+=dt
       const list=next
       next=new Map()
       for(const fn of list.values())fn(n)
     }
   }
 })
 await p.goto(url,{timeout:60000,waitUntil:'load'})
 const ready=async()=>{
    await p.waitForFunction(()=>document.querySelector('#game')?.dataset?.screen==='home',null,{polling:40,timeout:26000}).catch(e=>{throw Error(e.message+' '+errors.join(' '))})
    await p.evaluate(()=>document.fonts.ready)
 }
 await ready()
 const play=(n=1,ms=80)=>p.evaluate(([n,ms])=>window.play(n,ms),[n,ms])
 const center=async selector=>{
    const target=p.locator(selector).first()
    if(selector.includes('option'))await target.evaluate(b=>b.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'}))
    const box=await target.boundingBox()
    assert(box,'Invisible '+selector)
    return {x:box.x+box.width*.5,y:box.y+box.height*.5}
 }
 const click=async sel=>{
   const {x,y}=await center(sel)
   if(phone)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)
 }
 const text=sel=>p.locator(sel).first().textContent()
 const state=()=>p.locator('#game').getAttribute('data-screen')
 const shown=sel=>p.locator(sel).first().isVisible()
 const key=s=>p.keyboard.press(s)
 const check=async()=>{
   assert.deepEqual(errors,[])
   const issues=await p.evaluate(()=>{
      const issues=[]
      const visible=[...document.querySelectorAll('button')].filter(b=>b.getClientRects().length&&!b.closest('[inert]')&&getComputedStyle(b).visibility==='visible'&&!b.disabled)
      for(const b of visible){
        if(b.closest('#modal'))continue
        const r=b.getBoundingClientRect()
        const strip=b.closest('#roster')?.getBoundingClientRect()
        if(strip&&(r.x+r.width/2<strip.x||r.x+r.width/2>strip.right))continue
        if((!strip&&(r.left<-.5||r.right>innerWidth+.5))||r.top<-.5||r.bottom>innerHeight+.5)issues.push('offscreen '+b.dataset.action+' '+b.dataset.id)
        const hit=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)
        if(getComputedStyle(b).pointerEvents!=='none'&&!b.contains(hit))issues.push('overlap '+b.outerHTML.slice(0,60))
      }
      if(document.querySelector('#panel').scrollWidth>document.querySelector('#panel').clientWidth+1)issues.push('modal overflow')
      for(const [a,b] of [['.brand h1','#nav'],['#controls','#stick'],['#stick','#jump'],['#controls','#jump'],['#controls','#rescue'],['#actions','#roster'],['#model','#roster'],['#model','#actions'],['#lap','#live-menu'],['#place','#lap'],['#notice','#forecast'],['#tally','#battle'],['#battle','#lap'],['#battle','#live-menu'],['#alert','#forecast'],['#alert','#battle'],['#scoreKD','#lap'],['#scoreKD','#battle'],['#scoreKD','#live-menu'],['#navigator','#tally'],['#navigator','#meter'],['#handbrake','#controls'],['#handbrake','#meter'],['#handbrake','#stick'],['#handbrake','#jump']]){
        const x=document.querySelector(a),y=document.querySelector(b)
        if(!x.getClientRects().length||!y.getClientRects().length)continue
        const r=x.getBoundingClientRect(),q=y.getBoundingClientRect()
        if(Math.min(q.right,r.right)-Math.max(q.left,r.left)>3&&Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>3)issues.push(a+' covers '+b+' at '+innerWidth+'x'+innerHeight+' by '+Math.round(r.right-q.left))
      }
      return issues
   })
   if(issues.length)await pics(p,'overlap-'+p.viewportSize().width)
   assert.deepEqual(issues,[])
 }
 const start=async(sel='#start')=>{
   if(sel==='#start'){
      if(!await shown('#launch')){await click('#start');await click('#route')}
      await click('#launch')
   }else await click(sel)
   for(let j=0;j<190;j++){
      await play(1)
      if(!await shown('#boot'))break
      await p.waitForTimeout(75)
   }
   assert.deepEqual(errors,[]);assert(!await shown('#boot'))
   assert.equal(await state(),'grid')
   await play(6)
   if(details)await pics(p,phone?'mobile-grid':'desktop-grid')
   await play(34)
   assert.equal(await state(),'run')
   assert((await text('#clock'))!=='00:00.00')
 }
 const finish=async()=>{
    if(offline)assert.deepEqual(network,[])
    assert.deepEqual(errors,[])
    console.log('  '+(phone?'Touch':'Desktop')+' OK · '+network.length+' HTTP(S) requests · '+errors.length+' errors')
    await ctx.close()
 }
 return {p,ctx,click,text,state,shown,key,play,start,ready,center,check,finish}
}
async function desktop(browser){
 const {p,ctx,click,text,state,shown,key,play,start,ready,check,finish}=await setup(browser,false)
 await play(14);await check();await pics(p,'garage')
 await click('#nav [data-action="sound"]')
 assert.equal(await p.locator('#nav [data-action=sound]').getAttribute('aria-pressed'),'false')
 await key('m')
 assert.deepEqual(await p.locator('#roster .option').evaluateAll(ns=>ns.map(n=>+n.dataset.id)),[0,6,7,1,2,3,4,5])
 for(const i of [1,2,3,4,5,6,7,0]){
   await click('#roster [data-id="'+i+'"]');await play(9)
   assert.equal(await text('#move'),move[i])
   assert.equal(await text('#carNo'),await text('#roster [data-id="'+i+'"] .carId'))
   assert((await text('#detail')).length>13)
   assert.equal(await p.locator('.option[aria-pressed=true]').getAttribute('data-id'),String(i))
   if(details)await pics(p,'garage-'+i)
 }
 await p.mouse.move(370,356);await p.mouse.down();await p.mouse.move(590,338,{steps:7});await p.mouse.up()
 await play(7);assert.equal(await text('#move'),move[5])
 await key('ArrowRight');await play(8);assert.equal(await text('#move'),move[0])
 assert(!await shown('#start'))
 await click('#nav [data-action=help]');await check()
 assert((await text('#content')).includes('磁力护航'))
 await key('Escape');await click('#nav [data-action=settings]')
 await click('[data-setting=quality]');await click('[data-setting=camera]');await click('[data-setting=camera]');await click('[data-setting=camera]')
 for(const weather of ['晴天','雨天','雪天','随机轮换']){
   await click('[data-setting=weather]');assert.equal(await text('[data-setting=weather]'),weather)
 }
 await check();await pics(p,'settings')
 await key('Escape')
 await p.mouse.click(404,348);await play(5);assert.equal(await p.locator('#home').getAttribute('data-mode'),'opening')
 await play(11);await check();await pics(p,'tray')
 assert.equal(await p.locator('#partNav button').count(),7)
 for(let i=0;i<7;i++){
    await click('#partNav [data-id="'+i+'"]')
    assert.equal(await text('#partId'),String.fromCharCode(65+i))
    assert((await text('#partDetail')).length>9)
 }
 await p.mouse.click(243,289);assert.equal(await text('#partId'),'A')
 await click('#buildKit');await play(16);await check();await pics(p,'exploded')
 assert(await shown('#skipBuild'));assert(!await shown('#start'))
 await play(56);assert(await shown('#start'));await check();await pics(p,'assembled')
 await p.mouse.move(347,356);await p.mouse.down();await p.mouse.move(496,305,{steps:7});await p.mouse.up()
 await play(9)
 assert.equal(await p.locator('.socket').count(),9)
 await click('#start');await pics(p,'choice');await check()
 assert.equal(await text('#title'),'选择赛事')
 await click('#route');await check();await pics(p,'courses')
 assert.deepEqual(await p.locator('.courses button').evaluateAll(ns=>ns.map(n=>+n.dataset.id)),[0,4,1,2,3])
 assert.match(await text('.track-num'),/8 km/)
 await click('[data-action=choose][data-id="4"]');assert.equal(await text('#routeTitle'),'日落港城')
 await click('[data-action=choose][data-id="3"]');assert.equal(await text('#routeTitle'),'霓虹夜城')
 await click('[data-action=choose][data-id="0"]')
 await start();await check()
 await p.keyboard.down('w');await p.keyboard.down('a');await play(7);await p.keyboard.up('a')
 await key('Space');await play(2)
 await click('#controls [data-id="0"]');await play(3)
 assert(await shown('.ability.cooling'))
 await pics(p,'launch')
 await key('f');await play(5)
 assert(await shown('#burst'))
 const frozen=await text('#clock')
 assert.match(frozen,/^\d{2}:\d{2}\.\d{2}$/)
 await pics(p,'freeze')
 await play(4);assert.equal(await text('#clock'),frozen)
 await key('p');assert.equal(await text('#title'),'比赛暂停')
 await play(23);assert.equal(await text('#clock'),frozen)
 await click('#content [data-action=resume]');await play(12)
 assert(!await shown('#burst'));assert.notEqual(await text('#clock'),frozen)
 assert(await shown('.ability:last-child.active'))
 await play(4)
 if(await shown('#shot')){
    await pics(p,'slow-motion')
    const value=await text('#slowRate')
    await key('p');await play(12)
    assert.equal(value,await text('#slowRate'))
    await click('#content [data-action=resume]')
    await play(12)
 }
 await pics(p,'tornado')
 await key('2');await play(15);await key('q');await play(4)
 assert.equal(await p.locator('.ability.cooling').count(),3)
 await key('c');await key('r');await play(4);await check()
 await key('c');await key('c')
 await key('Escape');await check();await pics(p,'paused')
 await click('#content [data-action=help]');await key('Escape')
 assert.equal(await text('#title'),'比赛暂停')
 await click('#content [data-action=resume]');await p.keyboard.down('w')
 if(full){
    console.time('Grand Prix')
    const shots=new Set()
    for(let j=0;j<225;j++){
       const current=await state()
       if(current==='results')break
       if(current==='run'&&!await shown('#burst')){
          if(j%2===0){await key('f');await play(3)}
          await key(['Shift','q'][j%2])
       }
       await play(10)
       const part=(await text('#distance')).slice(0,2)
       if(!shots.has(part)&&!await shown('#burst')){
          shots.add(part)
          if(details||['01','05','09','13'].includes(part))await pics(p,'section-'+part)
       }
       if(j%15===0)await check()
    }
    await p.keyboard.up('w')
    assert.equal(await state(),'results')
    const result=await text('#content')
    assert.match(result,/最高连破/)
    assert.match(result,/击破夜隼/)
    assert.equal(await text('#remaining'),'8.00 / 8.00 KM')
    console.timeEnd('Grand Prix');console.log('  '+result.replace(/\s+/g,' '))
    await check();await pics(p,'results')
    await start('#content [data-action=go]');await key('Escape')
 }else await key('p')
 await click('#content [data-action=home]')
 assert.equal(await state(),'home')
 if(details){
    for(const i of [1,2,3,4,5,6,7]){
       await click('#returnKit')
       await click('.option[data-id="'+i+'"]');await play(7)
       await click('#openKit');await play(15)
       await click('#buildKit');await play(6)
       if(i===1)await click('#skipBuild')
       else await play(64)
       assert(await shown('#start'))
       await click('#start');await click('#route');await click('[data-action=choose][data-id="'+(i%4+1)+'"]')
       await start()
       await key('4');await play(7)
       assert(await shown('#burst'))
       await pics(p,'ability-'+i+'-intro')
       await play(20);assert(!await shown('#burst'))
       assert((await text('#castName')).includes(move[i]))
       await pics(p,'ability-'+i+'-run')
       await key('Escape')
       await click('#content [data-action=home]')
    }
 }
 await click('#returnKit')
 assert.equal(await text('#collected'),'已组装 '+(details?8:1)+' / 8')
 await click('.option[data-id="2"]');await p.reload({waitUntil:'load'});await ready();await play(9)
 assert.equal(await text('#name'),'新三角箭')
 if(!details)await click('.option[data-id="0"]')
 assert(await shown('#useKit'));await click('#useKit');await play(8);assert(await shown('#start'))
 await click('#nav [data-action=record]');await check()
 if(full)assert.match(await text('.record-table'),/0[1-2]:[0-5]\d\.\d\d/)
 await finish()
}
async function mobile(browser){
 const {p,ctx,play,text,state,shown,click,center,start,check,finish}=await setup(browser,true)
 await play(12);await check();await pics(p,'mobile-menu')
 if(!safari){
   const cdp=await ctx.newCDPSession(p),origin=await center('#spin')
   const touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{...origin,x,id:1}]})
   await touch('touchStart',origin.x+62)
   for(let i=0;i<7;i++)await touch('touchMove',origin.x+42-17*i)
   await touch('touchEnd');await play(9)
   assert.equal(await text('#move'),move[6])
 }
 for(let i=0;i<8;i++){
    await click('.option[data-id="'+i+'"]');assert.equal(await text('#move'),move[i])
 }
 await play(8);await check()
 await click('#openKit');await play(14);await check();await pics(p,'mobile-tray')
 await click('#partNav [data-id="4"]');assert.equal(await text('#partId'),'E')
 await click('#buildKit');await play(16);await check();await pics(p,'mobile-assembly')
 await play(56);await check();assert(await shown('#start'))
 await click('#start');await click('#route');await pics(p,'mobile-course')
 await click('[data-action=choose][data-id="2"]')
 assert.equal(await text('#routeTitle'),'赤岩峡谷')
 await start();await play(14);await check();await pics(p,'mobile-racing')
 assert(await shown('#stick'))
 if(!safari){
    const cdp=await ctx.newCDPSession(p)
    const finger=async(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    const a={...await center('#stick'),id:11},b={...await center('#controls [data-id="0"]'),id:12}
    await finger('touchStart',a);a.x+=19;a.y-=17
    await finger('touchMove',a);await play(3)
    assert.match(await p.locator('#lever').getAttribute('style'),/translate/)
    await finger('touchStart',a,b);await play(3)
    assert(await shown('.ability:first-child.cooling'))
    await finger('touchEnd',a);await finger('touchEnd');await play(2)
    assert(!await p.locator('#lever').evaluate(e=>e.style.transform))
 }else await click('.ability:first-child')
 await play(6)
 await click('.ability:last-child');await play(7)
 assert(await shown('#burst'));await pics(p,'mobile-skill')
 await p.setViewportSize({width:844,height:390});await p.evaluate(()=>window.natural())
 await play(16);assert(!await shown('#burst'));await check()
 await pics(p,'touch-landscape')
 await click('#jump');await click('#rescue')
 await click('#live-menu [data-action=pause]')
 await check()
 await click('#content [data-action=home]');await play(7)
 await check();await pics(p,'landscape-menu')
 for(const [width,height] of [[320,568],[375,667],[568,320],[667,375],[844,390],[768,1024],[1024,768],[1440,900]]){
    await p.setViewportSize({width,height});await p.evaluate(()=>window.natural());await play(2);await check()
 }
 await click('#returnKit');await play(8)
 for(const [width,height] of [[320,568],[375,667],[568,320],[667,375],[844,390],[768,1024],[1024,768],[1440,900]]){
    await p.setViewportSize({width,height});await p.evaluate(()=>window.natural());await play(3);await check()
 }
 await finish()
}
// A repeatable duel on a clean profile. Use the actual offline modules and
// inputs. Substituting a fixed race seed makes the attack frames reproducible.
async function duel(browser){
 const {p,click,play,shown,key,text,ready,start,check,finish}=await setup(browser,true)
 const legacy={model:7,course:1,sound:false,weather:1,reduced:false,
   built:[true,false,false,false,false,false,true,true],
   records:{1:{time:28.45,rank:1,car:7,max:344}}}
 await p.evaluate(v=>{
   localStorage.removeItem('mini4wd-save-v3')
   localStorage.setItem('mini4wd-save-v1',JSON.stringify(v))
 },legacy)
 await p.reload({waitUntil:'load'});await ready();await play(9)
 assert.equal(await text('#collected'),'已组装 3 / 8')
 assert.equal(await text('#name'),'铁狼号')
 const migrated=await p.evaluate(()=>JSON.parse(localStorage.getItem('mini4wd-save-v3')))
 assert.equal(migrated.sound,false);assert.equal(migrated.replay,true)
 assert.deepEqual(migrated.records,{});assert.deepEqual(migrated.built,legacy.built)
 await click('#useKit');await play(7);await click('#start');await click('#route')
 assert.equal(await text('#routeTitle'),'蔚蓝海湾')
 await click('[data-action=choose][data-id="4"]')
 await start();await p.keyboard.down('w')
 const scenario=async (seed,seconds=0)=>{
    await p.evaluate(async([seed,seconds])=>{
       const a=(await import('mini4wd/src/main.js')).app
       const g=a.g=new a.g.constructor({model:7,circuit:a.tr,course:4,weather:1,seed})
       g.advance(seconds,{gas:true});g.events.length=0
       a.world.setup(g);a.hud.load(7,g.road);a.goto('run')
       a.world.follow(g,a.w,a.h,1,0,0)
       a.draw(0)
    },[seed,seconds])
 }
 const pause='#live-menu [data-action=pause]'
 const resume='#content [data-action=resume]'
 await scenario(9,5.5)
 await play(23,50)
 assert.match(await text('#alertName'),/原始战神.*后置空气炮/)
 assert.equal(await text('#alertAction'),'正在瞄准')
 await play(13,50)
 assert.equal(await text('#alertAction'),'换道或跳跃')
 assert(await shown('.ability.counterable'))
 await check();await pics(p,'mobile-lock')
 const layouts=async()=>{
    for(const [width,height] of [[320,568],[568,320],[844,390],[768,1024],[1024,768],[390,844]]){
       await p.setViewportSize({width,height})
       await p.evaluate(()=>window.natural());await play(2,0);await check()
    }
 }
 await layouts()
 assert.equal(await p.locator('#controls [data-id="1"]').count(),0)
 await click('#controls [data-id="2"]');await play(2,30)
 assert.equal(await text('#alertAction'),'护盾保护')
 await check();await pics(p,'mobile-counter')
 await scenario(9,5.5)
 await play(65,50)
 assert.equal(await text('#alertName'),'车身重组')
 assert.equal(await text('#deaths'),'1');assert.equal(await text('#kills'),'0')
 assert.equal(await p.locator('#armor').getAttribute('data-hp'),'0')
 assert.equal(await p.locator('.ability[aria-disabled=true]').count(),3)
 await check();await pics(p,'mobile-rebuild')
 const left=await text('#alertAction')
 await click(pause);await play(18,80)
 assert.equal(await text('#alertAction'),left)
 await click(resume);await p.keyboard.down('w');await play(22,50)
 assert.equal(await p.locator('#armor').getAttribute('data-hp'),'3')
 assert.equal(await text('#deaths'),'1')
 assert(await shown('#armor.shielded'));assert.match(await text('#notice'),/复活/)
 await check();await pics(p,'mobile-revive')
 await scenario(151,1.33)
 await key('f')
 await play(22,80)
 for(let i=0;i<54&&!await shown('#shot');i++)await play(1,60)
 assert(await shown('#shot'))
 await play(3,50)
 assert.match(await text('#finishMove'),/合体气流/)
 assert.equal(await text('#deaths'),'0');assert(Number(await text('#kills'))>0)
 assert(await shown('#knockout'));assert(await shown('#scoreKD'))
 await pics(p,'mobile-hit')
 assert.equal(await p.locator('.ability label').first().evaluate(n=>getComputedStyle(n).visibility),'hidden')
 await layouts()
 await click(pause);await click('#content [data-action=settings]')
 await click('[data-setting=replay]');assert.equal(await text('[data-setting=replay]'),'关闭')
 await key('Escape');await click(resume);await play(2)
 assert(!await shown('#shot'))
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('mini4wd-save-v1'))),legacy)
 await p.reload({waitUntil:'load'});await ready();await play(7)
 await click('#useKit');await click('#start');await click('#route')
 assert.equal(await text('#routeTitle'),'日落港城')
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('mini4wd-save-v3')).replay),false)
 console.log('  Legacy kits, fresh records, warnings, touch shield, paused rebuild, revival and slow motion OK')
 await finish()
}
// Drive the same two physical bends with the keyboard and with two fingers.
// A fixed seed keeps traffic, collisions and weather identical in both runs.
async function corners(browser,phone){
 const {p,ctx,click,play,start,text,shown,check,finish,center}=await setup(browser,phone)
 await play(14)
 await click('#roster [data-id="6"]');await play(9)
 await click('#openKit');await play(14);await click('#buildKit');await play(72)
 await click('#start');await click('#route');await click('[data-action=choose][data-id="4"]')
 await start()
 await p.evaluate(async()=>{
    const a=(await import('mini4wd/src/main.js')).app
    const g=a.g=new a.g.constructor({model:6,circuit:a.tr,course:4,weather:1,seed:4})
    g.advance(3.6,{gas:true});g.events.length=0
    a.world.setup(g);a.hud.load(6,g.road);a.goto('run')
    a.world.follow(g,a.w,a.h,1,0,0);a.draw(0)
 })
 const frames=n=>play(n,1000/60)
 let slide,release,stop
 if(phone&&!safari){
    const cdp=await ctx.newCDPSession(p)
    const finger=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    const origin=await center('#stick'),width=(await p.locator('#stick').boundingBox()).width
    const l={...origin,id:10,y:origin.y-width*.26},r={...await center('#handbrake'),id:11}
    await finger('touchStart',l)
    stop=()=>finger('touchEnd')
    slide=async dir=>{
       l.x=origin.x+dir*width*.32
       await finger('touchMove',l)
       await finger('touchStart',l,r)
       assert.equal(await p.locator('#handbrake').getAttribute('aria-pressed'),'true')
    }
    release=async()=>{
       await finger('touchEnd',r)
       l.x=origin.x
       await finger('touchMove',l)
       assert.equal(await p.locator('#handbrake').getAttribute('aria-pressed'),'false')
    }
 }else{
    await p.keyboard.down('w')
    slide=async dir=>{await p.keyboard.down(dir<0?'a':'d');await p.keyboard.down('e')}
    release=async dir=>{await p.keyboard.up('e');await p.keyboard.up(dir<0?'a':'d')}
 }
 const mark=phone?'mobile-':'desktop-'
 await frames(83)
 assert(await shown('#navigator'))
 assert.match(await text('#turnName'),/左/)
 assert(await shown('#slideCue'));assert.equal(await text('#slideCue'),phone?'左推 + 漂移':'按住 A + E')
 await pics(p,mark+'prompt')
 await slide(-1)
 await frames(32);assert.match(await text('#driftLabel'),/蓝焰/)
 await frames(16);assert.match(await text('#driftLabel'),/紫电/)
 await check();await pics(p,mark+'drift')
 await frames(27);assert.match(await text('#driftLabel'),/金焰/)
 await pics(p,mark+'gold')
 await frames(20);await release(-1)
 await frames(14);assert.equal(await text('#driftLabel'),'金焰喷射')
 await check();await pics(p,mark+'jet')
 await frames(70);assert.match(await text('#turnName'),/右/);assert(!await shown('#slideCue'))
 await slide(1)
 await frames(115);assert.match(await text('#driftLabel'),/金焰/)
 await frames(7);await release(1)
 await frames(17);assert.equal(await text('#driftLabel'),'金焰喷射')
 const stats=await p.evaluate(async()=>(await import('mini4wd/src/main.js')).app.g.stats)
 assert.equal(stats.goldDrifts,2);assert.equal(stats.rails,0)
 if(stop)await stop()
 await check()
 console.log('  '+(phone&&!safari?'Two-finger':'Keyboard')+' controls · 2 linked gold drifts · 0 rail impacts')
 await finish()
}
// Generate a short test tone in memory. No media is copied into the game.
function testTone(){
 const pcm=Buffer.alloc(24000*2*2),header=Buffer.alloc(44)
 for(let i=0;i<pcm.length/2;i++)pcm.writeInt16LE(Math.round(4100*Math.sin(i*Math.PI*.05)),i*2)
 header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8)
 header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
 header.writeUInt32LE(24000,24);header.writeUInt32LE(48000,28)
 header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
 return {name:'test.wav',mimeType:'audio/wav',buffer:Buffer.concat([header,pcm])}
}
async function clips(browser){
 const {p,click,play,start,text,shown,check,ready,key,finish}=await setup(browser,false)
 const val=async sel=>p.locator(sel).inputValue()
 const choose=async id=>p.locator('#dubCar').evaluate((e,id)=>{e.value=id;e.dispatchEvent(new Event('change'))},id)
 const edit=async (sel,n)=>p.locator(sel).evaluate((e,n)=>{e.value=n;e.dispatchEvent(new Event('change'))},n)
 const tap=async s=>{
   await p.locator(s).evaluate(b=>b.scrollIntoView({block:'center',behavior:'instant'}))
   await click(s)
 }
 await play(12)
 await click('#roster [data-id="6"]');await play(9)
 await click('#nav [data-action=settings]');await tap('[data-action=voices]')
 assert.equal(await val('#dubCar'),'6')
 assert.match(await text('#dubSource'),/未导入/)
 assert(await p.locator('#audition').isDisabled())
 assert(!await shown('#restoreDub'))
 await p.locator('#dubFile').setInputFiles(process.env.CLIP_TEST||testTone())
 await p.waitForFunction(()=>!document.querySelector('#trimVoice').hidden||document.querySelector('#dubNote').textContent.includes('没读到'),null,{polling:40})
 assert(await shown('#trimVoice'),await text('#dubNote'))
 await edit('#fromExact',.25);await edit('#lenExact',1.43)
 assert.equal(await val('#dubFrom'),'0.25');assert.equal(await val('#dubLen'),'1.43')
 await check();await pics(p,'local-clip')
 await tap('#testClip')
 const active=()=>p.evaluate(async()=>{
    const a=(await import('mini4wd/src/main.js')).app.audio.voices?.active
    return a?[a.id,a.preview]:null
 })
 assert.deepEqual(await active(),[6,true])
 await tap('#saveClip')
 await p.waitForFunction(()=>!document.querySelector('#restoreDub').hidden,null,{polling:40})
 assert.match(await text('#dubSource'),/已导入/)
 await choose(7);assert.match(await text('#dubSource'),/未导入/)
 await choose(6);assert.match(await text('#dubSource'),/已导入/)
 const saved=()=>p.evaluate(()=>Object.keys(localStorage).filter(n=>n.includes('skill-voice')))
 assert.deepEqual(await saved(),['mini4wd-skill-voice-v1-6'])
 await p.reload({waitUntil:'load'});await ready();await play(8)
 await click('#openKit');await play(14);await click('#buildKit');await play(72)
 await start();await key('f');await play(2,20)
 assert(await shown('#burst'))
 assert.deepEqual(await active(),[6,false])
 await key('m')
 assert.equal(await active(),null)
 await key('m')
 await key('Escape');await click('#content [data-action=settings]');await tap('[data-action=voices]')
 assert.match(await text('#dubSource'),/已导入/)
 await p.setViewportSize({width:320,height:568});await p.evaluate(()=>window.natural());await play(1)
 await check();await pics(p,'mobile-import')
 await tap('#restoreDub')
 assert.match(await text('#dubSource'),/未导入/)
 assert.deepEqual(await saved(),[])
 console.log('  No default voice · local cut, audition, per-car save, ultimate cue, mute and deletion OK')
 await finish()
}
// Use the same pointer and keyboard path as a fresh player. No direct writes to
// race state. The storage check happens only after a successful cast.
async function soundAndSkills(browser,phone){
 const {p,click,play,key,check,finish,shown,text,state}=await setup(browser,phone)
 const personal=await p.evaluate(()=>!!window.__RACE_SCORE__?.length)
 const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('mini4wd-save-v3')))
 const tap=async sel=>{
    await p.locator(sel).first().evaluate(b=>b.scrollIntoView({block:'nearest',behavior:'instant'}))
    await click(sel);await play(2,20)
 }
 await play(4)
 await click('#nav [data-action=settings]');await play(2)
 await check();await pics(p,phone?'settings-phone':'settings-pc')
 await tap('[data-action=mix]')
 assert.equal(await text('#title'),'配乐与音量')
 const input=p.locator('input[data-level=musicVolume]')
 assert.equal(await input.inputValue(),'100')
 if(personal){
    assert.match(await text('.song-row[aria-pressed="true"]'),/抬头望望天/)
 }
 await input.focus();await key('ArrowLeft')
 assert.equal(await input.inputValue(),'99')
 await key('ArrowRight')
 assert.equal((await save()).musicVolume,100)
 await key('Home');await play(2)
 assert.equal((await save()).music,false)
 await key('ArrowRight');await play(2)
 assert.equal((await save()).music,true)
 await key('End')
 assert.equal((await save()).musicVolume,100)
 await input.blur()
 assert.equal(await p.locator('.song-row').count(),personal?2:0)
 await check();await pics(p,phone?'music-phone':'music-pc')
 if(personal){
    assert.match(await text('.song-row'),/抬头望望天/)
    await tap('.song-row[data-id="1"]')
    await p.waitForTimeout(240);await play(3)
    assert.equal(await p.locator('.song-row[data-id="1"]').getAttribute('aria-pressed'),'true')
    await key('m');await play()
    assert.equal((await save()).sound,false)
    assert.match(await text('#mixState'),/静音/)
    await key('m');await play()
    assert.equal((await save()).sound,true)
    await tap('.song-row[data-id="0"]')
 }
 await tap('[data-action=audition][data-id="1"]')
 await check();await tap('#close');await tap('#close')
 await click('#openKit');await play(16)
 await click('#buildKit');await play(79)
 const grid=async()=>{
   await click('#start');await click('#route');await click('#launch')
   for(let j=0;j<190;j++){
      await play(1)
      if(!await shown('#boot'))break
      await p.waitForTimeout(75)
   }
   assert.equal(await state(),'grid')
   await play(2)
 }
 await grid()
 if(phone){
    assert(!await shown('#skillCue'))
    assert(!await shown('.hotkeys'))
    await play(50);await check()
    await click('.ability:last-child');await play(4)
    assert(await shown('#burst'))
    assert.equal((await save()).learned,0)
    await finish()
    return
 }
 assert(await shown('#skillCue'))
 assert(await shown('.hotkeys'))
 assert.match(await text('#skillCue'),/预备大招/)
 await key('f');await play(2)
 assert(await shown('.ability:last-child.queued'))
 await key('4');await play()
 assert(!await shown('.ability.queued'))
 await key('1');await play()
 await click('.ability[data-id="2"]');await play()
 assert(await shown('.ability[data-id="2"].queued'))
 await key('p');await tap('#content [data-action=resume]')
 assert(!await shown('.ability.queued'))
 await key('f');await play(1)
 await pics(p,'queued')
 await play(35)
 assert(await shown('#burst'))
 assert.equal((await save()).learned,8)
 await play(39)
 assert(await shown('.ability:last-child.cooling'))
 await key('p');await tap('#content [data-action=home]')
 await grid()
 assert(!await shown('#skillCue'),'Learned opening must not repeat')
 await play(52)
 await key('Shift');await play(5)
 await key('2');await play(5)
 await key('q');await play(5)
 assert.equal((await save()).learned,13)
 await check()
 await key('p');await tap('#content [data-action=settings]')
 await tap('[data-setting=hints]');assert.equal((await save()).hints,false)
 await tap('[data-setting=hints]');assert.equal((await save()).learned,0)
 await tap('#close');await tap('#content [data-action=home]')
 await grid()
 await play(52)
 assert(await shown('#skillCue'))
 await pics(p,'keyboard-skills')
 await click('#skillCue');await play(3)
 assert(await shown('#burst'))
 assert.equal((await save()).learned,8)
 await finish()
 console.log('  Independent volume, keyboard discovery, queue, cancellation, saved learning and replay OK')
}
module.exports={setup,pics,macChrome,offline,safari}
if(require.main===module)(async()=>{
 const browser=safari?await webkit.launch({headless:true}):await chromium.launch({headless:true,executablePath:envChrome||(fs.existsSync(macChrome)?macChrome:undefined),args:['--enable-unsafe-swiftshader']})
 try{
   console.log(browser.browserType().name(),offline?'offline':url)
   if(!process.env.DUEL&&!process.env.CORNERS&&!process.env.IMPORT&&!process.env.SOUND){
      if(!process.env.PHONE)await desktop(browser)
      await mobile(browser)
   }
   if(details||process.env.SOUND){
      if(!process.env.PHONE)await soundAndSkills(browser,false)
      await soundAndSkills(browser,true)
   }
   if((details||process.env.DUEL)&&offline)await duel(browser)
   if((details||process.env.IMPORT)&&offline)await clips(browser)
   if((details||process.env.CORNERS)&&offline){
      if(!process.env.PHONE)await corners(browser,false)
      await corners(browser,true)
   }
 }finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,1500));process.exitCode=1})
