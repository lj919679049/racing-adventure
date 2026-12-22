import {CARS,NAMES,STEP,CUT_TIME,SKILLS,SECTOR,clamp,rng,lerp,TAU,ease,follow} from './data.js'
import {Circuit} from './track.js'
const dec=(n,dt)=>Math.max(0,n-dt)
const zero={}
const blocked=(o,x)=>x>o.left-.7&&x<o.right+.7
export class GrandPrix{
 constructor({course=0,model=0,circuit=new Circuit(course),seed=150,reduced=false}={}){
   this.road=circuit;this.model=model;this.spec=CARS[model];this.random=rng(seed)
   this.time=0;this.ticks=0;this.ended=false;this.events=[];this.accum=0
   this.cars=[];this.splits=[];this.cut=null;this.reduced=reduced
   this.used=new Set();this.broken=new Set()
   this.powers=[...SKILLS,this.spec].map(k=>({duration:k.life,cd:k.cd,active:0,left:0}))
   this.stats={cells:0,casts:[0,0,0,0],hits:0,special:0,speed:0,air:0,falls:0,drifts:0,boosts:0}
   this.lock=0;this.jumpBuffer=0;this.special=null;this.wallSide=1;this.slide=0
   let j=0
   const names=NAMES.slice()
   for(let row=0;row<4;row++)for(let lane=0;lane<6;lane++){
     const driver=row===2&&lane===2
     const id=driver?0:++j
     const type=driver?model:(id+Math.floor(this.random()*5))%6
     const s=-row*6.2-1.9,x=(lane-2.5)*4.18+((row%2)*2-1)*.26
     const talent=this.random()
     this.cars[id]={
       id,type,name:driver?'你':names.splice(Math.floor(this.random()*names.length),1)[0],
       s,x,v:0,vx:0,h:0,vy:0,roll:0,pitch:0,spin:0,yaw:0,steer:0,sliding:0,
       rank:0,finish:0,fall:false,restore:0,invul:0,lastHit:-1,knock:0,flash:0,shield:0,
       pad:0,lastPad:-1,drift:0,land:0,web:0,shock:0,ember:0,tilt:0,stuck:0,lastJump:0,air:0,
       talent,think:0,target:x,hop:0,pace:53.4+talent*9.8,rotation:0,impact:0,seed:this.random()*TAU
     }
   }
   this.p=this.cars[0];this.order=this.cars.slice();this.rank()
 }
 emit(kind,b=this.p,data={}){
   if(!b.id||Math.abs(b.s-this.p.s)<93)this.events.push({kind,id:b.id,s:b.s,x:b.x,h:b.h,time:this.time,...data})
 }
 rank(){
   this.order.sort((a,b)=>{
     if(a.finish&&b.finish)return a.finish-b.finish||a.id-b.id
     if(a.finish||b.finish)return a.finish?-1:1
     return b.s-a.s||a.id-b.id
   })
   this.order.forEach((c,i)=>c.rank=i+1)
 }
 jump(){
   if(this.ended||this.cut||this.p.fall)return false
   this.jumpBuffer=.16;return true
 }
 leap(c,v){
   c.vy=v;c.h=Math.max(.02,c.h);c.lastJump=.26
   if(!c.id)this.emit('jump')
 }
 cast(i){
   const k=this.powers[i],p=this.p
   if(this.cut||this.ended||p.fall||!Number.isInteger(i)||!k||k.left>0||this.lock>0)return false
   if(i===3){
     this.cut={t:0,duration:this.reduced?.62:CUT_TIME,model:this.model}
     this.emit('cut')
   }else{
     k.active=k.duration;k.left=k.cd;this.stats.casts[i]++;this.lock=.13
     p.knock=0
     if(i===0){
       p.v=Math.max(p.v,86);p.invul=Math.max(p.invul,.22);this.emit('boost')
     }else if(i===1){
       let count=0
       for(const c of this.cars.slice(1)){
         if(c.finish||c.fall||Math.hypot(c.s-p.s,c.x-p.x,c.h-p.h)>17)continue
         const d=c.x-p.x
         c.vx=(Math.sign(d)||1)*24;c.vy=9.6;c.v*=.49;c.knock=.36;c.impact=.41;c.flash=.26
         count++
       }
       this.stats.hits+=count
       p.v=Math.max(57,p.v)
       this.crush(p.s,17,p.x);this.emit('pulse',p,{count})
     }else{
       p.shield=k.duration
       p.h=Math.max(.53,p.h);p.vy=0
       this.emit('slip')
     }
   }
   return true
 }
 // This clock is separate from race ticks. Opponents, collisions, race time,
 // airborne trajectories and every other cooldown all stand still in the cut.
 advance(dt,input=zero){
   if(this.ended)return
   if(this.cut){
     const n=Math.min(dt,this.cut.duration-this.cut.t)
     this.cut.t+=n;dt-=n
     if(this.cut.t<this.cut.duration-1e-7)return
     this.cut=null
     this.release(input)
   }
   this.accum+=dt
   while(this.accum+1e-9>=STEP&&!this.ended){this.step(input);this.accum-=STEP}
 }
 release(input){
   const p=this.p,k=this.powers[3]
   k.active=k.duration;k.left=k.cd;this.lock=.16
   this.stats.casts[3]++
   this.wallSide=Math.sign(input.turn||p.x||-this.road.at(p.s).bend||1)
   this.special={s:p.s,x:p.x,at:this.time,side:this.wallSide,hit:new Set(),wave:-1}
   p.knock=0;p.v=Math.max(p.v,this.spec.power*.97)
   p.shield=Math.max(p.shield,k.duration+.31)
   p.vx*=.36
   this.emit('special')
 }
 crush(s,radius,x){
   for(const o of this.road.near(s)){
     if(o.type==='block'&&Math.hypot(o.s-s,o.x-x)<radius&&!this.broken.has(o.id)){
       this.broken.add(o.id)
       this.emit('splinters',this.p,{x:o.x,s:o.s,h:1})
     }
   }
 }
 wave(s,x,radius,style){
   const a=this.special
   for(const c of this.cars){
     if(!c.id||c.finish||c.fall||a.hit.has(c.id)||Math.hypot(c.s-s,c.x-x)>radius)continue
     a.hit.add(c.id)
     const side=Math.sign(c.x-x)||(c.id%2===0?1:-1)
     c.flash=.34;c.impact=.63;c.knock=.29
     if(style===0){c.vx=side*26;c.vy=14.3;c.v*=.43;c.spin=1.26*side}
     if(style===1){c.vx=side*25;c.vy=5.8;c.v*=.68;c.spin=.65*side}
     if(style===2){c.vx=-a.side*27;c.v*=.56;c.vy=9.1;c.ember=2.4}
     if(style===3){c.shock=1.7;c.v*=.5;c.vx=side*11;c.vy=5.1}
     if(style===4){c.web=2.42;c.v*=.16;c.vx*=.1}
     if(style===5){c.vy=17.1;c.vx=side*30;c.knock=.49;c.v*=.32;c.spin=1.45*side}
     this.emit('hit',c,{style})
     this.stats.hits++;this.stats.special++
   }
   this.crush(s,radius,x)
 }
 attack(){
   const a=this.special,p=this.p,k=this.powers[3]
   if(!a||!k.active)return
   const t=this.time-a.at
   switch(this.model){
    case 0:this.wave(p.s+12,p.x,19,0);break
    case 1:{
      const index=Math.floor(t/.81)
      if(a.wave!==index){a.wave=index;this.emit('slice')}
      this.wave(p.s+5+(t% .81)*74,0,16,1)
      break
    }
    case 2:
      this.wave(p.s+8,0,17,2)
      if(k.active<.33&&a.wave<0){a.wave=0;this.wave(p.s,0,34,2);this.emit('slam')}
      break
    case 3:
      if(Math.floor(t/.38)>a.wave){
        a.wave=Math.floor(t/.38)
        this.wave(p.s+26,0,36,3)
        this.emit('zap',p,{side:a.wave%2?1:-1})
      }
      break
    case 4:this.wave(p.s+24,0,38,4);break
    case 5:{
      const index=Math.floor(t/1.69)
      if(index<3 && index>a.wave && t%1.69>=.59){
        a.wave=index;this.wave(p.s,0,57,5)
        this.emit('slam')
      }
      break
    }
   }
 }
 rescue(c=this.p,manual=true){
   if(this.ended||this.cut||c.finish||(manual&&c.restore>.35))return
   let s=Math.max(-15,c.s-(manual?4:13)),lane=0
   for(const hole of this.road.seams){
     if(s<hole.a-15||s>hole.b+6)continue
     if(c.gap===hole&&this.time-c.gapTime<6&&!manual){
        s=hole.b+4
     }else{
        s=hole.a-29
        lane=hole.left<-15?(hole.right>15?0:6):-6
        if(!manual){c.gap=hole;c.gapTime=this.time}
     }
   }
   if(!c.id&&this.splits.length)s=Math.max(s,this.splits.length*SECTOR)
   Object.assign(c,{s,x:lane,v:39,vx:0,vy:0,h:.21,fall:false,knock:0,invul:1.48,
     lastPad:-1,lastHit:-1,roll:0,pitch:0,spin:0,impact:0,web:0,shock:0,ember:0,
     shield:1.1,restore:1.21,drift:0,stuck:0,target:lane,think:0})
   if(!c.id){this.jumpBuffer=0;this.emit('rescue')}
 }
 pilot(c,frame){
   c.think-=STEP
   if(c.think<=0){
     const f=this.random
     c.think=.105+f()*.105
     let x=c.target,importance=0
     if(f()<.09)x=(f()*2-1)*(frame.w-2.49)
     for(const o of this.road.near(c.s)){
       const d=o.s-c.s
       if(d< -2 || d>74 || this.broken.has(o.id))continue
       if(o.type==='gap'&&!(o.left<-15&&o.right>15)){
         if(blocked(o,x)||blocked(o,c.x))x=o.left<-15?6.8:o.right>15?-6.8:(c.x<0?-7.1:7.1)
         importance=6
       }else if(importance<3&&o.type==='boost'&&Math.abs(o.x-c.x)<6&&f()<.23+.61*c.talent){
         x=o.x;importance=3
       }else if(o.type==='blade' && d<30&&d>6&&f()<.21+.67*c.talent)c.hop=.21
       else if(importance<5&&['piston','slider','block'].includes(o.type)&&d<58){
         const pos=this.road.moving(o,this.time+d/Math.max(25,c.v))
         if(o.type==='piston'&&pos.h>3.7)continue
         if(Math.abs(pos.x-x)<o.width*.5+1.7){
           if(d<33&&f()<.17+.4*c.talent)c.hop=.17
           const gap=o.width*.5+2.84
           let side=c.x-pos.x>0?1:-1
           if(Math.abs(pos.x+side*gap)>frame.w-1.23)side=-side
           x=pos.x+side*gap;importance=5
         }
       }
     }
     c.target=clamp(x,-frame.w+2.2,frame.w-2.2)
   }
   if(c.hop>0&&c.h<.018&&!c.lastJump)this.leap(c,15.1)
   c.hop=dec(c.hop,STEP)
   return clamp((c.target-c.x)*.22-c.vx*.029,-1,1)
 }
 move(c,input){
   if(c.finish)return
   const dt=STEP,human=!c.id,road=this.road
   if(c.fall){
      c.vy-=dt*41;c.h+=dt*c.vy;c.s+=dt*c.v*.19;c.roll+=dt*3
      if(this.time>=c.reset)this.rescue(c,false)
      return
   }
   for(const key of ['knock','impact','flash','shield','pad','restore','lastJump','invul','web','shock','ember','land'])if(c[key]>0)c[key]=dec(c[key],dt)
   const f=road.at(c.s),special=human&&!!this.powers[3].active
   const boost=human&&!!this.powers[0].active,mag=human&&!!this.powers[2].active
   const elapsed=special?this.time-this.special.at:0
   const skill=special?this.model:-1,remaining=this.powers[3].active
   const specialFlight=special&&[0,2,3,5].includes(skill)
   const brake=human&&input.brake&&!special&&!boost
   const style=CARS[c.type]
   const turn=human?clamp(input.turn||0,-1,1):this.pilot(c,f)
   c.steer=follow(c.steer,turn,14,dt)
   const air=c.h>.045
   const drift=brake&&Math.abs(turn)>.32&&c.v>26&&!air
   if(human){
     if(drift)c.drift=Math.min(1,c.drift+dt*1.55)
     else if(c.drift>.02){
       if(c.drift>=.56){
         c.pad=.62+.62*c.drift;c.v=Math.max(70,c.v);this.stats.drifts++
         this.emit('drift')
       }
       c.drift=0
     }
     if(!mag&&!specialFlight&&this.jumpBuffer>0&&!c.lastJump&&c.h<.05){
       this.leap(c,16.2);this.jumpBuffer=0
     }
   }
   const bank=f.bank
   let cruise=human?(input.gas?style.speed:style.speed-4.7):c.pace
   // A trailing rival can aim for a faster cruise. Acceleration, obstacles
   // and traction still limit actual speed and movement every tick.
   if(!human)cruise+=clamp((this.p.s-c.s)/54)*(4.4+18.4*c.talent*c.talent)
   if(c.pad>0)cruise+=15
   if(brake)cruise=drift?44:19
   if(boost)cruise=Math.max(91,cruise+21)
   if(mag)cruise+=3.5
   if(special)cruise=Math.max(this.spec.power+(boost?7:0),cruise)
   if(c.knock)cruise*=.23
   if(c.web)cruise*=.27
   if(c.shock)cruise*=.43
   if(c.ember)cruise*=.71
   const gain=brake?3.38:c.v>cruise?1.13:1.35
   const thrust=human?style.thrust:29+c.talent*6
   c.v=clamp(c.v+(clamp((cruise-c.v)*gain,-67,boost||special?65:thrust)-f.grade*(air?12:35))*dt,0,111)
   const limit=f.w-1.46
   const grip=human?style.grip:33.5
   const turnRate=(air&&!c.shield?.67:1)*(drift?1.27:1)*(c.knock?.45:1)
   const pull=clamp(-f.bend*c.v*c.v*(drift?.25:.61)-bank*33,-16,16)
   c.vx+=(c.steer*grip*turnRate*3.29+pull-c.vx*(drift?4.07:5.83))*dt
   c.vx=clamp(c.vx,-34,34)
   c.x+=dt*c.vx
   c.s+=dt*c.v/clamp(1-f.bend*c.x,.84,1.18)
   c.rotation+=dt*c.v*2.78
   c.sliding=follow(c.sliding,drift?turn:0,8,dt)
   c.spin*=Math.exp(-dt*2.9)
   c.yaw=follow(c.yaw,-c.vx*.019-c.sliding*.35,10.4,dt)
   const stage=ease(Math.min(elapsed*2.7,remaining*2.12))
   let targetRoll=clamp(c.vx*.004,-.12,.12)
   if(skill===2){
      c.x=lerp(c.x,this.wallSide*(limit+.1),stage*.25)
      c.vx=0
      targetRoll=this.wallSide*1.17*stage
   }else if(skill===3){
      const a=Math.sin(elapsed*7.5)
      c.x=lerp(c.x,a*7.35+c.steer*2.44,stage*.16)
      c.vx=0;targetRoll=-a*.21
   }
   c.roll=follow(c.roll,targetRoll,12,dt)
   if(Math.abs(c.x)>limit && skill!==2){
     const side=Math.sign(c.x);c.x=limit*side
     if(c.vx*side>0){
       if(Math.abs(c.vx)>7.2&&!c.impact){
         c.impact=.27
         if(!c.shield&&!c.invul)c.v*=boost?.99:.96
         this.emit('rail',c)
       }
       c.vx*=-.24
     }
   }
   if(specialFlight||mag){
     let h=1.13
     if(skill===0)h=1.18+stage*(2.85+.64*Math.cos(elapsed*6.4))
     if(skill===2)h=1.02+stage*2.31
     if(skill===3)h=1.08+.41*stage
     if(skill===5)h=.09+(elapsed<5.07?4.24*Math.max(0,Math.sin((elapsed%1.69)/.59*Math.PI))*Number((elapsed%1.69)<.59):0)
     c.h=follow(c.h,h,skill===5?35:10,dt);c.vy=0
   }else{
     const hole=!c.shield&&road.hole(c.s,c.x)
     c.vy-=39.8*dt
     c.h+=dt*c.vy
     if(!hole&&c.h<=0){
       if(c.vy<-8){c.land=.21;this.emit('land',c)}
       c.vy=0;c.h=0
     }else if(hole&&c.h<-.68){
       c.fall=true;c.reset=this.time+.58
       if(human){this.stats.falls++;this.emit('fall')}
       return
     }
   }
   c.pitch=follow(c.pitch,clamp(c.vy*.021,-.39,.38)-c.land*.41+(skill===5&&c.h>.25?.22:0),8,dt)
   if(human&&c.h>.055)this.stats.air+=dt
   this.interact(c,boost||special,mag||skill===3)
   if(c.s>=road.length){
      c.finish=this.time-clamp((c.s-road.length)/Math.max(1,c.v),0,dt)
      c.s=road.length
   }
 }
 impact(c,o,ram){
    if(c.lastHit===o.id&&c.impact>0)return
    c.lastHit=o.id
    const dir=Math.sign(c.x-o.x)||1
    if(ram||c.invul||c.shield){
      if(o.type==='block'){
        if(!this.broken.has(o.id))this.emit('splinters',c,{x:o.x,s:o.s,h:.87})
        this.broken.add(o.id)
      }
      c.impact=.26
      return
    }
    c.flash=.27;c.knock=.32;c.impact=.65;c.invul=.67
    c.v=Math.max(16,c.v*(o.type==='block'?.58:.46))
    c.vx=dir*(o.type==='blade'?21:12)
    c.vy=Math.max(c.vy,6.4);c.h=Math.max(.07,c.h)
    c.spin=dir*.57
    if(o.type==='block'){
      this.broken.add(o.id)
      this.emit('splinters',c,{x:o.x,s:o.s,h:.87})
    }
    this.emit('crash',c)
 }
 interact(c,ram,mag){
   for(const o of this.road.near(c.s)){
     const ds=c.s-o.s
     if(ds< -13)break
     if(ds>13||o.type==='gap')continue
     const dx=c.x-o.x
     if(o.type==='energy'){
       if(c.id||this.used.has(o.id)||Math.hypot(ds,dx,c.h+.68-o.h)>(mag?12.5:2.61))continue
       this.used.add(o.id);this.stats.cells++
       for(const [i,k] of this.powers.entries())k.left=dec(k.left,i===3?.17:.23)
       c.v=Math.min(111,c.v+2.35)
       this.emit('energy',c,{s:o.s,x:o.x,h:o.h})
       continue
     }
     if(o.type==='boost'||o.type==='ramp'){
       if(c.lastPad===o.id||Math.abs(dx)>o.width*.5+.31||Math.abs(ds)>o.len*.5)continue
       if(o.type==='ramp'){
          if(ds< -2.94||c.h>1.84||(!c.id&&(this.powers[2].active||this.powers[3].active&&[0,2,3,5].includes(this.model))))continue
          c.v=Math.max(c.v,69)
          c.pad=Math.max(c.pad,.94)
          this.leap(c,20.9)
       }else{
          if(c.h>1.36)continue
          c.v=Math.max(c.v,76);c.pad=1.35
          if(!c.id){this.stats.boosts++;this.emit('pad')}
       }
       c.lastPad=o.id
       continue
     }
     if(this.broken.has(o.id)||c.lastHit===o.id&&c.impact)continue
     if(o.type==='blade'){
       if(c.h>1.48)continue
       const {angle}=this.road.moving(o,this.time)
       const co=Math.cos(angle),si=Math.sin(angle)
       if(Math.abs(dx*si-ds*co)<2.1&&Math.abs(dx*co+ds*si)<o.width+1)this.impact(c,o,ram)
     }else{
       if(Math.abs(ds)>o.len*.5+1.6)continue
       const pos=this.road.moving(o,this.time)
       if(Math.abs(c.x-pos.x)>o.width*.5+1.04||c.h>pos.h+o.height*.5||c.h+1.16<pos.h-o.height*.5)continue
       this.impact(c,o,ram)
     }
   }
 }
 contacts(){
   const list=this.cars
   for(let i=0;i<list.length;i++){
     const a=list[i]
     if(a.finish||a.fall||a.invul>0)continue
     for(let j=i+1;j<list.length;j++){
       const b=list[j],ds=b.s-a.s,dx=b.x-a.x
       if(Math.abs(ds)>4.2||Math.abs(dx)>2.62||Math.abs(b.h-a.h)>1.08||b.finish||b.fall||b.invul>0)continue
       const d=Math.hypot(ds/4.2,dx/2.62)
       if(d>1)continue
       const side=Math.sign(dx)||1
       if(!i&&(this.powers[0].active||a.shield||this.powers[3].active)){
         if(!b.knock){
            b.vx=side*17;b.knock=.19;b.v*=.81;b.vy=4.28;b.impact=.31
            this.emit('bump',b)
         }
         continue
       }
       const lead=ds>0?b:a,back=ds>0?a:b
       const force=Math.max(0,back.v-lead.v),shove=(1-d)*1.27+.02
       if(!i&&(force>7||Math.abs(a.vx-b.vx)>10)&&!a.impact){
         a.impact=.14;this.emit('bump')
       }
       if(Math.abs(ds)>2.79){
         const shared=force*.41
         lead.v+=shared;back.v-=shared
         lead.s+=shove;back.s-=shove
         a.vx-=side*1.16;b.vx+=side*1.16
       }else{
         let impulse=Math.max(0,(a.vx-b.vx)*side)*.49+shove
         a.vx-=side*impulse;b.vx+=side*impulse
         a.x-=side*shove;b.x+=side*shove
       }
     }
   }
 }
 step(input=zero){
   this.time=++this.ticks*STEP
   this.lock=dec(this.lock,STEP)
   for(const k of this.powers){
      k.left=dec(k.left,STEP)
      k.active=dec(k.active,STEP)
   }
   this.attack()
   for(const c of this.cars)this.move(c,input)
   this.contacts()
   this.jumpBuffer=dec(this.jumpBuffer,STEP)
   const p=this.p
   this.stats.speed=Math.max(this.stats.speed,p.v)
   const gate=this.road.gates[this.splits.length]
   if(!(this.ticks%6)||gate&&p.s>=gate.s||p.finish)this.rank()
   if(gate&&(p.s>=gate.s||p.finish)){
     this.splits.push({time:p.finish||this.time,rank:p.rank})
     if(!gate.finish)this.emit('split',p,{index:this.splits.length})
   }
   if(p.finish){this.ended=true;this.emit('finish')}
 }
}
