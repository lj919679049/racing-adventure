import {clamp,follow,STEP} from './data.js'

import {clearSlip} from './driving.js'
import {aceFor,covered} from './rivals.js'

export const REBUILD=1.35
export const LOCK=1.42
const FLIGHT=1.16
export const HP=3

// Each driver accelerates or brakes on the same track as the player. Relative
// pace changes on the straight, never by teleporting the pack past a corner.
export function pursuit(g,c){
 const d=g.p.s-c.s
 const ability=c.talent
 const line=ability>.73?-25:ability>.4?-5:16
 const gap=d-line
 const chase=clamp((gap-3)/42)
 const fast=clamp((g.cruise-68)/14)
 const pace=Math.max(c.pace+1.51,g.cruise-9.41+11.46*ability)
 const drag=clamp((-gap-9)/37)
 const end=clamp((g.p.s-(g.road.length-740))/456)
 // The wake widens downstream, strongest directly behind the lead car.
 const train=g.tow*clamp((ability-0.12)/0.3)
 const wing=d>1&&d<85?clamp((d-1)/7)*clamp((85-d)/29)*clamp(1-Math.abs(c.x-g.p.x)/(4.82+.083*d)):0
 const draft=train*(.63*clamp((d+16)/28)+.55*wing)
 const zone=clamp((d+8)/20)*clamp((196-d)/50)
 c.pressure=follow(c.pressure,zone*train*(c.elite||c.pad>0?1:.31+.69*wing)*11*(c.elite?1.18:1),3,STEP)
 const wind=2.76*Math.sin(g.time*.53+c.seed)
 if(c.elite){
   // The ace can lose ground to a good attack. Its own boost comes back
   // independently of the player's cooldowns and the rolling pace estimate.
   const catchup=clamp((d+25)/46)
   const slip=g.duel.rush>0?17.5:0
   const leaders=clamp((c.rank-3)/5)
   // The JB must first take the lead. It has no forward-firing mode.
   const setup=c.ace===4&&g.duel.next-g.time<2.6&&d>-15&&d<90?9:0
   const aim=Math.max(c.pace,g.cruise+4.08)+setup+catchup*33.15*(1-.79*end)+slip+leaders*8.3*(1-.78*end)
   // If clear ahead, reserve speed to keep the next shot in range.
   const excess=clamp((-d-22)/34)
   const reserve=clamp((-d-52)/40)
   return clamp(aim+draft*8.7-excess*18.92-reserve*9.12+wind*.63-2.84*end,45.5,111+c.pressure)
 }
 const strain=chase*(22+ability*11.23)*(1-.76*end)
 const tow=fast*(2.38+2.32*ability)*(1-end)
 return clamp(pace+tow+strain+draft*18-drag*15.05+wind-6.11*end,48,Math.min(111+c.pressure,97+ability*9.7+draft*22+c.pressure))
}
export class Duel{
 constructor(g,rival){
   this.g=g;this.car=rival
   const ace=g.road.id,spec=aceFor(ace)
   this.ace=ace;this.side=1
   Object.assign(rival,{name:spec.name,elite:true,ace,type:spec.type,pace:spec.pace,talent:1})
   this.next=6.38;this.nextRush=3.07;this.rush=0;this.lock=0;this.flash=0
   this.x=0;this.shot=null;this.last='';this.result=0
   Object.assign(g.p,{hp:HP,rebuild:0,returning:0,hurt:0})
 }
 get spec(){return aceFor(this.ace)}
 inPath(x){return covered(this.ace,this.x,this.side,x)}
 get guarded(){
    // A brief post-collision grace period can expire while the ace takes
    // aim. Only advertise protection that lasts through the whole volley.
    const p=this.g.p
    if(!this.lock&&!this.shot)return false
    const remaining=this.lock+FLIGHT-(this.shot?.age||0)
    return Math.max(p.shield,p.invul)>remaining+STEP
 }
 message(kind,detail){
    const g=this.g
    this.last=detail;this.result=1.24
    g.emit(kind,g.p,{detail})
 }
 disrupt(){
    const g=this.g
    if(!this.lock&&!this.shot)return false
    if(this.shot&&Math.abs(this.shot.s-g.p.s)>26)return false
    this.lock=0;this.shot=null;this.rush=0
    this.next=g.time+8.12
    this.car.knock=.49;this.car.v*=.63
    this.message('counter','蛛网拦截')
    g.stats.counters++
    return true
 }
 harm(n,reason){
    const g=this.g,p=g.p
    if(p.finish||p.rebuild||p.invul||p.shield||p.hurt||g.attacking)return false
    p.hp=Math.max(0,p.hp-n);p.hurt=1.12
    if(!p.hp){
       // Keep the drive core attached to the player. The body, tyres and
       // wings separate, then are re-seated in the same world position.
       p.rebuild=g.net?1:REBUILD;p.shield=p.rebuild+.01;p.invul=p.shield
       if(g.net)g.net.repairStart(g)
       p.vx=0;p.knock=0;p.v=Math.max(35,p.v*.63);p.vy=0;p.flash=0
       p.spin=0;p.fall=false;p.pad=0;clearSlip(p)
       g.jumpBuffer=0
       g.scoreDeath()
       g.emit('rebuild',p,{reason})
    }else{
       g.emit('dent',p,{reason});p.flash=.311
    }
    return true
 }
 assemble(){
    const g=this.g,p=g.p
    p.rebuild=Math.max(0,p.rebuild-STEP)
    p.v=follow(p.v,43,4,STEP)
    p.s+=p.v*STEP
    p.h=follow(p.h,.49,7,STEP)
    p.x=follow(p.x,0,2,STEP)
    p.yaw=follow(p.yaw,0,8,STEP);p.roll=follow(p.roll,0,8,STEP)
    p.pitch=follow(p.pitch,0,8,STEP)
    // Treat subtraction residue as zero on the 162nd physics tick.
    if(p.rebuild<1e-9||p.s>=g.road.length){
       Object.assign(p,{hp:HP,v:97,shield:2.94,invul:2.94,returning:2.22,h:.65,pad:2.1,rebuild:0,hurt:0,knock:0})
       g.stats.revives++
       g.emit('revive')
    }
 }
 fire(){
    const g=this.g,c=this.car
    if(this.ace===4&&c.s<=g.p.s+3){
       this.next=g.time+.46;this.nextRush=Math.min(this.nextRush,g.time)
       return false
    }
    const sign=Math.sign(g.p.s-c.s)||1
    this.shot={s:c.s,origin:c.s,sign,x:this.x,age:0,side:this.side,seen:new Set()}
    this.flash=.346;this.next=g.time+this.spec.cd
    g.stats.duel++
    g.emit('volley',c,{x:this.x,ace:this.ace});return true
 }
 tick(){
   const g=this.g,c=this.car,p=g.p,t=g.time
   for(const key of ['rush','flash','result'])this[key]=Math.max(0,this[key]-STEP)
   for(const key of ['hurt','returning'])p[key]=Math.max(0,p[key]-STEP)
   const behind=p.s-c.s
   if(c.wreck||c.fall||c.finish){
      this.rush=0
      if(this.lock){this.lock=0;this.next=t+4.24}
   }else{
      if(t>=this.nextRush&&behind>(this.ace===4?-6:9)&&!c.knock&&!c.loft&&!c.shock){
         this.rush=this.ace===4?2.78:2.142;this.nextRush=t+(this.ace===4?5.45:6.25)
         g.stats.rushes++
         g.emit('pursuit',c)
      }
      if(this.lock){
         if(this.ace===4&&behind>=-3){
            this.lock=0;this.next=t+.84
            this.message('evade','切过炮口');g.stats.dodges++
         }else if(c.knock||c.shock||c.web||c.loft||Math.abs(behind)>116||p.rebuild){
            this.lock=0;this.next=t+5.28
            if(!p.rebuild&&Math.abs(behind)<70){this.message('counter','打断蓄力');g.stats.counters++}
         }else{
            // Tracking ends with 0.93 s left on the wind-up. A late lane
            // change, jump, shield or ultimate is a valid dodge.
            if(this.lock>.93){
               this.x=clamp(p.x+p.vx*.093,-10.5,10.5)
               this.side=this.x<0?1:-1
            }
            this.lock=Math.max(0,this.lock-STEP)
            if(!this.lock)this.fire()
         }
       }else if(t>=this.next&&(this.ace!==4||behind<=-12)&&Math.abs(behind)<84&&!p.fall&&!p.rebuild&&!p.invul
        &&!c.shock&&!c.knock&&!c.web&&!c.loft&&!c.invul&&g.road.length-p.s>121){
         this.lock=LOCK;this.x=clamp(p.x,-10.5,10.5)
         this.side=this.x<0?1:-1
         g.emit('lock',p,{ace:this.ace})
      }
   }
   const bolt=this.shot
   if(!bolt)return
   bolt.age+=STEP
   const ground=this.ace===2,arc=this.ace===3,air=this.ace===4
   const v=ground?187:arc?236:227
   bolt.s+=STEP*(bolt.sign===1?v:air?-132:ground?-75:-116)
   const passed=(bolt.s-p.s)*bolt.sign>=0
   for(const driver of g.cars){
      if(!driver.id||driver.elite||driver.finish||driver.wreck||driver.invul||bolt.seen.has(driver.id))continue
      if(Math.abs(driver.s-bolt.s)>3.12||!this.inPath(driver.x)||driver.h>this.spec.height+.52)continue
      bolt.seen.add(driver.id);driver.shock=arc?1.24:.45
      driver.v*=air?.66:.84;driver.flash=.2;driver.vy=ground?11.2:air?8.83:5.1
      if(this.ace===1)driver.vx+=this.side*14
   }
   if(ground||air){
      for(const obj of g.road.near(bolt.s)){
         if(obj.s>bolt.s+3.5)break
         if(obj.s<bolt.s-3.5||!obj.light||g.broken.has(obj.id)||!this.inPath(obj.x))continue
         g.damage.break(obj,8,false)
      }
   }
   if(!passed&&Math.abs(bolt.s-p.s)>2.01&&bolt.age<FLIGHT)return
   this.shot=null
   if(p.fall||p.rebuild||p.finish)return
   if(!this.inPath(p.x)||p.h>this.spec.height||bolt.age>=FLIGHT){
      g.stats.dodges++;this.message('evade','闪避成功')
   }else if(!this.harm(2,'rival')){
      g.stats.parries++;this.message('parry','护盾格挡')
   }else{
      g.stats.rivalHits++
      if(!p.rebuild){
         p.v*=air?.54:arc?.77:.65
         p.vx+=this.ace===1?this.side*22:Math.sign(p.x-bolt.x||1)*(air?19:12.75)
         p.vy=ground?13.4:air?8.9:5.52
         if(arc)p.shock=.83
         p.knock=.19;p.impact=.42;p.spin=air?.96:.52
         this.message('struck',this.spec.skill+'命中')
      }
   }
 }
}
