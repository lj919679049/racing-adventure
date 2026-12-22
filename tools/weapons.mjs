// Exercise the actual 120 Hz competition, including both legal orders of
// the two ultimates. No unlock hooks or button mocks are added to the game.
import assert from 'node:assert/strict'
import {GrandPrix} from '../src/race.js'
import {CARS,STEP,CAR_ORDER,CUT_TIME,skillSlots} from '../src/data.js'
import {Circuit} from '../src/track.js'
import {arm,armed,stars,unlocked,careerFrom,grant} from '../src/career.js'
import {WEAPONS} from '../src/arsenal.js'
import {checkpoint,RunTape,replaySegment,trialScore} from '../src/telemetry.js'
import {advanceScene} from '../src/impact.js'
import {jawClock} from '../src/weapon-race.js'

const roads=Array.from({length:5},(_,i)=>new Circuit(i))
const race=(model,course=0,kit={badges:3,weapon:true},seed=21839)=>new GrandPrix({
   model,course,circuit:roads[course],kit,seed,weather:course%4
})
const gas={gas:true}
assert.equal(new Set(WEAPONS.map(w=>w.name)).size,CARS.length)
assert.equal(WEAPONS[5].name,'大钢牙')
for(let badges=0;badges<=7;badges++){
   const n=badges.toString(2).split('1').length-1
   const raw={garage:[{badges,weapon:true}]}
   const tour=careerFrom(raw),kit=tour.garage[0]
   assert.equal(stars(kit),n)
   assert.equal(unlocked(kit),n>=2)
   assert.equal(armed(kit),n>=2)
   assert(!arm(kit,'yes'))
   assert.equal(arm(kit,false),n>=2)
   assert(!armed(kit))
   assert.equal(arm(kit,true),n>=2)
   const saved=careerFrom(JSON.parse(JSON.stringify(tour)))
   assert.equal(armed(saved.garage[0]),n>=2)
   assert(!saved.garage.slice(1).some(armed))
   assert(!armed(careerFrom({garage:[{badges}]}).garage[0]))
   const g=race(0,0,kit)
   for(const i of [-1,4,5,1.5,NaN,null,'1'])assert(!g.command(i))
   assert.equal(g.command(1),n>=2)
}
{
   const tour=careerFrom(),g=race(5,0,null)
   assert(!g.cast(1))
   assert(!g.powers[1].duration)
   assert(!g.cut)
   g.ended=true;g.p.finish=120;g.p.rank=9
   g.stats.broken=10;g.stats.chases=1
   const got=grant(tour,g)
   assert.equal(got.weapon,'大钢牙')
   assert.equal(got.total,2)
   assert.equal(grant(tour,g),got)
   const kit=tour.garage[5]
   assert(unlocked(kit)&&!armed(kit))
   arm(kit,true)
   const next=race(5,0,kit)
   assert(next.weapon)
   assert(!race(4,0,tour.garage[4]).weapon)
   arm(kit,false)
   assert(!race(5,0,kit).weapon)
   assert(next.weapon)
}
console.log('✓ All eight combinations of challenge stars, opt-in fitting, switching models and removal')

