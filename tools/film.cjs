const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {pathToFileURL}=require('node:url')
// Reproducible montage. Each race uses the same simulator and live 3D
// renderer as a player, with fixed weather/seeds and cuts between races.
// By default save stills only. CLIP=1 additionally requires FFmpeg.
const folder=path.resolve(process.env.OUT||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'mini4wd-film-')))
console.log('Output',folder)
const prep=0,rate=60
const n=147*60-1
const duration=(prep+n+1)/rate
const sampling=44100
const totalSamples=Math.ceil(sampling*duration)
const clip=!!process.env.CLIP
const showcase=process.env.SOUND==='1'
const W=Number(process.env.W||1920),H=Number(process.env.H||1080)
const output=folder+'/movie60'
fs.mkdirSync(output,{recursive:true})
async function film(){
 const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
 const browser=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync(mac)?mac:undefined),headless:true,args:['--enable-unsafe-swiftshader','--disable-backgrounding-occluded-windows','--disable-background-timer-throttling']})
 let encoder
 try {
  const ctx=await browser.newContext({offline:true,viewport:{width:W,height:H},deviceScaleFactor:1})
  const page=await ctx.newPage()
  const cdp=await ctx.newCDPSession(page)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-340))})
  await page.addInitScript(({sampling,totalSamples,prep,rate})=>{
    const first=10000-1000*prep/rate
    let t=first,idx=0,pending=new Map()
    Object.defineProperty(performance,'now',{value:()=>t})
    window.requestAnimationFrame=fn=>{pending.set(++idx,fn);return idx}
    window.cancelAnimationFrame=i=>pending.delete(i)
    // Keep the minimum display time and pop-ups on the film clock while
    // letting the browser finish actual file loads and shader compilation.
    const realTimer=setTimeout,realCancel=clearTimeout,timers=new Map()
    let serial=0
    window.setTimeout=(fn,delay,...args)=>{
       if(![1080,882,450,343,166,1390].includes(delay))return realTimer(fn,delay,...args)
       const id=--serial
       timers.set(id,{until:t+delay,run:()=>fn(...args)})
       return id
    }
    window.clearTimeout=id=>id<0?timers.delete(id):realCancel(id)
    window.tau=t
    const anims=new WeakMap()
    let stream=first,seed=7704
    Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
    window.tick=(i,entries=[],at=i)=>{
      stream=10000+1000*at/rate
      t=10000+1000*i/rate
      window.tau=t
      for(const [id,job] of timers)if(job.until<=t){timers.delete(id);job.run()}
      for(const [code,op] of entries){
        const dispatch=type=>document.dispatchEvent(new KeyboardEvent(type,{key:code,code,bubbles:true,cancelable:true}))
        if(op>0)dispatch('keydown')
        if(op!==1)dispatch('keyup')
      }
      const run=pending
      pending=new Map()
      for(const fn of run.values())fn(t)
      for(const a of document.getAnimations()){
        if(!anims.has(a)){anims.set(a,t);a.pause()}
        a.currentTime=t-anims.get(a)
      }
    }
    window.AudioContext=class extends OfflineAudioContext {
      constructor(){
        super(2,totalSamples,sampling)
        window.oa=this
      }
      get currentTime(){return Math.max(0,(stream-first)/1000)}
      get state(){return 'running'}
      resume(){return Promise.resolve()}
      suspend(){return Promise.resolve()}
    }
    window.audioBytes=async()=>{
      window.outputAudio=await window.oa.startRendering()
      return outputAudio.length
    }
    window.audioChunk=(start,n)=>{
      const a=window.outputAudio.getChannelData(0),b=window.outputAudio.getChannelData(1)
      const z=new Int16Array(n*2)
      for(let i=0;i<n;i++){
        z[i*2]=Math.round(Math.min(1,Math.max(-1,a[i+start]))*32767)
        z[i*2+1]=Math.round(Math.min(1,Math.max(-1,b[i+start]))*32767)
      }
      const data=new Uint8Array(z.buffer)
      let buf=''
      for(let j=0;j<data.length;j+=8192)buf+=String.fromCharCode(...data.subarray(j,j+8192))
      return btoa(buf)
    }
  },{sampling,totalSamples,prep,rate})
  await page.goto(pathToFileURL(path.resolve(__dirname,showcase?'../四驱大冒险-双曲版.html':'../四驱大冒险.html')).href)
  await page.waitForSelector('#firstLoad.roll',{state:'attached'})
  await page.evaluate(()=>document.fonts.ready)
  if(clip){
    encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','60','-c:v','mjpeg','-i','pipe:0','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-threads','4','-c:v','libx264','-profile:v','high','-crf','18','-preset','fast','-maxrate','15M','-bufsize','30M','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',folder+'/scene.mp4'],{stdio:['pipe','ignore','inherit']})
  }

  const click=async selector=>page.evaluate(s=>document.querySelector(s).click(),selector)
  await page.evaluate(async()=>{
     window.viewer=(await import('mini4wd/src/main.js')).app
     await Promise.all([viewer.pending,viewer.shop.lidReady])
     window.RunTape=(await import('mini4wd/src/telemetry.js')).RunTape
     window.Heat=(await import('mini4wd/src/race.js')).GrandPrix
     const {grant}=await import('mini4wd/src/career.js')
     // A prior run in an isolated recording profile earns the upgrades.
     for(let i=0;i<8;i++){
        for(let r=0;r<3;r++){
           const g=new Heat({course:r===0?4:r,model:i,seed:316+r,weather:1})
           for(let j=0;j<3800&&!g.ended;j++){
              if(g.link.ready&&!g.link.guided&&g.link.age>.36)g.command(3)
              if(!g.powers[3].left)g.command(3)
              else if(!g.powers[0].left)g.command(0)
              else if(!g.powers[2].left)g.command(2)
              g.advance(.079,{gas:true})
              if(j%25===0)g.events.length=0
           }
           if(grant(viewer.settings.career,g).total>=2)break
        }
     }
     viewer.settings.quality=1
     viewer.resize()
     viewer.audio.enable()
     if(!await viewer.audio.impacts.ready)throw Error('Missing impact bank')
     viewer.audio.mix.sync('home','',null)
     const deck=viewer.audio.mix.deck
     while(deck.waiting)await new Promise(r=>setTimeout(r,4))
  })
  let frame=0,time=0
  const log=[],chapters=[]
  const chapter=title=>chapters.push({title,start:frame})
  const step=async(n=1,keys=[])=>{
    time+=n
    return page.evaluate(([t,k,f])=>{
      window.tick(t,k,f)
      return [viewer.state,viewer.g?.time?.toFixed(2),viewer.g?.p.s,viewer.g?.p.rank,viewer.g?.stats.special,viewer.g?.focus?.age.toFixed(2),viewer.g?.duel.lock.toFixed(2),viewer.g?.p.rebuild.toFixed(2)]
    },[time,keys,frame])
  }
  const capture=async(nam='',keys=[])=>{
    const data=await step(1,keys)
    if(errors.length)throw Error(errors[0])
    if(nam){log.push([frame,nam,...data]);console.log(frame,nam,...data)}
    if(clip||nam){
       const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true,optimizeForSpeed:true})
       const jpg=Buffer.from(data,'base64')
       if(nam)fs.writeFileSync(output+'/'+nam+'.jpg',jpg)
       if(clip&&!encoder.stdin.write(jpg))await once(encoder.stdin,'drain')
    }
    frame++
    return data
  }
  const take=async (len,map={})=>{
    for(let j=0;j<len;j++)await capture(map[j]||'')
  }
  const select=async i=>{
    await click('.option[data-id="'+i+'"]')
      await page.evaluate(()=>viewer.shop.lidReady)
  }
  // Montage edits between complete simulations. The race itself still uses
  // keyboard events and a 120 Hz fixed step. The camera is the in-game one.
  const edit=async(model,course,weather,seed,start=0,slow=true,record=false)=>{
     await page.evaluate(async([model,course,weather,seed,start,slow,record])=>{
        const a=viewer
        a.settings.sound=false
        a.audio.audible=false
        a.home()
        const kit=a.settings.career.garage[model]
        const {arm}=await import('mini4wd/src/career.js')
        if(!arm(kit,true))throw Error('Not unlocked '+model)
        a.settings.built[model]=true
        a.pick(model,true);a.setBench('ready');a.selectTrack(course)
        a.settings.weather=weather;a.settings.replay=slow
        a.settings.sound=true;a.audio.audible=true
        a.clear();a.goto('run');a.world.keyboard=true
        const {Circuit}=await import('mini4wd/src/track.js')
        a.tr=a.tr?.id===course?a.tr:new Circuit(course)
        const g=a.g=new Heat({model,circuit:a.tr,course,weather,seed,kit})
        if(record)g.recorder=new RunTape(g)
        if(start>200){
           while(!g.ended&&(g.p.s<start||g.p.rebuild||g.p.fall)){
              g.advance(.05,{gas:true});g.events.length=0
           }
        }else g.advance(start,{gas:true})
        if(g.ended)throw Error('Start too late')
        g.events.length=0
        a.world.setup(g);a.hud.load(model,g.road,g.weapon)
        a.keys.add('KeyW')
        a.world.follow(g,a.w,a.h,1,0,0)
        a.audio.next=0;a.audio.lastKO=-1;a.audio.highestKO=0;a.lastWreck=-3
        a.last=window.tau;a.draw(0)
     },[model,course,weather,seed,start,slow,record])
  }
  const burst=async(key,frames,weapon=false,chase=false,finish=false)=>{
    const marks={16:'windup',34:'cut',51:'card',78:'flare',88:'strike',98:'shatter',111:'impact',120:'burst',130:'close',145:'action',160:'drums',169:'rush',177:'jump',186:'wave',203:'streak',222:'speed',245:'chase',259:'trail',276:'surge',309:'last',346:'road',390:'after',419:'offer',452:'follow',478:'lunge',510:'link'}
    for(let j=0;j<frames;j++){
       const keys=[]
       if(j===0)keys.push([weapon?'KeyX':'KeyF',2])
       if(chase&&j>=375&&j%12===1&&await page.evaluate(()=>viewer.g.link.ready&&viewer.g.link.age>.36&&!viewer.g.link.guided))keys.push(['KeyF',2])
       if(finish&&j>=100&&(j-100)%3===0)keys.push(['ShiftLeft',2])
       const name=marks[j]||(j===frames-1?'exit':'')
       const r=await capture(name?key+'-'+name:'',keys)
       if(r[0]==='results')break
    }
    const shot=await page.evaluate(w=>{
       const g=viewer.g,s=g.stats
       return {casts:s.casts[w?1:3],slow:g.shownCast!=null,hits:w?s.weaponHits:s.special,ko:s.wrecks,links:s.chases,props:s.broken}
    },weapon)
    console.log('shot',key,JSON.stringify(shot))
    if(!shot.casts||!shot.hits||chase&&!shot.links)throw Error('Missed action '+key)
  }
  const loaded=async label=>{
    for(let i=0;i<215;i++){
       await capture(i===24?label:'')
       if(await page.evaluate(()=>!viewer.busy))return
       if(i===3)await page.evaluate(async()=>{await viewer.warming})
    }
    throw Error('Stuck during '+label)
  }
  await step(0)
  chapter('四驱大冒险 · Gene 测试版')
  await take(85,{13:'start-logo',44:'intro',68:'lights'})
  await take(69,{56:'garage'})
  await select(6);await take(59,{46:'diospada-box'})
  await select(7);await take(58,{47:'bergkaiser-box'})
  await select(5);await take(56,{48:'gigant-box'})
  chapter('开盒 · 零件组装')
  await click('#openKit')
  await take(92,{20:'opening',76:'tray'})
  await click('#partNav [data-id="4"]')
  await take(31,{19:'motor'})
  await click('#buildKit')
  await take(340,{69:'exploded',121:'axle',165:'wheels',252:'canopy',334:'assembled'})
  if(!await page.evaluate(()=>viewer.shop.mode==='ready'))throw Error('Assembly did not complete')
  chapter('改装盒 · 装备破碎颚钳')
  await click('.socket[data-id="2"]');await take(54,{18:'fitting',47:'motor-swap'})
  await click('#armory');await take(123,{70:'armory'})
  await click('#fitWeapon');await take(101,{13:'install',97:'workshop'})
  await click('#start');await take(54,{36:'choice'})
  await click('#route');await take(41,{33:'courses'})
  await click('[data-action=choose][data-id="4"]')
  await take(55,{37:'marina-course'})
  await page.evaluate(async()=>{await viewer.warming})
  await click('#launch')
  await loaded('entry')
  if(!await page.evaluate(()=>viewer.g?.weapon?.name==='大钢牙'))throw Error('No steel jaws')
  chapter('巨无霸 · X 大钢牙')
  for(let i=0;i<185;i++){
     const state=await capture(({23:'armed-grid',83:'countdown',140:'one'})[i])
     if(state[0]==='run')break
  }
  await capture('',[['KeyW',1]])
  await take(54,{46:'armed-run'})
  await burst('fang',418,true)
  chapter('日落港城 · 按住 E 连续漂移')
  await edit(6,4,1,29,3.6)
  const keys=new Map([[83,[['KeyA',1],['KeyE',1]]],[178,[['KeyE',0],['KeyA',0]]],
     [262,[['KeyD',1],['KeyE',1]]],[384,[['KeyE',0],['KeyD',0]]]])
  const turns={18:'approach',80:'entry-bend',100:'drift-in',115:'drift-blue',130:'drift-purple',137:'drift-violet',
     146:'drift-gold',155:'drift-left',168:'drift-alert',192:'drift-jet',222:'drift-exit',273:'link',
     314:'drift-right',335:'drift-right-blue',358:'drift-right-purple',376:'drift-right-gold',401:'drift-right-jet'}
  for(let j=0;j<429;j++)await capture(turns[j]||'',keys.get(j)||[])
  if(!await page.evaluate(()=>viewer.g.stats.goldDrifts===2&&!viewer.g.stats.rails))throw Error('Missed linked drift boost')
  chapter('神剑号 · 死亡之舞与收刃再刺')
  await edit(6,1,3,150,.55)
  await take(47,{27:'death-dance-intro'})
  await burst('death-dance',552,false,true)
  chapter('飓风音速 · 突破音障')
  await edit(1,2,1,150,.75,false)
  await take(35,{21:'sonic-intro'})
  await burst('sonic',371)
  chapter('巨无霸 · 重锤震地')
  await edit(5,4,0,150,4510)
  await take(35,{23:'gigant-intro'})
  await burst('gigant',406)
  chapter('旋风冲锋 · 风眼再跃')
  await edit(0,4,1,150,1.15)
  await take(23,{13:'cyclone-intro'})
  await burst('cyclone',588,false,true)
  for(const [id,course,weather,seed,start,count,key,title] of [
     [0,1,1,150,.36,269,'dynamite','旋风冲锋 · 冲锋炸弹'],
     [6,3,2,151,.73,267,'resonator','神剑号 · 乱流震爆'],
     [7,4,1,154,.38,273,'rocket','铁狼号 · 双联火箭'],
     [1,2,3,154,.81,249,'sweep','飓风音速 · 飓风强漂'],
     [2,1,2,150,.48,292,'pressure','新三角箭 · 爆压反震'],
     [3,3,1,151,.39,278,'relay','疾速眼镜蛇 · 雷霆漂移'],
     [4,4,1,149,.52,266,'shears','蜘蛛王 · 空气刀']
  ]){
     chapter('X　'+title)
     await edit(id,course,weather,seed,start,false)
     await take(23,{12:key+'-intro'})
     await burst(key,count,true)
  }
  chapter('铁狼号 · 合体气流与冲线')
  await edit(7,4,1,151,7412,true,true)
  await burst('union',814,false,false,true)
  if(!await page.evaluate(()=>viewer.state==='results'&&viewer.plan))throw Error('Missed finish')
  chapter('领奖台 · 换车试驾')
  await take(176,{92:'podium'})
  await click('#content [data-action=loans]');await take(87,{41:'loans'})
  await click('.loans [data-id="6"]')
  await loaded('trial-entry')
  await take(129,{33:'retry',96:'retry-start'})
  await capture('',[['KeyW',1]])
  await take(192,{58:'trial',137:'trial-race',186:'trial-end'})
  if(frame>n)throw Error('Audio buffer too short')
  console.log('Final',frame,'frames',frame/rate,'seconds')
  fs.writeFileSync(folder+'/timeline.json',JSON.stringify({frame,rate,log,chapters}))
  if(clip){
    const wait=once(encoder,'close')
    encoder.stdin.end()
    const [code]=await wait
    if(code!==0)throw Error('ffmpeg exit '+code)
    const len=await page.evaluate(()=>window.audioBytes())
    const samples=Math.round(frame*sampling/rate)
    if(len<samples)throw Error('Truncated audio')
    console.log('audio',len)
    const fd=fs.openSync(folder+'/mix.pcm','w')
    for(let start=0;start<samples;start+=128000){
      const data=await page.evaluate(([start,n])=>window.audioChunk(start,n),[start,Math.min(samples-start,128000)])
      fs.writeSync(fd,Buffer.from(data,'base64'))
    }
    fs.closeSync(fd)
    const marks=[';FFMETADATA1']
    for(const [i,ch] of chapters.entries()){
      marks.push('[CHAPTER]','TIMEBASE=1/'+rate,'START='+ch.start,'END='+(chapters[i+1]?.start||frame),'title='+ch.title)
    }
    fs.writeFileSync(folder+'/chapters.txt',marks.join('\n')+'\n')
    const audio=spawn('ffmpeg',['-loglevel','error','-y','-i',folder+'/scene.mp4',
      '-f','s16le','-ar','44100','-ac','2','-i',folder+'/mix.pcm',
      '-f','ffmetadata','-i',folder+'/chapters.txt','-map','0:v:0','-map','1:a:0','-map_chapters','2',
      '-af','afade=t=out:st='+(frame/rate-1.18)+':d=1.18','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',
      '-metadata','title=四驱大冒险 · Gene 测试版 · 双绝招与金焰漂移实机演示',folder+'/gameplay.mp4'],{stdio:'inherit'})
    const [mux]=await once(audio,'close')
    if(mux!==0)throw Error('audio mix exit '+mux)
  }
 }finally{
  if(encoder && !encoder.stdin.writableEnded)encoder.stdin.end()
  await browser.close()
 }
}
film().catch(e=>{console.error(e);process.exitCode=1})
