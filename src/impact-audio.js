import {asset,clamp} from './data.js'
import {bank} from './impact-bank.js'
import {audioFile} from './soundtrack.js'

// Intervals run on the audio clock. A pile-up or a large number of shards
// must never create a wall of copies of a single sample.
const spacing={tap:.085,ram:.11,rail:.21,land:.15,crash:.18,rubber:.108,
   clink:.137,tink:.189,glass:.16,break:.14,machine:.26,blast:.191,
   wreck:.185,time:.63,blade:.122,pass:.221}
const props={glass:'glass',tyres:'rubber',drums:'blast',cache:'break',drone:'machine'}
const material={tyre:'rubber',wheel:'rubber',glass:'tink',hull:'ram',frame:'ram',slab:'land'}
const pitch=[1,.961,1.042,.985,1.025,.945,1.01]
const clipPan=v=>clamp(v,-.9,.9)

export class ImpactMixer{
 constructor(ctx,destination,mix){
   this.ctx=ctx;this.out=destination;this.mix=mix
   this.used={};this.counters={};this.playing=[];this.lowUntil=0
   this.ready=audioFile(ctx,asset('impacts.mp3')).then(buffer=>{
       this.buffer=buffer
       return true
   }).catch(()=>false)
   // Two damped, asymmetric early reflections for enclosed track sections.
   this.room=ctx.createBiquadFilter()
   this.room.type='lowpass';this.room.frequency.value=3720
   for(const [delay,level,side] of [[.052,.185,-.58],[.097,.112,.51]]){
      const echo=ctx.createDelay(.16),gain=ctx.createGain()
      echo.delayTime.value=delay;gain.gain.value=level
      this.room.connect(echo);echo.connect(gain)
      this.output(gain,side)
   }
 }
 output(node,side,t,end,drift){
    if(!this.ctx.createStereoPanner){node.connect(this.out);return}
    const pan=this.ctx.createStereoPanner()
    pan.pan.value=clipPan(side)
    if(drift){
       pan.pan.setValueAtTime(clipPan(side),t)
       pan.pan.linearRampToValueAtTime(clipPan(side+drift),end)
    }
    node.connect(pan);pan.connect(this.out)
    return pan
 }
 // The motor yields briefly without cutting the attack or tail of another hit.
 get motorGain(){return this.ctx.currentTime<this.lowUntil?.35:1}
 play(kind,gain,pan=0,rate=1,wait=0,drift=0,far=0){
    const a=this.ctx,t=a.currentTime,when=t+wait
    if(!this.buffer||gain<.030||when-(this.used[kind]??-2)<spacing[kind])return
    this.playing=this.playing.filter(end=>end>t)
    if(this.playing.length>=(gain>.73?22:gain>.31?16:11))return
    const n=this.counters[kind]||0,takes=bank[kind]
    this.counters[kind]=n+1;this.used[kind]=when
    const [offset,length]=takes[n%takes.length],speed=rate*pitch[n%pitch.length]
    const end=when+length/speed
    const src=a.createBufferSource(),amp=a.createGain()
    src.buffer=this.buffer;src.playbackRate.value=speed
    amp.gain.value=gain
    const filter=far>.16||this.slow?a.createBiquadFilter():null
    if(filter){
       filter.type='lowpass'
       filter.frequency.value=Math.min(a.sampleRate*.46,(this.slow?10900:17200)/(1+far*3.2))
       filter.Q.value=-1
       src.connect(filter);filter.connect(amp)
    }else src.connect(amp)
    const p=this.output(amp,pan,when,end,drift)
    if(this.tunnel)amp.connect(this.room)
    src.onended=()=>{src.disconnect();filter?.disconnect();amp.disconnect();p?.disconnect()}
    this.playing.push(end)
    src.start(when,offset,length)
    if(gain>.56&&['wreck','crash','machine','blast','time','ram','break'].includes(kind)){
       const intense=gain>.81
       this.lowUntil=Math.max(this.lowUntil,t+(intense?.326:.169))
       this.mix.duck(intense?.39:.68,intense?.35:.17)
    }
 }
 // Resolve one strongest contact per family in a simulation step. A guardrail,
 // a near-side hit and a wheel hitting the road have independent positions.
 batch(g,events){
    if(!this.buffer||!events.length)return
    const p=g.p,strongest=new Map()
    this.tunnel=!!g.road.tunnel(p.s);this.slow=!!g.focus
    for(const e of events){
       const dx=e.x-p.x,ds=e.s-p.s
       const distance=Math.hypot(dx,ds)
       const far=clamp((distance-4)/38)
       const attenuation=1/(1+(distance/24)**1.55)
       const pan=clipPan(dx/(6.8+Math.abs(ds)*.18))
       const side=e.side||Math.sign(dx)||1
       const f=e.force||0
       const offer=(kind,gain,x=pan,rate=1,delay=0,spread=0)=>{
          const vol=gain*attenuation
          if((strongest.get(kind)?.[1]||0)>=vol)return
          strongest.set(kind,[kind,vol,x,rate,delay,spread,far])
       }
       switch(e.kind){
        case 'bump':
           if(e.id&&!e.ram&&!e.ricochet)break
           if(e.ricochet)offer('clink',.29+.19*clamp(f/45),pan,.85)
           else if(f>13||e.ram)offer('ram',.55+.34*clamp(f/37),side*.41,1.12-.22*clamp(f/35))
           else offer('tap',.24+.24*clamp(f/13),side*.48,1.04)
           break
        case 'rail':
           if(!e.id)offer('rail',.41+.36*clamp(f/21),side*.62,.86+.23*clamp(p.v/81),0,-side*.31)
           break
        case 'land':
           if(!e.id)offer('land',.32+.41*clamp((f-7)/14),0,1.12-.23*clamp(f/22))
           break
        case 'crash':
           if(!e.id)offer(e.object==='block'?'crash':'machine',.59+.49*clamp(f/75),side*.21,1.04-.14*clamp(f/92))
           else if(distance<12)offer('tap',.195,pan,.83)
           break
        case 'dent':if(e.reason!=='barrier')offer('crash',.89,0,.91);break
        case 'rebuild':offer('wreck',.93,0,.92);break
        case 'slow':offer('time',.73,0,1,.031);break
        case 'wreck':{
           const featured=g.focus?.hit===e
           offer('wreck',featured?1.31:e.elite?1.22:1.085,pan*.8,featured?.79:.97,0,side*.24)
           if(e.style===6)offer('blade',.41,pan,featured?.77:1.12,.026,side*.64)
           break
        }
        case 'debris':{
           const type=material[e.part]||'clink'
           const gain=(e.contact?.117:type==='clink'?.192:.248)*clamp(f/14,.46,1.13)
           offer(type,gain,pan,1.06+(e.contact?.093:0),0,pan*.22)
           break
        }
        case 'splinters':
           offer(e.heavy?'machine':'break',e.byPlayer?(e.heavy?.92:.69):.17,pan)
           break
        case 'prop':
           offer(props[e.object]||'break',e.byPlayer?(e.object==='drums'?.97:.71):.21,pan)
           break
        case 'hit':offer('tap',.34,pan,.87);break
        case 'thrust':offer('blade',.49,(e.index%2?1:-1)*.45,1.31,0,(e.index%2?-1:1)*.97);break
        case 'slice':
           if(g.model===1)offer('pass',.459,-.64,1.14,0,1.39)
           else offer('blade',.46,-.57,1.53,0,1.26)
           break
        case 'weapon':offer('machine',.42,-.24,1.14,0,.576);break
        case 'hammerLift':offer('ram',.42,.32,.732,.06,-.615);break
        case 'detonate':{
           const s=e.index%2===0?1:-1
           if(e.model===0){offer('land',.87,0,.78);offer('blast',.46,.36,.782,.027)}
           if(e.model===1)offer('pass',.643,s*.71,.946,0,-s*1.371)
           if(e.model===2)offer('blast',.549+.352*e.charge,.03,1.12-.26*e.charge)
           if(e.model===3){offer('blade',.426,s*.63,1.598,0,-s*1.22);offer('tink',.246,-s*.63,1.53,.021)}
           if(e.model===4)offer('blade',.601,-.692,1.21,.012,1.33)
           if(e.model===5){offer('ram',.939,.02,.772);offer('machine',.882,.34,.834,.02,-.41);offer('clink',.644,-.534,.876,.082,.977)}
           if(e.model===6)offer('pass',.57,.16*s,e.index%2?.86:1.14,.017,-.718*s)
           if(e.model===7){offer('pass',.741,-.622,.811,0,1.25);offer('blast',.536,.632,.97)}
           break
        }
        case 'slam':offer('blast',.69,0,.89);break
        case 'merge':case 'special':case 'boost':case 'drift':
           offer('pass',e.kind==='special'?.62:.384,0,e.kind==='boost'?1.32:1)
           break
       }
    }
    for(const args of [...strongest.values()].sort((a,b)=>b[1]-a[1]))this.play(...args)
 }
}
