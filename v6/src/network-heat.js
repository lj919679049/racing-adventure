// The invitation service only handles seats, time and the input journal.
// Each device simulates the entire grid, with one car per occupied seat.
import {GrandPrix} from './race.js'
import {Circuit} from './track.js'
import {STEP,clamp,follow,rng} from './data.js'
import {careerFrom,tune} from './career.js'
import {keyState,driverControls,LAST_FRAME} from './race-log.js'

export const REJOIN=120
export const FINAL_GRACE=25
const ACTIVE=p=>!p.retired&&!p.finish&&!p.rebuild&&!p.fall

export function selectSpec(model,kit){
 const [motor,tyres,gear]=kit.loadout
 return (model&7)|(motor<<3)|(tyres<<5)|(gear<<7)|(kit.paint<<9)|(Number(kit.weapon)<<10)|((kit.badges&7)<<11)
}
export function kitFrom(spec){
 const model=spec&7
 const raw={badges:(spec>>11)&7,loadout:[3,5,7].map(b=>(spec>>b)&3),paint:(spec>>9)&1,weapon:!!(spec&1024)}
 return careerFrom({garage:{[model]:raw}}).garage[model]
}

// In each driver's view, car zero is their own. Other cars are references
// to real players in this same simulation. Impulses and power hits land on
// the target's actual chassis and cannot be counted twice by the network.
function opponent(target,id,attacker){
 return new Proxy(target.p,{
    get(p,k){
       if(k==='id')return id
       if(k==='wreck')return p.rebuild||p.retired||0
       if(k==='invul')return Math.max(p.invul,p.shield)
       if(k==='accent')return target.spec.colors[4]
       if(k==='casting')return target.attacking||!!target.cut
       if(k==='aiming')return !!target.cut
       if(k==='strike')return target.overdrive?target.weapon.name:target.spec.skill
       return p[k]
    },
    set(p,k,v){
       if(k==='tumble'&&v>0)p.by=attacker.p.slot
       if(k!=='id'&&k!=='wreck')p[k]=v
       return true
    }
 })
}
const clockKeys=['ticks','time','ended','cruise','tow','chain','chainAt','multi','lastKill','streak','jumpBuffer','lock','wallSide','slide','accum']
const mutable=['special','cut','swords','formation','stats','powers','splits']
const clone=value=>value==null?value:structuredClone(value)
function saveMotor(g){
 const {g:ref,data,...link}=g.link
 const d=g.damage
 const clock=clockKeys.map(k=>g[k])
 const memory=clone([mutable.map(k=>g[k]),link])
 // Only the immutable track, model descriptions and components are shared.
 return {clock,memory,car:{...g.p},used:[...g.used],duel:[g.duel.result,g.duel.last],
    debris:d.items.map(k=>({...k})),fuses:[...d.fuses].map(([id,f])=>[id,{...f}]),
    serial:d.serial,master:g.random.read(),frags:d.rand.read()}
}
function restoreMotor(g,s){
 const [memory,link]=clone(s.memory),d=g.damage
 clockKeys.forEach((k,i)=>g[k]=s.clock[i])
 mutable.forEach((k,i)=>g[k]=memory[i])
 // Preserve the car and follow-up identities held by the camera and proxies.
 for(const k of Object.keys(g.p))if(!(k in s.car))delete g.p[k]
 Object.assign(g.p,s.car)
 for(const k of Object.keys(g.link))if(k!=='g'&&k!=='data'&&!(k in link))delete g.link[k]
 Object.assign(g.link,link)
 g.used=new Set(s.used);d.items=s.debris.map(q=>({...q}))
 d.fuses=new Map(s.fuses.map(([id,f])=>[id,{...f}]))
 d.serial=s.serial;d.rand.restore(s.frags);g.random.restore(s.master)
 ;[g.duel.result,g.duel.last]=s.duel
 g.climate.sample(g.p.s,g.weather)
 g.events.length=0
}

