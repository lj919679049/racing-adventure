import {CARS,NAMES,STEP,CUT_TIME,skillSlots,SECTOR,clamp,rng,lerp,TAU,ease,follow} from './data.js'
import {armed} from './career.js'
import {WEAPONS} from './arsenal.js'
import {fireWeapon,weaponTick,weaponSteer} from './weapon-race.js'
import {Circuit} from './track.js'
import {clearSlip,handbrake,cornerForce,faceTurn} from './driving.js'
import {Duel,pursuit} from './duel.js'
import {Conditions} from './conditions.js'
import {FollowUp} from './follow-up.js'
import {Damage} from './damage.js'
import {blades,wingmen,swordContact} from './maneuvers.js'
const dec=(n,dt)=>Math.max(0,n-dt)
const zero={}
const blocked=(o,x)=>x>o.left-.7&&x<o.right+.7
export class GrandPrix{
 constructor({course=0,model=0,circuit=new Circuit(course),seed=150,reduced=false,weather=0,kit=null}={}){
   this.seed=seed;this.conditions=weather
   this.road=circuit;this.model=model;this.spec=CARS[model];this.random=rng(seed)
   this.time=0;this.ticks=0;this.ended=false;this.events=[];this.accum=0
   this.cars=[];this.splits=[];this.cut=null;this.reduced=reduced
   this.used=new Set();this.broken=new Set()
   this.weapon=armed(kit)?WEAPONS[model]:null
   this.powers=skillSlots(model,this.weapon).map(k=>({duration:k?.life||0,cd:k?.cd||0,active:0,left:0}))
   this.climate=new Conditions(this.road,seed,weather);this.weather=this.climate.current
   this.damage=new Damage(this,seed);this.surface={}
   this.link=new FollowUp(this)
   this.stats={chases:0,perfect:0,offers:0,chaseWrecks:0,passes:0,gates:0,targets:0,drones:0,barrels:0,duel:0,rushes:0,revives:0,rivalHits:0,dodges:0,parries:0,counters:0,aceKills:0,props:0,bestChain:0,supplies:0,deaths:0,bestMulti:0,bestStreak:0,wrecks:0,broken:0,ricochets:0,cells:0,weaponKills:0,weaponHits:0,casts:this.powers.map(()=>0),hits:0,special:0,speed:0,air:0,falls:0,drifts:0,goldDrifts:0,bestDrift:0,rails:0,boosts:0}
   this.lock=0;this.jumpBuffer=0;this.special=null;this.wallSide=1;this.slide=0
   let j=0
   const names=NAMES.slice()
   for(let row=0;row<4;row++)for(let lane=0;lane<6;lane++){
     const driver=row===2&&lane===2
     const id=driver?0:++j
     const type=driver?model:(id+Math.floor(this.random()*(CARS.length-1)))%CARS.length
     const s=-row*6.2-1.9,x=(lane-2.5)*4.18+((row%2)*2-1)*.26
     const talent=this.random()
     this.cars[id]={
       id,type,coast:0,coastLimit:0,pressure:0,wreck:0,loft:0,turnover:0,wire:0,name:driver?'你':names.splice(Math.floor(this.random()*names.length),1)[0],
       s,x,v:0,vx:0,h:0,vy:0,roll:0,pitch:0,spin:0,yaw:0,steer:0,sliding:0,
       rank:0,finish:0,fall:false,restore:0,invul:0,lastHit:-1,knock:0,flash:0,shield:0,
       pad:0,lastPad:-1,drift:0,land:0,web:0,shock:0,ember:0,tilt:0,stuck:0,lastJump:0,air:0,
       talent,think:0,target:x,hop:0,pace:53.4+talent*9.8,rotation:0,impact:0,seed:this.random()*TAU
     }
   }
   this.p=this.cars[0];clearSlip(this.p);this.order=this.cars.slice();this.rank()
   this.tow=0;this.cruise=64;this.rival=this.cars[5];this.duel=new Duel(this,this.rival)
   this.focus=null
   this.chain=0;this.chainAt=-20
   this.multi=0;this.lastKill=-20;this.streak=0
 }
 emit(kind,b=this.p,data={}){
   if(!b.id||kind==='wreck'||Math.abs(b.s-this.p.s)<93)this.events.push({kind,id:b.id,s:b.s,x:b.x,h:b.h,time:this.time,...data})
 }
 rank(){
   this.order.sort((a,b)=>{
     if(!!a.retired!==!!b.retired)return a.retired?1:-1
     const tie=(a.laneID??a.id)-(b.laneID??b.id)
     if(a.finish&&b.finish)return a.finish-b.finish||tie
     if(a.finish||b.finish)return a.finish?-1:1
     return b.s-a.s||tie
   })
   this.order.forEach((c,i)=>c.rank=i+1)
 }
 // Only confirmed enemy wrecks enter this chain. Props use the separate
 // breakage counter. The four-second window follows simulation time.
 scoreKill(c){
   this.multi=this.time-this.lastKill<=4?this.multi+1:1
   this.lastKill=this.time;this.streak++
   const totals=this.stats
   totals.wrecks++
   totals.bestMulti=Math.max(totals.bestMulti,this.multi)
   totals.bestStreak=Math.max(totals.bestStreak,this.streak)
   if(c.elite)totals.aceKills++
   return {total:totals.wrecks,multi:this.multi,streak:this.streak}
 }
 scoreDeath(){
   this.stats.deaths++;this.lastKill=-20;this.streak=0;this.multi=0
 }
 combo(){
   this.chain=this.time-this.chainAt<1.45?this.chain+1:1
   this.chainAt=this.time
   this.stats.bestChain=Math.max(this.stats.bestChain,this.chain)
 }
 jump(){
   if(this.ended||this.cut||this.p.fall||this.p.rebuild)return false
   if(this.model===5&&this.link.ready)return this.link.trigger()
   this.jumpBuffer=.16;return true
 }
 leap(c,v){
   c.vy=v;c.h=Math.max(.02,c.h);c.lastJump=.26
   if(!c.id)this.emit('jump')
 }
 get cyclone(){return this.model===0&&this.powers[3].active>0}
 get speedLimit(){return this.cyclone?140:111}
 get overdrive(){return this.powers[1].active}
 get attacking(){return !!(this.powers[3].active||this.overdrive)}
 command(i){
   if(i===3&&this.link.ready)return this.link.trigger()
   return this.cast(i)
 }
 cast(i){
   const k=this.powers[i],p=this.p
   if(this.cut||this.ended||p.fall||p.rebuild||!Number.isInteger(i)||!k?.duration||k.left>0||this.lock>0)return false
   if(i===3||i===1){
     if(this.attacking||i===1&&this.link.live)return false
     this.focus=null;this.link.cancel()
     this.cut={t:0,duration:this.net?.54:this.reduced?.62:CUT_TIME,model:this.model,weapon:i===1}
     this.emit('cut')
   }else{
     k.active=k.duration;k.left=k.cd;this.stats.casts[i]++;this.lock=.13
     p.knock=0
     if(i===0){
       p.v=Math.max(p.v,86);p.invul=Math.max(p.invul,.22);this.emit('boost')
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
     this.cut.t+=n
     // A shared race keeps running while a skill cut-in is displayed.
     if(!this.net)dt-=n
     if(this.cut.t>=this.cut.duration-1e-7){
        const extra=this.cut.weapon
        this.cut=null
        if(!this.p.fall&&!this.p.rebuild){
           if(extra)fireWeapon(this,input)
           else this.release(input)
        }
     }else if(!this.net)return
   }
   this.accum+=dt
   while(this.accum+1e-9>=STEP&&!this.ended){this.step(input);this.accum-=STEP}
 }
 release(input){
   const p=this.p,k=this.powers[3]
   k.active=k.duration;k.left=k.cd;this.lock=.16
   this.stats.casts[3]++
   this.wallSide=Math.sign(input.turn||p.x||-this.road.at(p.s).bend||1)
   clearSlip(p)
   this.special={s:p.s,x:p.x,at:this.time,side:this.wallSide,hit:new Set(),wave:-1,wrecks:0,pulse:-1}
   p.knock=0;p.v=Math.max(p.v,this.spec.power*(this.model===0?1:.97))
   p.shield=Math.max(p.shield,k.duration+.31)
   p.vx*=.36
   this.emit('special')
 }
 crush(s,radius,x,style=-1){
   // A moving hammer can only be hit at its current position. Ground
   // techniques are able to pass under a fully retracted piston.
   for(const o of this.road.near(s)){
     if(o.s>s+radius+10)break
     if(o.s<s-radius-10||this.broken.has(o.id))continue
     const machine=['slider','piston','blade'].includes(o.type)
     if(o.type!=='block'&&!o.light&&!(machine&&style>=0))continue
     const pos=this.road.moving(o,this.time)
     if(pos.h>4.43&&![0,3,5,7].includes(style))continue
     const reach=style<0?radius:radius+(o.type==='blade'?3.1:o.width*.46)
     if(Math.hypot(o.s-s,pos.x-x)<reach)this.damage.break(o,style)
   }
 }
 wave(s,x,radius,style){
   const a=this.special
   for(const c of this.cars){
     if(!c.id||c.finish||c.fall||c.wreck||c.invul||Math.hypot(c.s-s,c.x-x)>radius)continue
     const dist=Math.hypot(c.s-this.p.s,c.x-this.p.x)
     const axial=c.s-this.p.s,sideGap=Math.abs(c.x-this.p.x)
     const destroy=style===6&&swordContact(this.swords,this.p,c)
       ||style===5&&dist<11.42||style===2&&dist<6.75&&this.powers[3].active<.335
       ||style===1&&a.wrecks<5&&Math.abs(c.s-s)<11&&Math.abs(c.x)<4.45
       ||style===2&&a.wrecks<4&&c.ember>0&&c.ember<2.21&&sideGap<5.02&&axial>0&&axial<11
       ||style===3&&a.wrecks<4&&c.shock>0&&dist<19
       ||style===4&&a.wrecks<4&&c.web>0&&c.web<2.25&&sideGap<4.45&&axial<11&&axial>0
       ||style===7&&a.wrecks<4&&dist<11&&sideGap<3.42&&axial>-.37
     if(style===6&&!destroy&&this.swords.spin<.08)continue
     if(destroy)this.damage.wreck(c,style)
     if(a.hit.has(c.id))continue
     a.hit.add(c.id)
     const side=Math.sign(c.x-x)||(c.id%2===0?1:-1)
     if(!c.wreck){
     c.flash=.34;c.impact=.63;c.knock=.29
     if(style===0){
       c.vx=-side*11;c.vy=17.7;c.v*=.61;c.spin=1.26*side;c.loft=.68;c.turnover=side
       if(sideGap<6.4&&axial>-.32&&axial<23&&a.wrecks<6){
         c.tumble=.158+dist*.009;c.tumbleStyle=0;c.v=this.p.v*.917;c.vy=12.03
       }
     }
     if(style===1){c.vx=side*27;c.vy=6.8;c.v*=.63;c.spin=.89*side}
     if(style===2){
       c.vx=-a.side*27;c.v*=.56;c.vy=9.1;c.ember=2.4
       if(axial>4&&axial<22&&a.wrecks<5){c.tumble=.173;c.tumbleStyle=2;c.v=this.p.v*.78}
     }
     if(style===3){c.shock=1.7;c.v*=.5;c.vx=side*11;c.vy=5.1}
     if(style===4){
       c.web=2.42;c.wire=x;c.v*=.22;c.vx=-side*13
       if(sideGap<5.27&&axial>11&&axial<26){
          c.tumble=.182+axial*.003;c.tumbleStyle=4;c.v=this.p.v*.31
       }
     }
     if(style===5){c.vy=17.1;c.vx=side*30;c.knock=.49;c.v*=.32;c.spin=1.45*side}
     if(style===6){c.vx=-side*21;c.v*=.66;c.vy=1.51;c.spin=side*.83}
     if(style===7){c.vx=side*32;c.vy=10.6;c.v*=.63;c.spin=1.2*side;c.turnover=side}
     }
     this.emit('hit',c,{style})
     this.stats.hits++;this.stats.special++
   }
   this.crush(s,radius,x,style)
 }
 attack(){
   const a=this.special,p=this.p,k=this.powers[3]
   if(!a||!k.active)return
   const t=this.time-a.at
   switch(this.model){
    case 0:this.wave(p.s+10,p.x,16,0);break
    case 1:{
      const index=Math.min(5,Math.floor(t/.81))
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
      if(index<3&&index!==a.jack){a.jack=index;this.emit('hammerLift')}
      if(index<3 && index>a.wave && t%1.69>=.59){
        a.wave=index;this.wave(p.s,p.x,17,5)
        this.emit('slam')
        a.strike={s:p.s,x:p.x,time:this.time,step:-1}
      }
      if(a.strike){
         const z=a.strike,phase=(this.time-z.time)/.316
         const d=ease(phase)*62
         this.wave(z.s+d,lerp(z.x,0,ease(phase)),15,5)
         if(Math.floor(d/10)>z.step){
            z.step=Math.floor(d/10)
            this.damage.heave(lerp(z.x,0,ease(phase)),z.s+d,5)
         }
         if(phase>=1)a.strike=null
      }
      break
    }
    case 6:{
       const steel=this.swords=blades(t,k.active)
       const burst=Math.floor(t/.86)
       if(steel.reach>.13&&a.wave!==burst){
         a.wave=burst;this.emit('thrust',p,{index:burst})
       }
       if(steel.reach>.13)this.wave(p.s+1.54,p.x,steel.radius+2.736,6)
       break
    }
    case 7:{
       const team=this.formation=wingmen(this,t,k.active)
       if(team.gain>.05){
          for(const wing of [team.left,team.right])this.wave(wing.s+3.66,wing.x,5.27,7)
       }
       this.wave(p.s+7.27,p.x,9.18,7)
       if(t>=1.62&&t<5.4){
          const pulse=Math.floor((t-1.62)/1.26)
          if(pulse!==a.pulse){
             a.pulse=pulse
             this.emit('merge',p,{index:pulse})
          }
          const q=(t-1.62)%1.26
          this.wave(p.s+10+q*54,p.x*.66,14.67,7)
       }
       break
    }
   }
 }
 rescue(c=this.p,manual=true){
   if(this.net&&manual)return
   if(this.ended||this.cut||c.finish||c.rebuild||(manual&&c.restore>.35))return
   let s=Math.max(Math.min(-15,c.s),c.s-(manual?4:13)),lane=0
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
     shield:1.1,loft:0,turnover:0,tumble:0,restore:1.21,drift:0,stuck:0,target:lane,think:0})
   if(!c.id){clearSlip(c);this.link.cancel();this.jumpBuffer=0;this.emit('rescue')}
 }
 pilot(c,frame){
   c.think-=STEP
   if(c.think<=0){
     const f=this.random
     c.think=.105+f()*.105
     let x=c.target,importance=0
     if(f()<(c.elite?.045:.09))x=(f()*2-1)*(frame.w-2.49)
     // At sustained high pace take the inside of the next curve. Vary
     // the line by driver, and let hazard avoidance override it below.
     if(this.tow>0&&this.p.s>c.s-8&&(c.elite||c.talent>.42)){
        const bend=this.road.at(c.s+clamp(c.v*.31,12,31)).bend
        if(Math.abs(bend)>.0026){
           const inside=Math.sign(bend)*(frame.w-2.73-(c.elite?.36:c.id%5*1.48))
           x=lerp(x,inside,clamp(Math.abs(bend)*61)*this.tow*(c.elite?.96:.46+.39*c.talent))
        }
     }
     for(const o of this.road.near(c.s)){
       const d=o.s-c.s
       if(d< -2 || d>74 || this.broken.has(o.id))continue
       if(o.type==='gap'&&!(o.left<-15&&o.right>15)){
         if(blocked(o,x)||blocked(o,c.x))x=o.left<-15?6.8:o.right>15?-6.8:(c.x<0?-7.1:7.1)
         importance=6
       }else if(o.type==='drone')continue
       else if(o.light&&importance<3&&d<28&&Math.abs(c.x-o.x)<o.width*.51+1.24){
         if(c.elite&&this.duel.rush)continue
         if(d<22&&d>8)c.hop=.153
       }else if(importance<3&&o.type==='boost'&&Math.abs(o.x-c.x)<6&&f()<.23+.61*c.talent){
         x=o.x;importance=3
       }else if(o.type==='blade' && d<30&&d>6&&f()<.21+.67*c.talent)c.hop=.21
       else if(importance<5&&['piston','slider','block'].includes(o.type)&&d<58){
         const pos=this.road.moving(o,this.time+d/Math.max(25,c.v))
         if(o.type==='piston'&&pos.h>3.7)continue
         if(Math.abs(pos.x-x)<o.width*.5+1.7){
           if(d<33&&f()<(c.elite?.93:.17+.4*c.talent))c.hop=.17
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
   if(c.wreck){this.damage.repair(c);return}
   if(!c.id&&c.rebuild){
     if(this.net){this.net.assemble(this);return}
     this.duel.assemble()
     if(c.s>=this.road.length){c.s=this.road.length;c.finish=this.time}
     return
   }
   const dt=STEP,human=!c.id,road=this.road
   if(c.tumble>0&&!this.net){
      c.tumble=dec(c.tumble,dt)
      if(!c.tumble&&this.special&&this.special.wrecks<6&&this.damage.wreck(c,c.tumbleStyle))return
   }
   if(c.fall){
      c.vy-=dt*41;c.h+=dt*c.vy;c.s+=dt*c.v*.19;c.roll+=dt*3
      if(this.net?this.net.tick>=c.returnTick:this.time>=c.reset){
         this.rescue(c,false)
         if(this.net){this.stats.revives++;c.pad=1.2;c.v=77;this.emit('revive')}
      }
      return
   }
   for(const key of ['knock','impact','flash','shield','pad','restore','lastJump','invul','web','shock','ember','land'])if(c[key]>0)c[key]=dec(c[key],dt)
   const f=road.at(c.s),special=human&&!!this.powers[3].active
   const extra=human&&!!this.overdrive
   const link=human?this.link:null,following=!!link?.running
   const boost=human&&!!this.powers[0].active,mag=human&&!!this.powers[2].active&&!this.link.leap
   const elapsed=special?this.time-this.special.at:0
   const skill=special?this.model:-1,remaining=this.powers[3].active
   const specialFlight=special&&[0,2,3,5].includes(skill)||extra&&this.model===0
   const surface=this.climate.sample(c.s,this.surface)
   const assist=human&&this.link.waiting&&this.link.guided&&this.model===1
   const turn=human?clamp(Math.abs(input.turn||0)>.105?input.turn:link.steer??(input.turn||0),-1,1):this.pilot(c,f)
   const brake=human&&(assist||input.brake||input.drift&&(c.skid||Math.abs(turn)>.24))&&!special&&!extra&&(!boost||input.drift||assist)&&!mag
   const style=human?this.spec:CARS[c.type]
   c.steer=follow(c.steer,turn,human?(Math.sign(turn)!==Math.sign(c.steer)?20:12.8):14,dt)
   const air=c.h>.045
   const drift=human&&handbrake(this,c,turn,brake,!air&&!c.knock&&!special&&!extra&&!mag&&!c.fall,f)
   if(human){
     if(!mag&&!specialFlight&&!link.leap&&this.jumpBuffer>0&&!c.lastJump&&c.h<.05){
       this.leap(c,16.2);this.jumpBuffer=0
     }
   }
   const bank=f.bank
   let cruise=human?(input.gas?style.speed:style.speed-4.7):pursuit(this,c)
   if(this.net)cruise+=c.wake||0
   if(c.pad>0)cruise+=human?15:9.5
   if(c.returning)cruise=Math.max(cruise,98.4)
   if(c.turbo>0)cruise=Math.max(cruise,64+9*c.tier)
   c.braking=!!brake
   if(brake)cruise=drift?style.speed*.903:19
   if(boost&&!brake)cruise=Math.max(91,cruise+21)
   if(mag)cruise+=3.5
   if(special)cruise=Math.max(this.spec.power+(boost?7:0)+(skill===7?7*(this.formation?.close||0):0),cruise)
   if(extra)cruise=boost?Math.max(cruise,this.special.throttle+6):this.special.throttle
   if(following&&!brake)cruise=Math.max(cruise,[94,89,94,92,81,89,105,109][this.model])
   if(c.knock)cruise*=.23
   if(c.web)cruise*=.27
   if(c.shock)cruise*=.43
   if(c.ember)cruise*=.71
   const gain=brake?(drift?2.39:3.38)*surface.grip:c.v>cruise?1.13:human?1.35:c.elite?2.46:1.73
   const thrust=human?style.thrust:c.elite?65:35+c.talent*9+(this.p.s-c.s>22?13:0)
   c.v=clamp(c.v+(clamp((cruise-c.v)*gain,-67,boost||special||extra?65:thrust)-f.grade*(air?12:35))*dt,0,human?this.speedLimit:111+c.pressure)
   if(skill===0)c.v=Math.max(c.v,this.spec.power)
   const limit=f.w-1.46
   const gripScale=(special||extra||mag||air||following)?1:surface.grip
   if(human)cornerForce(c,f,drift,gripScale,style.grip,air,special||extra||mag||following||link.steer!==null||c.returning)
   else{
     const turnRate=(air&&!c.shield?.67:1)*(c.knock?.45:1)
     const pull=clamp(-f.bend*c.v*c.v*.61-bank*33,-16,16)
     c.vx+=(c.steer*33.5*turnRate*3.29*gripScale+pull-c.vx*5.83*gripScale*gripScale)*dt
   }
   if(c.web>0)c.vx+=((c.wire-c.x)*27-c.vx*6.36)*dt
   if(c.loft){
      c.loft=dec(c.loft,dt)
      const a=(.68-c.loft)*9.62
      c.vx=clamp((this.p.x+4.35*Math.cos(a+c.seed)-c.x)*5.98,-31,31)
      c.spin+=c.turnover*.11
      if(!c.loft){c.vx=c.turnover*28;c.vy=11.68;c.spin=c.turnover*1.49}
   }
   c.vx=clamp(c.vx,-34,34)
   c.x+=dt*c.vx
   // The cyclone flies along the road tangent, independent of the
   // length of the outer lane. A real tailwind gives it a flying start.
   const forward=skill===0?c.v:c.v/clamp(1-f.bend*c.x,.84,1.18)
   c.s+=dt*forward
   c.rotation+=dt*c.v*2.78
   c.spin*=Math.exp(-dt*2.9)
   if(human)faceTurn(c,f,drift,turn)
   else c.yaw=follow(c.yaw,-c.vx*.019-clamp(f.bend*5,-.12,.12),10.4,dt)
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
   if(extra){weaponSteer(this,c,limit);targetRoll+=this.special.roll*this.special.out}
   if(c.loft)targetRoll=c.turnover*(1.54+Math.sin(c.loft*8.57)*1.61)
   if(following&&this.model===2)targetRoll=link.side*.67*Math.sin(Math.min(1,link.age/.86)*Math.PI)
   if(skill===6&&this.swords)targetRoll=Math.sin(this.swords.angle)*this.swords.spin*.073
   c.roll=follow(c.roll,targetRoll,12,dt)
   if(Math.abs(c.x)>limit && skill!==2){
     const side=Math.sign(c.x);c.x=limit*side
     if(c.vx*side>0){
       if(Math.abs(c.vx)>7.2&&!c.impact){
         c.impact=.27
         if(!c.shield&&!c.invul){
           if(human){
             this.stats.rails++
             c.v*=boost?.95:1-clamp(.07+Math.abs(c.vx)*.006,.08,.215)
             c.drift*=.34;c.turbo=0
             if(c.skid){c.skid=0;c.drift=0;c.driftLock=.17}
           }else c.v*=.96
         }
         if(c.id&&c.ember>1.21&&Math.abs(c.vx)>14&&this.special&&this.damage.wreck(c,2))return
         this.emit('rail',c,{side,force:Math.abs(c.vx)})
       }
       c.vx*=-.24
     }
   }
   if(extra&&this.special.height!==null){
     c.h=this.special.height;c.vy=0
   }else if(specialFlight||mag){
     let h=1.13
     if(skill===0)h=1.18+stage*(2.85+.64*Math.cos(elapsed*6.4))
     if(skill===2)h=1.02+stage*2.31
     if(skill===3)h=1.08+.41*stage
     if(skill===5)h=.09+(elapsed<5.07?4.24*Math.max(0,Math.sin((elapsed%1.69)/.59*Math.PI))*Number((elapsed%1.69)<.59):0)
     // Let the front of the jump blend with a ramp already in flight.
     // The downstroke is constrained to the road at the instant of impact.
     const dropping=skill===5&&elapsed<5.07&&elapsed%1.69>.36
     c.h=dropping?h:follow(c.h,h,skill===5?35:10,dt);c.vy=0
   }else{
     const hole=!c.shield&&road.hole(c.s,c.x)
     c.vy-=(c.loft?25.1:39.8)*dt
     c.h+=dt*c.vy
     if(!hole&&c.h<=0){
       if(c.vy<-8){c.land=.21;this.emit('land',c,{force:-c.vy})}
       c.vy=0;c.h=0
     }else if(hole&&c.h<-.68){
       c.fall=true;c.reset=this.time+.58
       if(this.net){c.returnTick=this.net.tick+120;c.reset=c.returnTick*STEP;this.cut=null;this.scoreDeath()}
       if(human){clearSlip(c);this.stats.falls++;this.emit('fall')}
       return
     }
   }
   c.pitch=follow(c.pitch,clamp(c.vy*.021,-.39,.38)-c.land*.41+(skill===5?.192*ease((c.h-.24)/2.63):0),skill===5?24:8,dt)
   if(human&&c.h>.055)this.stats.air+=dt
   if(!this.clamped(c))this.interact(c,boost||special||extra||following,mag||skill===3)
   if(c.s>=road.length){
      c.finish=this.time-clamp((c.s-road.length)/Math.max(1,c.v),0,dt)
      c.s=road.length
   }
 }
 impact(c,o,ram){
    if(c.lastHit===o.id&&c.impact>0)return
    c.lastHit=o.id
    const dir=Math.sign(c.x-o.x)||1,force=c.v
    if(ram||c.invul||c.shield||c.elite&&this.duel.rush){
      if(o.type==='block'||!c.id&&this.attacking||c.elite&&this.duel.rush)
        this.damage.break(o,!c.id&&this.attacking?this.model:c.elite&&this.duel.rush?8:-1,!c.id)
      c.impact=.26
      return
    }
    if(!c.id&&o.type!=='block'){
       this.duel.harm(1,'barrier')
       if(c.rebuild)return
    }
    if(!c.id)clearSlip(c)
    c.flash=.27;c.knock=.32;c.impact=.65;c.invul=.67
    c.v=Math.max(16,c.v*(o.type==='block'?.58:.46))
    c.vx=dir*(o.type==='blade'?21:12)
    c.vy=Math.max(c.vy,6.4);c.h=Math.max(.07,c.h)
    c.spin=dir*.57
    if(o.type==='block')this.damage.break(o,-1,!c.id)
    this.emit('crash',c,{side:-dir,force,object:o.type})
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
       const saved=Math.min(this.powers[3].left,.17)
       for(const [i,k] of this.powers.entries())k.left=dec(k.left,i===3||i===1?.17:.23)
       c.v=Math.min(this.speedLimit,c.v+2.35)
       this.emit('energy',c,{s:o.s,x:o.x,h:o.h,saved})
       continue
     }
     if(o.type==='boost'||o.type==='ramp'){
       if(c.lastPad===o.id||Math.abs(dx)>o.width*.5+.31||Math.abs(ds)>o.len*.5)continue
       if(o.type==='ramp'){
          if(ds< -2.94||c.h>1.84||!c.id&&this.link.leap||(!c.id&&(this.powers[2].active||this.overdrive&&this.model===0||this.powers[3].active&&[0,2,3,5].includes(this.model))))continue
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
     if(o.type==='drone'){
       if(c.id||Math.abs(ds)>2.72)continue
       const target=this.road.moving(o,this.time)
       if(Math.abs(c.x-target.x)<=o.width*.5+1.16&&Math.abs(c.h+.68-target.h)<o.height*.5+.745){
          this.damage.break(o,this.attacking?this.model:-1)
       }
       continue
     }
     if(o.light){
       if(Math.abs(ds)>1.96+o.len*.5||Math.abs(dx)>o.width*.5+1.2||c.h>o.height+.33)continue
       if(!c.id){
          this.damage.break(o,this.attacking?this.model:-1)
       }else if(c.elite&&this.duel.rush){
          this.damage.break(o,8,false)
       }else if(c.lastHit!==o.id){
          c.lastHit=o.id;c.vy=Math.max(c.vy,4.8);c.v*=.978
       }
       continue
     }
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
 clamped(c){return !!(c.id&&this.overdrive&&this.special.clasp===c.id)}
 contacts(){
   const list=this.cars
   for(let i=0;i<list.length;i++){
     const a=list[i]
     if(a.finish||a.fall||a.wreck||a.invul>0||this.clamped(a))continue
     for(let j=i+1;j<list.length;j++){
       const b=list[j],ds=b.s-a.s,dx=b.x-a.x
       if(Math.abs(ds)>4.2||Math.abs(dx)>2.62||Math.abs(b.h-a.h)>1.08||b.finish||b.fall||b.wreck||b.invul>0||this.clamped(b))continue
       const d=Math.hypot(ds/4.2,dx/2.62)
       if(d>1)continue
       const side=Math.sign(dx)||1
       if(!i&&(this.powers[0].active||a.shield||this.powers[3].active)){
         if(!b.knock){
            const speed=Math.hypot(b.v-a.v,b.vx-a.vx)
            b.vx=side*17;b.knock=.19;b.v*=.81;b.vy=4.28;b.impact=.31
            this.emit('bump',b,{side,force:Math.max(14,speed),ram:true})
         }
         continue
       }
       const lead=ds>0?b:a,back=ds>0?a:b
       const force=Math.max(0,back.v-lead.v),shove=(1-d)*1.27+.02
       if(!i&&(force>7||Math.abs(a.vx-b.vx)>10)&&!a.impact){
         a.impact=.14;this.emit('bump',a,{side,force:Math.hypot(force,a.vx-b.vx)})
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
   // A long burst of speed gives the chasing field a chance to draft.
   // Fade the assist away before the final sprint, leaving earned gaps.
   const s=this.p.s
   this.tow=clamp((s/Math.max(this.time,7.6)-79)/9)*clamp((this.road.length-s-355)/512)
   // Resolve the trailing face as a moving, one-way wall. Only a car
   // that was behind at the beginning of this tick can hit it. A driver
   // already ahead keeps the lead until the player passes on the road.
   let wake=0
   if(this.cyclone&&!this.net)for(const other of this.cars){
      if(other.id&&!other.finish&&other.s<=s)wake|=1<<other.id
   }
   const releasing=!!this.powers[3].active
   for(const k of this.powers){
      k.left=dec(k.left,STEP)
      k.active=dec(k.active,STEP)
   }
   this.climate.sample(this.p.s,this.weather)
   if(this.time>1.86)this.cruise=follow(this.cruise,clamp(this.p.v,48,96),1.17,STEP)
   if(releasing&&!this.powers[3].active)this.link.open()
   this.link.tick(input)
   if(this.net)this.net.defence(this)
   else this.duel.tick()
   this.attack()
   weaponTick(this)
   if(this.net)this.move(this.p,input)
   else{
      for(const c of this.cars)this.move(c,input)
      this.contacts()
   }
   if(wake&&this.cyclone)for(const other of this.cars){
      if(!(wake&(1<<other.id))||other.s<this.p.s||other.wreck)continue
      if(this.p.finish&&other.finish>=this.p.finish)continue
      // An inside runner, contact impulse or bridge recovery may cross
      // the moving rear face between two physics samples. Resolve at contact.
      other.s=this.p.s-.14;other.finish=0
      other.v=Math.min(other.v,this.p.v*.84)
      other.vx+=Math.sign(other.x-this.p.x||1)*5.5
      other.flash=.17
      this.emit('gust',other)
   }
   this.damage.advance()
   this.jumpBuffer=dec(this.jumpBuffer,STEP)
   const p=this.p
   this.stats.speed=Math.max(this.stats.speed,p.v)
   const gate=this.road.gates[this.splits.length]
   if(!(this.ticks%6)||gate&&p.s>=gate.s||p.finish)this.rank()
   if(gate&&(p.s>=gate.s||p.finish)){
     this.splits.push({time:p.finish||this.time,rank:p.rank})
     if(!gate.finish)this.emit('split',p,{index:this.splits.length})
   }
   if(p.finish){this.ended=true;this.link.cancel();this.emit('finish')}
   this.recorder?.sample(this)
   if(this.trial&&this.ticks>=this.trial.end){this.ended=true;this.link.cancel()}
 }
}
