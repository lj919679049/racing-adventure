import assert from 'node:assert/strict'
import {GrandPrix} from '../src/race.js'
import {Circuit} from '../src/track.js'
import {CARS,SKILLS,ROUTES,LENGTH,STEP,CUT_TIME,SECTOR,COUNT,rng,timer} from '../src/data.js'
let tests=0
function test(name,fn){fn();console.log('✓',name);tests++}
const circuits=ROUTES.map((_,i)=>new Circuit(i))
const start=(model=0,course=0,options={})=>new GrandPrix({model,course,circuit:circuits[course],...options})
const freeze=g=>JSON.stringify([g.cars,g.ticks,g.time,g.powers,g.stats,[...g.used],[...g.broken],g.splits])
const solo=(model=0)=>{
  const g=start(model);for(const c of g.cars.slice(1))c.s=-55
  Object.assign(g.p,{s:31,x:0,v:58});return g
}
test('Six unique car/skill pairs, 24 racers, 4 courses',()=>{
 assert.equal(new Set(CARS.map(c=>c.skill)).size,6)
 assert.equal(new Set(CARS.map(c=>c.name)).size,6)
 assert.equal(ROUTES.length,4);assert.equal(SKILLS.length,3)
 for(const tr of circuits){
    assert.equal(tr.length,tr.map.length*LENGTH)
    assert.equal(tr.length,tr.gates.length*SECTOR)
    const g=new GrandPrix({circuit:tr})
    assert.equal(g.cars.length,COUNT)
    assert.equal(g.cars.filter(c=>!c.id).length,1)
    assert(!g.cars.some(c=>'powers' in c))
    for(let s=0;s<tr.length;s+=2){
       const a=tr.frame(s),b=tr.frame(s+2)
       assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>1.999)
       assert(Math.abs(a.angle-b.angle)<.069)
       assert(Math.abs(a.bank)<=.178)
    }
    for(const o of tr.objects)assert(tr.near(o.s).includes(o))
 }
 assert.equal(circuits[0].cover.length,4)
 assert.equal(circuits[0].seams.length,11)
})
test('Fixed-step results identical at 20, 60, 90 and 144 Hz',()=>{
 const run=hz=>{
   const g=start(2,1)
   g.cast(0);g.jump()
   for(let i=0;i<4*hz;i++)g.advance(1/hz,{gas:true,turn:.14})
   assert.equal(g.ticks,480)
   return freeze(g)
 }
 const sample=run(60)
 for(const hz of [20,90,144])assert.equal(run(hz),sample)
})
test('True time stop during full and reduced cut-ins, including airborne physics and timers',()=>{
 for(let i=0;i<6;i++)for(const reduced of [true,false]){
    const g=start(i,0,{reduced})
    g.advance(1.5,{gas:true});g.cast(0);g.jump();g.advance(.25)
    assert(g.p.h>1)
    assert(g.cast(3))
    const copy=freeze(g),len=g.cut.duration
    assert.equal(len,reduced?.62:CUT_TIME)
    for(let n=1;n<120;n++){
       g.advance(len/120,{turn:1,brake:true})
       assert(!g.cast(0));assert(!g.cast(3));assert(!g.jump());g.rescue()
       assert.equal(freeze(g),copy)
    }
    assert.equal(g.stats.casts[3],0)
    g.advance(len/120)
    assert(!g.cut);assert.equal(g.stats.casts[3],1)
    assert.equal(g.powers[3].left,CARS[i].cd)
    assert.equal(g.time,1.75)
    assert(!g.cast(3));g.advance(.5)
    assert(g.p.v>79)
 }
})
test('Distinct effects target opponents only, with six blades and three impacts',()=>{
 for(let i=0;i<6;i++){
   const g=solo(i),b=g.cars[1]
   b.s=44;b.x=0;b.v=44
   g.cast(3);g.advance(CUT_TIME)
   g.advance(i===5?.61:i===3?.21:.12)
   assert(g.stats.special>=1)
   if(i===0)assert(b.vy>6&&g.p.h>.9)
   if(i===1)assert(b.knock>0)
   if(i===2){assert(b.ember>0);g.advance(.51);assert(Math.abs(g.p.roll)>.74&&Math.abs(g.p.x)>8)}
   if(i===3)assert(b.shock>0&&Math.abs(g.p.x)>1)
   if(i===4)assert(b.web>1)
   if(i===5)assert(b.vy>12)
   assert(!g.p.web&&!g.p.ember&&!g.p.shock)
   g.advance(5.6,{gas:true})
   if(i===1)assert.equal(g.events.filter(e=>e.kind==='slice').length,6)
   if(i===5)assert.equal(g.events.filter(e=>e.kind==='slam').length,3)
   assert(!g.powers[3].active);assert(g.powers[3].left>9)
   assert(!g.cast(3))
 }
})
test('Player-only abilities can stack after the prevention window, no double cast',()=>{
 const g=start();assert(!g.cast(-1));assert(!g.cast(4))
 assert(g.cast(1));assert(g.stats.hits>=7)
 assert(!g.cast(2));g.advance(.15)
 assert(g.cast(2));g.advance(.15)
 assert(g.cast(0));g.advance(.15)
 assert(g.cast(3));g.advance(CUT_TIME)
 assert.deepEqual(g.stats.casts,[1,1,1,1]);assert(g.p.shield>0)
 assert(g.powers.every(k=>k.active>0));assert(!g.cast(0))
})
test('Energy pickup is single-use and shortens cooldowns',()=>{
 const g=solo()
 g.cast(0);g.advance(.1)
 assert(g.stats.cells>0&&g.powers[0].left<7.26)
 const count=g.used.size
 g.p.s=31;g.advance(.09)
 assert.equal(g.used.size,count)
})
test('Wall collision, jump landing, pad, drift, obstacle collision and shield',()=>{
 const g=solo();g.p.x=12.39
 g.advance(.28,{turn:1,gas:true})
 assert(Math.abs(g.p.x)<=g.road.at(g.p.s).w-1.42)
 const air=solo();air.jump();air.advance(.32);assert(air.p.h>2.18);air.advance(.64);assert.equal(air.p.h,0)
 const pad=solo();Object.assign(pad.p,{s:106,x:4});pad.advance(.17)
 assert.equal(pad.stats.boosts,1);assert(pad.p.v>=74)
 const drift=solo();drift.advance(.51,{turn:1,brake:true});drift.advance(.1)
 assert.equal(drift.stats.drifts,1);assert(drift.p.v>=64)
 for(const shield of [false,true]){
   const g=solo()
   Object.assign(g.p,{s:180,x:4.8})
   if(shield)g.cast(2)
   g.advance(.18)
   assert.equal(g.broken.size,1);assert.equal(g.p.v<48,!shield)
 }
})
test('All full gaps clear from an ordinary approach, partial gaps have recovery',()=>{
 for(const o of circuits[0].seams){
   const full=o.left===-20&&o.right===20
   const g=solo()
   if(full){
     Object.assign(g.p,{s:o.a-32,x:0,v:51})
     g.advance(1.48,{gas:true})
     assert(g.p.s>o.b,'launch missing at '+o.a)
     assert.equal(g.stats.falls,0)
   }else{
     const x=o.left===-20?-6:o.right===20?6:0
     Object.assign(g.p,{s:o.a-.24,x})
     g.advance(.34)
     assert(g.p.fall);assert.equal(g.stats.falls,1)
     g.advance(.5)
     assert(!g.p.fall);assert(g.p.restore)
     const shield=solo()
     Object.assign(shield.p,{s:o.a-.25,x})
     shield.cast(2);shield.advance(1.65,{gas:true})
     assert(!shield.stats.falls);assert(shield.p.s>o.b)
   }
 }
})
test('Final ranks, all checkpoint times, no infinite stalls, 6 × 4 full races',()=>{
 const report=[]
 for(let course=0;course<4;course++)for(let i=0;i<6;i++){
    const rand=rng(i*83+course+1)
    const g=start(i,course,{seed:502+i*2+course})
    let frames=0,next=0,turn=0,brake=false
    while(!g.ended&&++frames<2800){
      if(g.time>=next){
         next=g.time+rand()*.8+.19;turn=(rand()-.5)*1.51;brake=rand()<.053
         if(rand()<.094)g.jump()
      }
      if(g.time>1)for(const k of [3,0,2,1])if(g.cast(k))break
      g.advance(.073,{turn,brake,gas:true});g.events.length=0
      for(const c of g.cars)assert(Number.isFinite(c.s+c.v+c.h+c.x+c.roll))
    }
    assert(g.ended);assert(g.p.finish>0)
    assert.equal(g.splits.length,g.road.gates.length)
    assert(g.splits.every((r,i)=>!i||r.time>g.splits[i-1].time))
    assert.equal(g.splits.at(-1).time,g.p.finish)
    assert(g.p.rank>=1&&g.p.rank<=COUNT)
    assert(g.p.finish<=g.time);assert.equal(g.p.s,g.road.length)
    assert(g.stats.casts[3]>0)
    const copy=freeze(g);g.advance(5);g.rescue()
    assert(!g.jump()&&!g.cast(3));assert.equal(copy,freeze(g))
    report.push([g.p.finish,g.p.rank])
 }
 const times=report.slice(0,6).map(n=>n[0])
 console.log('  Grand Prix',timer(Math.min(...times)),'–',timer(Math.max(...times)),'ranks',report.slice(0,6).map(q=>q[1]).join(', '))
})
console.log('PASS',tests,'groups')
