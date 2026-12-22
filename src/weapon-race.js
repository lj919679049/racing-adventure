import {STEP,clamp,lerp,ease,follow} from './data.js'
import {clearSlip} from './driving.js'

const legal=c=>c.id&&!c.wreck&&!c.fall&&!c.finish&&!c.invul
const pi=Math.PI
// These figures are also consumed by the mechanical rigs and effects.
// All positions are metres on the same banked track as the opponents.
export const jawClock=t=>{
 const count=Math.floor(t/1.49),u=t%1.49
 const out=count<3?ease(u/.219)*ease((1.413-u)/.37):0
 const gape=out*ease((.802-u)/.192)
 return {count,u,out,gape,snap:out*ease((u-.665)/.151)*ease((1.113-u)/.21)}
}
export function fireWeapon(g,input){
 const p=g.p,k=g.powers[1],m=g.weapon
 const side=Math.sign(input.turn||p.x||-g.road.at(p.s).bend||1)
 clearSlip(p)
 k.active=k.duration;k.left=k.cd;g.lock=.177
 g.stats.casts[1]++
 g.special={weapon:true,at:g.time,life:k.duration,hit:new Set(),wrecks:0,wave:-1,s:p.s,x:p.x,
    side,viewSide:Math.abs(p.x)>2.4?-Math.sign(p.x):side,standing:p.v<32,bank:0,yaw:0,roll:0,height:null,throttle:m.power,period:0,peak:0,out:0,last:-1,
    trail:[],strength:0,charge:0,fuel:g.stats.broken+g.stats.parries*2,locked:0,
    till:0,reach:0,width:0,burst:0,cones:[],offset:0}
 p.knock=0;p.vx*=.39
 p.v=Math.max(p.v,clamp(p.v+10,20,m.power*.951))
 p.shield=Math.max(p.shield,k.duration+.236)
 g.emit('weapon')
}
// Ignore a repeated hit from the same field. A fresh pulse may still
// finish a car that survived on the edge of the previous one.
function strike(g,c,smash,dir,force=1){
 const a=g.special
 if(!legal(c)||a.hit.has(c.id))return false
 const style=g.model
 if(smash&&a.wrecks<5&&g.damage.wreck(c,style)){
    g.stats.weaponKills++
    a.hit.add(c.id)
 }else{
    if(c.pushedAt===a.at&&c.pushedBy===a.wave)return false
    c.pushedAt=a.at;c.pushedBy=a.wave
    c.vx=(Math.sign(dir)||1)*(14+force*12)
    c.vy=5+7*force;c.v*=.69
    c.spin=(Math.sign(dir)||1)*force*1.27
    c.impact=.34;c.knock=.27;c.flash=.294
    if(style===3)c.shock=.93
 }
 g.stats.hits++;g.stats.weaponHits++
 g.emit('hit',c,{style,weapon:true})
 return true
}
function impact(g,s,x,r,core,weight=1){
 for(const c of g.cars){
   if(!legal(c))continue
   const d=Math.hypot(c.s-s,c.x-x,c.h*.7)
   if(d<r)strike(g,c,d<core,c.x-x,weight)
 }
 g.crush(s,r,x,g.model)
}
function pulse(g,index,loc=g.p){
 const a=g.special
 if(a.wave===index)return false
 a.wave=index;a.last=g.time
 g.emit('detonate',g.p,{s:loc.s,x:loc.x,h:loc.h||0,model:g.model,index,charge:a.strength})
 return true
}
function springs(g,a,p,t){
 const n=t>=1.64?1:0,u=t-n*1.64
 const air=n?1.09:.813,age=clamp((u-.221)/air)
 a.period=age;a.stage=n
 a.peak=4*age*(1-age)
 a.height=(n?5.16:3.66)*a.peak
 a.bank=ease(u/.112)*ease((.338-u)/.136)
 a.roll=a.peak*a.side*(n?-.43:.276)
 a.throttle=a.peak>0?110:91
 if(u>=.221+air&&pulse(g,n)){
    a.atS=p.s;a.atX=p.x
    g.damage.heave(p.x,p.s,0)
    p.v=n?111:102
 }
 if(a.wave===n){
    const tick=g.time-a.last
    if(tick<.325){
       const d=ease(tick/.325)*(n?54:38)
       impact(g,a.atS+d,a.atX,12.5+n*3,9.18+n*2.4,1.28)
    }
 }
}
function drift(g,a,p,t){
 const u=t%1.794,b=Math.floor(t/1.794),dir=(b%2?-1:1)*a.side
 a.bank=b<2?ease(u/.437)*ease((1.485-u)/.498)*dir:0
 a.yaw=a.bank*1.034;a.roll=-a.bank*.148
 a.throttle=86+Math.abs(a.bank)*11
 if(b>=2)return
 if(u>.371&&pulse(g,b))p.v=Math.max(p.v,97)
 if(u<.37||u>1.458)return
 const sweep=clamp((u-.37)/1.087)
 const theta=(sweep-.5)*pi*1.46
 const reach=5.553+7.02*Math.sin(sweep*pi)
 a.offset=Math.sin(theta)*dir*reach
 a.reach=reach*Math.cos(theta)
 const x=p.x+a.offset,s=p.s+a.reach
 impact(g,s,x,8.1,6.43,1.27)
}
function armor(g,a,p,t){
 const up=g.stats.broken+g.stats.parries*2-a.fuel
 a.charge=clamp(up*.245)
 const u=t%1.34,n=Math.floor(t/1.34)
 a.bank=ease(u/.61)*ease((1.24-u)/.46)
 a.throttle=87+7.3*a.charge
 if(n>=3)return
 if(u>=.762&&a.wave!==n){
    a.strength=.37+.63*a.charge
    a.fuel+=up
    pulse(g,n)
    p.v=Math.min(111,p.v+7*a.strength)
 }
 if(a.wave===n){
    const r=(11.25+11.68*a.strength)*ease((u-.762)/.228)
    if(r>.025)impact(g,p.s+3,p.x,r,r*.794,1.2+a.strength)
 }else impact(g,p.s+2,p.x,3.97,0,.5)
}
// The capacitors leave a continuous electrified strip between successive
// apexes. Hits use distance to this polyline, not a road-wide rectangle.
function relay(g,a,p,t){
 const slot=Math.floor(t/.82),u=t%.82,dir=(slot%2?-1:1)*a.side
 const charge=ease(u/.354)*ease((.71-u)/.31)
 a.bank=dir*charge
 a.yaw=-a.bank*.52;a.roll=-a.bank*.228
 const edge=g.road.at(p.s).w-2.14
 a.lane=clamp(dir*7.96,-edge,edge)
 a.pull=charge*.149*ease(g.overdrive/.31)
 if(u>=.393&&pulse(g,slot)){
   const from=a.trail.at(-1)||{s:p.s-4,x:p.x,h:.18}
   const to={s:p.s+21,x:-a.lane,h:.17,time:g.time}
   if(!a.trail.length)a.trail.push(from)
   a.trail.push(to)
   p.v=Math.max(p.v,99)
 }
 for(let j=Math.max(1,a.trail.length-2);j<a.trail.length;j++){
   const from=a.trail[j-1],to=a.trail[j]
   if(to.s<p.s-15)continue
   const dx=to.x-from.x,ds=to.s-from.s,dd=dx*dx+ds*ds
   for(const c of g.cars){
      if(!legal(c))continue
      const v=clamp(((c.x-from.x)*dx+(c.s-from.s)*ds)/dd)
      const d=Math.hypot(c.x-from.x-v*dx,c.s-from.s-v*ds)
      if(d<4.37)strike(g,c,d<2.92,dir,1.17)
   }
   if(g.time-to.time<STEP*.9)for(let k=0;k<10;k++)g.crush(lerp(from.s,to.s,k/9),4.4,lerp(from.x,to.x,k/9),3)
 }
}
function shears(g,a,p,t){
 const n=Math.floor(t/.744),u=t%.744
 a.period=u/.744
 if(n>=5)return
 if(u>.101)pulse(g,n)
 if(a.wave!==n)return
 const d=clamp((u-.101)/.642)
 a.width=(d-.52)*22
 a.reach=3.77+46*d
 for(const side of [-1,1])impact(g,p.s+a.reach,p.x+side*a.width,4.685,3.653,1)
}

