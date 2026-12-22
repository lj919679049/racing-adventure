import {ease,clamp,lerp,TAU} from './data.js'

// Positions for simulation, camera and VFX share a single phase clock.
export function blades(t,left){
 const reach=ease(t/.184)*ease(left/.28)
 const spread=ease((t-.092)/.32)*ease(left/.46)
 const spin=ease((t-.419)/.488)*ease(left/.589)
 const phase=clamp((t-.463)/4.316)
 const angle=TAU*4*(phase-Math.sin(phase*TAU)/TAU)
 return {reach,spread,spin,angle,radius:3.05+4.71*spin}
}
export function wingmen(g,t,left){
 const p=g.p
 const build=ease(t/.61),end=ease(left/.664),gain=build*end
 const unit=clamp((t-.43)/1.52)
 const close=ease(unit)
 const width=lerp(6.83,3.431,close)+.326*Math.sin(t*3.391)
 const s=p.s+lerp(-4.5,3.4,build)-close*4.71+(1-end)*6
 const limit=g.road.at(s).w-1.478
 const middle=clamp(p.x,-limit+width,limit-width)
 const z=clamp(p.h,.035,6)
 const flank=side=>({x:middle+side*width,s,h:z+.089+.084*Math.sin(t*6.37+side),side})
 return {left:flank(-1),right:flank(1),gain,close,span:width,middle}
}

// Stabbing, fanning and spinning all use the same five hinges as the model.
// Distances are in metres in the local longitudinal/lateral track frame.
export function spear(k,reach,spread){
 const u=clamp(reach-Math.abs(k)*.047)
 const length=(.05+1.22*u)*(1-.097*Math.abs(k))
 const yaw=-k*(.018+.512*spread)
 const x=k*.217,s=1.64+.249*u
 return {u,x,s,length,yaw,sx:x-2.24*length*Math.sin(yaw),ss:s+2.24*length*Math.cos(yaw)}
}
export function swordContact(d,p,c){
 const ds=c.s-p.s,dx=c.x-p.x
 if(d.spin>.056&&Math.hypot(ds,dx)<d.radius+1.52&&Math.abs(c.h-p.h)<1.32+d.spin*3.18)return true
 if(Math.abs(c.h-p.h)>1.47||ds<-.3||d.reach<.18)return false
 const cs=Math.cos(p.yaw+d.angle),sn=Math.sin(p.yaw+d.angle)
 const x=dx*cs+ds*sn,s=ds*cs-dx*sn
 for(let k=-2;k<=2;k++){
   const blade=spear(k,d.reach,d.spread)
   if(blade.u<=.01)continue
   const left=x-blade.x,ahead=s-blade.s
   const w=blade.sx-blade.x,h=blade.ss-blade.s
   const t=clamp((left*w+ahead*h*.488)/(w*w+h*h*.488))
   if((left-t*w)**2+(ahead-t*h)**2*.488<1.837)return true
 }
 return false
}
