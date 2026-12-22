import {clamp,ease,lerp,STEP} from './data.js'

// An impact has its own presentation clock. There is still only one set
// of vehicles and rigid fragments, advanced together on the 120 Hz clock.
export const HOLD=.052,OUT=.83,SPAN=1.19,RATE=.16
function clock(s){
  s=clamp(s,0,SPAN)
  const t=clamp((s-OUT)/(SPAN-OUT))
  // Integral of smoothstep. The exit ramp covers the same simulated
  // distance whether rendered at 120, 60, 30 or an irregular frame rate.
  return Math.max(0,s-HOLD)*RATE+(1-RATE)*(SPAN-OUT)*t*t*t*(1-.5*t)
}
function select(g,index){
  if(g.focus||g.reduced||!g.special||g.shownCast===g.special.at||
     g.p.fall||g.p.rebuild||g.road.length-g.p.s<44||g.ended)return
  let best=Infinity,hit
  for(let i=index;i<g.events.length;i++){
    const e=g.events[i]
    if(e.kind!=='wreck'||e.style<0||e.cast!==g.special.at)continue
    const distance=e.s-g.p.s
    if(distance< -6||distance>28||Math.abs(e.x-g.p.x)>16)continue
    const merit=Math.abs(distance-4)+Math.abs(e.x-g.p.x)*.7-(e.elite?6:0)
    if(merit<best){best=merit;hit=e}
  }
  if(!hit)return
  const x=lerp(g.p.x,hit.x,.64)
  const side=Math.abs(x)>4?-Math.sign(x):-hit.side
  g.shownCast=hit.cast
  g.focus={age:0,weight:0,rate:0,hit,side,subject:g.damage.items.find(q=>q.kind==='hull'&&q.owner===hit.id)}
  g.emit('slow')
}
export function advanceScene(g,dt,input,enabled){
  if(!enabled||g.reduced||g.ended)g.focus=null
  if(!enabled||g.reduced||!g.focus&&!g.cut&&!g.attacking&&!(g.special&&g.time-g.special.at<(g.special.life||g.spec.life)+.68)){
     g.advance(dt,input);return
  }
  let left=dt
  while(left>1e-9&&!g.ended){
    const n=Math.min(left,STEP),current=g.focus
    const index=g.events.length
    if(current){
       const a=current.age,b=a+n
       current.age=b
       current.rate=b<HOLD?0:lerp(RATE,1,ease((b-OUT)/(SPAN-OUT)))
       current.weight=ease(b/.189)*ease((SPAN-b)/.343)
       g.advance(clock(b)-clock(a)+Math.max(0,b-SPAN),input)
       if(b>=SPAN||g.ended||g.p.fall||g.p.rebuild)g.focus=null
    }else{
       g.advance(n,input)
       if(g.events.length!==index)select(g,index)
    }
    left-=n
  }
}

// Follow the airborne shell as it separates from the chassis. Keep
// the lens within the guardrails, even when a target touches the wall.
export function impactCamera(g,cam,aim,portrait){
   const frame=g.focus,target=frame?.subject
   if(!target)return
   const {age,side,weight}=frame,road=g.road,p=g.p
   const tx=target.x,ts=target.s,th=target.h
   const delta=Math.hypot(ts-p.s,tx-p.x)
   const blend=portrait?.85:lerp(.61,.92,ease((delta-5)/13))
   const x=lerp(p.x,tx,blend),s=lerp(p.s,ts,blend),h=lerp(p.h+.85,th,blend)
   const arc=age/SPAN
   const reach=(portrait?10.87:7.32+Math.min(3.03,delta*.26))+(frame.hit.style===0?2.05:0)
   const lane=road.frame(s).w-1.52
   const cx=clamp(x+side*reach*(.69+.27*arc),-lane,lane)
   const back=reach*(.866-.347*arc)+(portrait?1.8:0)
   const height=clamp(h+2.59+1.61*(1-arc),3.85,7.9)
   const eye=road.point(s-back,cx,height)
   const to=road.point(s,x,h+.16)
   cam.position.lerp(eye,weight)
   aim.lerp(to,weight)
}
