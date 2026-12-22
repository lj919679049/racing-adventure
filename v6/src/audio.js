import {MusicMix} from './soundtrack.js'
import {ImpactMixer} from './impact-audio.js'
import {VoiceBank} from './voices.js'
import {levelOf} from './driving.js'
import {clamp,lerp} from './data.js'
const hz=n=>440*2**((n-69)/12)
const pattern=[0,7,12,15,14,12,7,10,12,19,7,10,14,15,19,12]
// The original synthetic collisions remain as a fallback for a missing or
// undecodable bank. Skill tones, UI, voice, score and engine have separate paths.
const recorded=new Set(['rail','bump','land','crash','glass','drums','tyres','slow','wreck','splinters','dent','struck','slam'])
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
       comp.threshold.value=-11;comp.knee.value=14;comp.ratio.value=5;comp.attack.value=.0028;comp.release.value=.16
       this.effects=a.createGain()
       // Leave headroom after Web Audio's automatic compressor makeup,
       // especially when a full pack shatters in one frame.
       const output=a.createGain();output.gain.value=.82
       this.master.connect(this.effects);this.effects.connect(comp)
       comp.connect(output);output.connect(a.destination)
       this.voices=new VoiceBank(a,comp,this.effects)
       this.voices.prepare(this.settings.model)
       this.mix=new MusicMix(a,this.master,this.settings)
       this.music=this.mix.main
       this.fx=a.createGain();this.fx.connect(this.master)
       this.impacts=new ImpactMixer(a,this.fx,this.mix)
       this.adjust()
       this.motor=a.createGain();this.motor.gain.value=.00001;this.motor.connect(this.master)
       this.parts=['sawtooth','triangle','sine'].map((type,i)=>{
          const o=a.createOscillator(),g=a.createGain()
          g.gain.value=[.125,.544,.291][i]
          o.type=type;o.connect(g);g.connect(this.motor);o.start();return o
       })
       this.buffer=a.createBuffer(1,a.sampleRate*1.6,a.sampleRate)
       const data=this.buffer.getChannelData(0)
       for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
       const surface=this.surface=a.createBufferSource()
       surface.buffer=this.buffer;surface.loop=true
       this.roadNoise=a.createBiquadFilter();this.roadNoise.type='bandpass'
       this.roadNoise.frequency.value=470;this.roadNoise.Q.value=.54
       this.roadLevel=a.createGain();this.roadLevel.gain.value=.0001
       surface.connect(this.roadNoise);this.roadNoise.connect(this.roadLevel)
       this.roadLevel.connect(this.master);surface.start()
     }
     if(this.ctx.state==='suspended'||this.ctx.state==='interrupted')this.ctx.resume().catch(()=>{})
     if(!this.audible){
        this.audible=true
        this.master.gain.setTargetAtTime(.68,this.ctx.currentTime,.023)
     }
   }catch(e){this.ctx?.close?.().catch(()=>{});this.ctx=null;this.audible=false}
 }
 adjust(){
   const v=(this.settings.fxVolume??85)/85
   if(this.fx)this.fx.gain.setTargetAtTime(v,this.ctx.currentTime,.021)
 }
 audition(which){
    if(!this.ctx||!this.settings.sound)return
    const t=this.ctx.currentTime
    if(t-(this.lastDemo??-2)<.4)return
    this.lastDemo=t
    const fx=this.impacts
    if(!fx.buffer){this.cue(which?'wreck':'crash');return}
    fx.tunnel=false;fx.slow=false
    if(which){
       fx.play('wreck',1.12,-.16,.92,0,.42)
       fx.play('tink',.32,.46,1.07,.27)
       fx.play('rubber',.37,-.48,.91,.45)
       fx.play('clink',.27,.58,.87,.65)
    }else{
       fx.play('ram',.83,-.42,1.03,0,.23)
       fx.play('rail',.51,.56,.94,.24,-.23)
    }
 }
 mute(){
   this.audible=false
   if(this.mix?.deck.on)this.mix.deck.halt()
   this.voices?.stop()
   if(this.ctx)this.master.gain.setTargetAtTime(.00001,this.ctx.currentTime,.03)
 }
 stopEngine(){
   if(!this.ctx)return
   this.motor.gain.setTargetAtTime(.00001,this.ctx.currentTime,.027)
   this.roadLevel.gain.setTargetAtTime(.00001,this.ctx.currentTime,.035)
 }
 note(f=150,last=f,seconds=.12,v=.08,offset=0,type='sine',music=false){
   const a=this.ctx
   if(!a||!this.settings.sound)return
   const t=a.currentTime+offset
   const o=a.createOscillator(),g=a.createGain()
   o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(last,t+seconds)
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.014,seconds*.07))
   g.gain.exponentialRampToValueAtTime(.0001,t+seconds)
   o.connect(g);g.connect(music?this.music:this.fx)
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
    source.connect(filter);filter.connect(gain);gain.connect(music?this.music:this.fx)
    source.start(start);source.stop(start+duration+.024)
 }
 // A rising metallic chord identifies a confirmed KO. Multiple pieces
 // or impacts in one tick never trigger a stack of identical sounds.
 knockout(e){
    if(!this.ctx||!this.settings.sound)return
    const t=this.ctx.currentTime,n=Math.min(5,e.multi)
    if(t-(this.lastKO??-2)<.28&&n<=(this.highestKO||0)+1)return
    this.highestKO=n;this.lastKO=t
    const root=[0,62,65,67,69,74][n]
    const recordedHit=!!this.impacts.buffer
    if(!recordedHit){
       this.noise(6506,1843,.277,.368)
       this.note(148,39,.481,.34,.015)
    }
    for(const [j,k] of [0,7,12,16,19].slice(0,2+Math.ceil(n/2)).entries()){
       const f=hz(root+k),offset=(recordedHit?.129:.044)+j*.046
       this.note(f*.961,f,.517,recordedHit?.109:.152,offset,'triangle')
       this.note(f*2,f*2.014,.635,.056,offset+.007)
    }
 }
 cue(name,g){
   if(!this.ctx||!this.settings.sound)return
   if(this.impacts.buffer&&recorded.has(name))return
   switch(name){
     case 'linkOpen':case 'linkGate':{
       const b=name==='linkGate'?76:68
       for(const [i,key] of [b,b+7,b+12].entries())this.note(hz(key-1),hz(key),.224,.105,i*.047,'triangle')
       this.noise(276,3171,.284,.178)
       if(g.model===6&&name==='linkOpen')this.noise(7800,564,.243,.251,.031)
       break
     }
     case 'focusLink':this.note(779,1174,.122,.102,0,'triangle');break
     case 'linkFire':{
       const base=[72,68,56,76,64,45,57,60][g.model]
       this.noise(572,6840,.294,.343);this.noise(1805,142,.448,.352,.147)
       this.note(154,48,.516,.243,.04)
       for(const [i,key] of [base,base+7,base+12,base+19].entries())this.note(hz(key),hz(key+1),.361,.087,i*.052,'triangle')
       break
     }
     case 'linkLand':this.noise(440,100,.517,.51);this.note(116,34,.28,.371);break
     case 'ready':
       this.note(626,659,.163,.077,0,'triangle')
       this.note(943,988,.29,.092,.081,'triangle')
       this.note(1318,1318,.44,.055,.13)
       break
     case 'unbox':this.noise(1730,540,.68,.25);this.noise(169,447,.28,.46);this.note(158,63,.23,.34,.096);break
     case 'build':this.noise(367,3070,.85,.19);this.note(174,693,.93,.11);break
     case 'snap':{
       const base=hz(61+g*2)
       this.noise(4210,541,.099,.51);this.note(368,96,.096,.23,.006,'triangle')
       this.note(base*1.5,base*1.5,.16,.111,.012)
       if(g===4)for(let k=1;k<4;k++)this.noise(3230,601,.081,.46,.081*k)
       break
     }
     case 'acquired':[60,67,72,76,79].forEach((n,j)=>this.note(hz(n),hz(n),.82,.16,j*.081,'triangle'));this.noise(1746,6117,.4,.16);break
     case 'menu':this.note(476,735,.1,.17);this.note(180,130,.09,.08,0,'triangle');break
     case 'pick':this.note(547,1211,.11,.16);this.noise(710,260,.2,.16);break
     case 'count':this.note(391,391,.24,.16,0,'square');break
     case 'go':this.note(851,1110,.53,.19,0,'square');this.noise(2700,280,.67,.25);break
     case 'slide':
       this.noise(234,2614,.24,.28);this.note(476,918,.235,.059,0,'triangle');break
     case 'charge':{
       const f=hz([0,73,78,85][levelOf(g.p.drift)]||78)
       this.note(f*.7,f,.21,.092);this.note(f*1.26,f*1.46,.28,.063,.041);break
     }
     case 'drift':
       this.noise(129,370,.46,.71);this.note(121,38,.39,.31)
       this.note(225,541+g.p.tier*113,.67,.112,.03,'triangle')
       this.noise(4731,236,.81,.428,.044);break
     case 'boost':case 'pad':
       this.note(94,675,.62,.19,0,'triangle')
       this.noise(580,5700,.52,.42);this.noise(7600,791,.27,.18,.1);break
     case 'slip':case 'rescue':[379,506,754].forEach((f,i)=>this.note(f*.5,f,.37,.13,i*.039));break
     case 'energy':{
        // One softer pentatonic run per row. A magnet can pull a whole
        // row in one frame, so do not stack identical chimes.
        const t=this.ctx.currentTime,delta=t-(this.cellTime??-2)
        if(delta<.105)break
        this.cellStep=delta>.52?0:(this.cellStep+1)%5
        this.cellTime=t
        const f=hz(76+[0,2,4,7,9][this.cellStep]),v=this.cellStep?.041:.062
        this.note(f,f*.998,.197,v)
        this.note(f*1.5,f*1.503,.223,v*.48,.017)
        break
     }
     case 'cut':
       this.stopEngine()
       if(this.settings.voice&&!g.cut?.weapon)this.voices.say(g.model)
       this.note(900,54,.26,.27,0,'triangle');this.noise(5301,301,.34,.41)
       this.note(81,47,.98,.48,.06);this.note(271,1081,.29,.14,.11,'sawtooth')
       this.note(782,2350,.82,.092,.07,'sine')
       this.noise(112,5200,g.cut?.duration||1.16,.59,.06)
       break
     case 'weapon':{
       const pitch=[287,642,167,928,1171,186,498,411][g.model]
       this.noise(675,3448,.35,.322)
       this.note(124,43,.548,.284,.034)
       this.note(pitch*.23,pitch,.338,.111,0,'triangle')
       this.note(pitch,pitch*.528,.549,.093,.108)
       break
     }
     case 'detonate':{
       // The moving image and spatial transients share a simulation event.
       // The sustained layer can therefore follow a slow-motion interruption.
       switch(g.model){
         case 0:
           this.note(157,31,.631,.298);this.noise(366,86,.37,.41)
           this.note(124,551,.341,.127,.098,'triangle');break
         case 1:
           this.noise(861,5541,.531,.517);this.noise(4928,743,.696,.477,.16)
           this.note(772,169,.593,.115,.084);break
         case 2:
           this.noise(723,60,.691,.666);this.note(123,29,.817,.283)
           this.noise(6100,1149,.471,.353,.056);break
         case 3:
           for(let i=0;i<4;i++){
              this.noise(9147,966,.117,.433,i*.041)
              this.note(2396-231*i,214,.086,.042,i*.041,'sawtooth')
           }
           this.note(176,66,.294,.191);break
         case 4:
           this.noise(2104,8126,.213,.394)
           this.note(2110,527,.351,.054,.076,'triangle')
           this.note(1581,399,.41,.048,.097)
           break
         case 5:
           this.noise(2430,131,.193,.553);this.note(194,29,.348,.322)
           this.noise(4856,248,.116,.301,.137);this.note(962,612,.238,.063,.068,'triangle')
           break
         case 6:
           this.note(279,44,.48,.323);this.note(452,60,.39,.137,.029,'triangle')
           this.noise(4382,82,.461,.498);break
         case 7:
           this.noise(512,4397,.477,.535);this.noise(2724,213,.72,.481,.188)
           this.note(418,1146,.681,.077,.093);this.note(103,28,.67,.241);break
       }
       break
     }
     case 'special':{
        const i=g.model,k=[62,67,60,74,65,55,58,70][i]
        for(let j=0;j<6;j++){
          const f=hz(k+[0,7,12,15,19,24][j])
          this.note(f*.5,f,.41,.154,j*.043,['sine','triangle','sawtooth'][i%3])
        }
        this.note(193,28,1.37,.47)
        this.noise(5480,110,1.23,.664)
        if(i===0||i===2||i===4)for(let j=0;j<6;j++)this.noise(i===4?6300:654,2350,.85,.222,j*.58)
        break
     }
     case 'thrust':
       this.noise(1479,9357,.147,this.impacts.buffer?.209:.45);this.note(1860,630,.322,.081);this.note(177,55,.199,.193)
       break
     case 'merge':
       this.noise(468,4377,.69,.491);this.note(144,1273,.396,.143,0,'triangle')
       this.note(604,2416,.731,.104,.11);this.note(136,67,.576,.29)
       break
     case 'lock':
       this.note(484,673,.18,.105,0,'square')
       this.note(551,742,.176,.095,.259,'square')
       this.noise(471,2122,.5,.15)
       break
     case 'volley':{
       const id=g?.duel?.ace||0
       if(id===4){
          this.note(134,33,.34,.24);this.noise(3430,114,.366,.45)
          this.noise(236,1331,.33,.232,.109);this.note(540,82,.49,.108,.036,'triangle')
       }else if(id===3){
          for(let i=0;i<4;i++)this.note(1823-i*81,250+i*42,.094,.069,.061*i,'sawtooth')
          this.noise(6122,337,.275,.219)
       }else if(id===2){
          this.note(116,29,.62,.32);this.noise(1881,184,.46,.472)
          this.noise(2257,82,.33,.21,.135)
       }else if(id===1){
          this.noise(254,5840,.31,.281);this.noise(293,6730,.32,.232,.101)
          this.note(830,99,.41,.122,0,'triangle')
       }else{
          this.noise(7200,380,.344,.371);this.note(930,122,.41,.177,0,'sawtooth')
       }
       break
     }
     case 'struck':case 'dent':
       this.note(278,36,.47,.29);this.noise(1691,134,.35,.436)
       break
     case 'evade':this.noise(763,3346,.28,.196);break
     case 'counter':case 'parry':
       this.noise(1763,5641,.38,.304)
       this.note(391,1173,.431,.17);this.note(587,1568,.376,.129,.052)
       break
     case 'rebuild':
       if(!this.impacts.buffer){this.note(347,37,.68,.412,0,'triangle');this.noise(3040,138,.62,.492)}
       for(let j=0;j<4;j++)this.note(261*2**(j/12),392*2**(j/12),.18,.117,.542+j*.137)
       this.noise(128,4276,.674,.213,.586)
       break
     case 'revive':
       this.note(91,560,.68,.25,0,'triangle')
       for(let j=0;j<4;j++)this.note(hz(66+j*3),hz(78+j*3),.47,.143,j*.049)
       this.noise(451,5806,.63,.31)
       break
     case 'drone':case 'glass':case 'tyres':case 'cache':case 'drums':{
       const now=this.ctx.currentTime
       if(now-(this.lastObject??-3)<.093)break
       this.lastObject=now
       if(name==='glass'){
          this.noise(9531,3012,.41,.38)
          for(let j=0;j<7;j++)this.note(2109+277*j,1641+229*j,.265,.038,j*.021)
       }else if(name==='drums'){
          this.noise(651,32,.69,.74);this.note(138,25,.73,.421);this.noise(6404,251,.35,.21)
       }else if(name==='tyres'){
          this.noise(518,105,.25,.33);this.note(130,51,.33,.17,.09,'triangle')
       }else if(name==='drone'){
          if(!this.impacts.buffer){this.noise(2712,240,.29,.51);this.note(750,89,.48,.11,0,'triangle')}
          for(const [i,m] of [76,88,95].entries())this.note(hz(m),hz(m),.22,.095,.074+i*.055)
       }else{
          for(const [i,m] of [71,78,83].entries())this.note(hz(m),hz(m),.315,.134,i*.071)
       }
       break
     }
     case 'slow':
       this.note(113,19,1.23,.44);this.noise(478,58,1.12,.46)
       this.noise(218,4373,.49,.34,.732)
       for(let i=0;i<5;i++)this.note(1630+424*i,274+86*i,.664,.062,.066*i,'triangle')
       break
     case 'wreck':
       this.note(149,39,.45,.41);this.noise(2191,154,.31,.671)
       for(let j=0;j<5;j++)this.note(635+j*181,264+j*53,.196,.095,.039*j,'triangle')
       break
     case 'splinters':{
        const t=this.ctx.currentTime
        if(t-(this.lastBreak??-1)<.084)break
        this.lastBreak=t
        this.noise(2129,245,.223,.368);this.note(108,52,.216,.261)
        for(let i=0;i<3;i++)this.note(811+151*i,330+81*i,.14,.052,.039*(i+1),'triangle')
        break
     }
     case 'slice':{
       // Bow and tail pressure jumps, then the doppler tail of the turbine.
       const first=g.special?.wave===0
       const amp=first?1:.64
       this.noise(470,93,.245,.73*amp);this.noise(2186,174,.469,.367*amp,.056)
       this.note(142,35,.368,.322*amp);this.note(87,32,.368,.218*amp,.069)
       this.noise(6500,2100,.79,.425*amp,.016)
       this.note(1362,603,.716,.037*amp,.029,'triangle')
       break
     }
     case 'zap':this.note(2203,96,.13,.075,0,'sawtooth');this.noise(8200,1453,.14,.28,.018);break
     case 'hammerLift':this.noise(416,1922,.36,.338);this.noise(4480,445,.223,.241,.215);this.note(74,221,.331,.182,0,'triangle');break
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
    if(p.skid&&t>=(this.rubber||0)){
       this.rubber=t+.102
       const squeal=625+2.3*s+159*p.drift+Math.sin(t*33)*52
       this.noise(2231,squeal*1.7,.194,.234)
       this.note(squeal,squeal*.96,.189,.039,0,'triangle')
       this.note(squeal*1.495,squeal*1.52,.178,.022,.025)
    }
    if(t>=(this.drizzle||0)){
       this.drizzle=t+.335
       if(g.weather.wet>.08)this.noise(2862,1606,.51,.141*g.weather.wet)
       if(g.weather.ice>.1&&s>12)this.noise(780,426,.53,.094*g.weather.ice)
    }
    const cycle=Math.floor((g.time+g.climate.phase)/9.42)
    if(cycle!==this.stormCycle){
       if(this.stormCycle!==undefined&&g.time>1&&g.weather.wet>.67&&!g.reduced){
          this.noise(216,58,1.76,.445,.337)
          this.noise(109,36,2.81,.756,.607)
          this.note(88,40,1.24,.136,.473,'triangle')
       }
       this.stormCycle=cycle
    }
    const focus=g.focus?.weight||0
    const velocity=clamp(s/105)
    const level=(this.settings.motorVolume??68)/68*this.impacts.motorGain
    const rush=(1-focus*.84)*(p.h>.4?.58:1)*velocity*level
    this.surface.playbackRate.setTargetAtTime(.72+.61*velocity,t,.105)
    this.roadNoise.frequency.setTargetAtTime(350+velocity*822+g.weather.wet*476,t,.097)
    this.roadLevel.gain.setTargetAtTime(waiting?.0001:rush*(.079+.029*g.weather.wet),t,.091)
    const n=(70+1.57*s+Math.min(23,s%24)*3.14+Math.sin(t*27)*1.4)*(1-focus*.71)*(p.rebuild?.39:1)
    this.parts.forEach((o,i)=>o.frequency.setTargetAtTime(n*[.51,1.003,2.016][i],t,.057))
    this.motor.gain.setTargetAtTime((waiting?.031:lerp(.037,.095,velocity))*(1-.76*focus)*level,t,.056)
    if(!waiting&&this.settings.music&&!this.mix.deck.available)this.musicStep(g)
 }
}
