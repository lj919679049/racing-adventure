import {clamp,ease,lerp,LENGTH} from './data.js'

// Metres in the local obstacle layout, entry and exit bearings in degrees,
// fraction spent winding on / off steering lock. Straight links span jumps.
// A tightening turn has a longer entry spiral than its exit spiral.
const sections=[
 [
   [276,398,38,-60,.29,.22],[462,592,-60,57,.23,.32],
   [878,1020,54,-55,.4,.2],[1268,1398,-50,60,.23,.3],
   [1578,1732,55,-42,.25,.37]
 ],[
   [190,311,-29,55,.25,.25],[441,567,56,-58,.32,.23],
   [685,820,-58,53,.25,.31],[1225,1382,52,-64,.39,.21],
   [1550,1682,-61,41,.26,.3]
 ],[
   [213,341,32,-60,.27,.3],[394,505,-60,38,.29,.22],
   [603,746,40,-62,.39,.22],[962,1067,-61,24,.26,.32],
   [1230,1374,28,-51,.28,.3],[1554,1680,-56,49,.23,.27]
 ],[
   [236,367,39,-61,.28,.26],[454,591,-61,64,.32,.23],
   [788,947,61,-58,.38,.24],[1153,1285,-58,55,.24,.29],
   [1489,1638,58,-67,.28,.26]
 ]
]
const rad=Math.PI/180
// Integral of a smoothstep curvature ramp. Heading, curvature and the
// derivative of curvature agree at each end of the constant-radius arc.
function progress(t,a,b){
 const part=u=>u*u*u*(1-.5*u)
 const area=1-(a+b)*.5
 if(t<a)return a*part(t/a)/area
 if(t>1-b)return 1-b*part((1-t)/b)/area
 return (t-a*.5)/area
}
export function roadBook(worlds,single){
 const legs=[],corners=[]
 worlds.forEach((w,i)=>{
    const leg=single?i:0,layout=(w+leg)%4,sign=leg%2?-1:1
    // Alternate layouts share the same safe landing zones as the props.
    const base=i*LENGTH
    const list=sections[layout].map(([start,end,a,b,entry,exit],j)=>{
       const trim=leg?1-.049*Math.sin((w+j)*2.1+i):1
       const from=a*trim*sign,to=b*trim*sign
       const degrees=Math.round(Math.abs(to-from))
       const corner={index:corners.length,start:base+start,end:base+end,dir:Math.sign(to-from),
          degrees,from:from*rad,to:to*rad,entry,exit}
       corners.push(corner)
       return corner
    })
    legs.push(list)
 })
 for(let i=0;i<corners.length;i++){
    const c=corners[i],next=corners[i+1]
    c.link=!!next&&next.start-c.end<105&&next.dir!==c.dir
 }
 function heading(s,leg){
   const list=legs[leg]
   let last=leg*LENGTH+42,angle=0
   for(const c of list){
      if(s<c.start)return lerp(angle,c.from,ease((s-last)/(c.start-last)))
      if(s<=c.end)return lerp(c.from,c.to,progress((s-c.start)/(c.end-c.start),c.entry,c.exit))
      last=c.end;angle=c.to
   }
   return lerp(angle,0,ease((s-last)/((leg+1)*LENGTH-46-last)))
 }
 return {corners,heading}
}
// 1.0 at a typical apex. Light connecting turns should still be comfortable
// at full throttle. Long and short corners reward different entry speeds.
export const loadAt=bend=>clamp((Math.abs(bend)-.005)/.014,0,1.32)
