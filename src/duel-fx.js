import * as T from 'three'
import {TAU,clamp,ease} from './data.js'
import {REBUILD,LOCK} from './duel.js'
import {PI2,texture,radial} from './mesh.js'

import {lanes} from './rivals.js'
const blue=0x54efff
const {sin,cos}=Math
export function bindDuel(pool){
 const stripe=texture(128,128,(ctx,w,h)=>{
   const shade=ctx.createLinearGradient(0,0,w,0)
   for(const x of [0,.12,.5,.88,1])shade.addColorStop(x,x===.5?'#ffffff21':x<.01||x>.99?'#ffffffaf':'#ffffff5a')
   ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
   ctx.lineWidth=15;ctx.strokeStyle='#ffffff5a'
   ctx.beginPath();ctx.moveTo(0,83);ctx.lineTo(64,45);ctx.lineTo(128,83);ctx.stroke()
   ctx.fillStyle='#ffffffff';ctx.fillRect(0,0,3,h);ctx.fillRect(w-3,0,3,h)
 })
 pool.add('marked','plane',new T.MeshBasicMaterial({map:stripe,transparent:true,opacity:.87,depthWrite:false}),32,true)
 const soft=radial([[0,1],[.41,.79],[.8,.27],[1,0]])
 pool.add('smoke','plane',new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.57,depthWrite:false,side:T.DoubleSide}),68,true)
}
export function duelFx(fx,g){
 const d=g.duel,c=d.car,q=g.p,t=g.time,p=fx.pool,track=g.road
 const visible=!g.net&&!c.wreck&&!c.finish&&!c.fall&&c.s-q.s<102&&c.s-q.s>-12
 const shot=d.shot,violet=d.spec.light,hot=d.spec.flare
 if(visible){
    p.at(track.frame(c.s),c.x,c.h)
    for(const side of [-1,1]){
       const fire=!!d.rush,length=fire?5.17+.45*Math.cos(t*31):1.13
       p.put('flare',violet,side*.533,.47,1.92+length*.4,.46,.43,length,0,side*.045)
       p.put('core',0xffb6ff,side*.533,.47,1.92+length*.27,.29,.311,length*.74)
       if(!fire)continue
       const path=[]
       for(let j=0;j<18;j++){
          const u=j/17
          const a=t*11+u*6.1
          path.push(fx.point(c.s-1.81-13*u,c.x+side*(.51+1.84*u+.4*cos(a)*u),c.h+.62+u*.78+u*.556*sin(a)))
       }
       fx.laser(path,side>0?hot:violet,.29,.86)
    }
    if(d.lock&&d.ace!==4){
       const size=2.7+2.9*d.lock/LOCK
       p.put('field',hot,0,.57,0,4.1,3.3,4.8)
       for(let i=0;i<3;i++){
          const a=t*6+i*2.1
          p.put('orbit',i?hot:0xff9afd,0,1.19,0,size,size,1,.64+a,a*.77)
       }
       p.put('glare',hot,0,1.26,0,4.8,4.8,1)
    }
    if(d.flash){
       const k=ease(d.flash/.346)
       p.put('glare',d.ace===4?0xb2dfff:hot,0,d.ace===4?.73:1.55,d.ace===4?2.5:0,16*k,9*k,1)
       p.put('band',violet,0,1.55,0,12-9*k,12-9*k,1)
    }
 }
 if(d.lock||shot){
    // Use the same lanes, widths and centreline as the collision check.
    const locked=!!shot||d.lock<.93
    const hue=locked?0xff3150:violet,span=d.spec.width
    const start=Math.floor(q.s/5)*5+((t*15)%5)-6
    for(const x of lanes(d.ace,shot?shot.x:d.x,d.side)){
       for(let i=0;i<16;i++){
          const s=start+i*5,fr=track.frame(s)
          if(track.hole(s,x))continue
          const a=Math.max(x-span,-fr.w),b=Math.min(x+span,fr.w)
          p.at(fr,(a+b)*.5,.134)
          p.put('marked',hue,0,0,0,b-a,5.035,1,-PI2)
          if(i%2===0)p.put('soft',hue,0,.016,0,b-a,11,1,-PI2)
       }
       p.at(track.frame(q.s+1.84),x,.32)
       const size=span*(1.17+.78*d.lock/LOCK)
       p.put('orbit',hue,0,0,0,size,size,1,-PI2)
       for(let i=0;i<4;i++){
          const a=t*4+i*PI2
          p.put('core',0xfff1bc,cos(a)*size*.48,.07,sin(a)*size*.48,.24,.127,.9,0,PI2-a)
       }
    }
    if(d.ace===4&&d.lock&&visible){
       // The blue compression stream visibly converges into the rear gun.
       const k=1-d.lock/LOCK
       for(let j=0;j<6;j++){
          const r=(t*1.62+j/6)%1,b=1-r
          p.at(track.frame(c.s-2.1-4.4*b),c.x,c.h+.73+b*.33)
          const w=(.61+3.9*b)*(.6+.6*k)
          p.put('band',j%2?0xb7e8ff:0x56a6ec,0,0,0,w,.76*w,1,0,0,t+j)
       }
    }
 }
 if(shot){
    const v=shot.sign,age=shot.age
    const x=shot.x,s=shot.s
    if(d.ace===4){
       // A hollow moving compression front, followed by turbulent vapour.
       for(let i=0;i<8;i++){
          const f=i/8,w=7.95-4.01*f+.65*sin(t*25+i)
          p.at(track.frame(s-v*i*1.24),x,1.38)
          p.put('band',i%2?0xc6faff:0x81b7ff,0,0,0,w,w*.76,1,.14*cos(t*21+i),.073*sin(i+t*13),t+i*.11)
          p.put('soft',0x97d2ff,0,0,0,w*1.49,w*.54,1)
       }
       for(let j=0;j<4;j++){
          const path=[]
          for(let i=0;i<21;i++){
             const f=i/20,a=j*PI2+f*3.22+age*10,r=3.83-1.93*f
             path.push(fx.point(s-v*(2+f*16),x+cos(a)*r,1.31+sin(a)*r*.61))
          }
          fx.laser(path,j%2?0x97dbff:0xeafaff,.139,.74)
       }
       p.at(track.frame(s),x,1.16)
       p.put('glare',0xbfefff,0,0,0,9.4,3.19,1)
    }else if(d.ace===1){
       for(const lane of lanes(d.ace,x,d.side)){
          for(let j=0;j<4;j++){
             const path=[]
             for(let i=0;i<16;i++){
                const u=i/15,a=u*Math.PI
                path.push(fx.point(s-v*(j*.92+3.37*(1-sin(a))),lane+2.35*cos(a),.2+sin(a)*(.91+j*.55)+sin(t*16+a*3)*.13))
             }
             fx.laser(path,j===3?0xcbffff:hot,.27,.92)
          }
          p.at(track.frame(s),lane,.75)
          p.put('glare',violet,0,0,0,5.3,3,1)
       }
    }else if(d.ace===2){
       for(let i=0;i<22;i++){
          const dx=i/21*9.96-4.98,u=(i*.654+t*6)%1
          p.at(track.frame(s-u*5*v),x+dx,.28)
          p.put('core',i%3?hot:violet,0,.36,0,.43,1.16+1.92*u,.59,.53*v,0,.43*sin(i))
          p.put('glare',hot,0,.15,0,2.1,1.22,1)
       }
       p.at(track.frame(s),x,.33)
       p.put('orbit',hot,0,0,0,10.1,3.92,1,-PI2)
    }else if(d.ace===3){
       for(const side of [-1,1]){
          const a=fx.point(s,x-2.67*side,.18),b=fx.point(s,x+2.67*side,2.91)
          fx.bolt(a,b,hot,t,side*17,.45,.263)
          const tail=fx.point(s-v*12,x+2.68*side,.159)
          fx.bolt(b,tail,violet,t,side*24,1.62,.235)
          fx.laser([tail,fx.point(s,x+side*2.69,.159)],hot,.26,.76)
       }
       p.at(track.frame(s),x,1.43)
       p.put('glare',violet,0,0,0,8.4,4.5,1)
    }else{
       p.at(track.frame(s),x,1.19)
       for(let i=0;i<4;i++){
          const phase=(t*3+i*.227)%1,w=7.1-phase*4
          p.put('band',i%2?hot:0xff98fe,0,0,v*phase*6,w,w*.55,1,.16*cos(t*21),.12*sin(t*18),0)
       }
       p.put('glare',hot,0,0,0,12,5.81,1)
       p.put('core',0xffbcf9,0,0,0,6.9,1.16,5)
       for(let i=0;i<3;i++){
          const from=fx.point(s,x-3.48,.28+i*.49),to=fx.point(s,x+3.48,.28+i*.49)
          fx.bolt(from,to,i?hot:violet,t,i*86,.73,.157)
       }
    }
 }
 if(q.rebuild){
    const a=1-q.rebuild/(g.net?1:REBUILD)
    const k=ease(a/.2)*ease((1-a)/.24)
    p.at(track.frame(q.s),q.x,q.h)
    p.put('glare',blue,0,.63,0,3.7,2.21,1)
    p.put('field',blue,0,1.2,0,6.26*k,5.14*k,6.9*k)
    for(let i=0;i<3;i++){
       const u=(a*2.7+i/3)%1
       const w=(4.4+2.19*sin(u*Math.PI))*k
       p.put('orbit',i===0?0xc8ffff:blue,0,.19+u*3.53,0,w,w,1,PI2)
    }
    for(let j=0;j<18;j++){
       const angle=j*2.48+5.61*t
       const u=(a*2+j*.692)%1,r=(.74+2.7*(1-u))*k
       p.put('core',blue,cos(angle)*r,.24+3.5*u,sin(angle)*r,.061,.717*k,.066,.7*sin(angle),0,-.7*cos(angle))
    }
    for(let j=0;j<4;j++){
       const phase=j*TAU/4+.785
       fx.bolt(fx.point(q.s,q.x,q.h+.42),fx.point(q.s+sin(phase)*2.4,q.x+cos(phase)*2.81*k,q.h+1.29*k),blue,t,41*j,.48*k,.07)
    }
 }else if(q.hp===1&&!q.shield&&!q.fall){
    for(let i=0;i<7;i++){
       const u=(t*1.68+i/7)%1
       p.at(track.frame(q.s-1.16-4.2*u),q.x+.56+sin(u*9)*.16,q.h+.39+u*1.46)
       p.put('smoke',0x2a2021,0,0,0,.5+u,.57+u,1)
       p.put('core',0xff6426,.073,.026,0,.093,.095,.31)
    }
 }
}
export function propFx(fx,e,u,g){
 const p=fx.pool,k=1-u,pressure=g.focus?.weight||0
 const fuel=e.object==='drums',glass=e.object==='glass'
 const color=fuel?0xff7321:glass?blue:e.object==='tyres'?0xbe9890:0xffc523
 p.at(fx.tr.frame(e.s+u*5),e.x,e.h+u*1.2)
 if(fuel){
    p.put('band',0xfca31b,0,-.67,0,2+u*15,2+u*15,1,PI2)
    for(let j=0;j<7;j++){
       const a=j*2.39+e.s,d=(1+j%2)*Math.sqrt(u)+.6
       const w=1+u*4.8
       const x=cos(a)*d,y=u*(3.45+j%3)+sin(a)*d*.91
       p.put('smoke',j%2?0x392326:0x613d32,x,y,sin(a)*d,w*k*1.4,w*k*1.18,1)
       p.put('flare',j%2?0xff5b09:0xff9712,x,y,sin(a)*d,w*k*k,2.11*w*k*k,w*k*.79,.583*sin(a),a,-.39*cos(a))
       p.put('glare',j%2?0xff9712:0xff9b3a,x,y,0,5*k*k*(1-pressure*.46),6*k*k,1)
    }
 }
 if(e.object==='drone'){
    const a=g.p
    for(let j=0;j<9;j++){
       const tau=clamp(u*1.33-j*.038)
       const arc=4.94*Math.sin(tau*Math.PI)
       const x=e.x+(a.x-e.x)*tau+arc*Math.cos(j*2.41)
       const s=e.s+(a.s-e.s)*tau-tau*1.41,h=e.h+(a.h+.65-e.h)*tau+arc*(.49+.34*Math.sin(j*2.41))
       p.at(fx.tr.frame(s),x,h)
       p.put('glare',0xffc23f,0,0,0,2.343*k,2.343*k,1)
       p.put('core',0xfffdaa,0,0,0,.391*k,.391*k,.533*k)
    }
    p.at(fx.tr.frame(e.s+u*5),e.x,e.h+u)
 }
 if(glass||fuel||e.object==='cache'||e.object==='drone'){
    const r=(fuel?9.16:5.17)*k
    p.put('glare',color,0,0,0,r,r,1)
    p.put('glare',0xfff4ce,0,0,.21,r*1.7,.69*k,1)
 }else{
    for(let j=0;j<4;j++)p.put('smoke',color,(j-1.5)*u,u,0,2*k,1.6*k,1)
 }
}
