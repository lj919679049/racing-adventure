import assert from 'node:assert/strict'
import {NetworkHeat,selectSpec,kitFrom,REJOIN,FINAL_GRACE} from '../src/network-heat.js'
import {InputJournal,standings} from '../src/race-log.js'
import {Circuit} from '../src/track.js'
import {rng} from '../src/data.js'
const members=n=>Array.from({length:n},(_,slot)=>({slot,name:'飞驰'+slot,spec:(slot%8)+15360}))
const room={course:4,seed:964421,weather:0}
const newHeat=(n=2,slot=0)=>new NetworkHeat(room,members(n),slot,new InputJournal())
for(let i=0;i<8;i++){
 const kit={loadout:[2,0,1],paint:1,weapon:true,badges:7}
 const spec=selectSpec(i,kit)
 assert.equal(spec&7,i)
 const out=kitFrom(spec)
 for(const k of Object.keys(kit))assert.deepEqual(kit[k],out[k])
}
{
 const heat=newHeat(),g=heat.g,op=heat.seats[1],c=g.cars[1]
 assert.equal(g.cars.length,2)
 assert(!g.cars.some(c=>c.elite))
 Object.assign(op.p,{s:7997,x:0,v:105})
 assert(g.damage.wreck(c,6));assert(!g.damage.wreck(c,6))
 assert.equal(op.p.rebuild,1)
 heat.runThrough(119)
 assert(op.p.rebuild>0&&!op.p.finish&&op.p.s<8000)
 assert.equal(op.p.hp,0)
 heat.runThrough(120)
 assert(!op.p.rebuild&&!op.p.finish)
 assert(op.p.shield&&!g.damage.wreck(c,6))
 assert.deepEqual([op.stats.deaths,op.stats.revives,g.stats.wrecks],[1,1,1])
 heat.runThrough(148)
 assert(op.p.finish>1)
 console.log('OK · KO, one credit, 120 ticks, no finish during repair and protection')
}
{
 const heat=newHeat(),g=heat.g,p=g.p,hole=g.road.seams[0]
 Object.assign(p,{s:hole.a+2,x:(hole.left+hole.right)/2,v:42,h:-.72})
 heat.runThrough(1);assert(p.fall)
 g.rescue();assert(p.fall)
 heat.runThrough(120);assert(p.fall)
 heat.runThrough(121);assert(!p.fall&&p.invul>0)
 assert.deepEqual([g.stats.falls,g.stats.deaths,g.stats.revives],[1,1,1])
 console.log('OK · 1.000 s fall recovery and no manual skip')
}
{
 const heat=newHeat()
 const [a,b]=heat.actors
 Object.assign(a.p,{s:75,x:0,v:63});Object.assign(b.p,{s:89,x:0,v:51})
 heat.logs.sample(0,1,{gas:true},1024)
 heat.runThrough(40);assert(a.cut&&b.p.s>97&&a.p.s>88)
 heat.runThrough(140);assert(a.cyclone&&b.p.rebuild)
 assert.equal(a.stats.wrecks,1)
 assert.equal(heat.feed.length,1)
 console.log('OK · simultaneous clock during cut-in and actual Cyclone vs driver')
}
{
 const heat=newHeat()
 heat.logs.sample(1,4,{gas:true},512)
 heat.logs.sample(0,4,{gas:true},1024)
 heat.runThrough(190)
 assert(!heat.seats[1].stats.deaths)
 console.log('OK · Q defence is respected')
}
function playTest(course,seed,n){
 const room={course,seed,weather:course%4},road=new Circuit(course)
 const logs=new InputJournal(),late=new InputJournal(),roll=rng(seed)
 const cars=members(n)
 const base=new NetworkHeat(room,cars,0,logs,road)
 const guest=new NetworkHeat(room,cars.slice().reverse(),n-1,late,road)
 const from=Array(n).fill(0),counts=Array(n).fill(0)
 let finished=false
 for(let t=1;t<=20350;t++){
    for(let i=0;i<n;i++){
       const f=(t+i*281)%3600
       if(f===1||[70,920,1270,1780,2370].includes(f)||roll()<.005){
          const button=f===70||f===920?1024:f===1270?256:f===1780?512:f===2370?128:roll()<.07?2048:0
          logs.sample(i,t,{turn:roll()>.65?roll()*2-1:0,drift:roll()>.76,gas:true},button)
       }
    }
    if(t%8)continue
    if(t%56===0||finished){
       for(let i=0;i<n;i++){
          const k=logs.packet(i,from[i])
          assert(late.merge(k));assert(late.merge(k))
          from[i]=logs.lines[i].length
          counts[i]++
       }
       if(t>=2500&&t<2556&&n>3){
          const info={slot:n-2,from:from[n-2],ack:logs.ack[n-2],delta:'',retired:t-12}
          logs.merge(info);late.merge(info)
       }
    }
    base.runThrough(t);guest.runThrough(t)
    base.g.events.length=0;guest.g.events.length=0
    if(t%560===0||finished){
       assert.deepEqual(guest.scores(),base.scores())
       for(const driver of base.actors){
          const op=guest.seats[driver.p.slot]
          for(const k of ['s','v','x','vx','h','hp','shield','wreck','rank'])assert.equal(driver.p[k],op.p[k],course+'/'+t+' seat '+driver.p.slot+' '+k)
       }
    }
    if(finished)break
    finished=base.complete
 }
 assert(finished)
 const scores=base.scores(),{podium,leaders}=standings(scores)
 // Reloading a page restores the same state from the recorded control
 // changes. Old audio, skill cut-ins and impact events must not replay.
 const resumed=new NetworkHeat(room,cars,0,logs,road)
 resumed.runThrough(base.tick)
 assert.deepEqual(resumed.scores(),scores)
 assert(resumed.g.events.length<24)
 const s=base.actors.reduce((v,a)=>v+a.stats.wrecks,0)
 assert(guest.rollbackCount>5)
 assert.equal(podium.length,Math.min(3,n))
 assert.equal(podium[0].ms,Math.min(...scores.filter(v=>v[1]).map(v=>v[1])))
 if(leaders.length)assert.equal(leaders[0].kills,Math.max(...scores.map(v=>v[2])))
 assert(base.actors.every(g=>Number.isFinite(g.p.s)))
 console.log('OK · course',course,'drivers',n,'KO',s,'podium',podium.map(p=>p.ms),'rewinds',guest.rollbackCount)
}
for(const course of [0,4,1,2,3])playTest(course,120+course,course===1?2:10)
const held=standings([[1,0,3,2],[0,85010,3,1],[2,84120,0,2]])
assert.deepEqual(held.podium.map(p=>p.slot),[2,0])
assert.equal(held.leaders.length,2);assert.equal(REJOIN,120);assert.equal(FINAL_GRACE,25)
assert(!new InputJournal().merge({slot:9,from:0,ack:1,delta:'ZZZZZZ'}))
console.log('PASS · independently simulated races, late inputs, duplicates, DNF and tied MVP')
