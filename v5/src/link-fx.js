import {TAU,clamp,ease,lerp} from './data.js'
import {PI2} from './mesh.js'

const {sin,cos}=Math,sides=[-1,1]
const glow=[0x2df9ff,0xff3347,0xff861b,0x2adaff,0xff36af,0xffb726,0xff1233,0xffbf1b]
// These traces are world-space. Depth tests, the track's bend and banking
// apply to the entire route including the guide between two successive gates.
export function linkFX(f,g){
 const l=g.link
 if(!l?.live||g.p.fall||g.p.rebuild)return
 const p=g.p,pool=f.pool,t=g.time,u=l.age,k=l.kind,col=glow[k],fade=ease(l.left*3.7)
 const path=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n))
 const point=(s,x,h)=>f.point(s,x,h)
 const set=(s,x,h=0)=>pool.at(g.road.frame(s),x,h)
 const pad=(s,x,w,h,opacity=1)=>{
    set(s,x,.115)
    pool.put('soft',col,0,0,0,w*opacity,h,1,-PI2)
    pool.put('orbit',col,0,0,0,w*.62*opacity,h*.54*opacity,1,-PI2)
 }
 const ring=(s,x,h,r,tone=col,size=.143)=>{
   if(s<p.s-6||s>g.road.length+12)return
   const pts=path(48,a=>point(s,x+r*cos(TAU*a),Math.max(.079,h+r*sin(TAU*a))))
   f.ink.line(pts,size*2.3,tone,.66*fade,false)
   f.light.line(pts,size,tone,fade,false)
   f.light.line(pts,size*.46,0xf4faff,.96*fade,false)
   set(s,x,h)
   for(let n=0;n<3;n++){
     const a=n*TAU/3+t*2.09
     const arc=path(15,b=>point(s+sin(b*3.14),x+(r+.391)*cos(a+b*1.386),Math.max(.064,h+(r+.391)*sin(a+b*1.386))))
     f.laser(arc,tone,size*1.5,fade)
     pool.put('glare',tone,r*cos(a),r*sin(a),0,r*.83,r*.79,1)
   }
 }
 const lane=(s,x,to,tx,w,opacity=.79)=>{
    for(const side of sides){
       const pts=path(21,a=>point(lerp(s,to,a),lerp(x,tx,ease(a))+w*side,.122))
       f.ink.line(pts,.23,col,.51*opacity)
       f.light.line(pts,.104,col,opacity)
    }
    const n=clamp(Math.ceil(Math.abs(s-to)*.128),2,16)
    for(let j=0;j<n;j++){
       const a=(j+1-(t*2%1))/n
       const d=lerp(s,to,a),z=lerp(x,tx,ease(a))
       if(d<p.s+.7)continue
       f.light.line([point(d,z-w*.74,.16),point(d+2,z,.151),point(d,z+w*.74,.16)],.271,col,.81*opacity,false)
    }
 }
 const crosshair=(s,x,y,r)=>{
   if(s<p.s-3)return
   set(s,x,y)
   for(const side of sides){
     for(const dir of sides){
       const a=r*(1.06+sin(t*8)*.087)
       const pts=[[.41,1],[1,1],[1,.461]].map(([w,h])=>point(s,x+a*w*side,y+a*h*dir*.64))
       f.laser(pts,col,.198,fade)
     }
   }
   pool.put('glare',col,0,0,0,1.7,1.7,1)
   pool.put('core',0xffde97,0,0,0,.21,.21,.21)
 }
 if(l.waiting){
    if(k===0||k===3){
       const first=l.gates[l.step]
       if(!first)return
       for(let i=l.step;i<2;i++){
         const a=l.gates[i]
         if(k===0){
           ring(a.s,a.x,a.h,a.r,i?0x71ffd0:col,.253)
           for(let n=0;n<(f.eco?4:8);n++){
             const line=path(18,b=>{
                const r=a.r+.31+.81*b,v=n*TAU/8+b*2.58-t*4
                return point(a.s-6.32*b,a.x+r*cos(v),Math.max(.08,a.h+r*sin(v)))
             })
             f.light.line(line,.078+(n%2)*.126,0x66fcff,.67*fade)
           }
         }else{
           for(const side of sides){
             const x=a.x+side*a.r
             set(a.s,x,.145)
             pool.put('flare',0x1dc4ff,0,2.32,0,.671,5.87,.62)
             pool.put('glare',col,0,3.89,0,3.25,3.89,1)
             f.bolt(point(a.s,x,.13),point(a.s,x,5.13),col,t,side+i*9,.45,.26)
           }
           f.bolt(point(a.s,a.x-a.r,4.7),point(a.s,a.x+a.r,4.7),col,t,i*32,.618,.216)
         }
         pad(a.s,a.x,8.26,8.49,fade)
       }
       lane(p.s+1,p.x,first.s,first.x,1.716)
    }else if(k===1){
       for(const side of sides){
         const arc=path(26,a=>point(p.s+2-5.96*a,p.x+side*(1.36+1.766*sin(a*3.141)),p.h+.299+.624*sin(a*3.141)+.139*cos(a*6.28+t*7)))
         f.ink.line(arc,.485,col,.81)
         f.light.line(arc,.173,l.charge>.6?0xbc6bff:0xff654d,.98)
         f.light.line(arc,.063,0xffffff,.98)
       }
    }else if(k===2){
       const x=a=>l.side*(g.road.at(a).w-.4)
       for(let j=0;j<3;j++){
         const strip=path(38,b=>{
           const d=p.s+136*b-5
           return point(d,x(d),.314+j*.4+sin(b*18+t*6)*.056)
         })
         f.laser(strip,j===1?0xff4a00:col,.153,.816*fade)
       }
       for(let j=0;j<34;j++){
          const z=(j*.618-t*.37+8)%1,d=p.s+z*68
          set(d,x(d),.413)
          pool.put('flare',j%3?col:0xff4326,0,.63+sin(j*56+t*13)*.537,0,.431,1.47,1.16,-.54)
       }
       lane(p.s+2,p.x,p.s+35,l.x,1.16)
    }else if(k===4){
       const a=p.x*.54
       for(const side of sides){
          for(let j=0;j<4;j++){
             const thread=path(26,q=>point(p.s-6+q*29,a+side*(10.4*q+(1-q)*1.484),.213+(1.02+.54*sin(q*4))*q*j*.733))
             f.light.line(thread,j===0?.146:.062,j?0xff94d5:col,.894*fade)
          }
          for(let j=1;j<7;j++){
             const width=j*1.764
             const z=p.s-4+j*4.22
             f.light.line(path(9,r=>point(z-1.67*sin(3.14*r),a+side*r*width,.2+r*r*2.06)),.066,0xffbddd,.794*fade)
          }
       }
       pad(p.s,a,14,22,fade)
    }else if(k===5){
       const size=11.6+cos(t*7)*.71
       pad(l.s,l.x,17.4,24,fade)
       set(l.s,l.x,.125)
       for(let i=0;i<3;i++)pool.put('band',col,0,.06*i,0,size-i*2.17,size-i*2.17,1,-PI2)
       for(let n=0;n<9;n++){
          const a=n*2.406
          const pts=path(6,j=>point(l.s+sin(a+.13*sin(j*23))*j*9,l.x+cos(a+.16*sin(j*14))*j*9,.131))
          f.laser(pts,col,.167,.841*fade)
       }
       lane(p.s+1,p.x,l.s,l.x,1.571)
    }else if(k===6){
       lane(p.s+1,p.x,l.s,l.x,.755,.857*fade)
       crosshair(l.s,l.x,1.43,2.29)
       if(!l.targetId&&!l.metal){
          set(l.s,l.x,1.36)
          pool.put('facet',col,0,0,0,2.42,2.42,2.42,t,.81*t)
          pool.put('core',col,0,0,0,1.24,1.24,1.24,-t,t)
       }
    }
 }

 if(k===7&&l.team){
    for(const w of [l.team.left,l.team.right]){
       const boost=l.charge>=1,tone=boost?0xffef84:col
       const gain=l.team.gain
       if(gain<.05)continue
       for(let i=0;i<9;i++){
          const stream=path(23,r=>{
             const a=i*TAU/9+r*3.3+t*4.3
             const rad=(.692+1.49*r)*gain
             return point(w.s-30*r,w.x+rad*cos(a),.79+rad*.627*sin(a))
          })
          f.ink.line(stream,i%3?.21:.39,tone,.38*gain)
          f.light.line(stream,.087,tone,.94*gain)
       }
       pad(w.s-8,w.x,6.22,22,gain)
       if(w.side===l.side||boost)ring(w.s-3,w.x,1.52,2.69,tone,.172)
    }
 }
 if(!l.running)return
 const pulse=fade*ease(u*9.76)
 if(k===6){
    f.deathDance(g,u,pulse)
    if(l.decoy&&l.s>p.s){
       crosshair(l.s,l.x,1.27,2)
       set(l.s,l.x,1.27)
       pool.put('facet',col,0,0,0,2.41,2.41,2.41,t,.81*t)
    }
 }
 if(k===1||k===3){
   for(const side of sides){
      const v=l.x+(k===1?side*(.4+3.8*sin(u*4.03)):0)
      if(k===1){
         const arc=path(22,x=>point(l.s+x*6,v+side*7.11*(x-.45),.56+2.61*sin(3.14*x)))
         f.ink.line(arc,1.06,col,.89*fade)
         f.laser(arc,0xff99a1,.402,fade)
      }else f.bolt(point(p.s,p.x+side,p.h+.9),point(l.s,v,2),col,t,12+side,1.33,.33*fade)
   }
 }else if(k===4){
   const a=1-ease(u/.337)
   for(let j=0;j<3;j++){
      const r=(3+j*6)*a+.563
      const cord=path(32,v=>point(l.s+r*sin(v*TAU),l.x+r*cos(v*TAU),.46+j*.497))
      f.laser(cord,col,.22*a,a)
   }
 }else if(k===0||k===2||k===5){
    if(l.landed){
      const age=u-l.landAt,s=l.s+(k===5?age*141:0),r=1+Math.sqrt(age)*18
      set(s,l.x,.133)
      for(let i=0;i<3;i++)pool.put('orbit',col,0,0,0,2*r+i,2*r+i,1,-PI2)
    }else if(k===5){
      pad(l.s,l.x,14.3,18.24,fade)
      for(let j=0;j<5;j++){
         const a=j*1.26+t*3.78
         f.laser(path(7,z=>point(p.s+cos(a)*(1+z*3.6),p.x+sin(a)*(1+z*3.6),lerp(p.h+.4,.15,z))),col,.173,pulse)
      }
    }
 }
 // Twin trails curve with the ribbon instead of sliding in screen space.
 for(const side of sides){
   const arc=path(17,v=>point(p.s+2-v*18,p.x+side*(.726+v*(k===0?2.1:1.04)*(.91+.24*sin(v*8.1-t*6.16)))-p.vx*v*.099,Math.max(.155,p.h+.31-v*p.vy*.198)+v*.817))
   f.ink.line(arc,.622,col,.613*pulse)
   f.light.line(arc,.282,col,.93*pulse)
   f.light.line(arc,.086,0xfff9ce,.97*pulse)
 }
}
