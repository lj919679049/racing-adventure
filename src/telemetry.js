// A rolling window stores full simulation checkpoints in memory. Only the
// small quantised personal ghost is ever written to disk.
import {CARS,STEP,clamp,lerp,CAR_ORDER} from './data.js'
import {GrandPrix} from './race.js'
import {clearSlip} from './driving.js'

const HZ=10,INTERVAL=Math.round(1/STEP/HZ)
const WIDTH=8,PERIOD=60
export const TRIAL_SECONDS=20
const TRIAL_TICKS=Math.round(TRIAL_SECONDS/STEP)
// Even an airborne Cyclone coasting at maximum speed through every bend
// needs a complete 20 s of track. Leave extra room for contact impulses.
const RUNWAY=Math.ceil(TRIAL_SECONDS*140)+80
const copyDuel=d=>{
 const {g,car,shot,...rest}=d
 return {...rest,shot:shot?{...shot,seen:new Set(shot.seen)}:null}
}
const copyCar=c=>({...c}) // 'gap' is an immutable seam on this circuit.

export function checkpoint(g){
 return {
   ticks:g.ticks,seed:g.seed,conditions:g.conditions,master:g.random.read(),physics:g.damage.rand.read(),
   cruise:g.cruise,cars:g.cars.map(copyCar),splits:g.splits.map(v=>({...v})),duel:copyDuel(g.duel),
   used:[...g.used],broken:[...g.broken],debris:g.damage.items.map(q=>({...q})),serial:g.damage.serial,
   fuses:[...g.damage.fuses].map(([n,f])=>[n,{...f}]),
   performing:g.attacking||!!g.link.running,
   climate:g.climate.order.slice(),phase:g.climate.phase,wind:g.climate.wind
 }
}
const entryFor=g=>({
   version:1,course:g.road.id,model:g.model,paint:g.paint||0,seed:g.seed,weather:g.conditions,
   sky:g.climate.order.slice(),time:0,data:[]
})
const sample=(t,p)=>{
   t.data.push(Math.round(p.s*20),Math.round(p.x*100),Math.round(p.h*100),
     Math.round(p.yaw*100),Math.round(p.pitch*100),Math.round(p.roll*100),
     p.rank,p.rebuild||p.fall?1:p.shield?2:0)
}
export function pointAt(t,time,out={}){
 const a=t?.data
 if(!a||!a.length)return null
 const frame=clamp(time*HZ,0,a.length/WIDTH-1)
 const j=Math.floor(frame),f=frame-j,u=j*WIDTH,v=Math.min(u+WIDTH,a.length-WIDTH)
 const blend=i=>lerp(a[u+i],a[v+i],f)
 out.s=blend(0)/20;out.x=blend(1)/100;out.h=blend(2)/100
 out.yaw=blend(3)/100;out.pitch=blend(4)/100;out.roll=blend(5)/100
 out.rank=a[u+6];out.state=a[u+7]
 return out
}
export class RunTape{
 constructor(g){
   this.tape=entryFor(g)
   this.limit=g.road.length-RUNWAY
   this.last={};this.recent=[];this.best=null
   this.personal=g.ghost||null
   this.sample(g)
 }
 sample(g){
   // Every 100 ms for the time trial. Half-second snapshots for rewind.
   if(!g.ended&&g.ticks%INTERVAL)return
   const p=g.p,a=g.stats
   if(this.tape.data.length<WIDTH*HZ*900)sample(this.tape,p)
   if(!(g.ticks%PERIOD)&&!p.rebuild&&!p.fall&&!p.finish&&p.h<3.3&&!g.road.hole(p.s,p.x)&&!p.knock){
      this.recent.push(checkpoint(g))
      while(this.recent.length>77)this.recent.shift()
   }
   const m=this.last,age=g.time
   if(age>.35){
      // Prefer late setbacks when a complete replay still fits around them.
      const late=clamp((p.s-g.road.length*.74)/(g.road.length*.26))
      const rankDrop=p.rank-m.rank,elapsed=g.ticks
      const event=(kind,severity,reason,model)=>{
         const impact=severity+late*1.62+clamp(age/300)
         if(this.best&&impact<=this.best.impact)return
         const target=elapsed-6/STEP
         const start=this.nearest(target,elapsed-1,elapsed-TRIAL_TICKS+Math.ceil(.8/STEP))
         if(start)this.best={kind,impact,reason,model,start,tick:elapsed,at:p.s}
      }
      if(a.deaths>m.deaths)event('recover',9,'车身被击毁',4)
      if(a.falls>m.falls)event('gap',8,'掉下断桥',0)
      if(a.rivalHits>m.rivalHits)event('duel',7,'被'+g.rival.name+'击中',4)
      if(m.ahead&&p.rank>g.rival.rank)event('ace',6,g.rival.name+'反超',7)
      if(rankDrop>0&&age>4)event('pack',3.8+Math.min(rankDrop,4)*.4,'被对手超越',6)
      if(a.rails>m.rails)event('rail',3.4,'弯中擦墙',1)
      if(p.knock>0&&!m.knock)event('crash',4.9,'撞上路障',5)
      if(p.v>45&&age>6&&Math.abs(p.s-g.rival.s)<8.6)event('close',2.5,'与'+g.rival.name+'并排',3)
      if(p.v>45&&age>6)event('speed',1.2,'冲刺赛段',2)
   }
   Object.assign(m,{rank:p.rank,rails:a.rails,knock:p.knock,falls:a.falls,deaths:a.deaths,rivalHits:a.rivalHits,ahead:p.rank<g.rival.rank})
   if(g.ended)this.tape.time=p.finish||age
 }
 nearest(target,max,min=0){
    let dist=Infinity,found=null
    for(const q of this.recent){
       if(q.ticks>max||q.ticks<min||q.cars[0].s>this.limit)continue
       const d=Math.abs(q.ticks-target)+(q.performing?120:0)
       if(d<dist){dist=d;found=q}
    }
    return found
 }
 finish(g){
    if(this.done)return this.done
    if(g.ticks<TRIAL_TICKS||!this.tape.data.length)return null
    const a=this.best||{reason:'冲刺赛段',model:7,tick:g.ticks,at:g.p.s}
    const latest=g.ticks-TRIAL_TICKS
    let start=a.start
    if(!start||start.ticks>latest)start=this.nearest(latest,latest)
    if(!start)return null
    const from=start.ticks*STEP
    const mark=a.model===g.model?CAR_ORDER[(CAR_ORDER.indexOf(g.model)+1)%8]:a.model
    this.done={start,from,tape:this.tape,course:g.road.id,model:g.model,mark,reason:a.reason,
       incident:clamp(a.tick*STEP-from,0,TRIAL_SECONDS),at:a.at,
       point:pointAt(this.tape,from+TRIAL_SECONDS)}
    this.best=null;this.recent=[]
    return this.done
 }
}
export function replaySegment(plan,model,circuit,reduced=false){
   const snap=plan.start
   const g=new GrandPrix({model,circuit,course:circuit.id,weather:snap.conditions,reduced,seed:snap.seed})
   g.ticks=snap.ticks;g.time=g.ticks*STEP
   g.random.restore(snap.master);g.damage.rand.restore(snap.physics)
   g.cruise=snap.cruise
   snap.cars.forEach((s,i)=>Object.assign(g.cars[i],s))
   g.p.type=model
   // The loaner changes only the driver. Hand it a fresh set of abilities
   // without carrying the old model's invulnerability, damage or animation.
   Object.assign(g.p,{hp:3,hurt:0,rebuild:0,returning:0,invul:.27,shield:.27,knock:0,spin:0,restore:0})
   clearSlip(g.p)
   g.splits=snap.splits.map(v=>({...v}))
   g.used=new Set(snap.used);g.broken=new Set(snap.broken)
   g.damage.items=snap.debris.map(q=>({...q}))
   g.damage.serial=snap.serial
   g.damage.fuses=new Map(snap.fuses.map(([key,f])=>[key,{...f}]))
   Object.assign(g.duel,copyDuel(snap.duel))
   Object.assign(g.climate,{order:snap.climate.slice(),phase:snap.phase,wind:snap.wind})
   g.climate.sample(g.p.s,g.weather)
   g.rank()
   g.ghost=plan.tape
   const startS=g.p.s
   const target=Math.max(plan.point.s,plan.at,startS+360)
   g.trial={plan,from:g.time,start:g.ticks,end:g.ticks+TRIAL_TICKS,startS,span:(target-startS)*1.13}
   return g
}
export function trialScore(g){
   const trial=g.trial
   const elapsed=clamp(g.ticks-trial.start,0,TRIAL_TICKS)*STEP
   const old=pointAt(g.ghost,g.time)
   const distance=g.p.s-trial.plan.start.cars[0].s
   const metres=g.p.s-old.s
   return {elapsed,distance,metres,rank:old.rank-g.p.rank,won:metres>.5||Math.abs(metres)<=.5&&g.p.rank<old.rank,
      tie:Math.abs(metres)<=.5&&g.p.rank===old.rank,original:old.s-trial.plan.start.cars[0].s}
}
const ghostKey=course=>'mini4wd-ghost-v1-'+course
export function readGhost(course,store){
   try{
     const t=JSON.parse((store||localStorage).getItem(ghostKey(course)))
     if(t?.version!==1||t.course!==course||!Number.isInteger(t.model)||!CARS[t.model]||!Array.isArray(t.data)
       ||t.data.length<WIDTH||t.data.length>WIDTH*HZ*900||t.data.length%WIDTH||!t.data.every(Number.isFinite)
       ||!Number.isFinite(t.time)||t.time<=0||!Number.isInteger(t.seed)||![0,1,2,3].includes(t.weather))return null
     return t
   }catch{return null}
}
export function keepGhost(g,store){
   if(g.trial||!g.p.finish||!g.ended||!g.recorder)return false
   const t=g.recorder.tape
   if(!t.time||t.data.length<WIDTH*HZ*(t.time-.2)||t.time>=900)return false
   const best=readGhost(g.road.id,store)
   if(best&&best.time<=t.time)return false
   try{(store||localStorage).setItem(ghostKey(t.course),JSON.stringify(t));return true}catch{return false}
}
