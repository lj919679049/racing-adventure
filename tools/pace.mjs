// A repeatable stress test of a player holding the throttle and using every
// available power. Record proximity at one-second intervals and every cast.
import {GrandPrix} from '../src/race.js'
import {Circuit} from '../src/track.js'
import {CARS,ROUTES} from '../src/data.js'
import fs from 'node:fs'
const sample=[]
const mean=a=>a.reduce((s,v)=>s+v,0)/(a.length||1)
const modes={full:[3,1,0,2],stock:[3,0,2],special:[3],gas:[]}
const mode=process.env.MODE||'full'
if(!Object.hasOwn(modes,mode))throw Error('Choose MODE=gas, special, stock or full')
const kit=mode==='full'?{badges:3,weapon:true}:null
const courses=process.env.COURSE?[+process.env.COURSE]:ROUTES.map((_,i)=>i)
const rounds=+(process.env.ROUNDS||1)
for(const course of courses){
   const circuit=new Circuit(course)
   for(let i=0;i<rounds;i++)for(const model of CARS.keys()){
      const seed=311+model+course*161+i*361
      const g=new GrandPrix({model,course,circuit,seed,kit})
      const run={name:g.spec.name,course,model,seed,empty:0,seen:0,barren:0,rank:0,solo:0,rival:[],casts:[],elite:[],pack:[],contact:[]}
      const next=()=>g.cars.slice(1).filter(c=>!c.wreck&&!c.fall&&!c.finish&&c.s-g.p.s>=-8&&c.s-g.p.s<=70)
      let sec=0,solo=0
      while(!g.ended&&g.time<220){
         if(!g.cut&&g.time>=1.28){
            if((mode==='full'||mode==='stock')&&g.link.ready&&!g.link.guided&&g.link.age>.36)g.command(3)
            for(const ability of modes[mode]){
               if(ability===0&&(g.powers[3].active>1||g.overdrive>1))continue
               if(!g.cast(ability))continue
               if(ability===3)run.casts.push(next().length)
               break
            }
         }
         g.advance(.05,{gas:true})
         if(g.time>=sec){
            const pack=next(),d=g.rival.s-g.p.s
            run.pack.push(pack.length);run.rival.push(Math.abs(d));run.elite.push(g.rival.rank)
            const target=g.road.near(g.p.s).some(o=>o.s>g.p.s&&o.s<g.p.s+95&&!g.broken.has(o.id)&&(o.light||['block','piston','slider','blade'].includes(o.type)))
            if(!pack.length){
               run.empty++;solo++
               if(!target)run.barren++
            }else{solo=0;run.seen++}
            if(!g.rival.wreck&&!g.rival.finish&&Math.abs(d)<45)run.contact.push(sec)
            run.solo=Math.max(run.solo,solo)
            sec++
         }
         g.events.length=0
      }
      if(!g.ended)throw Error('race timeout')
      Object.assign(run,{finish:g.time,rank:g.p.rank,enemyRank:g.rival.rank,stats:g.stats})
      sample.push(run)
   }
}
function summary(name,runs){
 const avg=(fn,n=1)=>mean(runs.map(fn)).toFixed(n)
 const percent=fn=>(mean(runs.map(fn))*100).toFixed(1)+'%'
 const split=fn=>mean(runs.flatMap(fn)).toFixed(1)
 const casts=runs.flatMap(r=>r.casts.slice(1))
 console.log(name,runs.length,'races','empty',percent(r=>r.empty/r.pack.length),'pack',split(r=>r.pack),
 'no target',percent(r=>r.barren/r.pack.length),'longest',avg(r=>r.solo)+'s',
 'late F',casts.length?(mean(casts.map(n=>+(n>0)))*100).toFixed(1)+'% ('+casts.filter(Boolean).length+'/'+casts.length+')':'—',
 'win',percent(r=>+(r.rank===1)),'P',avg(r=>r.rank),'ace P',split(r=>r.elite),'ace gap',split(r=>r.rival),
 'ace near',percent(r=>r.contact.length/r.pack.length),
 'enemy wins',percent(r=>+(r.enemyRank===1)),'links',avg(r=>r.stats.chases),'weapon casts',avg(r=>r.stats.casts[1]),
 'duels',avg(r=>r.stats.duel),'revive',avg(r=>r.stats.revives),'wrecks',avg(r=>r.stats.wrecks))
}
for(const course of courses)summary(ROUTES[course].title,sample.filter(r=>r.course===course))
summary(mode,sample)
if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(sample))
