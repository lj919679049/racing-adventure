import {ACES} from '../src/rivals.js'
import assert from 'node:assert/strict'
import {advanceScene,SPAN,HOLD,RATE} from '../src/impact.js'
import {HP,REBUILD,LOCK,pursuit} from '../src/duel.js'
import {Conditions} from '../src/conditions.js'
import {blades,wingmen} from '../src/maneuvers.js'
import {CAR_ORDER,ROUTE_ORDER,carNumber} from '../src/data.js'
import {contact} from '../src/mounts.js'
import {titleFor} from '../src/knockout.js'
import {SkillGuide} from '../src/skill-guide.js'
import {savedLevels} from '../src/mix-panel.js'
import {GrandPrix} from '../src/race.js'
import {Circuit} from '../src/track.js'
import {axles,radius,track,PANEL_X,GROUND_Y,ROLL_Y} from '../src/mounts.js'
import {CARS,SKILLS,ROUTES,LENGTH,STEP,CUT_TIME,SECTOR,COUNT,rng,timer} from '../src/data.js'
let tests=0
function test(name,fn){fn();console.log('✓',name);tests++}
const circuits=ROUTES.map((_,i)=>new Circuit(i))
const start=(model=0,course=0,options={})=>new GrandPrix({model,course,circuit:circuits[course],...options})
const freeze=g=>JSON.stringify([g.cars,g.ticks,g.time,g.powers,g.stats,g.weather,g.duel.lock,g.duel.shot,g.duel.next,g.duel.rush,g.damage.items,[...g.damage.fuses],[...g.used],[...g.broken],g.splits])
const solo=(model=0)=>{
  const g=start(model);for(const c of g.cars.slice(1))c.s=-55
  Object.assign(g.p,{s:31,x:0,v:58});return g
}
test('Incoming velocities, side of impact, and actual fragment bounce survive until audio dispatch',()=>{
   const g=solo(),p=g.p,c=g.cars[1]
   Object.assign(c,{s:p.s+3.6,x:p.x+.3,v:27,vx:0})
   g.contacts()
   const hit=g.events.find(e=>e.kind==='bump'&&!e.id)
   assert.equal(hit.side,1);assert.equal(hit.force,31)
   const speed=p.v
   g.impact(p,{x:p.x-1,id:411,type:'piston'},false)
   const crash=g.events.find(e=>e.kind==='crash'&&!e.id)
   assert.equal(crash.force,speed);assert.equal(crash.side,-1);assert(p.v<speed)
   const q=g.damage.piece(p,'wheel',0,1,.5,1,.25,1)
   Object.assign(q,{h:.26,age:.15,vy:-12})
   g.damage.advance()
   const bounce=g.events.find(e=>e.kind==='debris')
   assert.equal(bounce.part,'wheel');assert.equal(bounce.contact,0);assert(bounce.force>12)
   assert(q.vy>0);assert.equal(q.contacts,1)
   g.damage.advance();assert.equal(g.events.filter(e=>e.kind==='debris').length,1)
})
test('Keyboard hints respect touch, learned keys, cooldowns and urgent warnings',()=>{
   const h=new SkillGuide(),s={learned:0,hints:true},g=start()
   const render=(time,state='run',desktop=true,busy=false)=>{
      g.time=time
      return h.update(g,state,desktop,s,busy)
   }
   render(0,'grid',false);assert.equal(h.focus,-1)
   render(0,'grid');assert.equal(h.focus,3)
   h.queue(0);h.queue(2);render(0,'grid');assert.equal(h.focus,2)
   h.queue(2);assert.equal(h.queued,-1)
   render(.4);assert.equal(h.focus,-1)
   assert.equal(render(1),'ready');assert.equal(h.focus,3)
   render(1.2,'run',true,true);assert.equal(h.focus,-1)
   s.learned=8;h.reset();render(0,'grid');assert.equal(h.focus,-1)
   g.powers[3].left=2;g.stats.casts[3]=1
   render(2);g.powers[3].left=0
   render(4,'run',true,true);assert.equal(h.focus,-1)
   assert.equal(render(4.34),'ready');assert.equal(h.focus,3)
   assert.equal(render(4.37),undefined)
   s.hints=false;render(4.8);assert.equal(h.focus,-1)
   render(4.9,'finish');assert.equal(h.focus,-1)
})
test('Older saves keep an audible mix, including explicit zeros and safely clamped levels',()=>{
   assert.deepEqual(savedLevels(null),{musicVolume:100,fxVolume:85,motorVolume:68})
   assert.equal(savedLevels({musicVolume:22}).musicVolume,100)
   assert.equal(savedLevels({musicVolume:22,mixVersion:2}).musicVolume,22)
   assert.deepEqual(savedLevels({musicVolume:0,fxVolume:101,motorVolume:-5}),{musicVolume:0,fxVolume:100,motorVolume:0})
   assert.deepEqual(savedLevels({musicVolume:33.23,motorVolume:'loud'}),{musicVolume:33,fxVolume:85,motorVolume:68})
})
test('Eight unique car/skill pairs, 24 racers, 5 courses',()=>{
 assert.equal(new Set(CARS.map(c=>c.skill)).size,8)
 assert.equal(new Set(CARS.map(c=>c.name)).size,8)
 assert.equal(ROUTES.length,5);assert.equal(SKILLS.length,2)
 for(const tr of circuits){
    assert.equal(tr.length,tr.map.length*LENGTH)
    assert.equal(tr.length,8000)
    assert.equal(tr.gates.length,16)
    assert.equal(tr.cover.length,4)
    assert.equal(tr.seams.length,15)
    assert.equal(tr.gates.filter(x=>x.finish).length,1)
    assert.equal(new Set(tr.gates.map((_,i)=>tr.title(i))).size,16)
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
 assert.equal(circuits[4].dusk(0),0)
 assert.equal(circuits[4].dusk(7999),1)
 assert(circuits[4].dusk(5142)>.24&&circuits[4].dusk(5142)<.99)
})
test('Shelf order is independent of permanent car and course IDs',()=>{
 assert.deepEqual(CAR_ORDER.map(i=>CARS[i].name),['旋风冲锋','神剑号','铁狼号','飓风音速','新三角箭','疾速眼镜蛇','蜘蛛王','巨无霸'])
 assert.deepEqual(ROUTE_ORDER.map(i=>ROUTES[i].title),['全境大奖赛','日落港城','蔚蓝海湾','赤岩峡谷','霓虹夜城'])
 assert.equal(carNumber(6),'02');assert.equal(carNumber(7),'03')
 assert.deepEqual(ROUTE_ORDER.slice().sort(),[0,1,2,3,4])
})
test('All 105 marked corners use the physical heading, avoiding jump landings',()=>{
 for(const tr of circuits){
   assert.equal(tr.corners.length,21)
   assert(tr.corners.some(c=>c.link))
   assert(tr.corners.some(c=>c.degrees>=119))
   const apex=tr.path.filter(f=>Math.abs(f.bend)>.01).length
   assert(apex>840&&apex<1200)
   for(const c of tr.corners){
      const angle=(tr.frame(c.end).angle-tr.frame(c.start).angle)*180/Math.PI
      assert(Math.abs(angle-c.degrees*c.dir)<.61)
      assert.equal(tr.turnAt(c.start-20),c)
      assert(!tr.seams.some(h=>h.a<c.end+16&&h.b>c.start-16))
      for(let s=c.start;s<c.end;s+=4){
         const f=tr.frame(s)
         assert(Math.abs(f.bend)<.025)
         assert(Math.cos(f.angle)>.28)
      }
   }
 }
})
test('No input runs wide. Steering and slip hold a tighter line in a real bend',()=>{
 const tr=new Circuit(4),bend=tr.corners[0]
 tr.near=()=>[]
 const trial=(turn,weather=1)=>{
   const g=new GrandPrix({model:6,circuit:tr,weather})
   const p=g.p
   g.cars=[p];g.rival.finish=1
   Object.assign(p,{s:bend.start-12,v:g.spec.speed,x:0})
   let yaw=0
   while(p.s<bend.end+30&&g.time<5){
     const steer=turn&&p.s>bend.start+11&&p.s<bend.end-22
     g.advance(STEP,{turn:steer?turn:0,drift:!!steer,gas:true})
     yaw=Math.max(yaw,Math.abs(p.yaw))
   }
   return {p,stats:g.stats,t:g.time,yaw,events:g.events}
 }
 const inertia=trial(0)
 assert(inertia.p.x>9);assert(inertia.stats.rails)
 for(const w of [1,2,3]){
    const line=trial(-1,w)
    assert.equal(line.stats.rails,0);assert(line.p.x<5)
    assert.equal(line.stats.drifts,1);assert.equal(line.stats.goldDrifts,1)
    assert(line.yaw>.95&&line.yaw<1.3)
    assert.deepEqual(line.events.filter(e=>e.kind==='charge').map(e=>e.tier),[1,2,3])
    assert(line.t<inertia.t&&line.p.v>85)
 }
 const outside=trial(1)
 assert.equal(outside.stats.goldDrifts,0);assert(outside.stats.rails>0)
})
test('Linked powerslides charge and release independently at 30, 60 and 120 Hz',()=>{
 const play=hz=>{
    const g=start(6,4,{weather:1,seed:4})
    g.advance(3.6,{gas:true})
    for(const [frames,turn] of [[83,0],[95,-1],[84,0],[122,1],[45,0]]){
       let left=frames/60
       while(left>1e-8){
          const dt=Math.min(left,1/hz)
          g.advance(dt,{turn,drift:!!turn,gas:true})
          left-=dt
       }
    }
    assert.equal(g.stats.rails,0)
    assert.equal(g.stats.goldDrifts,2)
    assert.deepEqual(g.events.filter(e=>e.kind==='drift').map(e=>e.tier),[3,3])
    assert(g.p.turbo>0)
    return freeze(g)
 }
 assert.equal(play(30),play(60));assert.equal(play(120),play(60))
 const g=solo(),p=g.p
 g.advance(.54,{turn:1,drift:true})
 assert(p.skid&&p.drift>=.28&&p.drift<.6)
 const a=contact(p,1),b=contact(p,-1)
 assert(Math.abs(Math.hypot(a.s-b.s,a.x-b.x)-2*track[p.type])<.00001)
 assert(Math.abs(a.s-b.s)>.9)
 g.rescue()
 assert(!p.drift&&!p.skid&&!p.sliding&&!p.turbo)
 g.advance(.1);assert.equal(g.stats.drifts,0)
})
test('Confirmed car kills, timed multikills and core deaths have separate counters',()=>{
 const g=solo()
 g.damage.break(g.road.objects.find(o=>o.type==='block'))
 assert.equal(g.stats.broken,1);assert.equal(g.stats.wrecks,0)
 const names=[]
 for(const c of g.cars.slice(1,7)){
    assert(g.damage.wreck(c,0));assert(!g.damage.wreck(c,0))
    const e=g.events.filter(e=>e.kind==='wreck').at(-1)
    names.push(titleFor(e)[0]);assert.equal(e.total,names.length)
 }
 assert.deepEqual(names,['首杀','双杀','三杀','四杀','五杀','6 连杀'])
 assert.equal(g.stats.bestStreak,6);assert.equal(g.stats.bestMulti,6)
 g.time+=4.01
 assert(g.damage.wreck(g.cars[9],6))
 assert.equal(g.multi,1);assert.equal(g.streak,7)
 assert.equal(g.stats.wrecks,7);assert.equal(g.stats.deaths,0)
 assert(g.duel.harm(3,'rival'));assert(!g.duel.harm(3,'rival'))
 assert.equal(g.stats.deaths,1);assert.equal(g.stats.revives,0)
 assert.equal(g.multi,0);assert.equal(g.streak,0);assert.equal(g.stats.bestStreak,7)
 for(let n=0;n<Math.ceil(REBUILD/STEP);n++)g.duel.assemble()
 assert.equal(g.stats.deaths,1);assert.equal(g.stats.revives,1)
 g.rescue();assert.equal(g.stats.deaths,1)
 assert(g.damage.wreck(g.cars[10],7));assert.equal(g.multi,1)
 const fresh=solo()
 assert.equal(fresh.stats.deaths+fresh.stats.wrecks+fresh.stats.bestStreak,0)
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
 for(let i=0;i<CARS.length;i++)for(const reduced of [true,false]){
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
 for(let i=0;i<CARS.length;i++){
   const g=solo(i),b=g.cars[1]
   b.s=44;b.x=0;b.v=44
   g.cast(3);g.advance(CUT_TIME)
   g.advance(i===5?.61:i===3?.21:i===6?.19:.12)
   assert(g.stats.special>=1)
   if(i===0)assert(b.vy>6&&g.p.h>.9)
   if(i===1)assert(b.wreck>1)
   if(i===2){assert(b.ember>0);g.advance(.51);assert(Math.abs(g.p.roll)>.74&&Math.abs(g.p.x)>8)}
   if(i===3)assert(b.shock>0&&Math.abs(g.p.x)>1)
   if(i===4)assert(b.web>1)
   if(i===5)assert(b.wreck&&g.damage.items.some(q=>q.owner===b.id&&q.vy>12))
   if(i===6)assert(b.wreck>1&&g.stats.wrecks>=1)
   if(i===7)assert(b.wreck>1&&g.formation.gain>0)
   assert(!g.p.web&&!g.p.ember&&!g.p.shock)
   g.advance(5.6,{gas:true})
   if(i===1)assert.equal(g.events.filter(e=>e.kind==='slice').length,6)
   if(i===5)assert.equal(g.events.filter(e=>e.kind==='slam').length,3)
   assert(!g.powers[3].active)
   const expected=g.spec.cd-g.time-.17*g.stats.cells-2*g.stats.drones-.72*g.stats.supplies
   assert(expected>0&&Math.abs(g.powers[3].left-expected)<1e-6)
   assert(!g.cast(3))
 }
})
test('Player abilities can stack after the prevention window, no double cast',()=>{
 const g=start();assert(!g.cast(-1));assert(!g.cast(4))
 assert(!g.cast(1));assert.equal(g.stats.hits,0)
 assert(g.cast(2));assert(!g.cast(0));g.advance(.15)
 assert(g.cast(0));g.advance(.15)
 assert(g.cast(3));g.advance(CUT_TIME)
 assert.deepEqual(g.stats.casts,[1,0,1,1]);assert(g.p.shield>0)
 assert(g.powers.every(k=>!k.duration||k.active>0));assert(!g.cast(0))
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
test('Every Grand Prix includes dry, rain and snow. Tunnel, wet tyre response and manual choices',()=>{
 const combinations=new Set()
 for(let seed=0;seed<250;seed++){
   const a=new Conditions(circuits[0],seed),b=new Conditions(circuits[0],seed)
   assert.deepEqual(a.order,b.order);assert.equal(new Set(a.order).size,3)
   combinations.add(a.order.join(''))
   const weather={}
   for(let s=0;s<circuits[0].length;s+=31){
      a.sample(s,weather)
      assert(weather.grip>.7&&weather.grip<=1&&weather.rain+weather.snow<=1.00001)
   }
 }
 assert.equal(combinations.size,12)
 const grip=[]
 for(let i=1;i<=3;i++){
    const g=start(1,0,{weather:i})
    assert(g.climate.order.every(x=>x===i-1))
    assert(g.climate.sample(1650,{}).roof===1)
    assert.equal(g.climate.sample(1650,{}).type,i-1)
    g.advance(.148,{gas:true,turn:1});grip.push(g.p.vx)
 }
 assert(grip[0]>grip[1]&&grip[1]>grip[2])
})
test('Five-blade attack separates wheels, wing, hull and frame. Fragments bounce and cannot hit the player',()=>{
 const g=solo(6),c=g.cars[1]
 Object.assign(c,{x:0,s:37.3,v:42})
 assert(g.cast(3));g.advance(CUT_TIME+.042)
 assert.equal(c.wreck,0)
 g.advance(.061)
 assert(c.wreck>1.93);assert.equal(g.stats.wrecks,1)
 const debris=g.damage.items
 assert.equal(debris.filter(q=>q.kind==='wheel').length,4)
 for(const part of ['frame','wing','hull'])assert(debris.some(d=>d.kind===part))
 assert(!g.damage.wreck(c,6));assert(!g.damage.wreck(g.p,6))
 const where=c.s,speed=c.coast
 g.advance(.77,{gas:true})
 assert(c.s>where&&c.s<=where+speed*(.77+STEP))
 assert(c.wreck&&c.coast<speed&&c.v===0&&!c.finish)
 assert(debris.some(q=>q.vs>0&&q.age>.43))
 assert(debris.some(q=>q.contacts>0));assert.equal(g.p.wreck,0)
 assert.equal(g.stats.wrecks,1);g.advance(1.82,{gas:true})
 assert(!c.wreck&&c.invul>0&&c.v>0)
 g.advance(3,{gas:true})
 assert(g.damage.items.every(q=>q.owner!==c.id))
 assert.equal(blades(.033,5).spread,0)
 assert.equal(blades(.7,3).spread,1)
 assert.equal(blades(5.15,0).reach,0)
})
test('Each model loses its own painted fenders and wing and the two panels scatter independently',()=>{
 const g=solo()
 for(const [i,c] of [...g.cars.slice(6,14),g.rival].entries()){
    c.type=c.elite?4:i;c.s=g.p.s+1;c.x=1;c.v=62
    assert(g.damage.wreck(c,6))
    const parts=g.damage.items.filter(q=>q.owner===c.id)
    const panels=parts.filter(q=>q.kind==='panel')
    const [left,right]=panels
    assert.equal(panels.length,2)
    assert(left.x<right.x&&left.vx<right.vx&&left.dz<0&&right.dz>0)
    for(const part of ['hull','wing','panel']){
       const p=parts.find(d=>d.kind===part)
       assert.equal(p.model,c.type)
       assert.equal(p.elite,!!c.elite)
    }
 }
 for(let i=0;i<120;i++)g.damage.advance()
 const pieces=g.damage.items.filter(q=>q.kind==='panel')
 assert.equal(pieces.length,18)
 assert(pieces.every(q=>q.contacts&&Number.isFinite(q.vy)&&q.age>.98))
})
test('A rolling car breaks apart at its current orientation and axle spacing',()=>{
 for(const i of CARS.keys()){
    const g=solo(),c=g.cars[1]
    Object.assign(c,{type:i,x:3,s:40,h:3,pitch:0,roll:Math.PI/2,yaw:.2,spin:Math.PI/2-.2,loft:.61,turnover:1})
    assert(g.damage.wreck(c,0))
    const parts=g.damage.items
    const panels=parts.filter(q=>q.kind==='panel')
    assert(Math.abs(panels[1].h-panels[0].h-2*PANEL_X)<1e-9)
    const wheels=parts.filter(q=>q.kind==='wheel')
    for(const [n,q] of wheels.entries()){
       assert(Math.abs(q.x-(3+axles[i][n%2]))<1e-9)
       assert(Math.abs(q.h-(3+GROUND_Y+(n>1?1:-1)*track[i]))<1e-9)
       assert(Math.abs(q.s-(40+ROLL_Y-radius[i]))<1e-9)
       assert.equal(q.az,Math.PI/2);assert.equal(q.ay,Math.PI/2)
       assert(q.dy>0)
    }
 }
})
test('Three-car wind formation converges, stays inside the road and releases real pressure waves',()=>{
 const g=solo(7)
 g.cast(3);g.advance(CUT_TIME+.226)
 const head=wingmen(g,.48,4),united=wingmen(g,2.61,2.4)
 assert(head.span>united.span)
 for(let i=0;i<51;i++){
   g.advance(.1,{turn:i<25?1:-1,gas:true})
   const f=g.formation
   assert(f.left.x<f.right.x)
   for(const q of [f.left,f.right])assert(Math.abs(q.x)<g.road.at(q.s).w-1.41)
 }
 assert(g.stats.broken>0)
 g.advance(.31,{gas:true})
 assert.equal(g.events.filter(e=>e.kind==='merge').length,3)
})
test('Moving barriers, blades, boxes and slams lose both collider and visible bodies, never ramps or cells',()=>{
 for(const type of ['block','blade','slider','piston']){
   const g=solo(6)
   const o=g.road.objects.find(o=>o.type===type)
   const pos=g.road.moving(o,g.time)
   g.crush(o.s,8,pos.x,6)
   if(pos.h<=4.43)assert(g.broken.has(o.id))
   if(type==='piston')g.crush(o.s,8,pos.x,3)
   assert(g.broken.has(o.id))
   const n=g.stats.broken
   g.crush(o.s,8,pos.x,6)
   assert.equal(n,g.stats.broken)
   assert(g.damage.items.length>0)
   assert([...g.broken].every(i=>['block','slider','blade','piston'].includes(g.road.objects[i].type)))
   const old=freeze(g);g.cast(3);g.advance(.52);assert.equal(freeze(g),old)
 }
})
test('Debris can knock another rival off line and a full reset clears damage',()=>{
 const g=start(6)
 g.advance(1.27,{gas:true});g.cast(3);g.advance(CUT_TIME+1.46,{gas:true})
 assert(g.stats.wrecks>0);assert(g.stats.ricochets>0)
 assert(g.damage.items.length<=360)
 assert(!g.p.wreck)
 const restart=start(6,0)
 assert.equal(restart.stats.wrecks,0);assert.equal(restart.damage.items.length,0)
 assert.equal(restart.broken.size,0)
})
test('Repair cannot claim a gate, bridge or finish, even within one tick of the line',()=>{
 for(const road of circuits){
    const edge=road.seams[0]
    for(const [s,barrier] of [[-18,0],[SECTOR-.01,SECTOR],[SECTOR-36,SECTOR],
                      [edge.a-22,edge.a],[road.length-41,road.length],[road.length-.03,road.length]]){
       const g=new GrandPrix({circuit:road})
       for(const c of [g.cars[1],g.rival]){
          Object.assign(c,{s,v:111,x:0})
          assert(g.damage.wreck(c,6))
          let ticks=0
          while(c.wreck&&ticks++<260){
             const prev=c.s
             g.damage.repair(c)
             assert(c.s<barrier&&!c.finish)
             if(c.wreck)assert(c.s>=prev&&c.s<=prev+111*STEP)
          }
          assert(!c.wreck&&c.coast===0&&c.invul>0)
       }
    }
 }
})
test('Chasers gain more speed in line, lose the tow when ahead and fade before the finish',()=>{
 const g=start()
 const rival=g.rival,car=g.cars[1],wide=g.cars[2]
 g.p.s=1650;g.p.x=0;g.ticks=18/STEP;g.step({})
 assert.equal(g.tow,1)
 for(const c of [car,wide,rival])Object.assign(c,{s:g.p.s-25,x:0,v:92,pad:0,talent:1})
 wide.x=10
 for(let frame=0;frame<240;frame++)for(const c of [car,wide,rival])pursuit(g,c)
 assert(rival.pressure>car.pressure&&car.pressure>wide.pressure)
 const old=car.pressure
 car.s=g.p.s+21
 for(let i=0;i<180;i++)pursuit(g,car)
 assert(car.pressure<old*.02)
 g.p.s=g.road.length-300;g.ticks=82/STEP;g.step({})
 assert.equal(g.tow,0)
})
test('One stronger rival can lock, shoot in either direction, be disabled and return',()=>{
 for(let id=0;id<8;id++){
    const g=start(id,id%5)
    assert.equal(g.cars.filter(c=>c.elite).length,1)
    assert(g.rival.id!==0&&g.duel.car===g.rival)
    assert.equal(g.p.hp,HP);assert.equal(g.p.rebuild,0)
    assert(g.cars.filter(c=>!c.elite).every(c=>!c.duel))
    for(const c of g.cars.slice(1))c.s=g.p.s-38
    assert(pursuit(g,g.rival)>Math.max(...g.cars.filter(c=>!!c.id&&!c.elite).map(c=>pursuit(g,c))))
    assert(g.damage.wreck(g.rival,3))
    assert.equal(g.stats.aceKills,1)
    g.advance(1.81)
    assert(!g.rival.wreck&&g.rival.invul&&g.rival.v>48)
    assert.equal(g.rival.name,ACES[id%5].name)
 }
 for(const sign of [-1,1]){
    const g=solo();g.rival.s=g.p.s-sign*25;g.rival.x=6;g.rival.v=55
    g.duel.x=g.p.x;g.duel.fire()
    assert.equal(g.duel.shot.sign,sign)
    g.advance(.334,{gas:true})
    assert.equal(g.stats.rivalHits,1);assert(!g.duel.shot)
    assert.equal(g.p.hp,1)
 }
})
test('Telegraph locks its lane. Steering, jump and Q shield each defend the core',()=>{
 for(const action of ['straight','turn','jump','shield']){
    const g=start(),d=g.duel
    for(const c of g.cars.slice(1))c.s=-80
    Object.assign(g.p,{x:0,s:0,v:55})
    Object.assign(g.rival,{x:5,s:19,v:58})
    d.next=0
    g.advance(STEP,{gas:true})
    assert.equal(d.lock,LOCK)
    g.advance(.55-STEP,{gas:true})
    assert(d.lock<.93&&d.lock>.8)
    if(action==='shield')assert(g.cast(2))
    if(action==='jump'){g.advance(.61,{gas:true});assert(g.jump())}
    const fixed=d.x
    g.advance(action==='jump'?.74:1.35,{gas:true,turn:action==='turn'?1:0})
    assert.equal(d.x,fixed)
    assert.equal(g.stats.duel,1)
    assert.equal(g.p.hp,action==='straight'?1:3)
    if(action==='shield')assert.equal(g.stats.parries,1)
    if(['turn','jump'].includes(action))assert.equal(g.stats.dodges,1)
    if(action==='straight')assert.equal(g.stats.rivalHits,1)
 }
})
test('A fading guard or hit grace cannot mask a pending rival attack',()=>{
 const g=solo()
 const p=g.p,d=g.duel
 assert.equal(d.guarded,false)
 d.lock=LOCK;p.hurt=1.12;p.shield=.31
 assert.equal(d.guarded,false)
 assert(g.cast(2));assert.equal(d.guarded,true)
 p.shield=.36;d.lock=0;d.fire()
 assert.equal(d.guarded,false)
 d.shot.age=1.05
 assert.equal(d.guarded,true)
})
test('The player core stays mobile, rebuilds once, and regains control, protection and speed',()=>{
 const g=solo(6),p=g.p,d=g.duel
 assert(d.harm(2,'rival'));assert.equal(p.hp,1)
 assert(!d.harm(2,'rival'))
 g.advance(1.16);assert(d.harm(1,'barrier'))
 assert(p.rebuild&&p.hp===0&&!p.wreck)
 const before=p.s
 assert(!g.cast(0)&&!g.cast(3)&&!g.jump())
 g.rescue();assert.equal(p.s,before)
 g.advance(REBUILD/2,{turn:1})
 assert(p.rebuild>0&&p.s>before+15)
 assert(!g.damage.wreck(p,6));assert(!d.harm(2,'rival'))
 g.advance(REBUILD/2-STEP)
 assert(p.rebuild>0);assert.equal(g.events.filter(e=>e.kind==='revive').length,0)
 g.advance(STEP)
 assert.equal(p.rebuild,0);assert.equal(p.hp,HP)
 assert(p.v>92&&p.returning&&p.shield>2.7&&p.invul>2.7)
 assert.equal(g.stats.revives,1)
 assert.equal(g.events.filter(e=>e.kind==='revive').length,1)
 assert(g.cast(0)&&!d.harm(2,'rival'))
 const end=solo()
 Object.assign(end.p,{s:end.road.length-5,v:63})
 assert(end.duel.harm(3,'test'));end.advance(.35)
 assert(end.ended&&end.p.hp===HP)
})
test('Glass thrust, tyre ricochets, repairs, barrel chain fuses and one-time rewards',()=>{
 for(const tr of circuits){
    const props=tr.objects.filter(o=>o.light)
    assert(props.length>=130);assert.equal(new Set(props.map(o=>o.type)).size,5)
    assert(props.every(o=>!tr.hole(o.s,o.x)&&Math.abs(o.x)+o.width*.5<=tr.at(o.s).w+.01))
 }
 for(const type of ['glass','tyres','cache','drums']){
    const g=solo(),p=g.p,o=g.road.objects.find(o=>o.type===type)
    Object.assign(p,{x:o.x,s:o.s-1.58,v:54,hp:2})
    if(type==='cache')g.powers[3].left=12
    g.interact(p,false,false)
    assert(g.broken.has(o.id))
    assert(g.stats.props>0&&g.stats.props===g.stats.broken)
    const hits=g.stats.props
    g.damage.break(o);assert.equal(g.stats.props,hits)
    assert(g.damage.items.length>0)
    if(type==='glass')assert(p.pad>.5&&p.v>55&&g.damage.items.some(q=>q.kind==='glass'))
    if(type==='cache'){assert.equal(p.hp,3);assert(g.powers[3].left<=11.28)}
    if(type==='tyres')assert(g.damage.items.filter(q=>q.kind==='tyre'&&q.force).length>=3)
    if(type==='drums'){
       assert(g.damage.fuses.size>0)
       const copy=freeze(g)
       assert(g.cast(3));g.advance(.821);assert.equal(freeze(g),copy)
       g.advance(.711)
       assert.equal(g.damage.fuses.size,0)
       assert.equal(g.stats.barrels,3)
       assert(g.stats.bestChain>=3)
    }
 }
 const g=solo(),cache=g.road.objects.find(o=>o.type==='cache')
 g.p.hp=1;g.damage.break(cache,8,false)
 assert.equal(g.p.hp,1);assert.equal(g.stats.props,0);assert.equal(g.stats.broken,0)
 const b=solo(),drums=b.road.objects.find(o=>o.type==='drums')
 Object.assign(b.cars[1],{x:drums.x,s:drums.s+1})
 b.damage.break(drums)
 assert.equal(b.stats.wrecks,1);assert(b.cars[1].wreck);assert(!b.p.wreck)
})
test('Drones use the current moving point. Jump hits and a tornado can claim each bonus once',()=>{
 for(const tr of circuits){
    const drones=tr.objects.filter(o=>o.type==='drone')
    assert(drones.length>=9)
    for(const o of drones){
       assert(!tr.hole(o.s,0))
       for(const t of [0,.5,15.51]){
          const target=tr.moving(o,t)
          assert(target.h>2.48&&Math.abs(target.x)+o.width/2<tr.at(o.s).w)
       }
    }
 }
 const g=solo(),o=g.road.objects.find(o=>o.type==='drone')
 g.time=9.12
 const target=g.road.moving(o,g.time)
 Object.assign(g.p,{s:o.s,x:target.x,h:0})
 g.powers[3].left=8
 g.interact(g.p,false,false)
 assert(!g.broken.has(o.id))
 g.p.h=2.71;g.interact(g.p,false,false)
 assert(g.broken.has(o.id))
 assert.equal(g.stats.drones,1);assert.equal(g.powers[3].left,6)
 assert.equal(g.damage.items.filter(q=>q.kind==='rotor').length,4)
 assert.equal(g.events.find(e=>e.kind==='prop').x,target.x)
 assert.equal(g.events.find(e=>e.kind==='prop').saved,2)
 g.interact(g.p,false,false);assert.equal(g.stats.drones,1)
 const cyclone=solo()
 Object.assign(cyclone.p,{s:o.s-7,x:0})
 assert(cyclone.cast(3));cyclone.advance(CUT_TIME+STEP)
 assert(cyclone.broken.has(o.id))
 assert.equal(cyclone.events.find(e=>e.kind==='prop'&&e.object==='drone').saved,2)
})
test('All eight ultimates use the same physics during the hold and get only one impact shot',()=>{
 for(const model of CARS.keys()){
   const g=start(model,4,{weather:1})
   g.advance(1.33,{gas:true})
   assert(g.cast(3))
   for(let i=0;i<300&&!g.focus;i++)advanceScene(g,STEP,{gas:true},true)
   const cut=g.focus
   assert(cut&&cut.subject&&cut.subject.kind==='hull')
   assert.equal(cut.hit.style,model)
   assert(g.damage.items.some(q=>q.owner===cut.hit.id&&q.kind==='wheel'))
   const pause=freeze(g),age=cut.subject.age,when=g.time
   advanceScene(g,HOLD-.01,{gas:true},true)
   assert.equal(pause,freeze(g));assert.equal(cut.subject.age,age)
   advanceScene(g,.501,{gas:true},true)
   assert.equal(cut.rate,RATE);assert(cut.weight>.98)
   assert(Math.abs((g.time-when)-(.491*RATE))<STEP+.0001)
   assert(Math.abs((g.time-when)-(cut.subject.age-age))<.0001)
   advanceScene(g,SPAN,{gas:true},true)
   assert.equal(g.focus,null)
   advanceScene(g,5.2,{gas:true},true)
   assert.equal(g.events.filter(e=>e.kind==='slow').length,1)
   for(const [reduced,enabled] of [[false,false],[true,true]]){
      const n=start(model,4,{reduced,weather:1});n.advance(1.33,{gas:true});n.cast(3)
      advanceScene(n,n.cut.duration+1.16,{gas:true},enabled)
      assert(n.stats.wrecks>=1&&!n.focus);assert(!n.events.some(e=>e.kind==='slow'))
   }
 }
})
test('Cinematic finish ramp and collision timing agree across presentation frame rates',()=>{
 const replay=hz=>{
    const g=start(6,1)
    g.advance(1.33,{gas:true})
    g.cast(3)
    for(let i=0;i<4*hz;i++)advanceScene(g,1/hz,{gas:true},true)
    assert(!g.focus&&g.shownCast!==undefined)
    return [g.time,g.p.s,g.stats.wrecks,g.stats.broken,g.stats.hits]
 }
 const reference=replay(60)
 for(const hz of [24,30,75,120,144]){
    const sample=replay(hz)
    assert(Math.abs(sample[0]-reference[0])<=STEP+.000001)
    assert(Math.abs(sample[1]-reference[1])<1.01)
    assert.deepEqual(sample.slice(2),reference.slice(2))
 }
})
test('Final ranks, all checkpoint times, no infinite stalls, 8 × 5 full races',()=>{
 const report=[]
 for(let course=0;course<ROUTES.length;course++)for(let i=0;i<CARS.length;i++){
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
 const times=report.slice(0,CARS.length).map(n=>n[0])
 console.log('  Grand Prix',timer(Math.min(...times)),'–',timer(Math.max(...times)),'ranks',report.slice(0,CARS.length).map(q=>q[1]).join(', '))
})
console.log('PASS',tests,'groups')