export class NetworkHeat{
 constructor(room,drivers,me,logs,road=new Circuit(room.course)){
    this.tick=0;this.seat=me;this.logs=logs;this.road=road
    this.room=room;this.actors=[];this.seats=[];this.broken=new Set()
    this.cache=[];this.controls=[];this.previous=[];this.feed=[]
    this.inputCursors=[];this.memory=[];this.first=0;this.rollbackCount=0
    const n=drivers.length,seed=room.seed,deck=rng(seed)
    // Randomise the starting boxes once. The host has no reserved pole.
    const positions=Array.from({length:n},(_,i)=>i)
    for(let i=n-1;i>0;i--){
       const j=Math.floor((i+1)*deck())
       ;[positions[i],positions[j]]=[positions[j],positions[i]]
    }
    const width=n>6?Math.ceil(n/2):n
    for(const [i,driver] of [...drivers].sort((a,b)=>a.slot-b.slot).entries()){
       const {name,spec,slot}=driver,model=spec&7,kit=kitFrom(spec)
       const g=new GrandPrix({model,circuit:road,seed,weather:room.weather,kit})
       g.net=this;g.ghost=null;g.paint=kit.paint;g.loadout=kit.loadout.slice()
       g.spec=tune(model,kit);g.broken=this.broken
       const box=positions[i],row=Math.floor(box/width),lane=box%width
       const x=(lane-((row?n-width:width)-1)/2)*4.03
       Object.assign(g.p,{x,target:x,s:-2.31-row*5.86,name,slot,laneID:box,retired:0,
           seed:deck()*Math.PI*2,returnTick:0,pilot:i,wake:0,tumble:0})
       this.actors.push(g);this.seats[slot]=g
       this.inputCursors[slot]=0;this.controls[slot]=keyState()
       this.previous[slot]=0
       if(slot===me)this.g=g
    }
    if(!this.g||n<2||n>10)throw Error('Invalid starting grid')
    for(const g of this.actors){
       g.cars=[g.p]
       for(const b of this.actors)if(g!==b)g.cars.push(opponent(b,g.cars.length,g))
       g.rival=g.cars[1];g.duel.car=g.rival
       g.order=g.cars.slice();g.rank()
    }
    this.remember()
 }
 repairStart(g){
    const p=g.p
    g.cut=null;g.link.cancel()
    for(const k of g.powers)k.active=0
    p.rebuild=1;p.returnTick=this.tick+REJOIN
    p.tumble=p.web=p.ember=p.shock=p.loft=0
    p.vx=p.spin=p.roll=0
    p.v=Math.min(p.v,38)
    p.coastLimit=Math.min(this.road.length-.5,Math.floor(p.s/500+1)*500-.5)
    for(const bridge of this.road.seams)if(bridge.b>p.s){p.coastLimit=Math.min(p.coastLimit,bridge.a-2);break}
    p.coastLimit=Math.max(p.s,p.coastLimit)
 }
 assemble(g){
    const p=g.p
    p.rebuild=Math.max(0,(p.returnTick-this.tick)*STEP)
    p.v=follow(p.v,17,4,STEP)
    p.s=Math.min(p.coastLimit,p.s+p.v*STEP)
    p.h=follow(p.h,.42,9,STEP)
    p.x=follow(p.x,0,1.4,STEP)
    p.yaw=follow(p.yaw,0,9,STEP);p.pitch=follow(p.pitch,0,7,STEP)
    if(!p.rebuild){
       Object.assign(p,{hp:3,v:79,shield:1.62,invul:1.62,returning:1.12,h:.4,pad:1.42,hurt:0,knock:0,restore:1.02})
       g.stats.revives++
       g.emit('revive')
    }
 }
 knockout(g,c,style){
    const target=this.seats[c.slot]
    target.p.hurt=0
    target.duel.harm(3,'driver')
    this.feed.push({t:this.tick,from:g.p.slot,to:c.slot,style})
    if(this.feed.length>8)this.feed.shift()
 }
 defence(g){
    const p=g.p
    for(const k of ['hurt','returning'])if(p[k])p[k]=Math.max(0,p[k]-STEP)
    if(p.tumble>0){
       p.tumble=Math.max(0,p.tumble-STEP)
       const a=this.seats[p.by]
       if(!p.tumble&&a&&!a.p.retired&&a.special?.wrecks<6&&ACTIVE(p)){
          const victim=a.cars.find(c=>c.slot===p.slot)
          a.damage.wreck(victim,p.tumbleStyle)
       }
    }
 }
 // Pairs exchange one impulse, not one impulse per camera. Spawn protection,
 // skill armour and airborne evasion apply symmetrically to both drivers.
 contacts(){
    const list=this.actors
    for(let i=0;i<list.length;i++){
       const u=list[i],a=u.p
       if(!ACTIVE(a)||a.invul)continue
       for(let j=i+1;j<list.length;j++){
          const v=list[j],b=v.p,dx=b.x-a.x,ds=b.s-a.s
          if(!ACTIVE(b)||b.invul||Math.abs(ds)>4.2||Math.abs(dx)>2.62||Math.abs(b.h-a.h)>1.08)continue
          const dist=Math.hypot(ds/4.2,dx/2.62)
          if(dist>1)continue
          const force=Math.abs(b.v-a.v),side=Math.sign(dx)||1
          const arm=!!(a.shield||u.powers[0].active),other=!!(b.shield||v.powers[0].active)
          if(arm||other){
             if(arm===other)continue
             const q=arm?b:a
             if(!q.knock){
                q.vx=(arm?1:-1)*side*14;q.v*=.83;q.knock=.178;q.vy=4.32;q.impact=.32
                ;(arm?v:u).emit('bump',q,{side:arm?side:-side,force:Math.max(14,force),ram:true})
             }
             continue
          }
          const shove=(1-dist)*1.14+.02
          if(force>7||Math.abs(a.vx-b.vx)>10)for(const g of [u,v]){
             if(!g.p.impact){g.p.impact=.14;g.emit('bump',g.p,{side:g===u?side:-side,force:Math.hypot(force,a.vx-b.vx)})}
          }
          if(Math.abs(ds)>2.79){
             const lead=ds>0?b:a,tail=ds>0?a:b
             const boost=Math.min(12,Math.max(0,tail.v-lead.v)*.41)
             lead.v=Math.min(111,lead.v+boost);tail.v=Math.max(0,tail.v-boost)
             lead.s=Math.min(this.road.length-.01,lead.s+shove);tail.s-=shove
             a.vx-=side*1.16;b.vx+=side*1.16
          }else{
             const impulse=Math.max(0,(a.vx-b.vx)*side)*.49+shove
             a.vx-=side*impulse;b.vx+=side*impulse
             a.x-=side*shove;b.x+=side*shove
          }
       }
    }
 }
 *debris(g){
    // All the cameras see the same break-up, without duplicating collisions.
    for(const v of this.actors){
       if(v!==g&&Math.abs(v.p.s-g.p.s)>180)continue
       for(const piece of v.damage.items)yield piece
    }
 }
 visibleSkills(g){
    return this.actors.filter(v=>v!==g&&ACTIVE(v.p)&&(v.attacking||v.cut)&&v.p.s-g.p.s> -8&&v.p.s-g.p.s<95)
        .sort((a,b)=>Math.abs(a.p.s-g.p.s)-Math.abs(b.p.s-g.p.s))
 }
 updateRanks(){
    for(const g of this.actors)g.rank()
    this.first=this.g.order[0].finish||0
 }
 // Commands take effect on their stamped tick. The number of calls to
 // draw(), the OS frame rate and presentation settings never enter physics.
 step(){
    const tick=++this.tick,actors=this.actors
    let lead=-Infinity
    for(const g of actors){
       const p=g.p,slot=p.slot,exit=this.logs.retired[slot]
       if(exit&&exit<=tick&&!p.finish){p.retired=exit;p.v=0;g.ended=true;g.cut=null}
       this.previous[slot]=p.s
       if(!p.retired)lead=Math.max(lead,p.s)
    }
    for(const g of actors){
       const p=g.p,slot=p.slot
       if(g.ended)continue
       const log=this.logs.lines[slot]
       let k=this.inputCursors[slot],mask=this.controls[slot]
       while(k<log.length&&Math.floor(log[k]/4096)<=tick){
          mask=log[k++]&4095
       }
       this.inputCursors[slot]=k
       this.controls[slot]=mask&127
       const input=driverControls(mask)
       if(mask&2048)g.jump()
       for(const i of [3,1,2,0])if(mask&(128<<i))g.command(i)
       // Draft near another driver and fade the catch-up on the final 650 m.
       // No position snapping and no artificial speed bonus for a leader.
       let wake=0
       for(const v of actors){
          const gap=this.previous[v.p.slot]-p.s
          if(gap>3&&gap<56&&!v.p.retired&&!v.p.finish){
             wake=Math.max(wake,clamp((gap-3)/8)*clamp((56-gap)/22)*clamp(1-Math.abs(v.p.x-p.x)/5.9))
          }
       }
       const closing=clamp((lead-p.s-49)/147)*clamp((this.road.length-p.s-161)/520)
       p.wake=follow(p.wake,8.25*wake+13.26*closing,3,STEP)
       g.advance(STEP,input)
    }
    this.contacts()
    for(const g of actors){
       if(!g.cyclone||g.p.retired||g.p.finish&&g.ticks!==tick)continue
       const a=g.p
       for(const v of actors){
          const b=v.p
          if(g===v||b.retired||b.rebuild||b.fall||this.previous[b.slot]>this.previous[a.slot]||b.s<a.s)continue
          if(b.finish&&b.finish<=a.finish)continue
          if(b.finish){b.finish=0;v.ended=false;v.splits.pop();v.events=v.events.filter(e=>e.kind!=='finish')}
          b.s=a.s-.14;b.v=Math.min(b.v,a.v*.84);b.flash=.14
          b.vx+=Math.sign(b.x-a.x||1)*5
          v.emit('gust')
       }
    }
    if(tick%6===0||actors.some(a=>a.p.finish&&a.ticks===tick))this.updateRanks()
 }
 remember(){
    this.cache.push({tick:this.tick,actors:this.actors.map(saveMotor),broken:[...this.broken],
       input:this.inputCursors.slice(),controls:this.controls.slice(),feed:this.feed.slice()})
    if(this.cache.length>22)this.cache.splice(1,1)
 }
 rewind(at){
    while(this.cache.length>1&&this.cache.at(-1).tick>=at)this.cache.pop()
    const snap=this.cache.at(-1)
    this.tick=snap.tick;this.broken=new Set(snap.broken)
    this.actors.forEach((g,i)=>{restoreMotor(g,snap.actors[i]);g.broken=this.broken})
    this.inputCursors=snap.input.slice();this.controls=snap.controls.slice();this.feed=snap.feed.slice()
    this.updateRanks();this.rollbackCount++
 }
 runThrough(until){
    const old=this.tick,dirty=this.logs.consume()
    const target=Math.min(LAST_FRAME,Math.max(old,Math.floor(until)))
    if(dirty<=this.tick)this.rewind(dirty)
    const local=this.g,events=local.events.splice(0)
    // Rebuild the race after a reload without playing old effects or voice lines.
    const audibleFrom=target-old>240?target-18:0
    while(this.tick<target){
       this.step()
       for(const g of this.actors){
          if(g===local&&this.tick>=audibleFrom){
             for(const e of g.events){
                if(this.tick<=old&&(!['wreck','rebuild','revive','jump','fall','hit','cast','cut','special','weapon','chase','finish'].includes(e.kind)||old-this.tick>112))continue
                const key=this.tick+'|'+e.kind+'|'+e.id
                if(this.tick<=old&&this.memory.includes(key))continue
                events.push(e);this.memory.push(key)
                if(this.memory.length>256)this.memory.shift()
             }
          }
          g.events.length=0
       }
       if(this.tick%30===0)this.remember()
    }
    local.events.push(...events)
 }
 get remaining(){
    return Math.max(0,(this.first?Math.min(LAST_FRAME*STEP,this.first+FINAL_GRACE):LAST_FRAME*STEP)-this.tick*STEP)
 }
 get complete(){return !this.remaining||this.actors.every(g=>g.p.finish||g.p.retired)}
 scores(){
    const last=this.first?this.first+FINAL_GRACE:LAST_FRAME*STEP
    return this.actors.map(({p,stats:a})=>[p.slot,p.finish&&p.finish<=last?Math.round(p.finish*1000):0,
         a.wrecks,a.deaths,Math.round(a.speed*3.6),a.drifts,a.broken,a.falls,a.goldDrifts])
 }
}
