// Render the real Web Audio graph, including the MP3 decoders in Chromium or
// WebKit. No speakers, credentials, network, or user save data are needed.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,webkit}=require('playwright')
const withMusic=process.argv.includes('--music')
const rate=Number(process.env.RATE||44100)
const safari=process.env.BROWSER==='webkit'
const file=path.resolve(__dirname,withMusic?'../四驱大冒险-双曲版.html':'../四驱大冒险.html')
const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
async function verify(){
 const browser=safari?await webkit.launch():await chromium.launch({
   executablePath:process.env.CHROME||(fs.existsSync(mac)?mac:undefined),args:['--enable-unsafe-swiftshader']})
 try{
   const p=await browser.newPage({viewport:{width:960,height:540}})
   const errors=[]
   p.on('pageerror',err=>errors.push(err.message.substring(0,160)))
   await p.route(/^https?:/,r=>{errors.push('external request');r.abort()})
   await p.addInitScript(rate=>{
      let clock=0
      window.seek=t=>clock=t
      window.requestAnimationFrame=()=>0
      window.AudioContext=class extends OfflineAudioContext{
        constructor(){super(2,rate*32,rate)}
        get currentTime(){return clock}
        get state(){return 'running'}
        resume(){return Promise.resolve()}
      }
   },rate)
   await p.goto(pathToFileURL(file).href)
   const stats=await p.evaluate(async withMusic=>{
      const {app}=await import('mini4wd/src/main.js')
      const {GrandPrix}=await import('mini4wd/src/race.js')
      const {bank}=await import('mini4wd/src/impact-bank.js')
      const {library}=await import('mini4wd/src/soundtrack.js')
      const check=(ok,msg)=>{if(!ok)throw Error(msg)}
      const a=app.audio
      a.enable()
      const ctx=a.ctx,fx=a.impacts,deck=a.mix.deck
      const ready=await fx.ready
      check(ready,'Could not decode impact bank')
      check(!!deck.available===withMusic,'Wrong music library')
      const sr=ctx.sampleRate,all=Object.values(bank).flat(),data=fx.buffer.getChannelData(0)
      check(all.length===47,'Unexpected sample count')
      for(const [offset,seconds] of all){
         let peak=0
         for(let i=Math.round(offset*sr);i<(offset+seconds)*sr;i++)peak=Math.max(peak,Math.abs(data[i]))
         check(peak>.41&&peak<1,'Silent or clipped sample at '+offset)
      }
      const g=new GrandPrix({model:6,course:4,weather:1,seed:150})
      const event=(t,kind,extra={},n=1)=>{
         window.seek(t)
         const e={kind,x:g.p.x,h:g.p.h,s:g.p.s,byPlayer:true,id:0,...extra}
         fx.batch(g,Array(n).fill(e))
      }
      event(.20,'bump',{side:-1,force:9})
      event(.85,'bump',{side:1,force:36})
      event(1.77,'rail',{side:1,force:20})
      event(2.69,'land',{force:19})
      event(3.6,'crash',{side:-1,force:74,object:'block'})
      event(4.83,'prop',{object:'glass'})
      event(6.12,'prop',{object:'drums'})
      event(7.99,'wreck',{id:2,style:6,side:1},100)
      check(fx.counters.wreck===1,'Wreck burst was not limited')
      event(8.04,'slow')
      event(8.47,'debris',{part:'wheel',force:13,contact:0,x:g.p.x-5})
      event(8.58,'debris',{part:'panel',force:11,contact:0,x:g.p.x+6})
      event(8.93,'debris',{part:'glass',force:8,contact:0})
      g.p.s=g.road.cover[0].a+15
      check(g.road.tunnel(g.p.s),'Tunnel has moved')
      event(9.93,'crash',{object:'piston',force:68})
      check(fx.tunnel,'Missing tunnel reflections')
      window.seek(11.7)
      a.mute()
      event(11.92,'bump',{force:23,side:1})
      window.seek(12.8);a.enable()
      const settle=async()=>{
         while(deck.waiting)await new Promise(r=>setTimeout(r,3))
         check(!deck.failed,'Music could not be decoded')
      }
      const r=new GrandPrix({model:0,course:4,weather:1,seed:150,kit:{badges:3,weapon:true}})
      if(withMusic){
         a.mix.sync('home','',null);await settle()
         check(deck.entries[0].song===0,'The first song did not start')
         window.seek(14);a.mute()
         const mark=deck.cue
         check(mark.offset>=1.14&&mark.offset<1.21,'Pause lost the playhead')
         window.seek(14.85);a.enable();a.mix.sync('home','',null);await settle()
         check(deck.entries[0].offset===mark.offset,'Playhead restarted')
         window.seek(16.1);deck.select(1);await settle()
         check(deck.entries[0].song===1,'Second song did not start')
      }
      const keys=app.keys
      keys.add('KeyW')
      app.g=r;app.state='run';app.lastWreck=-1
      app.hud.load(r.model,r.road,r.weapon)
      app.world={event(){},draw(){}}
      app.director.capture=()=>{}
      for(let i=0;i<60*14;i++){
         window.seek(17.5+i/60)
         if(i===88)app.cast(1)
         if(i===531)app.cast(3)
         if(i===703)app.cast(0)
         a.mix.sync('run','',r)
         app.tick(1/60)
      }
      check(r.stats.casts[3]===1&&r.stats.casts[1]===1,'Missing primary or weapon cue')
      const audio=window.mixed=await ctx.startRendering()
      const left=audio.getChannelData(0),right=audio.getChannelData(1)
      const rms=(a,start,end)=>{
         let m=0
         for(let i=Math.round(start*sr);i<Math.round(end*sr);i++)m+=a[i]*a[i]
         return Math.sqrt(m/((end-start)*sr))
      }
      const balance=(from,to)=>rms(left,from,to)/rms(right,from,to)
      const peak=arr=>arr.reduce((x,y)=>Math.max(x,Math.abs(y)),0)
      const max=Math.max(peak(left),peak(right))
      check(max>.18&&max<1,'Broken output or overload '+max)
      check(balance(.2,.6)>1.5&&balance(.85,1.55)<.7,'Stereo direction missing')
      check(rms(left,12.05,12.55)<.0001,'Mute leaked sound')
      if(withMusic){
         check(rms(left,13.36,13.96)>.0002,'Song 1 silent')
         check(rms(left,16.32,17.36)>.0002,'Song 2 silent')
      }
      const db=v=>Math.round(200*Math.log10(v))*.1
      const levels=[[.2,.5],[.85,1.36],[1.77,2.32],[2.69,3.14],[3.6,4.31],[4.83,5.55],[6.12,7.4],[7.99,9.38],[17.5,18.82],[19.05,20.03],[20.2,25.48],[26,31]]
      return {sampleRate:sr,takes:all.length,peak:db(max).toFixed(1),
         levels:levels.map(([f,t])=>Number(db((rms(left,f,t)+rms(right,f,t))/2).toFixed(1))),
         grid:r.stats.casts,knockouts:r.stats.wrecks,bank:fx.counters}
   },withMusic)
   console.log('Rendered',JSON.stringify(stats))
   if(process.env.OUT){
      fs.mkdirSync(process.env.OUT,{recursive:true})
      const dest=path.join(process.env.OUT,'sound-check.pcm')
      const fd=fs.openSync(dest,'w')
      for(let i=0;i<32*rate;i+=92000){
         const bytes=await p.evaluate(start=>{
            const a=window.mixed.getChannelData(0),b=window.mixed.getChannelData(1)
            const n=Math.min(92000,a.length-start),s=new Int16Array(n*2)
            for(let j=0;j<n;j++){s[j*2]=Math.round(a[start+j]*32767);s[j*2+1]=Math.round(b[start+j]*32767)}
            let raw=''
            const buf=new Uint8Array(s.buffer)
            for(let k=0;k<buf.length;k+=8192)raw+=String.fromCharCode(...buf.subarray(k,k+8192))
            return btoa(raw)
         },i)
         fs.writeSync(fd,Buffer.from(bytes,'base64'))
      }
      fs.closeSync(fd)
   }
   if(withMusic){
      const schedule=await p.evaluate(async()=>{
        const {MusicDeck,library}=await import('mini4wd/src/soundtrack.js')
        window.seek(0)
        const a=new AudioContext(),deck=new MusicDeck(a,a.destination,{sound:true,music:true,musicVolume:100})
        const info=[]
        let end=0,maxCache=0,delta=0
        const schedule=async()=>{
           deck.tick(true)
           while(deck.waiting)await new Promise(r=>setTimeout(r,3))
           if(!deck.available||!deck.entries.length)throw Error('No playback at '+a.currentTime)
           maxCache=Math.max(maxCache,deck.cache.size)
           const e=deck.entries.at(-1)
           const padding=e.source.buffer.duration-e.part.duration
           delta=Math.max(delta,Math.abs(padding))
           return e
        }
        for(let i=0;i<=library.reduce((m,s)=>m+s.parts.length,0);i++){
           const e=await schedule()
           const join=end-e.start
           if(i>0&&Math.abs(join-(e.index===0?1.65:.08))>.002)throw Error('Unexpected crossfade '+join)
           if(e.index===0)info.push([e.song,e.start.toFixed(3)])
           end=e.end
           window.seek(deck.cue.start-1)
        }
        if(info.length!==3||info[2][0]!==0||maxCache>2)throw Error('Loop or buffer limit failed')
        return {starts:info,decodedBufferLimit:maxCache,maxPaddingMs:+(1000*delta).toFixed(2)}
      })
      console.log('Loop',JSON.stringify(schedule))
   }
   assert.deepEqual(errors,[])
   console.log('PASS',safari?'WebKit':'Chromium',rate,withMusic?'two local songs':'electronic fallback')
 }finally{await browser.close()}
}
verify().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1})
