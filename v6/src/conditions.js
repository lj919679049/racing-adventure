import {rng,clamp,ease,lerp,LENGTH} from './data.js'

export const CLIMATES=['随机轮换','晴天','雨天','雪天']
export const SKY_IDS=['clear','rain','snow']
// Draw weather separately from opponent AI. The same seed always produces
// the same race, and toggling a forecast never changes the starting field.
export class Conditions{
 constructor(road,seed,preference=0){
   this.tr=road
   const f=rng(Math.imul(seed^0x53ca33,0x9e3779b1)>>>0)
   const order=[0,1,2]
   for(let i=2;i>0;i--){
     const j=Math.floor(f()*(i+1))
     ;[order[j],order[i]]=[order[i],order[j]]
   }
   order.push(order[f()<.5?0:1])
   if(!preference){
      if(road.id===4){
         // Start with a good view of the coast. Storms sweep over the
         // causeway during the middle of a run, then clear at blue hour.
         order.splice(0,4,...(f()<.52?[0,1,1,0]:[0,0,1,0]))
      }else if(!road.id&&order[2]===2){
         ;[order[2],order[3]]=[order[3],order[2]]
      }
   }
   this.order=road.map.map((_,i)=>preference>0&&preference<=3?preference-1:order[i])
   this.wind=.6+f()*.4;this.phase=f()*125
   this.current={}
   this.sample(0,this.current)
 }
 sample(s,out){
   const a=this.tr.zone(s-110),b=this.tr.zone(s+110)
   const left=this.order[a],right=this.order[b]
   const weight=a===b?0:ease((s-b*LENGTH+110)/220)
   const weather=weight<.5?left:right
   const exposure=this.tr.tunnel(s)
   const roof=exposure?ease(Math.min((s-exposure.a)/13,(exposure.b-s)/13)):0
   out.type=weather
   out.rain=lerp(+(left===1),+(right===1),weight)
   out.snow=lerp(+(left===2),+(right===2),weight)
   out.roof=roof
   out.wet=out.rain*(1-roof*.88)
   out.ice=out.snow*(1-roof*.97)
   out.grip=clamp(1-out.wet*.116-out.ice*.219)
   return out
 }
}