// Bite only a target the jaw can reach. A spring draws its chassis between
// the blades during closure. No teleport, remote kill or detached visual.
function fang(g,a,p,t){
 const tooth=jawClock(t)
 a.jaw=tooth
 const {count,u,out}=tooth
 if(count>=3)return
 if(count!==a.bite){
    a.bite=count;a.locked=0
 }
 const reach=2.8+1.78*out
 a.clasp=0
 if(u>.119&&u<.71&&!a.locked){
    let score=1e9
    for(const c of g.cars){
        if(!legal(c))continue
        const d=c.s-p.s,x=Math.abs(c.x-p.x)
        if(d<1.43||d>16.9||x>4.66||c.h>p.h+3.4)continue
        const merit=Math.abs(d-reach)+x*1.48
        if(merit<score){score=merit;a.locked=c.id}
    }
 }
 const prey=g.cars[a.locked]
 if(a.locked&&legal(prey)&&u<.766){
    const d=prey.s-p.s,dx=p.x-prey.x
    if(d>24||d<.34||Math.abs(dx)>7.57)a.locked=0
    else{
       if(Math.hypot(d-reach,dx)<2.76){
          a.clasp=prey.id
          g.crush(prey.s,2.31,prey.x,5)
       }
       prey.knock=.045;prey.impact=.139;prey.flash=.118
       prey.v=clamp(p.v+(reach-d)*7.41,32,111)
       prey.vx=clamp(dx*9.85,-32,32)
       prey.vy=clamp((p.h+.719-prey.h)*13.73,-9.31,11.55)
       prey.spin=.078*Math.sin(u*47)
    }
 }
 a.offset=a.locked?clamp(prey.x-p.x,-1.82,1.82)*out:0
 a.reach=reach
 if(u>=.753&&pulse(g,count,{s:p.s+reach,x:p.x+a.offset,h:p.h+.637})){
    impact(g,p.s+reach,p.x+a.offset,6.45,4.21,1.35)
    g.crush(p.s+2,4.39,p.x,5)
    p.v=Math.max(p.v,101)
    a.locked=0;a.clasp=0
 }
 if(u>=.753&&u<1.127)impact(g,p.s+reach,p.x,4.184,3.214,1.1)
}
function resonator(g,a,p,t){
 const n=Math.floor(t/.975),u=t%.975,forward=n%2===1
 if(n>=4)return
 const gain=ease(u/.315)*ease((.97-u)/.357)
 a.yaw=(forward?pi:.416)*gain*a.side
 a.roll=-.128*gain*a.side
 a.bank=gain
 const sgn=forward?1:-1
 if(u>=.319)pulse(g,n)
 if(a.wave!==n)return
 a.period=(u-.319)/.656
 a.width=4.16+10.51*ease(a.period/.8)
 a.reach=sgn*(1.81+a.period*(forward?46:34))
 for(const c of g.cars){
    if(!legal(c))continue
    const dx=c.x-p.x,d=(c.s-p.s)*sgn
    if(d< -3.17||Math.abs(d+Math.abs(dx)*.52-Math.abs(a.reach))>6.11||Math.abs(dx)>a.width)continue
    strike(g,c,Math.abs(dx)<a.width*.81,dx,1.34)
 }
 for(const side of [-1,1])g.crush(p.s+a.reach,a.width*.669,p.x+side*a.width*.426,6)
}
// A single mirrored machine moves in from behind, on the inside of the
// guardrail. Both bodies participate in the impact tests.
function rocket(g,a,p,t){
 const z=g.road.at(p.s),u=t%2.13,n=Math.floor(t/2.13)
 if(!a.mate){
   const side=Math.abs(p.x)>1.1?-Math.sign(p.x):a.side
   a.mate={side,s:p.s-13,x:p.x+6*side,h:p.h}
 }
 const m=a.mate,close=ease(t/.841)*ease(g.overdrive/.42)
 const push=n<2?ease((u-.5)/.29)*ease((2.1-u)/.416):0
 m.close=close;m.thrust=push
 m.s=p.s-14.61*(1-close)+.23*Math.sin(9*t)*close
 const limit=z.w-1.48
 const target=clamp(p.x+(2.748+3.83*(1-close))*m.side,-limit,limit)
 m.x=follow(m.x,target,28,STEP);m.h=p.h+.018
 a.bound=limit
 a.throttle=87+24*push
 if(u>.714&&n<2&&pulse(g,n))p.v=111
 if(close<.19)return
 impact(g,m.s+2.23,m.x,3.56,3.18,1.3)
 impact(g,p.s+2.23,p.x,3.56,3.18,1.3)
 if(push>.02){
    const s=p.s+6+push*6.92
    impact(g,s,(p.x+m.x)*.5,8.5,6.71,1.54)
 }
}
const moves=[springs,drift,armor,relay,shears,fang,resonator,rocket]
export function weaponTick(g){
 if(!g.overdrive)return
 const a=g.special,t=g.time-a.at
 a.out=ease((t+.025)/.196)*ease(g.overdrive/.297)
 a.throttle=g.weapon.power
 moves[g.model](g,a,g.p,t)
 // Do not fly past the whole grid before the first moving part can land.
 if(a.standing&&t<.612)a.throttle=lerp(26,a.throttle,ease((t-.322)/.29))
}
export function weaponSteer(g,p,limit){
 const a=g.special
 if(g.model===3&&a.pull){
    p.x=lerp(p.x,a.lane,a.pull)
    p.vx*=.529
 }
 if(g.model===7&&a.mate){
    // Leave room for the joined car before both enter a narrow turn.
    const dir=a.mate.side,edge=limit-2.68*a.mate.close
    if(p.x*dir>edge){p.x=dir*edge;p.vx*=.267}
 }
 if(g.model===1)p.vx=clamp(p.vx+a.bank*.257,-29,29)
 if(a.yaw)p.yaw=lerp(p.yaw,a.yaw,.617*a.out)
}
