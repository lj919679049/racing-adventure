// Isolate the time after a signature ends. Fixed inputs, without any
// human participants. Scene stops never advance the simulation timer.
import {GrandPrix} from '../src/race.js'
import {Circuit} from '../src/track.js'
import {CARS,ROUTES,CAR_ORDER} from '../src/data.js'
import fs from 'node:fs'
const rounds=Number(process.env.ROUNDS||3)
const all=['stock','full'].includes(process.env.MODE)
const kit=process.env.MODE==='full'?{badges:3,weapon:true}:null
const data=[]
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length*.5)]
const fix=n=>Math.round(n*10)/10
const input={gas:true}
for(const course of ROUTES.keys()){
   const circuit=new Circuit(course)
   for(const id of CAR_ORDER)for(let r=0;r<rounds;r++){
      const seed=311+id+course*161+r*361
      const g=new GrandPrix({model:id,course,circuit,seed,weather:0,kit})
      const gaps=[]
      let start=null,elapsed=0,open=0,bare=0,steps=0,near=0,bumps=0,destruction=0,normal=0,attacks=0
      while(!g.ended&&g.time<240){
        const k=g.powers[3]
        if(!g.cut&&g.time>=1.28){
          if(k.left===0){
             if(start!==null){
                gaps.push({seconds:g.time-start,near,steps,bumps,normal,attacks,destruction})
                start=null
             }
             g.cast(3)
          }else if(all){
             if(g.link.ready&&!g.link.guided&&g.link.age>.36)g.command(3)
             for(const key of [1,0,2]){
                if(key===0&&(k.active>1||g.overdrive>1))continue
                if(g.cast(key))break
             }
          }
        }
        if(k.left>0&&!k.active&&start===null){
           start=g.time;steps=near=bumps=normal=attacks=destruction=0
        }
        const before=g.time
        g.advance(.05,input)
        const s=g.time-before
        if(!s)continue
        if(!g.attacking&&!g.link.live)bare+=s
        if(start!==null){
           open+=s;steps++
           if(g.cars.some(c=>c.id&&!c.wreck&&!c.finish&&!c.fall&&Math.hypot(c.s-g.p.s,c.x-g.p.x)<17))near++
           for(const e of g.events){
              if(!e.id&&['bump','crash','rail'].includes(e.kind))bumps++
              if(['boost','slip','linkFire','weapon'].includes(e.kind))normal++
              if(e.kind==='lock')attacks++
              if(e.kind==='wreck'||(e.kind==='prop'||e.kind==='splinters')&&e.byPlayer)destruction++
           }
        }
        elapsed+=s
        g.events.length=0
      }
      if(!g.ended)throw Error('Timeout')
      data.push({id,course,seed,seconds:elapsed,waiting:open,bare,links:g.stats.chases,weapons:g.stats.casts[1],casts:g.stats.casts[3],rank:g.p.rank,knockouts:g.stats.wrecks,gaps})
   }
}
function report(name,games){
   const gaps=games.flatMap(g=>g.gaps),sec=gaps.map(g=>g.seconds)
   const metric={races:games.length,finish:fix(mean(games.map(g=>g.seconds))),casts:fix(mean(games.map(g=>g.casts))),
      intervals:sec.length,meanGap:fix(mean(sec)),medianGap:fix(median(sec)),
      waitingPct:fix(mean(games.map(g=>g.waiting/g.seconds))*100),
      outsidePct:fix(mean(games.map(g=>g.bare/g.seconds))*100),
      followUps:fix(mean(games.map(g=>g.links))),weapons:fix(mean(games.map(g=>g.weapons))),
      nearbyPct:fix(mean(gaps.map(g=>g.near/g.steps))*100),
      rivalLocks:fix(mean(gaps.map(g=>g.attacks))),otherActions:fix(mean(gaps.map(g=>g.normal))),
      rank:fix(mean(games.map(g=>g.rank))),wins:games.filter(g=>g.rank===1).length}
   console.log(name,JSON.stringify(metric))
}
for(const i of CAR_ORDER)report(CARS[i].name,data.filter(g=>g.id===i))
report(all?process.env.MODE:'only F',data)
if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(data))
