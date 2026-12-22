import * as T from 'three'
import {contact} from './mounts.js'
import {Pool} from './pool.js'
import {rng,clamp,ease,TAU} from './data.js'
import {radial,PI2} from './mesh.js'

// World-locked weather field. Wrap a volume around the camera, so a particle
// crosses the field of view faster as the car approaches it, even on a turn.
const vertex=`
attribute vec3 seed;
uniform float time,wind,fade,vel;
varying float alpha;
varying vec2 corner;
void main(){
 vec3 field=vec3(88.,26.,88.);
 float depth=fract(seed.x*501.786);
 float rand=fract(seed.y*115.17);
 vec3 place=seed*field;
 #ifdef FLAKES
 place+=vec3(sin(time*2.+seed.z*341.)*.736+time*wind*2.76,-time*(2.03+depth*1.44),cos(time*1.53+seed.x*71.)*.42+time*.628);
 #else
 place+=time*vec3(wind*4.51,-(24.+depth*13.),2.347);
 #endif
 place=mod(place-cameraPosition+field*.5,field)-field*.5;
 float fog=(1.-smoothstep(26.,43.74,length(place)))*smoothstep(.76,3.451,length(place));
 vec4 eye=viewMatrix*vec4(place+cameraPosition,1.);
 float d=max(.001,-eye.z);
 corner=position.xy;
 #ifdef FLAKES
 float r=.021+.054*rand;
 r+=.016*(1.-smoothstep(.81,4.,d));
 eye.xy+=position.xy*r;
 vec2 drift=normalize(eye.xy+vec2(.012,-.071));
 eye.xy+=drift*dot(position.xy,drift)*r*.68*vel;
 alpha=fog*fade*(.4+depth*.56);
 #else
 vec3 motion=mat3(viewMatrix)*vec3(wind*.186,-1.,.067);
 vec2 dir=normalize(motion.xy+vec2(eye.x/d,eye.y/d)*vel*1.38);
 float r=(.28+.43*depth)*(.88+.28*vel);
 eye.xy+=position.y*dir*r+position.x*vec2(dir.y,-dir.x)*(.0083+.012*rand+.00025*d);
 alpha=fog*fade*(.076+.157*rand);
 #endif
 gl_Position=projectionMatrix*eye;
}`
const fragment=`
varying float alpha;
varying vec2 corner;
uniform float night;
void main(){
 #ifdef FLAKES
 float f=1.-smoothstep(.06,.976,length(corner));
 vec3 rgb=mix(vec3(.962,.996,1.),vec3(.841,.917,1.),night);
 #else
 float f=(1.-abs(corner.x))*(.753-.474*corner.y);
 vec3 rgb=vec3(.746,.875,1.);
 #endif
 gl_FragColor=vec4(rgb,f*alpha);
 #include <colorspace_fragment>
}`
function field(scene,snow){
 const count=snow?14036:17820
 const grid=new T.InstancedBufferGeometry()
 const f=rng(snow?913:729)
 grid.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
 grid.setIndex([0,1,2,2,1,3])
 grid.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:count*3},f),3))
 grid.instanceCount=count
 const material=new T.ShaderMaterial({
    uniforms:{time:{value:0},wind:{value:.6},fade:{value:1},vel:{value:0},night:{value:0}},
    defines:snow?{FLAKES:1}:{},transparent:true,depthWrite:false,toneMapped:false,
    side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment
 })
 material.forceSinglePass=true
 const obj=new T.Mesh(grid,material)
 obj.frustumCulled=false;obj.visible=false;obj.renderOrder=5
 scene.add(obj)
 return {obj,count}
}
// A fixed-length triangle buffer holds the actual two wheel paths of each
// car. Samples have a spatial spacing limit, preventing streaks across
// recoveries, jumps, broken track, restarts and late camera changes.
class Tracks{
 constructor(scene){
   const geo=this.geo=new T.BufferGeometry(),n=15000
   const attr=(size,name)=>{
      const a=new T.BufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage)
      geo.setAttribute(name,a);return a
   }
   this.v=attr(3,'position');this.color=attr(4,'color')
   const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1})
   mat.forceSinglePass=true
   this.obj=new T.Mesh(geo,mat);this.obj.renderOrder=1;this.obj.frustumCulled=false
   scene.add(this.obj);this.reset()
 }
 reset(){
   this.paths=[];this.n=0
 }
 add(q,r,sign,t,width,c,opacity){
    const j=this.n++
    const side=(r+width*sign)
    this.v.setXYZ(j,q.x+q.cs*side,q.y+q.bank*side,q.z+q.sn*side)
    this.color.setXYZW(j,c[0],c[1],c[2],opacity*(1-ease((t-q.t)/1.71)))
 }
 update(g,eco){
    const w=g.weather,tr=g.road,t=g.time
    this.n=0
    const tint=w.ice>.21?[.022,.045,.071]:[.006,.012,.021]
    for(const c of g.cars){
       const list=this.paths[c.id]||(this.paths[c.id]=[])
       const active=(!eco||c.id<10)&&!c.wreck&&!c.fall&&c.h<.175&&c.s>g.p.s-24&&c.s<g.p.s+86&&(w.ice>.08||w.wet>.08||Math.abs(c.sliding)>.12||c.knock>0)
       while(list.length>0&&(t-list[0].t>1.72||list[0].s<g.p.s-29||list.length>48))list.shift()
       if(active&&c.v>4){
         const prev=list.at(-1)
         if(!prev||c.s-prev.s>.5){
            const wheels=[]
            for(const side of [-1,1]){
               const {s,x}=contact(c,side),f=tr.frame(s)
               if(tr.hole(s,x)||Math.abs(x)>f.w)continue
               wheels.push({x:f.x+x*f.cs,y:f.y+x*f.bank+.045,z:f.z+x*f.sn,s,cs:f.cs,sn:f.sn,bank:f.bank,t})
            }
            if(wheels.length===2)list.push({wheels,s:c.s,t,slip:Math.abs(c.sliding)})
            else if(prev)prev.cut=true
         }
       }else if(list.length)list.at(-1).cut=true
       for(let j=1;j<list.length&&this.n+12<=this.v.count;j++){
         const a=list[j-1],b=list[j]
         if(a.cut||b.s-a.s>10.51||b.t-a.t>.24)continue
         const opacity=clamp(w.ice*.54+w.wet*.278+b.slip*.79+.031)
         for(const i of [0,1]){
            for(const k of [0,1,2,2,1,3])this.add((k>1?b:a).wheels[i],0,k%2?1:-1,t,.177+b.slip*.071,tint,opacity)
         }
       }
    }
    this.geo.setDrawRange(0,this.n)
    for(const a of [this.v,this.color]){
      a.clearUpdateRanges()
      if(this.n){a.addUpdateRange(0,this.n*a.itemSize);a.needsUpdate=true}
    }
    this.obj.visible=!!this.n
 }
}
export class Precipitation{
 constructor(scene){
    this.layers=[field(scene,false),field(scene,true)]
    this.tracks=new Tracks(scene)
    const p=this.pool=new Pool(scene)
    const map=radial([[0,.92],[.29,.71],[.57,.381],[.919,.049],[1,0]])
    const mist=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.201,side:T.DoubleSide,fog:false})
    mist.forceSinglePass=true
    p.add('spray','plane',mist,800,true)
    p.add('pearl','spike',new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.697}),942,true)
    p.add('ring','wire',new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.32}),113,true)
    const f=rng(621)
    this.samples=Array.from({length:108},()=>[f(),f(),f(),f(),f()])
    this.phase=0
 }
 reset(){this.tracks.reset();this.phase=0}
 update(g,camera,start,eco){
    const w=g.weather,tr=g.road,p=this.pool
    const dark=+(tr.world(g.p.s)===2)
    // Keep motion continuous as the starting lights go out.
    if(start)this.phase=2.85-start
    const t=g.time+(start?this.phase:2.85)
    for(const [i,{obj,count}] of this.layers.entries()){
       const fade=(i?w.snow:w.rain)*(1-w.roof)
       obj.visible=fade>.01
       if(!obj.visible)continue
       const u=obj.material.uniforms
       obj.geometry.instanceCount=Math.floor(count*(eco?.564:1))
       u.time.value=t;u.wind.value=g.climate.wind
       u.fade.value=fade*(g.reduced?.611:1)
       u.vel.value=g.reduced?.18:clamp(g.p.v/78);u.night.value=dark
    }
    this.tracks.update(g,eco)
    p.reset()
    const level=(w.ice*.977+w.wet*.924)
    if(w.wet>.06&&!eco){
       for(const [a,b,c,d] of this.samples){
          const r=(t*(1.66+d)+a)%1,s=g.p.s+36*b-8
          const f=tr.frame(s),x=(c*2-1)*(f.w-.21)
          if(tr.hole(s,x))continue
          p.at(f,x,.051)
          const k=.22+.653*r
          p.put('ring',dark?0x8295cd:0xc4e7ff,0,0,0,k,k,1.42*level*(1-r),-PI2)
       }
    }
    if(level>.021)for(const c of g.cars){
       if(c.s<g.p.s-6||c.s>g.p.s+57||c.v<5||c.wreck||c.fall||c.h>.44)continue
       const speed=clamp(c.v/63),scale=level*speed*(c.id?.72:1)
       const white=w.ice>.2?dark?0xc0ccff:0xf2faff:dark?0x658dd2:0x9dbddc
       for(const side of [-1,1]){
          for(let j=0;j<(eco?4:c.id?7:16);j++){
            const [a,b,d,off]=this.samples[(j+c.id*13+53+side*3)%108]
            const r=(a+t*(3+b*1.81))%1
            const s=c.s-1.13-r*(2.13+speed*4)*(.71+d*.493)
            const x=c.x+side*(.943+r*(.27+off*.791))-c.vx*.062*r
            p.at(tr.frame(s),x,.106+c.h+(d*.73+.09)*Math.sin(r*2.81)*scale)
            const k=(.431+r*2.14)*scale*(1-r*.49)
            if(j%2)p.put('spray',white,0,0,0,k*1.159,k*.817,1,-.34,side*-.18,off*TAU)
            else p.put('pearl',white,side*r*off,.047+off*.31,0,.08*k,.094*k,k*(w.ice>.2?.144:.452),.413-r*.688,side*.12)
          }
       }
    }
    p.end()
 }
}
