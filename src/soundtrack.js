import {clamp} from './data.js'

export async function audioFile(ctx,src){
   let bytes
   if(src.startsWith('data:')){
      const data=atob(src.slice(src.indexOf(',')+1)),raw=new Uint8Array(data.length)
      for(let i=0;i<data.length;i++)raw[i]=data.charCodeAt(i)
      bytes=raw.buffer
   }else{
      const res=await fetch(src)
      if(!res.ok)throw Error('Sound file '+res.status)
      bytes=await res.arrayBuffer()
   }
   return ctx.decodeAudioData(bytes)
}
export const library=globalThis.__RACE_SCORE__||[]
export class MusicDeck{
 constructor(ctx,output,settings){
    this.ctx=ctx;this.settings=settings;this.output=output
    this.entries=[];this.cache=new Map();this.serial=0
    this.cue={song:Math.max(0,library.findIndex(s=>s.name==='抬头望望天')),index:0,offset:0}
    this.failed=false;this.on=false
 }
 get available(){return !!library.length&&!this.failed}
 get song(){
    const now=this.ctx.currentTime
    const current=this.entries.find(p=>p.start<=now&&p.end>now)
    return current?.song??this.entries[0]?.song??this.cue.song
 }
 load(part){
    if(!this.cache.has(part))this.cache.set(part,audioFile(this.ctx,part.src))
    return this.cache.get(part)
 }
 // A fade across songs is longer than the small linear join between
 // overlapping blocks of the same recording. Scheduling uses audio time.
 schedule(target){
    if(this.waiting||!this.on||!this.available)return
    const {song,index,offset}=target,part=library[song].parts[index]
    const ticket=this.serial
    this.waiting=true
    this.load(part).then(buffer=>{
       if(ticket!==this.serial)return
       this.waiting=false
       const a=this.ctx,t=a.currentTime
       const tail=index===library[song].parts.length-1
       const start=Math.max(t+.009,target.start||0)
       const source=a.createBufferSource(),mix=a.createGain()
       const seconds=Math.min(buffer.duration,part.duration)-offset
       if(!(seconds>.03))throw Error('Music block ended')
       const end=start+seconds,fade=Math.min(tail?1.65:.08,seconds*.36)
       const intro=Math.min(target.fade??.32,seconds*.36)
       const vol=mix.gain
       vol.setValueAtTime(0,start);vol.linearRampToValueAtTime(1,start+intro)
       vol.setValueAtTime(1,end-fade);vol.linearRampToValueAtTime(0,end)
       source.buffer=buffer;source.connect(mix);mix.connect(this.output)
       const entry={source,mix,part,start,end,song,index,offset}
       this.entries.push(entry)
       source.onended=()=>{source.disconnect();mix.disconnect()}
       source.start(start,offset,seconds)
       this.cue={song:tail?(song+1)%library.length:song,index:tail?0:index+1,offset:0,start:end-fade,fade}
    }).catch(()=>{
       if(ticket!==this.serial)return
       this.halt();this.failed=true
    })
 }
 halt(keep=true){
    const t=this.ctx.currentTime
    this.serial++;this.waiting=false;this.on=false
    let saved
    for(const p of this.entries){
       // Prefer the audible segment. Just before a join, the queued segment
       // is a better resume point than skipping straight past its entire body.
       if(p.end>t+.14&&(p.start<=t||!saved)){
          saved={song:p.song,index:p.index,offset:p.offset+Math.max(0,t-p.start)}
       }
       p.mix.gain.cancelScheduledValues(t)
       p.mix.gain.setTargetAtTime(0,t,.027)
       try{p.source.stop(t+.115)}catch{}
    }
    this.entries.length=0
    this.cue=keep&&saved?saved:{song:this.cue.song,index:this.cue.index,offset:keep?this.cue.offset:0}
    this.cache.clear()
 }
 select(song){
    if(!this.available||!library[song])return
    this.halt(false)
    this.cue={song,index:0,offset:0}
    this.tick(!document.hidden)
 }
 tick(audible){
    if(!this.available)return
    if(!audible||!this.settings.music||!this.settings.sound||this.settings.musicVolume<=0){
       if(this.on)this.halt()
       return
    }
    const t=this.ctx.currentTime
    this.on=true
    while(this.entries.length&&t>this.entries[0].end+.01){
       const old=this.entries.shift()
       this.cache.delete(old.part)
    }
    if(!this.waiting&&this.entries.length<2&&(!this.entries.length||t>=this.cue.start-3.75))this.schedule(this.cue)
 }
}

// A hit briefly yields room in the midrange. The vocal, motor, and distant
// effects regain their original balance on different time constants.
export class MusicMix{
 constructor(ctx,destination,settings){
    this.ctx=ctx;this.settings=settings
    this.main=ctx.createGain()
    this.main.gain.value=.001;this.main.connect(destination)
    this.deck=new MusicDeck(ctx,this.main,settings)
    this.until=0;this.depth=1;this.last=-1
 }
 duck(depth,duration=.23){
    const t=this.ctx.currentTime
    this.depth=t<this.until?Math.min(this.depth,depth):depth
    this.until=Math.max(this.until,t+duration)
 }
 sync(state,modal,g){
    const t=this.ctx.currentTime,s=this.settings
    this.deck.tick(!document.hidden)
    const solo=modal==='mix'
    const volume=clamp((s.musicVolume??100)/100)
    let strength=this.deck.available?volume:volume*.86
    if(!s.music||!s.sound||document.hidden)strength=0
    else if(!solo){
        if(g?.cut)strength*=.33
        else if(g?.focus)strength*=1-.78*g.focus.weight
        else if(modal&&state!=='home'&&state!=='results')strength*=.32
        else if(state==='run')strength*=.88
        if(t<this.until)strength*=this.depth
    }
    if(Math.abs(this.last-strength)>.002||strength===0&&this.last!==0){
       this.main.gain.setTargetAtTime(strength,t,this.last<0?.09:strength<this.last?.021:.21)
       this.last=strength
    }
 }
}
