import {clamp} from './data.js'

// Only locally imported excerpts may play. Keep the per-car audio separate
// from progress, and keep all source media on the user's device.
const key=id=>'mini4wd-skill-voice-v1-'+id
export const maxClip=4
const rate=24000
export function saved(id){
   try{
      const s=localStorage.getItem(key(id))
      if(s?.startsWith('data:audio/wav;base64,')&&s.length<270000)return s
   }catch{}
}
async function read(ctx,url){
   const b=atob(url.slice(url.indexOf(',')+1))
   return ctx.decodeAudioData(Uint8Array.from(b,ch=>ch.charCodeAt(0)).buffer)
}
function encode(samples){
   const bytes=new Uint8Array(44+samples.length*2)
   const view=new DataView(bytes.buffer)
   const word=(i,v)=>view.setUint16(i,v,true),long=(i,v)=>view.setUint32(i,v,true)
   const tag=(i,s)=>bytes.set(new TextEncoder().encode(s),i)
   tag(0,'RIFF');long(4,bytes.length-8);tag(8,'WAVEfmt ');long(16,16)
   word(20,1);word(22,1);long(24,rate);long(28,rate*2);word(32,2);word(34,16)
   tag(36,'data');long(40,samples.length*2)
   let peak=0
   for(const v of samples)peak=Math.max(peak,Math.abs(v))
   if(peak<.0001)throw Error('这段没有可听见的声音，请重新选取')
   const gain=Math.min(6,.79/peak)
   for(let i=0;i<samples.length;i++){
      const fade=clamp(Math.min(i,samples.length-i)/156)
      view.setInt16(44+2*i,Math.round(32766*samples[i]*gain*fade),true)
   }
   let str=''
   for(let j=0;j<bytes.length;j+=8192)str+=String.fromCharCode(...bytes.subarray(j,j+8192))
   return 'data:audio/wav;base64,'+btoa(str)
}
export async function sliceAudio(buffer,begin,duration){
   const length=Math.min(maxClip,buffer.duration-begin,duration)
   if(!Number.isFinite(length)||length<.1||begin<0)throw Error('请选择 0.1 至 4 秒的声音')
   const offline=new OfflineAudioContext(1,Math.floor(rate*length),rate)
   const source=offline.createBufferSource()
   source.buffer=buffer;source.connect(offline.destination);source.start(0,begin,length)
   const out=await offline.startRendering()
   return encode(out.getChannelData(0))
}

export class VoiceBank{
 constructor(ctx,output,effects){
    this.ctx=ctx;this.output=output;this.effects=effects
    this.files=new Map();this.buffers=new Map();this.waiting=new Map()
    this.order=0;this.active=null
 }
 custom(id){return !!(this.files.get(id)||saved(id))}
 prepare(id){
    if(this.waiting.has(id))return this.waiting.get(id)
    const url=this.files.get(id)||saved(id)
    if(!url)return Promise.resolve(null)
    const task=read(this.ctx,url).then(result=>{
       if(this.waiting.get(id)===task)this.buffers.set(id,result)
       return result
    }).catch(()=>{if(this.waiting.get(id)===task)this.waiting.delete(id);return null})
    this.waiting.set(id,task)
    return task
 }
 async install(id,url){
    const decoded=await read(this.ctx,url)
    this.files.set(id,url);this.buffers.set(id,decoded)
    this.waiting.set(id,Promise.resolve(decoded))
    try{localStorage.setItem(key(id),url);return true}catch{return false}
 }
 clear(id){
    this.files.delete(id);this.waiting.delete(id);this.buffers.delete(id)
    try{localStorage.removeItem(key(id))}catch{}
 }
 stop(){
    this.order++
    if(this.active){
       const a=this.active;this.active=null
       try{a.source.stop(this.ctx.currentTime)}catch{}
    }
    this.paused=null
    const v=this.effects.gain,t=this.ctx.currentTime
    v.cancelScheduledValues(t);v.setTargetAtTime(1,t,.039)
 }
 pause(){
    const a=this.active
    const keep=a&&!a.preview?{buffer:a.buffer,id:a.id,offset:a.offset+Math.max(0,this.ctx.currentTime-a.start)}:null
    this.stop()
    if(keep&&keep.offset<keep.buffer.duration-.035)this.paused=keep
 }
 resume(){
    const a=this.paused
    if(a)this.play(a.buffer,a.id,false,a.offset)
 }
 async say(id,preview=false){
    if(!this.custom(id))return false
    const serial=++this.order
    const buffer=this.buffers.get(id)||await this.prepare(id)
    if(!buffer||serial!==this.order)return false
    this.play(buffer,id,preview,0)
    return true
 }
 play(buffer,id,preview=false,offset=0,duration=buffer.duration-offset){
    this.stop()
    const a=this.ctx,t=a.currentTime,start=t+(preview||offset?0:.045)
    const gain=a.createGain(),source=a.createBufferSource()
    source.buffer=buffer;source.connect(gain);gain.connect(this.output)
    gain.gain.setValueAtTime(.001,start);gain.gain.linearRampToValueAtTime(.97,start+.008)
    gain.gain.setValueAtTime(.97,start+Math.max(.01,duration-.018))
    gain.gain.linearRampToValueAtTime(.001,start+duration)
    const mix=this.effects.gain
    // Allow the consonants through the cut-in sweep. The exhaust and
    // impacts return to full level just as the last syllable lands.
    mix.cancelScheduledValues(t)
    mix.setTargetAtTime(.245,t,.014)
    mix.setTargetAtTime(1,start+Math.max(.03,duration-.23),.081)
    this.active={id,source,buffer,start,offset,preview}
    source.onended=()=>{
       if(this.active?.source===source)this.active=null
       source.disconnect();gain.disconnect()
    }
    source.start(start,offset,duration)
 }
}
