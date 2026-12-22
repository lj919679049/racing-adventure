import {TEAM,ACES} from '../src/rivals.js'
// Headless rules tests. Run in addition to the original race/handling suite.
import assert from 'node:assert/strict'
import {GrandPrix} from '../src/race.js'
import {Circuit} from '../src/track.js'
import {CARS,COUNT,STEP,CAR_ORDER} from '../src/data.js'
import {RunTape,replaySegment,keepGhost,readGhost,trialScore,pointAt,checkpoint} from '../src/telemetry.js'
import {careerFrom,grant,scoreHeat,board,newCup,tune,install,CUP,pointsFor} from '../src/career.js'
import {LINKS} from '../src/follow-up.js'
const roads=Array.from({length:5},(_,i)=>new Circuit(i))
const heat=(model,course=0,seed=316,weather=0)=>new GrandPrix({seed,model,course,circuit:roads[course],weather})
const step=(g,n,input={gas:true})=>{for(let j=0;j<n&&!g.ended;j++)g.step(input)}
function open(model){
 const g=heat(model,4)
 g.advance(1.53,{gas:true})
 assert(g.cast(3))
 g.advance(g.cut.duration+g.spec.life+.121,{gas:true})
 assert.equal(g.stats.offers,1)
 assert(g.link.ready)
 assert(!g.cast(3))
 return g
}
const freeze=f=>JSON.stringify(f,(_,v)=>v instanceof Set?[...v]:v)
function run(g){
 g.recorder=new RunTape(g)
 for(let j=0;j<3600&&!g.ended;j++){
    if(g.link.ready&&!g.link.guided&&g.link.age>.26)g.command(3)
    if(!g.powers[3].left)g.command(3)
    else if(!g.powers[0].left)g.command(0)
    else if(!g.powers[2].left)g.command(2)
    g.advance(.079,{gas:true})
    if(!(j%23))g.events=[]
 }
 assert(g.ended&&g.p.finish>70&&g.p.finish<290)
 return g
}
for(const id of CAR_ORDER){
 const g=open(id),t=g.time
 const before=g.stats.casts[3]
 assert(g.command(3))
 assert(!g.command(3))
 step(g,960)
 assert.equal(g.stats.chases,1,LINKS[id].name)
 assert.equal(g.stats.casts[3],before)
 assert(!g.command(3))
 assert(g.powers[3].left>0)
 assert(!g.link.running)
 assert(Math.abs(g.time-t-8)<1e-8)
 const r=open(id)
 r.rescue()
 assert(!r.link.live)
 assert(!r.command(3))
 console.log('✓',g.spec.name,LINKS[id].name)
}
{
 const g=open(6)
 g.link.cancel();g.link.open()
 g.cars.slice(1).forEach(c=>{c.s=g.p.s-85;c.invul=.5})
 const c=g.cars[2]
 Object.assign(c,{s:g.p.s+9,x:g.p.x,h:0,vy:0,v:62,invul:0,finish:0,wreck:0,fall:false,knock:0,loft:0,tumble:0})
 g.command(3)
 assert.equal(g.link.targetId,2)
 step(g,41)
 assert(c.wreck>0)
 assert(g.damage.items.some(q=>q.owner===2&&q.kind==='wing'))
 assert(g.stats.chaseWrecks>0)
 assert(g.swords.reach>.94&&g.swords.spin===0)
 step(g,200)
 assert(!g.link.live)
 console.log('✓ Retraction, a second articulated thrust, and physical break-up')
}
{
 const g=open(0)
 let j=0
 while(g.link.ready&&j++<548){
    const gate=g.link.gates[g.link.step]
    g.step({gas:true,turn:Math.max(-1,Math.min(1,(gate.x-g.p.x)*.25-g.p.vx*.035))})
 }
 assert(g.link.running&&g.p.vy>13&&!g.link.guided)
 assert.equal(g.stats.gates,2)
 const miss=open(0)
 const ring=miss.link.gates[0]
 miss.p.x=ring.x>0?-8:8
 miss.p.s=ring.s+.1
 step(miss,3)
 assert(!miss.link.live&&!miss.stats.chases)
 const late=open(6)
 step(late,Math.ceil((late.link.left+.1)/STEP))
 assert(!late.command(3)&&!late.link.live&&!late.stats.chases)
 const web=open(4)
 assert(!web.command(1))
 assert(web.command(3))
 assert(web.stats.chases===1&&!web.powers[1].left)
 const wolf=open(7)
 for(let j=0;j<630&&wolf.link.waiting;j++){
   const l=wolf.link,tgt=l.team.left
   wolf.step({gas:true,turn:l.charge>=1?1:Math.max(-1,Math.min(1,(tgt.x-wolf.p.x)*.27-wolf.p.vx*.038))})
 }
 assert(wolf.link.running&&wolf.link.perfect)
 console.log('✓ Two real jumps, drafting, cutting out, closing the web, a missed gate and timed expiry')
}
const saved=new Map(),store={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}
for(const id of CAR_ORDER){
 const g=run(heat(id,id%5,3021+id,id%4))
 const plan=g.recorder.finish(g)
 assert(plan.start.ticks+2400<=g.ticks)
 assert(plan.mark!==id)
 assert(plan.incident>=0&&plan.incident<=20)
 assert(plan.start.cars[0].s+20*111/.84<g.road.length)
 assert(pointAt(plan.tape,plan.from))
 assert.equal(plan,g.recorder.finish(g))
 const a=replaySegment(plan,plan.mark,g.road),b=replaySegment(plan,plan.mark,g.road)
 const old=freeze(plan.start)
 assert.equal(a.seed,g.seed);assert.equal(a.time,plan.from);assert.deepEqual(a.climate.order,g.climate.order)
 assert.deepEqual(a.cars.slice(1),plan.start.cars.slice(1))
 assert.deepEqual([...a.broken],plan.start.broken)
 assert.equal(a.p.type,plan.mark)
 assert(a.powers.every(k=>!k.left))
 assert.equal(a.cars.length,COUNT)
 assert.equal(a.p,a.cars[0]);assert.equal(a.rival,a.duel.car)
 assert.equal(a.random.read(),plan.start.master)
 assert.equal(a.damage.rand.read(),plan.start.physics)
 for(const game of [a,b]){
    assert(game.cast(3))
    const before=freeze(checkpoint(game))
    game.advance(.299)
    assert.equal(before,freeze(checkpoint(game)))
    game.advance(25,{gas:true})
    assert(game.ended&&trialScore(game).elapsed===20)
    assert.equal(game.ticks-plan.start.ticks,2400)
    assert(!keepGhost(game,store))
 }
 assert.equal(freeze(checkpoint(a)),freeze(checkpoint(b)))
 assert.equal(freeze(plan.start),old)
 const prev=readGhost(g.road.id,store)
 assert.equal(keepGhost(g,store),!prev||prev.time>g.p.finish)
 assert(!keepGhost(g,store))
 assert(readGhost(g.road.id,store))
 assert.equal(g.recorder.recent.length,0)
}
console.log('✓ Eight 8 km recordings, independent exact checkpoint restores, replay scoring and storage')
{
 const tour=careerFrom(),kit=tour.garage[6],m=tune(6,kit)
 assert.deepEqual(m,CARS[6])
 assert(!install(kit,0,2))
 assert(install(kit,1,1))
 const t=tune(6,kit)
 assert(t.speed<m.speed&&t.grip>m.grip)
 const g=heat(6)
 assert(!grant(tour,g))
 Object.assign(g.stats,{chases:1,wrecks:14})
 g.ended=true;g.p.finish=108;g.p.rank=1;g.rival.rank=3
 const a=grant(tour,g)
 assert.equal(a.prizes.length,3);assert.equal(kit.badges,7)
 assert.equal(kit.races,1);grant(tour,g);assert.equal(kit.races,1)
 assert(install(kit,0,2)&&install(kit,2,2))
 kit.paint=1
 assert.notDeepEqual(tune(6,kit).colors,CARS[6].colors)
 assert.equal(careerFrom(tour).garage[6].paint,1)
 assert.equal(careerFrom({garage:[{loadout:[7,1,2],paint:1}]}).garage[0].paint,0)
 console.log('✓ Trade-offs, per-car progression, three rewards, persistence and duplicate protection')
}
{
 let tour=careerFrom()
 const series=newCup(tour,7,10489)
 assert.equal(newCup(tour,1),series)
 let total=0,names
 for(let n=0;n<3;n++){
   const event=CUP[n]
   const g=run(heat(series.model,event.course,series.seed,event.weather))
   const roster=g.cars.map(q=>q.elite?TEAM:q.name)
   assert.equal(g.rival.name,ACES[event.course].name)
   if(names)assert.deepEqual(names,roster)
   names=roster
   g.heat=n+1
   const score=scoreHeat(tour,g)
   total+=pointsFor(g.p.rank)
   assert.equal(score.me.points,total)
   assert.equal(score.final,n===2)
   assert.equal(scoreHeat(tour,g),null)
   tour=careerFrom(JSON.parse(JSON.stringify(tour)))
   assert.equal(tour.cup.rounds.length,n+1)
   assert.equal(new Set(board(tour.cup).map(r=>r.id)).size,24)
 }
 assert.equal(tour.seasons,1)
 assert.equal(board(tour.cup).reduce((sum,r)=>sum+r.points,0),303)
 assert.equal(newCup(tour,1).model,1)
 console.log('✓ Three rounds, 24 persistent drivers, 303 total points, resume and next season')
}
