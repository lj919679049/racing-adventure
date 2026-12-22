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
const n=101*60-1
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
    window.tau=t
    const anims=new WeakMap()
    let stream=first,seed=7704
    Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
    window.tick=(i,entries=[],at=i)=>{
      stream=10000+1000*at/rate
      t=10000+1000*i/rate
      window.tau=t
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
  await page.waitForFunction(()=>document.querySelector('#boot').hidden,null,{polling:80})
  await page.evaluate(()=>document.fonts.ready)
  if(clip){
    encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','60','-c:v','mjpeg','-i','pipe:0','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-threads','4','-c:v','libx264','-profile:v','high','-crf','18','-preset','fast','-maxrate','15M','-bufsize','30M','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',folder+'/scene.mp4'],{stdio:['pipe','ignore','inherit']})
  }

  const click=async selector=>page.evaluate(s=>document.querySelector(s).click(),selector)
  await page.evaluate(async()=>{
     window.viewer=(await import('mini4wd/src/main.js')).app
     await viewer.pending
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
    await page.waitForFunction(()=>!!window.viewer.shop.lid,null,{polling:20})
  }
  await page.waitForFunction(()=>!!window.viewer.shop.lid,null,{polling:20})
  await step(0)
  if(!showcase){
    chapter('车库选车 · 一键组装')
    await take(68,{54:'garage'})
    await select(6);await take(52,{39:'diospada-box'})
    await select(7);await take(71,{52:'bergkaiser-box'})
    await click('#openKit')
    await take(89,{20:'opening',76:'tray'})
    await click('#partNav [data-id="4"]')
    await take(32,{19:'motor'})
    await click('#buildKit')
    await take(354,{69:'exploded',121:'axle',165:'wheels',252:'canopy',334:'assembled'})
    await page.evaluate(()=>{viewer.shop.velocity=2.86})
    await take(49)
    await click('#start');await take(56,{42:'choice'})
    await click('#route');await take(62,{41:'courses'})
  }
  const boot=async(id,course,weather,seed=150,start=0,replay=true,grid=false)=>{
    await page.evaluate(([id,course,weather,replay,showcase])=>{
      const a=viewer
      // Across edits, keep one uninterrupted soundtrack. The muted
      // loading steps suppress duplicate countdown sounds.
      a.settings.sound=false
      if(showcase)a.audio.audible=false
      else a.audio.mute()
      a.home()
      a.pick(id);a.setBench('ready');a.selectTrack(course)
      a.settings.weather=weather;a.settings.replay=replay
      a.begin()
    },[id,course,weather,replay,showcase])
    for(let j=0;j<6;j++)await step(0)
    await page.evaluate(([model,course,weather,seed,start,grid])=>{
      const a=viewer
      if(a.busy||!a.g)throw Error('Race unavailable')
      const g=a.g=new a.g.constructor({model,circuit:a.tr,course,weather,seed})
      const hold={gas:true}
      // Advance the actual race to the edit point. No changes to car
      // positions, cooldowns, ranks, durability or the list of objects.
      if(start>200){
        while(!g.ended&&(g.p.s<start||g.p.rebuild||g.p.fall)){
           g.advance(.05,hold);g.events.length=0
        }
      }else g.advance(start,hold)
      if(g.ended)throw Error('Start too late')
      g.events.length=0
      a.world.setup(g);a.hud.load(model,g.road)
      a.grid=grid?2.85:0;a.goto(grid?'grid':'run');a.keys.add('KeyW')
      a.world.follow(g,a.w,a.h,1,grid?1:0,0)
      a.settings.sound=true;a.audio.enable();a.audio.next=0
      if(grid)a.audio.cue('count')
      a.last=window.tau
      a.draw(0)
    },[id,course,weather,seed,start,grid])
  }
  const burst=async(key,frames,finish=false)=>{
    const marks={31:'cut',78:'flare',88:'strike',98:'shatter',105:'hit',111:'impact',120:'burst',130:'close',145:'action',160:'drums',169:'rush',177:'jump',186:'wave',203:'streak',222:'speed',245:'chase',259:'trail',276:'surge',309:'last',346:'road',390:'after'}
    for(let j=0;j<frames;j++){
      const keys=[]
      if(j===0)keys.push(['KeyF',2])
      if(finish&&j>=100&&(j-100)%3===0)keys.push(['ShiftLeft',2])
      const name=marks[j]||(j===frames-1?'exit':'')
      const state=await capture(name?key+'-'+name:'',keys)
      if(state[0]==='results')break
    }
    const shot=await page.evaluate(()=>{
      const g=viewer.g,s=g.stats
      return {casts:s.casts[3],focus:g.shownCast!=null,hits:s.special,ko:s.wrecks,props:s.broken,drums:s.barrels}
    })
    console.log('shot',key,JSON.stringify(shot))
    if(!shot.casts||!shot.hits)throw Error('Missed cast '+key)
  }
  const nightSlide=async(id,seed,start,dir,begin,end,count,marks)=>{
    await boot(id,3,1,seed,start)
    const before=await page.evaluate(()=>viewer.g.stats.rails)
    for(let j=0;j<count;j++){
       const keys=j===begin?[[dir,1],['KeyJ',1]]:j===end?[[dir,0],['KeyJ',0]]:[]
       await capture(marks[j]||'',keys)
    }
    if(!await page.evaluate(n=>viewer.g.stats.goldDrifts===1&&viewer.g.stats.rails===n,before))throw Error('Missed drift in night race')
  }
  if(showcase){
     chapter('抬头望望天 · 碰撞与击毁试听')
     await take(91,{57:'garage'})
     await click('#nav [data-action=settings]');await take(23)
     await click('[data-action=mix]');await take(39,{26:'mixer'})
     await click('[data-action=audition][data-id="0"]');await take(82)
     await click('[data-action=audition][data-id="1"]');await take(99)
     await click('#close');await click('#close');await take(26)
     chapter('冲锋龙卷风 · 键盘技能提示与连杀')
     await boot(0,4,1,150,0,true,true)
     for(let i=0;i<180;i++){
        const state=await capture(({25:'keyboard-grid',83:'countdown',140:'one'})[i])
        if(state[0]==='run')break
     }
     await take(90,{70:'keyboard-race'})
     await burst('cyclone',405)
     chapter('夜隼来袭 · 脉冲反制')
     await boot(0,4,1,150,5.85)
     await take(88,{62:'lock',81:'target'})
     await capture('counter-tap',[['KeyE',2]])
     await take(97,{15:'counter',47:'repel',67:'evade'})
     if(!await page.evaluate(()=>viewer.g.stats.counters))throw Error('Missed counter')
     chapter('跳跃 · 击落靶机')
     await boot(4,4,1,149,808)
     await take(72,{9:'bridge',43:'drone',67:'take-aim'})
     await capture('hop',[['Space',2]])
     await take(86,{10:'air',16:'crush',24:'rotor',36:'gain',58:'landing'})
     if(!await page.evaluate(()=>viewer.g.stats.drones))throw Error('Missed drone')
     chapter('ウィニング・ラン！ · 切换配乐')
     await capture('',[['KeyP',2]]);await take(17)
     await click('#content [data-action=settings]');await take(24)
     await click('[data-action=mix]');await take(31)
     await click('[data-action=song][data-id="1"]')
     await page.evaluate(async()=>{
        const d=viewer.audio.mix.deck
        while(d.waiting)await new Promise(r=>setTimeout(r,3))
        if(!d.available||d.entries[0]?.song!==1)throw Error('Song switch failed')
     })
     await take(111,{53:'mixer-jp'})
     chapter('雪中对决 · 死亡之舞')
     await boot(6,1,3,150,.55)
     await take(47,{27:'death-dance-intro'})
     await burst('death-dance',393)
     chapter('霓虹夜城 · 金焰漂移')
     await nightSlide(6,1,1197,'KeyA',36,157,207,{20:'night-entry',67:'night-blue',83:'night-purple',117:'night-arc',147:'night-gold',178:'night-jet'})
  }else{
  chapter('铁狼号 · 霓虹夜城内线过弯')
  await nightSlide(7,36,929,'KeyD',30,102,149,{20:'neon-entry',61:'neon-blue',77:'neon-purple',92:'neon-gold',123:'neon-jet'})
  chapter('日落港城 · 左右连弯与金焰喷射')
  await boot(6,4,1,29,3.6)
  const keys=new Map([[83,[['KeyA',1],['KeyX',1]]],[178,[['KeyX',0],['KeyA',0]]],
     [262,[['KeyD',1],['KeyX',1]]],[384,[['KeyX',0],['KeyD',0]]]])
  const turns={18:'approach',80:'entry',100:'drift-in',115:'drift-blue',130:'drift-purple',137:'drift-violet',
     146:'drift-gold',155:'drift-left',168:'drift-alert',192:'drift-jet',222:'drift-exit',273:'link',
     314:'drift-right',335:'drift-right-blue',358:'drift-right-purple',376:'drift-right-gold',401:'drift-right-jet'}
  for(let j=0;j<429;j++)await capture(turns[j]||'',keys.get(j)||[])
  if(!await page.evaluate(()=>viewer.g.stats.goldDrifts===2&&!viewer.g.stats.rails))throw Error('Missed linked drift boost')
  chapter('日落港城 · 冲锋龙卷风与连杀')
  await boot(0,4,1,150,0,true,true)
  for(let j=0;j<180;j++){
    const result=await capture(j===11?'start':'')
    if(result[0]==='run')break
  }
  await take(80,{13:'takeoff',66:'race'})
  await burst('cyclone',391)
  chapter('神剑号 · 死亡之舞')
  await boot(6,1,3,150,.55)
  await take(47,{27:'death-dance-intro'})
  await burst('death-dance',381)
  chapter('夜隼来袭 · 车身重组与复活')
  await boot(7,4,1,9,5.5)
  await take(351,{5:'port',83:'find',123:'lock',146:'volley',158:'attack',169:'wound',184:'dismantle',201:'rebuild',221:'return',237:'rejoin',258:'revive',294:'shield',337:'recovery'})
  if(!await page.evaluate(()=>viewer.g.stats.revives===1&&!viewer.g.p.rebuild))throw Error('Missed rebuild')
  chapter('打断蓄力 · 脉冲反制')
  await boot(0,4,1,150,5.85)
  await take(88,{47:'warning',81:'target'})
  await capture('counter-tap',[['KeyE',2]])
  await take(85,{15:'counter',41:'repel',72:'evade'})
  if(!await page.evaluate(()=>viewer.g.stats.counters))throw Error('Missed counter')
  // Take out a passing supply drone with an ordinary jump on the bridge.
  chapter('跨海公路 · 跳跃击落靶机')
  await boot(4,4,1,149,808)
  await take(72,{9:'bridge',43:'drone',67:'take-aim'})
  await capture('hop',[['Space',2]])
  await take(72,{10:'air',16:'crush',24:'rotor',36:'gain',58:'landing'})
  if(!await page.evaluate(()=>viewer.g.stats.drones===1))throw Error('Missed the drone')
  chapter('神剑号 · 长弯三段蓄能')
  await nightSlide(6,1,1197,'KeyA',36,157,207,{20:'night-entry',67:'night-blue',83:'night-purple',96:'night-slide',117:'night-arc',147:'night-gold',178:'night-jet'})
  // Alternate the player's slow-motion preference between race clips.
  for(const [id,course,weather,start,count,key,replay] of [
     [1,2,1,.75,331,'sonic',false],
     [2,3,2,.75,338,'blaze',false],
     [3,2,3,.75,335,'cobra',true],
     [4,3,1,1350,339,'spider',false],
     [5,4,0,4510,406,'gigant',true]
  ]){
    chapter(['飓风音速 · 音速风刃','新三角箭 · 烈焰飞墙','疾速眼镜蛇 · 电光跑法','蜘蛛王 · 真空蜘蛛网','巨无霸 · 重锤震地'][id-1])
    await boot(id,course,weather,150,start,replay)
    await take(35,{21:key+'-intro'})
    await burst(key,count)
  }
  }
  chapter('铁狼号 · 合体气流与冲线')
  await boot(7,4,1,151,7412)
  await burst('union',780,true)
  if(!await page.evaluate(()=>viewer.state==='results'&&viewer.g.p.rank===1))throw Error('Missed finish')
  await take(120,{68:'finish'})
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
      '-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',
      '-metadata',showcase?'title=四驱大冒险 · 两首主题曲与碰撞实机试听':'title=四驱大冒险 · 弯道漂移与连杀实机演示',folder+'/gameplay.mp4'],{stdio:'inherit'})
    const [mux]=await once(audio,'close')
    if(mux!==0)throw Error('audio mix exit '+mux)
  }
 }finally{
  if(encoder && !encoder.stdin.writableEnded)encoder.stdin.end()
  await browser.close()
 }
}
film().catch(e=>{console.error(e);process.exitCode=1})
