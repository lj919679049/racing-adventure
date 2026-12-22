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
const n=98*60-1
const duration=(prep+n+1)/rate
const sampling=44100
const totalSamples=Math.ceil(sampling*duration)
const clip=!!process.env.CLIP
const W=Number(process.env.W||1600),H=Number(process.env.H||900)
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
  page.on('pageerror',e=>console.log('js',e.message.slice(0,1400)))
  page.on('console',m=>{if(m.type()==='error')console.error('page',m.text().slice(-800))})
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
  await page.goto(pathToFileURL(path.resolve(__dirname,'../赛车大冒险.html')).href)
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
  })
  let frame=0,time=0
  const log=[]
  const step=async(n=1,keys=[])=>{
    time+=n
    return page.evaluate(([t,k,f])=>{
      window.tick(t,k,f)
      return [viewer.state,viewer.g?.time?.toFixed(2),viewer.g?.p.s,viewer.g?.p.rank,viewer.g?.stats.special,viewer.g?.cut?.t]
    },[time,keys,frame])
  }
  const capture=async(nam='',keys=[])=>{
    const data=await step(1,keys)
    if(nam){log.push([frame,nam,...data]);console.log(frame,nam,...data)}
    if(clip||nam){
       const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true,optimizeForSpeed:true})
       const jpg=Buffer.from(data,'base64')
       if(nam)fs.writeFileSync(output+'/'+nam+'.jpg',jpg)
       if(clip&&!encoder.stdin.write(jpg))await once(encoder.stdin,'drain')
    }
    frame++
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
  await click('#route');await take(62,{41:'courses'})
  const entries=[
    // model, course, weather, pre-roll in game seconds, take frames, slug
    [7,0,1,1.31,405,'union'],
    [6,1,3,1.33,407,'death-dance'],
    [0,1,1,1.18,353,'cyclone'],
    [1,2,1,2.37,339,'sonic'],
    [2,3,2,1.76,347,'blaze'],
    [3,2,3,2.82,329,'cobra'],
    [4,3,1,3.21,354,'spider'],
    [5,2,1,25,418,'gigant']
  ]
  for(const [id,course,weather,seconds,frames,key] of entries){
    if(id!==7){
      await page.evaluate(i=>{
        viewer.settings.sound=false;viewer.audio.mute();viewer.home()
        viewer.pick(i);viewer.setBench('ready')
      },id)
      await step(2);await click('#route')
    }
    await click('[data-action=choose][data-id="'+course+'"]')
    await page.evaluate(([i,w])=>{
       viewer.settings.weather=w
       const f=Math.random
       Math.random=()=>{Math.random=f;return (i===7?17:150)/0x10000000}
    },[id,weather])
    await click('#start')
    for(let j=0;j<6;j++)await step(0)
    if(id===7){
       for(let j=0;j<171+Math.round(seconds*60);j++){
          await capture(j===9?'start':j===185?'takeoff':j===239?'race':'',j===132?[['KeyW',1]]:[])
       }
    }else{
       await step(1,[['KeyW',1]])
       let metrics
       const limit=id===5?760:106
       for(let j=0;j<limit;j++){
          const keys=[]
          if(metrics&&(id===5?metrics[2]>1426:Number(metrics[1])>=seconds-.68))break
          if(id===5){
             if(metrics?.[2]>20)keys.push(['ShiftLeft',2])
             keys.push(['KeyQ',2])
          }
          metrics=await step(5,keys)
       }
       await page.evaluate(()=>{viewer.settings.sound=true;viewer.audio.enable();viewer.audio.next=0})
       await take(41,{26:key+'-intro'})
    }
    for(let j=0;j<frames;j++){
       const keys=[]
       if(j===0)keys.push(['KeyF',2])
       if(j>=290&&id===5&&j%6===0)keys.push(['ShiftLeft',2])
       const marks={31:'cut',88:'strike',102:'hit',111:'impact',125:'burst',145:'action',169:'rush',186:'wave',203:'streak',259:'trail',309:'last'}
       const name=marks[j]||(j===frames-1?'exit':'')
       await capture(name?key+'-'+name:'',keys)
    }
  }
  for(let j=0;j<242;j++){
    const st=await page.evaluate(()=>viewer.state)
    if(st==='results'){
      await take(86,{48:'finish'})
      break
    }
    await capture(j===12?'final':'')
  }
  console.log('Final',frame,'frames',frame/rate,'seconds')
  fs.writeFileSync(folder+'/timeline.json',JSON.stringify({frame,rate,log}))
  if(clip){
    const wait=once(encoder,'close')
    encoder.stdin.end()
    const [code]=await wait
    if(code!==0)throw Error('ffmpeg exit '+code)
    const len=await page.evaluate(()=>window.audioBytes())
    console.log('audio',len)
    const fd=fs.openSync(folder+'/mix.pcm','w')
    for(let start=0;start<frame*sampling/rate;start+=128000){
      const data=await page.evaluate(([start,n])=>window.audioChunk(start,n),[start,Math.min(frame*sampling/rate-start,128000)])
      fs.writeSync(fd,Buffer.from(data,'base64'))
    }
    fs.closeSync(fd)
    const audio=spawn('ffmpeg',['-loglevel','error','-y','-i',folder+'/scene.mp4',
      '-f','s16le','-ar','44100','-ac','2','-i',folder+'/mix.pcm',
      '-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',
      '-metadata','title=赛车大冒险 · 八车组装与大招实机演示',folder+'/gameplay.mp4'],{stdio:'inherit'})
    const [mux]=await once(audio,'close')
    if(mux!==0)throw Error('audio mix exit '+mux)
  }
 }finally{
  if(encoder && !encoder.stdin.writableEnded)encoder.stdin.end()
  await browser.close()
 }
}
film().catch(e=>{console.error(e);process.exitCode=1})
