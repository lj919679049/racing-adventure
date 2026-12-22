import {clamp,lerp} from './data.js'
const hz=n=>440*2**((n-69)/12)
const pattern=[0,7,12,15,14,12,7,10,12,19,7,10,14,15,19,12]
// All sound is synthesized locally, including the two rotating motor voices.
export class EngineAudio{
 constructor(settings){
    this.settings=settings;this.beat=0;this.next=0
 }
 enable(){
   if(!this.settings.sound)return
   try{
     if(!this.ctx){
       const C=globalThis.AudioContext||globalThis.webkitAudioContext
       if(!C)return
       const a=this.ctx=new C()
       this.master=a.createGain()
       this.master.gain.value=.68
       const comp=a.createDynamicsCompressor()
       comp.threshold.value=-14;comp.ratio.value=4;comp.attack.value=.004;comp.release.value=.19
       this.master.connect(comp);comp.connect(a.destination)
       this.music=a.createGain();this.music.gain.value=.62;this.music.connect(this.master)
       this.motor=a.createGain();this.motor.gain.value=.00001;this.motor.connect(this.master)
       this.parts=['sawtooth','triangle','sine'].map((type,i)=>{
          const o=a.createOscillator(),g=a.createGain()
          g.gain.value=[.17,.61,.45][i]
          o.type=type;o.connect(g);g.connect(this.motor);o.start();return o
       })
       this.buffer=a.createBuffer(1,a.sampleRate*1.6,a.sampleRate)
       const data=this.buffer.getChannelData(0)
       for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
     }
     if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
     this.master.gain.setTargetAtTime(.67,this.ctx.currentTime,.023)
   }catch(e){this.ctx=null}
 }
 mute(){
   if(this.ctx)this.master.gain.setTargetAtTime(.00001,this.ctx.currentTime,.03)
 }
 stopEngine(){
   if(this.ctx)this.motor.gain.setTargetAtTime(.00001,this.ctx.currentTime,.027)
 }
 note(f=150,last=f,seconds=.12,v=.08,offset=0,type='sine',music=false){
   const a=this.ctx
   if(!a||!this.settings.sound)return
   const t=a.currentTime+offset
   const o=a.createOscillator(),g=a.createGain()
   o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(last,t+seconds)
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.014,seconds*.07))
   g.gain.exponentialRampToValueAtTime(.0001,t+seconds)
   o.connect(g);g.connect(music?this.music:this.master)
   o.start(t);o.stop(t+seconds+.02)
 }
 noise(freq,final,duration,volume,offset=0,music=false){
    const a=this.ctx
    if(!a||!this.settings.sound)return
    const start=a.currentTime+offset
    const source=a.createBufferSource()
    source.buffer=this.buffer;source.loop=true
    const gain=a.createGain(),filter=a.createBiquadFilter()
    filter.type='bandpass';filter.Q.value=.84
    filter.frequency.setValueAtTime(freq,start);filter.frequency.exponentialRampToValueAtTime(final,start+duration)
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.linearRampToValueAtTime(volume,start+duration*.09)
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration)
    source.connect(filter);filter.connect(gain);gain.connect(music?this.music:this.master)
    source.start(start);source.stop(start+duration+.024)
 }
 cue(name,g){
   if(!this.ctx||!this.settings.sound)return
   switch(name){
     case 'menu':this.note(476,735,.1,.17);this.note(180,130,.09,.08,0,'triangle');break
     case 'pick':this.note(547,1211,.11,.16);this.noise(710,260,.2,.16);break
     case 'count':this.note(391,391,.24,.16,0,'square');break
     case 'go':this.note(851,1110,.53,.19,0,'square');this.noise(2700,280,.67,.25);break
     case 'boost':case 'pad':case 'drift':
       this.note(94,675,.62,.19,0,'triangle')
       this.noise(580,5700,.52,.42);this.noise(7600,791,.27,.18,.1);break
     case 'pulse':this.note(171,38,.63,.39);this.noise(2317,88,.66,.61);break
     case 'slip':case 'rescue':[379,506,754].forEach((f,i)=>this.note(f*.5,f,.37,.13,i*.039));break
     case 'energy':{
        const a=hz(84+(g.stats.cells%5)*2)
        this.note(a,a,.18,.104);this.note(a*1.5,a*1.5,.25,.059,.056)
        break
     }
     case 'cut':
       this.stopEngine()
       this.note(900,54,.26,.27,0,'triangle');this.noise(5301,301,.34,.41)
       this.note(81,47,.98,.48,.06);this.note(271,1081,.29,.14,.11,'sawtooth')
       this.note(782,2350,.82,.092,.07,'sine')
       this.noise(112,5200,g.cut?.duration||1.16,.59,.06)
       break
     case 'special':{
        const i=g.model,k=[62,67,60,74,65,55][i]
        for(let j=0;j<6;j++){
          const f=hz(k+[0,7,12,15,19,24][j])
          this.note(f*.5,f,.41,.154,j*.043,['sine','triangle','sawtooth'][i%3])
        }
        this.note(193,28,1.37,.47)
        this.noise(5480,110,1.23,.83)
        if(i===0||i===2||i===4)for(let j=0;j<6;j++)this.noise(i===4?6300:654,2350,.85,.222,j*.58)
        break
     }
     case 'slice':this.noise(617,9111,.19,.61);this.note(1460,218,.19,.14);break
     case 'zap':this.note(2203,96,.13,.075,0,'sawtooth');this.noise(8200,1453,.14,.28,.018);break
     case 'slam':this.note(162,28,.78,.56);this.noise(511,50,.71,1.05);this.noise(2344,128,.49,.54,.081);break
     case 'jump':this.note(210,560,.26,.09,0,'triangle');this.noise(719,3107,.19,.2);break
     case 'rail':case 'bump':case 'land':this.noise(751,120,.16,.27);this.note(151,47,.154,.13);break
     case 'crash':this.noise(3250,203,.48,.66);this.note(260,36,.35,.23,0,'triangle');break
     case 'fall':this.note(230,48,.61,.19,0,'triangle');break
     case 'split':this.note(601,603,.18,.073);this.note(904,904,.34,.09,.075);break
     case 'finish':
      this.stopEngine()
      ;[60,64,67,72,76,79,84].forEach((v,j)=>this.note(hz(v),hz(v),.9,.23,j*.104,'triangle'))
      this.noise(8200,1301,1.72,.22)
      break
   }
 }
 musicStep(g){
   const t=this.ctx.currentTime,d=60/(g.road.world(g.p.s)===2?161:153)/4
   if(t>this.next+.22)this.next=t+.061
   while(this.next<=t+.11){
      const j=this.beat++%128,i=j%16,base=[38,34,41,36,38,34,36,33][j>>4]
      const at=Math.max(0,this.next-t)
      if(i%4===0)this.note(149,35,.29,.49,at,'sine',true)
      if(i%8===4){this.noise(2300,534,.21,.39,at,true);this.note(182,107,.18,.28,at,'triangle',true)}
      if(i%2===0||i===15)this.noise(9701,5402,.099,i%4?.11:.074,at,true)
      if([0,2,3,6,8,10,13,14].includes(i)){
         const v=hz(base+(i===3||i===14?12:0))
         this.note(v,v*.996,d*2.29,.21,at,'triangle',true)
         this.note(v*2,v*2.02,d*1.88,.057,at,'sawtooth',true)
      }
      if([0,3,6,9,10,13].includes(i)){
         const v=hz(base+pattern[i]+22)
         this.note(v*.996,v*1.004,d*3.94,.13,at,'triangle',true)
         this.note(v*2,v*2,d*3.1,.029,at+.03,'sine',true)
      }
      this.next+=d
   }
 }
 update(g,run,waiting){
    if(!this.ctx||!this.settings.sound)return
    if(!g||!run||g.cut){this.stopEngine();return}
    const p=g.p,t=this.ctx.currentTime,s=p.v
    const n=70+1.57*s+Math.min(23,s%24)*3.14+Math.sin(t*27)*1.4
    this.parts.forEach((o,i)=>o.frequency.setTargetAtTime(n*[.51,1.003,2.016][i],t,.057))
    this.motor.gain.setTargetAtTime(waiting?.06:lerp(.043,.124,clamp(s/99)),t,.06)
    if(!waiting&&this.settings.music)this.musicStep(g)
 }
}
