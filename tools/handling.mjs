// Isolate steering, charge and grip from traffic and interactive obstacles.
// Start every run at nominal speed, 12 m before the same bend, then drive
// through the next 31 m of straight. This does not modify the playing game.
import assert from 'node:assert/strict'
import {CARS,CAR_ORDER,ROUTE_ORDER,STEP} from '../src/data.js'
import {Circuit} from '../src/track.js'
import {GrandPrix} from '../src/race.js'

const roads=ROUTE_ORDER.map(id=>{
 const r=new Circuit(id)
 r.near=()=>[]
 r.seams=[]
 return r
})
function drive(circuit,bend,weather,model,release){
 const g=new GrandPrix({model,weather,circuit})
 const {p}=g
 g.cars=[p];g.rival.finish=90
 Object.assign(p,{s:bend.start-12,v:g.spec.speed,x:0})
 while(p.s<bend.end+31&&g.time<6){
    const t=(p.s-bend.start)/(bend.end-bend.start)
    const drift=t>=.085&&t<release
    g.advance(STEP,{gas:true,turn:drift?bend.dir:0,drift})
 }
 assert(p.s>=bend.end+31&&Number.isFinite(p.x))
 return {time:g.time,impact:g.stats.rails>0,gold:g.stats.goldDrifts>0,boost:g.stats.drifts>0}
}
const reports=[]
for(const model of CAR_ORDER){
 for(const release of [0,.84,.67]){
    const rows=[]
    for(const road of roads)for(const c of road.corners)for(const w of [1,2,3])
       rows.push(drive(road,c,w,model,release))
    const count=prop=>rows.filter(q=>q[prop]).length
    reports.push({car:CARS[model].name,release:release||'coast',corners:rows.length,
       impacts:count('impact'),boosts:count('boost'),gold:count('gold'),
       seconds:+(rows.reduce((sum,q)=>sum+q.time,0)/rows.length).toFixed(3)})
 }
}
console.table(reports)
for(const model of CAR_ORDER){
 const [coast,late,early]=reports.filter(r=>r.car===CARS[model].name)
 assert(late.impacts<coast.impacts&&late.seconds<coast.seconds)
 assert(early.boosts>0&&late.gold>0)
}