const bursts=[2,2,3,5,5,3,4,2]
for(const id of CAR_ORDER){
   const stock=race(id,0,null)
   assert.equal(stock.weapon,null)
   assert.equal(skillSlots(id)[1],null)
   assert(!stock.cast(1)&&!stock.command(1))
   assert(!stock.powers[1].left&&!stock.cut)
   for(const running of [false,true]){
      const g=race(id,0,undefined,21839+Number(running))
      const w=WEAPONS[id]
      assert.equal(skillSlots(id,w)[1].key,'X')
      if(running){
         Object.assign(g.p,{s:113,v:62,x:0})
         for(const c of g.cars.slice(1))Object.assign(c,{s:g.p.s+c.id*3.41+6,x:Math.cos(c.id*3.19+1)*8,v:61})
      }
      const state=checkpoint(g)
      assert(g.command(1))
      assert(g.cut.weapon&&g.cut.duration===CUT_TIME)
      assert(!g.command(3)&&!g.command(1))
      g.advance(.31,gas)
      assert.deepEqual(checkpoint(g),state)
      g.advance(CUT_TIME-.31,gas)
      assert(!g.cut&&g.special.weapon)
      assert.equal(g.powers[1].left,w.cd)
      assert.equal(g.overdrive,w.life)
      assert.equal(g.powers[3].left,0)
      assert.equal(g.stats.casts[1],1)
      let focus=false,fang=false,snap=false
      for(let j=0;j<450&&(g.overdrive||g.focus);j++){
         advanceScene(g,1/60,gas,true)
         focus ||= !!g.focus
         fang ||= !!g.special.clasp
         snap ||= g.special.jaw?.snap>.91
         if(g.overdrive)assert(!g.command(1)&&!g.command(3))
      }
      const label=w.name+(running?' flying':' grid')
      assert(!g.attacking&&!g.link.live,label)
      assert(g.stats.weaponHits>=g.stats.weaponKills&&g.stats.weaponKills>0,label)
      assert(g.stats.weaponKills<=5,label)
      assert.equal(g.events.filter(e=>e.kind==='detonate').length,bursts[id],label)
      assert.equal(g.events.filter(e=>e.kind==='weapon').length,1)
      assert.equal(g.events.filter(e=>e.kind==='slow').length,Number(focus))
      assert(!g.stats.offers&&!g.stats.casts[3]&&!g.stats.chases)
      assert(g.powers[1].left>0&&!g.cast(1))
      if(id===5&&!running)assert(snap&&fang&&focus,'No prey between the blades at closure')
      assert(g.command(3)&&!g.cut.weapon)
      g.advance(CUT_TIME+.34,gas)
      assert(g.powers[3].active&&!g.overdrive)
      assert.equal(g.stats.casts[3],1)
   }
   const g=race(id,4,undefined,316)
   g.advance(1.53,gas)
   assert(g.command(3))
   g.advance(CUT_TIME+.33,gas)
   assert(!g.command(1))
   g.advance(g.spec.life-.205,gas)
   assert(g.link.ready&&!g.command(1))
   assert(g.command(3))
   for(let j=0;g.link.live&&j<1500;j++){
      assert(!g.command(1))
      g.step(gas)
   }
   assert(!g.link.live&&g.powers[3].left>0&&g.command(1))
   assert(g.cut.weapon)
   console.log('✓',CARS[id].name,WEAPONS[id].name,'•',bursts[id],'phases • F → follow-up → X and X → F')
}
assert(jawClock(.25).gape>.9&&jawClock(.84).snap>.9&&jawClock(4.61).out===0)

let runs=0,casts=0,hits=0,kills=0
for(const id of CAR_ORDER)for(const [course,circuit] of roads.entries()){
   const g=race(id,course,undefined,1e4+id*100+course)
   if(course===id%5)g.recorder=new RunTape(g)
   for(let j=0;j<3900&&!g.ended;j++){
      if(g.link.ready&&!g.link.guided&&g.link.age>.31)g.command(3)
      if(!g.powers[1].left&&!g.link.live)g.command(1)
      else if(!g.powers[3].left)g.command(3)
      else if(!g.powers[2].left)g.command(2)
      else if(!g.powers[0].left)g.command(0)
      g.advance(STEP*10,gas)
      if(!(j%45)){
         g.events.length=0
         for(const c of g.cars)assert(Number.isFinite(c.s+c.h+c.x+c.v+c.vx+c.roll+c.yaw))
      }
   }
   const stats=g.stats,label=CARS[id].name+' / '+course
   assert(g.ended&&g.p.finish>68&&g.p.finish<310,label)
   assert(stats.casts[3]>=2&&stats.casts[1]>=2&&stats.weaponHits>0,label)
   assert(stats.wrecks>=stats.weaponKills&&stats.hits>=stats.weaponHits,label)
   runs++;casts+=stats.casts[1];hits+=stats.weaponHits;kills+=stats.weaponKills
   if(!g.recorder)continue
   const plan=g.recorder.finish(g)
   const loan=replaySegment(plan,plan.mark,circuit)
   assert(!loan.weapon&&!loan.command(1))
   assert.equal(loan.ticks,plan.start.ticks)
   loan.advance(21,gas)
   assert(loan.ended&&trialScore(loan).elapsed===20)
   assert.equal(loan.ticks-plan.start.ticks,2400)
   assert(!grant(careerFrom(),loan))
}
console.log('✓',runs,'8 km races across all courses,',casts,'X casts,',hits,'direct impacts,',kills,'weapon KOs and 8 clean stock trials')
