// Fuzz lane position, tangents, active AI boost, charge duration, weather
// and approach speed while looking for a single illegal pass from behind.
import assert from 'node:assert/strict'
import {GrandPrix} from '../src/race.js'
import {Circuit} from '../src/track.js'
import {STEP,CUT_TIME,CARS} from '../src/data.js'
import {ACES} from '../src/rivals.js'
const tracks=ACES.map((_,i)=>new Circuit(i))
assert.equal(new Set(ACES.map(a=>a.name)).size,5)
assert.equal(new Set(ACES.map(a=>a.skill)).size,5)
const totals={cycles:0,frames:0,encounters:0,passes:0,contact:0}
for(const tr of tracks){
  for(const [n,bend] of tr.corners.entries()){
    const g=new GrandPrix({course:tr.id,circuit:tr,model:0,seed:513+n*7,weather:n%3+1})
    const start=Math.min(tr.length-45,bend.start-25)
    g.ticks=Math.round(start/90/STEP);g.time=g.ticks*STEP
    Object.assign(g.p,{s:start,x:-bend.dir*8.42,v:58})
    for(const c of g.cars.slice(1)){
        const x=c.id===5?bend.dir*10:(c.id%6-2.5)*3.93
        Object.assign(c,{s:start+(c.id===5?-.031:c.id%2?c.id*1.63:-c.id*1.45),x,pad:8,shield:8,v:124,pressure:12,invul:c.id%3?8:0})
    }
    g.duel.rush=5;g.cruise=96;g.rank()
    assert(g.cars.find(c=>c.id&&!c.wreck&&c.s>g.p.s))
    assert(g.command(3));g.advance(CUT_TIME)
    assert(g.cyclone&&g.p.v===CARS[0].power)
    assert(g.p.rank>1,'Already-ahead finishers must retain their position')
    for(let j=0;j<800&&g.cyclone&&!g.ended;j++){
       const behind=g.cars.filter(c=>c.id&&!c.finish&&c.s<=g.p.s)
       const before=g.p.s
       if(n%2&&j===80)g.command(0)
       g.step({gas:true,turn:(n%3-1)*bend.dir})
       if(!g.cyclone)break
       assert(g.p.v>=125&&g.p.v<=140,'Cyclone speed cap')
       if(!g.p.finish)assert((g.p.s-before)/STEP>124.99,'No slowdown through bends')
       for(const c of behind){
          totals.encounters++
          if(c.s>g.p.s||c.finish&&(!g.p.finish||c.finish<g.p.finish))totals.passes++
       }
       totals.frames++
    }
    assert(g.p.finish||g.link.ready)
    totals.contact+=g.events.filter(e=>e.kind==='gust').length
    totals.cycles++
  }
  const g=new GrandPrix({course:tr.id,circuit:tr,model:1,seed:119,weather:1})
  const c=g.rival,d=g.duel
  assert.equal(c.name,ACES[tr.id].name)
  assert.equal(g.cars.filter(c=>c.elite).length,1)
  Object.assign(g.p,{s:224,x:1,v:55});d.x=1;d.side=-1
  c.s=188;c.x=1
  if(tr.id===4){
     assert.equal(d.fire(),false)
     assert(!d.shot)
     c.s=251
  }
  if(tr.id===1)assert(d.inPath(1-6.98)&&!d.inPath(1-3.4))
  assert(d.fire());assert.equal(d.shot.sign,tr.id===4?-1:1)
  for(let i=0;i<180&&d.shot;i++)d.tick()
  assert.equal(g.p.hp,1)
  if(tr.id===2)assert(g.p.vy>=12)
  if(tr.id===3)assert(g.p.shock>.75)
  g.p.shield=3;g.p.invul=0
  assert(d.fire())
  for(let i=0;i<180&&d.shot;i++)d.tick()
  assert.equal(g.p.hp,1);assert.equal(g.stats.parries,1)
  assert(g.damage.wreck(c,0)&&g.damage.items.filter(q=>q.elite).length>6)
  console.log('✓',c.name,d.spec.skill)
}
assert.equal(totals.passes,0)
assert(totals.frames>50000)
console.log('✓',JSON.stringify(totals))
