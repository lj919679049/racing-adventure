import * as T from 'three'
import {Pool} from './pool.js'
import {TAU,clamp,ease,lerp,CARS,rng} from './data.js'
import {radial,PI2} from './mesh.js'
const PI=Math.PI,cos=Math.cos,sin=Math.sin
const warm=0xff8c17,ice=0x2dfcff,white=0xffffff,magenta=0xf73da4
const hash=x=>{const n=sin(x*14.1351)*7654.54;return n-Math.floor(n)}
// One dynamic triangle strip batch for trails, slashes, discharges and webs.
class Strokes{
 constructor(scene,additive){
    this.geo=new T.BufferGeometry()
    const n=54000
    this.v=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
    this.c=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage)
    this.geo.setAttribute('position',this.v);this.geo.setAttribute('color',this.c)
    this.mesh=new T.Mesh(this.geo,new T.MeshBasicMaterial({
      vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,
      blending:additive?T.AdditiveBlending:T.NormalBlending,fog:false
    }))
    this.mesh.renderOrder=additive?4:3
    this.mesh.material.forceSinglePass=true;this.mesh.frustumCulled=false
    this.p=new T.Vector3();this.q=new T.Vector3()
    this.a=new T.Vector3();this.b=new T.Vector3();this.col=new T.Color()
    this.n=0;scene.add(this.mesh)
 }
 vert(p,alpha){
    const k=this.n++
    this.v.setXYZ(k,p.x,p.y,p.z)
    this.c.setXYZW(k,this.col.r,this.col.g,this.col.b,alpha)
 }
 line(pts,width,tint,alpha,taper=true){
    if(pts.length<2||this.n+6*pts.length>=this.v.count)return
    this.col.set(tint)
    const p=this.p,q=this.q
    let opacity=0,qx,qy,qz
    for(let i=0;i<pts.length;i++){
       const v=pts[i],f=i/(pts.length-1)
       const gain=taper?Math.min(.015+f*5.4,1,.02+(1-f)*3.34):1
       this.a.subVectors(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)])
       this.b.subVectors(this.eye,v).cross(this.a).normalize().multiplyScalar(width*.5*gain)
       const aa=alpha*gain*(v.a??1)
       if(i){this.vert(p,opacity);this.vert(q,opacity)}
       qx=q.x;qy=q.y;qz=q.z
       p.copy(v).add(this.b);q.copy(v).sub(this.b)
       if(i){
         this.vert(p,aa)
         this.vert(p,aa);this.vert(this.a.set(qx,qy,qz),opacity);this.vert(q,aa)
       }
       opacity=aa
    }
 }
 draw(){
   this.geo.setDrawRange(0,this.n)
   for(const a of [this.v,this.c]){
      a.clearUpdateRanges()
      if(this.n){a.addUpdateRange(0,this.n*a.itemSize);a.needsUpdate=true}
   }
   this.mesh.visible=this.n>0
 }
}
export class Effects{
 constructor(scene){
    this.light=new Strokes(scene,true)
    this.ink=new Strokes(scene,false)
    const p=this.pool=new Pool(scene)
    const energy=(opt={})=>new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,...opt})
    const map=radial([[0,1],[.17,.62],[.37,.27],[.7,.075],[1,0]])
    p.add('glare','plane',energy({map}),730,true).renderOrder=2
    p.add('soft','plane',energy({map,opacity:.41}),410,true)
    p.add('core','spike',energy({opacity:.96}),690,true)
    p.add('chip','rock',new T.MeshLambertMaterial(),124,true)
    p.add('flare','spike',new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.72}),580,true)
    p.add('orbit','wire',energy({opacity:.85}),162,true)
    p.add('band','ring',energy({opacity:.57}),90,true)
    p.add('field','ball',energy({opacity:.085}),15,true)
    p.add('cage','ball',energy({wireframe:true,opacity:.28}),21,true)
    p.add('facet','rock',energy({wireframe:true,opacity:.37}),23,true)
    this.reset()
 }
 reset(){
    this.tail=[];this.list=[];this.shards=[];this.rand=rng(33)
 }
 event(e){
   if(e.id&&Math.abs(e.s-this.lastS)>65)return
   const f=this.rand
   let count=0,color=warm,duration=.57
   switch(e.kind){
     case 'splinters':count=22;break
     case 'bump':case 'rail':case 'crash':count=e.kind==='crash'?21:10;break
     case 'energy':count=10;color=0xffef42;break
     case 'pulse':case 'slam':duration=.76;count=53;break
     case 'hit':count=15;color=CARS[e.style].colors[4];break
     case 'land':case 'drift':color=0xfab88b;count=e.id?3:11;break
     case 'special':case 'boost':case 'pad':case 'slip':
       color=e.kind==='special'?this.color||ice:ice;count=21;break
     case 'slice':duration=.82;break
     case 'zap':duration=.31;break
     case 'finish':duration=1.6;break
     default:return
   }
   this.list.push({...e,duration})
   if(this.shards.length>344)return
   for(let i=0;i<count;i++){
      const a=f()*TAU,v=5+f()*18,chip=e.kind==='splinters',power=e.kind==='slam'||e.kind==='pulse'
      this.shards.push({s:e.s,x:e.x,h:e.h+.37,born:e.time,
        vx:cos(a)*v,vs:sin(a)*v+(power?48:chip?20:e.id?29:39),vh:f()*(power?30:18)+1,life:.21+f()*.55,
        color:i%4?color:chip?0x41283a:0xffefab,r:(chip?.29:.045)+f()*(chip?.53:.11),a,chip})
   }
 }
 point(s,x,h){
    const f=this.tr.frame(s)
    return new T.Vector3(f.x+x*f.cs,f.y+h+x*f.bank,f.z+x*f.sn)
 }
 laser(pts,color,width=.21,opacity=1){
    this.ink.line(pts,width*1.74,color,.67*opacity)
    this.light.line(pts,width,color,opacity)
    this.light.line(pts,width*.34,white,.85*opacity)
 }
 bolt(from,to,color,time,seed,amp=1,size=.2){
    const chain=[from]
    const n=15
    for(let j=1;j<n;j++){
      const a=j/n,z=seed+j+Math.floor(time*26)*37
      const v=from.clone().lerp(to,a)
      const gain=amp*sin(PI*a)
      v.x+=(hash(z)-.5)*gain*3;v.y+=(hash(z+91)-.5)*2.1*gain;v.z+=(hash(z-11)-.5)*gain*1.7
      chain.push(v)
    }
    chain.push(to)
    this.laser(chain,color,size)
 }
 wake(g){
   const q=g.p,t=g.time,p=this.pool,k=g.powers
   const power=k[3].active>0,nitro=!!(q.pad||k[0].active)
   const slip=!!k[2].active
   const color=power?this.color:slip?0xce80ff:q.drift>.4?warm:ice
   const width=power?.61:nitro?.33:.118
   const length=power?.58:nitro?.35:.19
   const front={x:q.x,s:q.s,h:q.h,yaw:q.yaw,roll:q.roll,time:t}
   if(q.restore>1.16||q.fall)this.tail=[]
   this.tail=this.tail.filter(a=>t-a.time<length)
   if(!this.tail.length||t-this.tail[0].time>.008)this.tail.unshift(front)
   if(q.v<16||q.fall)return
   for(const side of [-1,1]){
      const lines=this.tail.map(a=>{
        const pt=this.point(a.s-1.04,a.x+side*.87+a.yaw,a.h+.43+side*.7*Math.sin(a.roll))
        pt.a=1-(t-a.time)/length
        return pt
      })
      this.laser(lines,color,width,nitro||power?.91:.5)
   }
   if(nitro||power||q.drift>.25){
     p.at(this.tr.frame(q.s),q.x,q.h)
     for(const side of [-1,1]){
       const x=side*.74+q.yaw*1.81,u=sin(t*24+side)*.21
       p.put('glare',color,x,.42,1.93,2.08,1.42,1)
       p.put('flare',color,x+q.yaw*.64,.42,2.41,.49,.31,2.35+u,0,q.yaw)
       p.put('core',white,x,.42,2.07,.29,.23,1.39+u,0,q.yaw)
       for(let j=0;j<7;j++){
         const r=(t*3.7+j*.152)%1
         p.put('core',j%2?color:white,x+side*(hash(j)-.32)*r*1.76,.21+r*hash(j+124)*1.55,1+r*6.3,.06,.045,r*.9,0,side*.086)
       }
     }
   }
   if((slip||q.shield)&&!power){
     p.at(this.tr.frame(q.s),q.x,q.h+.49)
     p.put('field',0x8b48ff,0,0,0,4.87,3.57,5.58)
     p.put('facet',0x598eff,0,0,0,5.41,3.87,5.7,0,t*1.31)
     for(const j of [0,1,2])p.put('orbit',0xba7aff,0,0,0,4.9,5.85,5.7,PI2+.35*sin(t*4+j*2),.14*j,.2)
   }
 }
 shardsDraw(t){
   const p=this.pool
   this.shards=this.shards.filter(q=>t-q.born<q.life)
   for(const q of this.shards){
      const a=t-q.born,f=1-a/q.life
      const x=q.x+q.vx*a,h=q.h+q.vh*a-21*a*a,s=q.s+q.vs*a
      if(s<this.lastS-14||h<-.3)continue
      p.at(this.tr.frame(s),x,h)
      const r=q.r*f
      if(q.chip)p.put('chip',q.color,0,0,0,r,r*.82,r*1.51,a*6,q.a+a*5,q.a+a)
      else p.put('core',q.color,0,0,0,r,r*.94,r*7,-a*.61,q.vx*.031)
   }
 }
 burst(e,t,g){
    const a=t-e.time,u=clamp(a/e.duration),k=1-u,p=this.pool
    if(e.kind==='slam'||e.kind==='pulse'){
       const slam=e.kind==='slam',color=slam?this.color:0xff9021
       const s=e.s+a*(slam?62:47)
       const x=lerp(e.x,0,ease(a*1.8))
       p.at(this.tr.frame(s),x,.37)
       for(let j=0;j<3;j++){
         const r=2+Math.sqrt(u)*(slam?55:36)-j*2.5
         if(r<.2)continue
         p.put(j===0?'band':'orbit',j===1?white:color,0,.2+j*.17,0,r,r,r*k,PI2)
       }
       p.put('glare',color,0,.1,0,43*k,13*k,1,-1.18)
       for(let j=0;j<(slam?44:24);j++){
         const v=j*2.515,dist=(slam?4.7:3.1)+Math.sqrt(u)*(slam?16:12)*hash(j+32)
         const h=(slam?18:8)*(hash(j+7)*.66+.43)*sin(PI*u)
         p.put('flare',j%4?color:white,dist*cos(v),h*.28,dist*sin(v),1.32*k,h,1.32*k,.48*sin(v),0,-.48*cos(v))
         p.put('core',white,dist*cos(v),h*.32,dist*sin(v),.45*k,h*.86,.45*k,.48*sin(v),0,-.48*cos(v))
       }
    }
    if(e.kind==='slice'){
       const s=g.p.s+5+a*74
       for(const side of [-1,1]){
         const pts=[]
         for(let j=0;j<=33;j++){
            const r=j/33- .5
            pts.push(this.point(s+cos(r*PI)*6,side*r*(19+12*u),1.78+side*sin(5*a)*.54+r*13))
         }
         this.laser(pts,side>0?0xff411f:0xffa71c,1.42*k+.2,k+.23)
       }
    }
    if(e.kind==='zap'){
       const q=g.p
       this.bolt(this.point(q.s,q.x,q.h+1),this.point(q.s+17+u*32,e.side*9,2),this.color,a,e.s,1.61,.53*k+.11)
    }
    if(e.kind==='pad'||e.kind==='boost'||e.kind==='drift'||e.kind==='special'){
       p.at(this.tr.frame(g.p.s),g.p.x,g.p.h+1)
       p.put('orbit',e.kind==='special'?this.color:ice,0,0,-6+u*11,3+u*11,3+u*11,6*k)
    }
 }
 tornado(g,u,fade){
    const p=this.pool,q=g.p,t=g.time
    for(let j=0;j<7;j++){
       const pts=[]
       for(let n=0;n<=42;n++){
          const r=n/42,theta=j*2.4+t*7.9-r*12.75
          const s=q.s+r*28-4.6
          const radius=(2.47+r*5.72)*(1+.082*sin(r*11-t*17))
          const x=q.x*(1-r*.7)+radius*cos(theta)
          const h=q.h+.64+radius*sin(theta)*.91
          pts.push(this.point(s,x,h))
       }
       this.laser(pts,[0x0097ff,0x39eeff,0xecffff][j%3],(j%3?.27:.73)*fade,.69)
    }
    p.at(this.tr.frame(q.s),q.x,q.h+.54)
    for(let j=0;j<55;j++){
       const r=(j*.193+t*.86)%1
       const a=j*2.4+t*8.6+r*8.7,R=2.8+r*5
       p.put('core',j%3?ice:white,cos(a)*R,sin(a)*R,-r*14,.13,.08,1.64,.42*cos(a),.78*sin(a))
    }
    for(let j=0;j<4;j++){
       const r=(j*.25-t*1.5)%1+1
       const a=r%1
       p.put('orbit',j%2?ice:0x1785ff,0,0,-a*21,4.84+a*12,4.94+a*12,9.3*fade,.16*sin(t*3+j),-.12)
    }
 }
 slicer(g,u,fade){
   const q=g.p
   for(const side of [-1,1]){
      for(let j=0;j<4;j++){
         const pts=[]
         for(let i=0;i<22;i++){
            const r=i/21,k=r*(1.2+j*.34)
            pts.push(this.point(q.s+1.55-k*(4.61-r*2.44),q.x+side*(.74+(5.03+j*.58)*r),q.h+.59+r*r*(j*.64+1.27)+.47*r*cos(6.7*u)))
         }
         this.laser(pts,j===0?0xfff538:0xff2116,(j===0?.6:.22)*fade)
      }
   }
 }
 burner(g,u,fade){
   const q=g.p,z=g.wallSide,p=this.pool
   const t=g.time
   for(let j=0;j<5;j++){
      const pts=[]
      for(let n=0;n<=35;n++){
         const r=n/35,s=q.s-7+r*43
         const a=TAU*r*1.58+j*2.4+t*5.74
         const w=2.4+r*4
         pts.push(this.point(s,z*(this.tr.at(s).w-1.23)-z*w*(1+cos(a))*.85,3.74+sin(a)*w))
      }
      this.laser(pts,j%2?0xff4b06:0xffbf04,fade*(j%2?.72:.31),.91)
   }
   for(let j=0;j<81;j++){
      const r=(j*.378+t*1.7)%1
      const s=q.s+23-r*31
      const f=this.tr.frame(s)
      const h=(.51+hash(j*1.34))*(2.14+sin(t*21+j)*1.58)
      p.at(f,z*(f.w-.65-(j%4)*.51),.35)
      p.put('flare',j%3?0xff4800:0xff9400,0,h*.51,0,.86,h*1.8*fade,.72,.41,0,z*.56)
      p.put('core',0xffdf27,0,h*.28,0,.52,h*fade,.45,.41,0,z*.56)
      if(j%4===0)p.put('glare',0xff6204,0,h*.73,0,6.1*fade,h*3,1)
   }
 }
 electric(g,u,fade){
    const q=g.p,p=this.pool,t=g.time
    const a=this.point(q.s,q.x,q.h+.71)
    for(const dir of [-1,1]){
       const s=q.s+13+sin(u*8.5)*5
       const b=this.point(s,dir*10.7,5.12+4.71*cos(u*13.42+dir))
       const c=this.point(s+16,-dir*7.42,1.47)
       this.bolt(a,b,0x0ce8ff,t,dir*134,1.23,.341*fade)
       this.bolt(b,c,0x1a87ff,t,dir*236,2.3,.33*fade)
       this.bolt(this.point(q.s+2,q.x+dir*1.41,q.h+.51),this.point(q.s-4.85,-dir*3,2),0x00f9ff,t,dir*5,.66,.19*fade)
       p.at(this.tr.frame(q.s),q.x,q.h+.62)
       p.put('orbit',ice,0,0,0,5.71,5.71,4.83,PI2+sin(t*7),.56,t*5)
       p.put('glare',ice,dir*1.64,0,.24,4.31,5.76)
    }
    p.put('field',0x56d3ff,0,0,0,4.19,3.53,5.3)
 }
 web(g,u,fade){
    const n=14,q=g.p
    const base=this.point(q.s+1.23,q.x,q.h+1.24)
    let prev=[]
    for(let j=0;j<7;j++){
       const t=(j+.24)/7
       const r=1.7+Math.pow(t,.81)*14.86+sin(t*12-u*5)*.4
       const ring=[]
       for(let i=0;i<=n;i++){
          const a=i/n*TAU+.2*sin(u*2.3)
          const w=r*cos(a),h=3.2+sin(a)*r*.72
          const s=q.s+t*24+6+sin(t*12-u*6)*1.42
          const end=this.point(s,q.x*(1-t)+w,h)
          if(i!==n){
            const start=j?prev[i]:base
            this.ink.line([start,end],.24*fade,0x96074b,.87,false)
            this.light.line([start,end],.105*fade,0xff9cdf,.89,false)
          }
          if(i){
             const last=ring[i-1],middle=end.clone().lerp(last,.5)
             middle.lerp(base,.072)
             this.ink.line([last,middle,end],.154*fade,0xd71156,.86,false)
             this.light.line([last,middle,end],.084*fade,0xff82bd,1,false)
          }
          ring.push(end)
       }
       prev=ring
    }
    for(let j=0;j<5;j++){
       const a=u*3.43+j*TAU/5,pts=[]
       for(let i=0;i<25;i++){
          const r=i/24,x=q.x+(2.6+4.3*r)*cos(a+1.82*r)
          pts.push(this.point(q.s-3+6*r,x,2.12+(2.16+3.13*r)*sin(a+1.82*r)))
       }
       this.laser(pts,magenta,.26*fade)
    }
 }
 armor(g,u,fade){
    const p=this.pool,q=g.p
    const phase=u%1.69
    p.at(this.tr.frame(q.s),q.x,q.h+.58)
    p.put('field',0x8744e9,0,0,0,5.96,4.97,6.54)
    p.put('facet',0xc762ff,0,0,0,5.02,4.7,5.9,-.16,u*1.13)
    for(const side of [-1,1]){
       for(let j=0;j<4;j++){
          const pts=[]
          const x=q.x+side*(2.19+j*.42)
          for(let n=0;n<15;n++){
             const r=n/14,a=PI*r
             pts.push(this.point(q.s+5*r-3.12,x+side*sin(a)*(1.6+j*.51),q.h+.19+(3+j*.55)*sin(a)))
          }
          this.laser(pts,j===0?0xf8fc35:0xa957ff,(j%2?.31:.56)*fade,.82)
       }
    }
    if(phase<.65&&u<4.12){
       p.at(this.tr.frame(q.s),q.x,.069)
       const size=5.8+q.h*2.7
       p.put('band',0xffd12c,0,0,0,size,size,3,PI2)
       p.put('glare',0xc629ff,0,.14,0,size*1.61,size*1.61,1,-PI2)
       this.bolt(this.point(q.s,q.x,18),this.point(q.s,q.x,q.h+1),0xc763ff,u,217,1.94,.55)
    }
 }
 update(g,camera,dt,eco){
   const p=this.pool,t=g.time,q=g.p
   this.lastS=q.s;this.tr=g.road;this.color=g.spec.colors[4]
   p.reset()
   for(const k of [this.ink,this.light]){k.eye=camera.position;k.n=0}
   this.wake(g)
   if(g.powers[3].active){
      const u=t-g.special.at,fade=clamp(Math.min(g.powers[3].active*3.61,.42+u*4.2))
      this[['tornado','slicer','burner','electric','web','armor'][g.model]](g,u,fade)
   }
   this.list=this.list.filter(e=>t-e.time<e.duration)
   for(const e of this.list)this.burst(e,t,g)
   for(const c of g.cars){
     if(!c.id||c.s<q.s-12||c.s>q.s+75||c.finish)continue
     p.at(this.tr.frame(c.s),c.x,c.h+.74)
     if(c.web){
        p.put('cage',magenta,0,0,0,5.37,4,5.7,.51,0)
        p.put('glare',magenta,0,0,0,6,5,1)
     }
     if(c.shock){
        this.bolt(this.point(c.s-2,c.x-2,c.h+.35),this.point(c.s+1,c.x+2,c.h+3),ice,t,c.id,.57,.16)
        p.put('glare',ice,0,0,0,4.91,5.2,1)
     }
     if(c.flash||c.ember)p.put('glare',c.ember?warm:0xff4136,0,.45,1.56,6.53,4.13,1)
   }
   this.shardsDraw(t)
   this.light.draw();this.ink.draw()
   p.end()
 }
}
