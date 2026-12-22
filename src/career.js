import {ACES,TEAM} from './rivals.js'
import {CARS,COUNT,NAMES} from './data.js'
import {WEAPONS} from './arsenal.js'
import {LINKS} from './follow-up.js'

// Each set has a real cost. The two first choices in each socket can be
// installed immediately. Additional parts are earned by the selected car.
export const PARTS=[
 {name:'马达',choices:[
    ['标准马达',0,0,0],['超转马达',2.8,-3.2,-1.1],['扭力马达',-1.4,5.8,0]
 ]},
 {name:'轮胎',choices:[
    ['复合胎',0,0,0],['软质胎',-1.4,0,3.8],['轻量胎',.7,2.6,-2.1]
 ]},
 {name:'传动',choices:[
    ['原厂齿比',0,0,0],['短齿比',-1.8,4.9,.6],['长齿比',2.4,-3.8,0]
 ]}
]
export const EDITIONS=[
 ['极地冰川','#e3fffc','#006c8b','#00efff','#3ff9ea','#80fffb'],
 ['樱花流星','#b20d55','#fff0f9','#f4b2b8','#ffc282','#ff74be'],
 ['熔金黑曜','#201932','#ffb327','#fff4db','#ffc141','#ffaf22'],
 ['雷暴紫晶','#421a93','#39f1ff','#ff60dc','#5cf4ff','#b595ff'],
 ['月蚀银蛛','#b3c7dc','#60002a','#142e58','#981a40','#fd6189'],
 ['暗夜泰坦','#161328','#ffbe24','#8850ef','#c099ff','#c16dff'],
 ['黑曜裁决','#101321','#e51233','#e7d69a','#ffdb8a','#ff344e'],
 ['白金天狼','#f9f5ee','#ab6523','#ffda60','#e4aa43','#ffd775']
]
export const rareColors=i=>EDITIONS[i].slice(1)
export const CUP=[
 {course:1,weather:1,tag:'海风揭幕战'},
 {course:2,weather:3,tag:'赤岩冰雪战'},
 {course:4,weather:0,tag:'港城决胜战'}
]
export const POINTS=[25,18,15,12,10,8,6,4,2,1]
export const pointsFor=place=>POINTS[place-1]||0
const validInt=(v,max)=>Number.isInteger(v)&&v>=0&&v<max
const natural=n=>validInt(n,1e7)?n:0
const inCup=r=>Array.isArray(r)&&r.length===COUNT&&new Set(r).size===COUNT&&r.every(v=>validInt(v-1,COUNT))
export const stars=v=>(v.badges&1)+((v.badges>>1)&1)+((v.badges>>2)&1)
export const unlocked=kit=>!!kit&&stars(kit)>=2
export const armed=kit=>unlocked(kit)&&kit.weapon===true
export function arm(kit,value){
 if(!unlocked(kit)||typeof value!=='boolean')return false
 kit.weapon=value;return true
}
export function permit(kit,slot,i){
 return i<2||stars(kit)>=(slot===0?1:2)
}
export function careerFrom(saved){
 const garage=CARS.map((_,i)=>{
   const c=saved?.garage?.[i]
   const kit={races:natural(c?.races),wins:natural(c?.wins),links:natural(c?.links),badges:natural(c?.badges)&7}
   kit.weapon=unlocked(kit)&&c?.weapon===true
   kit.paint=stars(kit)>=3&&c?.paint===1?1:0
   kit.loadout=PARTS.map((p,j)=>{
     const idx=c?.loadout?.[j]
     return validInt(idx,p.choices.length)&&permit(kit,j,idx)?idx:0
   })
   return kit
 })
 const s=saved?.cup
 const cup=s&&validInt(s.model,CARS.length)&&validInt(s.seed,0x10000000)&&Array.isArray(s.rounds)&&s.rounds.length<=3&&s.rounds.every(inCup)?
    {model:s.model,seed:s.seed,rounds:s.rounds.map(v=>v.slice()),names:Array.isArray(s.names)&&s.names.length===COUNT&&s.names.every((name,id)=>id===0?name==='你':id===5?name===TEAM||ACES.some(a=>a.name===name):NAMES.includes(name))?s.names.slice():null}:null
 return {garage,cup,titles:natural(saved?.titles),podiums:natural(saved?.podiums),seasons:natural(saved?.seasons)}
}
export function tune(i,kit){
 const car={...CARS[i]}
 for(const [j,choice] of kit.loadout.entries()){
   const [,v,a,t]=PARTS[j].choices[choice]
   car.speed+=v;car.thrust+=a;car.grip+=t
 }
 if(kit.paint)car.colors=rareColors(i)
 return car
}
export function install(kit,slot,choice){
 if(!PARTS[slot]?.choices[choice]||!permit(kit,slot,choice))return false
 kit.loadout[slot]=choice;return true
}
const missions=[
 ['长空领航','单场腾空 9 秒',a=>a.air>=9],
 ['弯道刀锋','单场完成 3 次漂移喷射',a=>a.drifts>=3],
 ['落地焚风','一次比赛用追击击毁 2 辆车',a=>a.chaseWrecks>=2],
 ['电弧穿梭','单场穿过 4 道电门',a=>a.gates>=4],
 ['伏击猎手','收网追击击毁一名对手',a=>a.chaseWrecks>=1],
 ['钢铁粉碎机','单场摧毁 9 个障碍',a=>a.broken>=9],
 ['破甲大师','单场击毁 10 辆赛车',a=>a.wrecks>=10],
 ['狼群突围','单场 2 次借尾流超车',a=>a.chases>=2]
]
export function objectives(i){
 const [name,goal,fn]=missions[i]
 return [[LINKS[i].name,'完成一次专属追击',g=>g.stats.chases>0],
         [name,goal,g=>fn(g.stats)],
         ['领奖台','进入前三并领先赛道劲敌',g=>g.p.rank<=3&&g.p.rank<g.rival.rank]]
}
export const prizes=['扭力马达','专属武器、轻量胎、长齿比','稀有涂装']
export function grant(career,g){
 if(!g.ended||!g.p.finish||g.trial||g.award)return g.award||null
 const kit=career.garage[g.model],before=stars(kit)
 kit.races++;kit.links+=g.stats.chases
 if(g.p.rank===1)kit.wins++
 const fresh=[]
 objectives(g.model).forEach(([name,,ok],j)=>{
    const mask=1<<j
    if(!(kit.badges&mask)&&ok(g)){kit.badges|=mask;fresh.push(name)}
 })
 const total=stars(kit)
 const weapon=before<2&&total>=2?WEAPONS[g.model].name:null
 return g.award={fresh,prizes:prizes.slice(before,total),total,weapon}
}
export function newCup(career,model,seed=Math.floor(Math.random()*0x10000000)){
 if(career.cup&&career.cup.rounds.length<CUP.length)return career.cup
 return career.cup={model,seed,rounds:[]}
}
export function board(cup){
 if(!cup)return []
 const list=Array.from({length:COUNT},(_,id)=>{
   const places=cup.rounds.map(r=>r[id])
   return {id,places,points:places.reduce((p,n)=>p+pointsFor(n),0),wins:places.filter(n=>n===1).length,sum:places.reduce((p,n)=>p+n,0)}
 })
 // Break ties by wins, consistency and most recent head-to-head result.
 list.sort((a,b)=>b.points-a.points||b.wins-a.wins||a.sum-b.sum||(a.places.at(-1)||0)-(b.places.at(-1)||0)||a.id-b.id)
 return list.map((r,i)=>({...r,rank:i+1}))
}
export function scoreHeat(career,g){
 const cup=career.cup
 if(!cup||g.trial||!g.ended||!g.p.finish||g.heat!==cup.rounds.length+1||g.seed!==cup.seed||g.model!==cup.model||g.road.id!==CUP[g.heat-1]?.course)return null
 const ranks=g.cars.map(c=>c.rank)
 if(!inCup(ranks))return null
 cup.rounds.push(ranks)
 const me=board(cup).find(q=>!q.id)
 const final=cup.rounds.length===CUP.length
 if(final){
    career.seasons++
    if(me.rank===1)career.titles++
    if(me.rank<=3)career.podiums++
 }
 return {points:pointsFor(g.p.rank),final,me}
}
