import * as T from 'three'
import {axles,radius,track,contact} from './mounts.js'
import {clamp,ease,rng} from './data.js'
import {radial,PI2} from './mesh.js'
import {DRIFT_COLORS,levelOf} from './driving.js'

const white=0xf4fdff
const inner=[0xbdfbff,0x92faff,0xffafff,0xfff479]
const additive={blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}
export function bindRims(pool){
 pool.add('rimLight','ring',new T.MeshBasicMaterial(additive),12,true).renderOrder=3
 pool.add('rimAura','plane',new T.MeshBasicMaterial({...additive,side:T.DoubleSide,
    map:radial([[0,.39],[.195,.32],[.324,.63],[.53,.19],[.81,.041],[1,0]])}),8,true).renderOrder=3
}
// Called with the real vehicle matrix, after yaw, steering and suspension.
export function lightRims(pool,c,t){
 const slip=clamp(Math.abs(c.sliding)*1.52),level=c.turbo?c.tier:levelOf(c.drift)
 const v=c.turbo?Math.min(1,c.turbo*6):slip
 if(v<.09||c.rebuild||c.fall)return
 const hue=new T.Color(DRIFT_COLORS[level]).multiplyScalar(v),hot=new T.Color(inner[level]).multiplyScalar(v)
 const r=radius[c.type]
 for(const side of [-1,1])for(const z of axles[c.type]){
    const x=side*(track[c.type]+.29),scale=(z<0?.92:1)*r
    const size=scale*(6.31+.17*Math.cos(t*18))
    pool.put('rimLight',hue,x,r,z,scale*2.07,scale*2.07,.97,0,PI2)
    pool.put('rimLight',hot,x+.011*side,r,z,scale*1.74,scale*1.74,.54,0,PI2)
    pool.put('rimAura',hue,x+.03*side,r,z,size,size,1,0,PI2)
    pool.put('light',hue,x,r*.26,z,2.58*v,2.47,1,-PI2)
 }
}

export class DriftFX{
 constructor(pool){
    const f=rng(2943)
    this.samples=Array.from({length:37},()=>[f(),f(),f(),f()])
    const map=radial([[0,.81],[.34,.64],[.71,.185],[1,0]])
    const mat=new T.MeshBasicMaterial({map,transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide})
    mat.forceSinglePass=true
    pool.add('rubber','plane',mat,106,true).renderOrder=2
    this.reset()
 }
 reset(){this.trace=[];this.puff=0}
 update(fx,g){
    const tr=g.road,c=g.p,t=g.time,p=fx.pool
    const level=c.turbo?c.tier:levelOf(c.drift),hue=DRIFT_COLORS[level]
    const amount=Math.abs(c.sliding),active=amount>.12&&c.h<.19&&!c.rebuild&&!c.fall
    const trail=this.trace
    if(c.rebuild||c.fall||c.restore>1.17||g.powers[3].active){this.reset();return}
    if(active&&(!trail.length||c.s-trail[0].s>.36)){
       const wheels=[contact(c,-1),contact(c,1)]
       if(wheels.every(q=>!tr.hole(q.s,q.x)))trail.unshift({wheels,s:c.s,t,amount,idx:this.puff++%37,v:c.v,lateral:c.vx})
    }
    while(trail.length&&(trail.length>34||t-trail.at(-1).t>.43))trail.pop()
    const group=g.reduced||fx.eco?9:20
    // Exhaust dissipates in track space, rather than rotating with the car.
    // Keep the trail visible for a moment while grip is returning.
    for(let j=0;j<2;j++){
       const side=j*2-1
       const pts=[]
       for(let k=0;k<Math.min(group,trail.length);k++){
          const step=trail[k],q=step.wheels[j]
          const age=t-step.t
          if(k&&step.s<trail[k-1].s-5)break
          const [a,b,d,w]=this.samples[(step.idx+j*17)%37]
          const dist=c.s-q.s
          if(dist>16)break
          const pt=fx.point(q.s,q.x,.104+age*.82)
          pt.a=1-ease(age*6.6)
          if(pt.a>.01)pts.push(pt)
          if(k===0&&!active&&age<.02)continue
          // Each puff carries some wheel velocity. Seed it at emission so
          // moving up the ring buffer never changes its size or direction.
          const advect=(1-Math.exp(-age*4.9))*.203
          const s=q.s+advect*step.v*(.43+.21*d)
          const x=q.x+advect*step.lateral*.65+side*age*2.98+(a-.5)*age*5.12
          const r=(.46+age*(14.9+b*5.4))*(1-ease(age*3.49))*step.amount
          if(r<.084)continue
          const fog=g.weather.wet>.25?0xbaeeff:g.weather.ice>.3?0xf3fcff:0xeef4ff
          p.at(tr.frame(s),x,.11+age*(2.84+w*2.81))
          // Two crossed puffs, the brightest at the tyre contact patch.
          p.put('rubber',fog,0,0,0,r*1.38,r,1,0,0,a*3.14)
          if(!fx.eco)p.put('rubber',fog,side*.1,.12,0,r,r*1.36,1,0,.96*side,d*5)
          if(age<.049)p.put('glare',hue,0,0,.11,r*1.6,r,1)
       }
       if(pts.length>1){
          fx.ink.line(pts,.179,hue,.65,false)
          fx.light.line(pts,.089,inner[level],.81,false)
       }
       if(!c.turbo&&!active)continue
       const duration=c.turbo?clamp(c.turbo*6):amount
       const q=contact(c,side)
       const spray=c.turbo?4.7:2.67
       if(c.turbo){
          // Tapered tinted plasma from each exhaust. Only the hot core is
          // additive, so the violet and gold stay saturated even in daylight.
          for(let ray=0;ray<3;ray++){
             const stream=[]
             const rise=(.46+ray*.107)*side
             for(let i=0;i<13;i++){
                const u=i/12,d=u*(6.9+level*1.28+Math.sin(t*39+ray)*.74)
                const s=c.s-d-1.77
                const offset=side*(.677+d*(.042+ray*.029))+(1-u)*Math.sin(c.yaw)*1.83
                const pt=fx.point(s,c.x+offset-d*c.vx*.008,c.h+.46+rise*u*.46+u*Math.sin(u*7.6+t*19+ray*2.09)*.16)
                pt.a=(1-u)*duration;stream.push(pt)
             }
             fx.ink.line(stream,ray?.142:.71,hue,.85,false)
             fx.light.line(stream,ray?.064:.286,ray?hue:inner[level],.92,false)
             if(!ray)fx.light.line(stream,.133,white,.96,false)
          }
       }
       const dots=g.reduced?3:fx.eco?7:16
       for(let k=0;k<dots;k++){
          const [a,b,d,w]=this.samples[k+17*j]
          const u=(t*(2.06+d)+a)%1,f=(1-u)*duration
          if(f<.04)continue
          p.at(tr.frame(q.s-u*(4+w*4.35)),q.x+side*(.31+b*u*spray),.11+u*(1-u)*(1.2+4.19*d)+c.h)
          const size=f*(.066+.117*w)
          p.put('core',k%3?hue:white,0,0,0,size,size*.7,size*(3+7*b),-.083,side*.184)
          if(k%3===0&&!fx.eco){
             p.put('glare',hue,0,0,0,size*7,size*7,1)
             p.put('core',inner[level],0,0,0,size*2.4,size*.36,size,.12,.04,t*4)
             p.put('core',white,0,0,0,size*.27,size*2.4,size,.12,.04,t*4)
          }
       }
    }
 }
}
