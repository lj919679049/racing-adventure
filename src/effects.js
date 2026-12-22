import * as T from 'three'
import {DriftFX} from './drift-fx.js'
import {DRIFT_COLORS} from './driving.js'
import {bindDuel,duelFx,propFx} from './duel-fx.js'
import {Pool} from './pool.js'
import {WeaponFX} from './weapon-fx.js'
import {linkFX} from './link-fx.js'
import {Airflow} from './airflow.js'
import {engineFX,shockFront} from './hammer.js'
import {Transonic} from './transonic.js'
import {Combustion} from './combustion.js'
import {spear} from './maneuvers.js'
import {TAU,clamp,ease,lerp,CARS,rng} from './data.js'
import {radial,PI2} from './mesh.js'
const gTone=id=>[0x55f0ff,0x77e2ff,0xff6d10,0x15e7ff,0xff3674,0xffb917,0xff1748,0xffbf18][id]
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
    this.airflow=new Airflow(scene)
    this.transonic=new Transonic(scene)
    this.combustion=new Combustion(scene)
    this.light=new Strokes(scene,true)
    this.ink=new Strokes(scene,false)
    const p=this.pool=new Pool(scene)
    bindDuel(p)
    this.weapon=new WeaponFX(scene,this)
    this.drift=new DriftFX(p)
    const energy=(opt={})=>new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,...opt})
    const map=radial([[0,1],[.17,.62],[.37,.27],[.7,.075],[1,0]])
    p.add('glare','plane',energy({map}),730,true).renderOrder=2
    p.add('soft','plane',energy({map,opacity:.41}),410,true)
    p.add('core','spike',energy({opacity:.96}),690,true)
    p.add('flare','spike',new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.72}),580,true)
    p.add('orbit','wire',energy({opacity:.85}),162,true)
    p.add('band','ring',energy({opacity:.57}),90,true)
    p.add('field','ball',energy({opacity:.085}),15,true)
    p.add('cage','ball',energy({wireframe:true,opacity:.28}),21,true)
    p.add('facet','rock',energy({wireframe:true,opacity:.37}),23,true)
    this.reset()
 }
 reset(){
    this.drift.reset();this.tail=[];this.list=[];this.shards=[];this.rand=rng(33)
 }
 event(e){
   if(e.id&&Math.abs(e.s-this.lastS)>65)return
   const f=this.rand
   let count=0,color=warm,duration=.57
   switch(e.kind){
     case 'linkFire':case 'linkHit':case 'linkGate':case 'linkLand':duration=.46;count=22;color=this.color||ice;break
     case 'gust':duration=.29;count=14;color=ice;break
     case 'wreck':duration=.52;count=35;color=e.style===6?0xff4b24:e.style===0?ice:0xffbb22;break
     case 'prop':duration=e.object==='drums'?.71:.43;count=e.object==='drums'?36:14;color=e.object==='glass'?ice:e.object==='cache'?0xffc221:warm;break
     case 'parry':case 'counter':case 'revive':case 'rebuild':count=32;color=ice;duration=.56;break
     case 'struck':case 'dent':count=22;color=magenta;duration=.44;break
     case 'merge':duration=1.26;count=26;color=0xffcf3b;break
     case 'thrust':duration=.47;count=18;color=0xff273d;break
     case 'splinters':count=e.heavy?24:14;break
     case 'bump':case 'rail':case 'crash':count=e.kind==='crash'?21:10;break
     case 'energy':count=10;color=0xffef42;break
     case 'slam':duration=.76;count=53;break
     case 'hit':count=15;color=CARS[e.style].colors[4];break
     case 'drift':case 'charge':color=DRIFT_COLORS[e.tier];count=e.kind==='drift'?25:10;duration=.31;break
     case 'land':color=0xfab88b;count=e.id?3:11;break
     case 'special':case 'boost':case 'pad':case 'slip':
       color=e.kind==='special'?this.color||ice:ice;count=21;break
     case 'detonate':color=gTone(e.model);duration=.341;count=e.model===5?42:17;break
     case 'slice':return
     case 'zap':duration=.31;break
     case 'finish':duration=1.6;break
     default:return
   }
   this.list.push({...e,duration})
   if(this.shards.length>344)return
   for(let i=0;i<count;i++){
      const a=f()*TAU,v=5+f()*18,power=['slam','detonate','wreck','splinters','prop','rebuild','revive','parry','counter','dent','struck'].includes(e.kind)
      this.shards.push({s:e.s,x:e.x,h:e.h+.37,born:e.time,
        vx:cos(a)*v,vs:sin(a)*v+(power?74:e.id?29:39),vh:f()*(power?30:18)+1,life:.21+f()*.55,
        color:i%4?color:0xffefab,r:.045+f()*.11,a})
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
    if(amp>.96&&!this.eco){
      // Fork short secondary discharges off two actual kink points.
      for(const k of [4,9]){
         const edge=chain[k],far=chain[k+4].clone()
         const j=seed+k*13.1+Math.floor(time*19)
         far.x+=(hash(j)-.5)*amp*7.36
         far.y+=(hash(j+34)-.13)*amp*4.52
         far.z+=(hash(j+95)-.51)*amp*4.12
         const a=edge.clone().lerp(far,.439),b=edge.clone().lerp(far,.642)
         a.y+=amp*.621;b.x-=amp*.38
         this.light.line([edge,a,b,far],size*.327,color,.96)
         this.light.line([edge,a,b,far],size*.143,white,.91)
      }
    }
 }
 // Short, curved showers of incandescent fragments follow the actual
 // separation points of the tracked car, even during the exit ramp.
 shearing(g){
   const focus=g.focus
   if(!focus||focus.weight<.01)return
   const p=this.pool
   for(const q of g.damage.items){
      if(q.owner!==focus.hit.id||q.age>.254||!['panel','frame','hull'].includes(q.kind))continue
      const heat=ease((.254-q.age)/.185)*focus.weight
      const panel=q.kind==='panel'
      const tint=panel?0xff7621:0xffbe40
      const angle=q.ay+q.az*.51
      const x=q.x+(panel?-q.side*.27:.51)*cos(angle),h=q.h+.082,s=q.s+.33*sin(angle)
      p.at(this.tr.frame(s),x,h)
      p.put('glare',tint,0,0,0,1.923*heat,.72*heat,1)
      const count=this.eco?3:7
      for(let j=0;j<count;j++){
         const seed=13.531*q.id+j,age=q.age-.057*hash(seed)
         if(age<.001)continue
         const theta=seed*5.67,v=5+19*hash(seed+147)
         const reach=Math.min(.044,age*.66)
         const path=[]
         for(let n=0;n<4;n++){
            const t=age-reach*(1-n/3)
            path.push(this.point(s-((q.vs*.21+17*hash(seed-54))*t),
               x+(cos(theta)*v-q.vx*.47)*t,h+(sin(theta)*v-q.vy*.27)*t-17*t*t))
         }
         this.light.line(path,.049+j*.005,tint,heat)
         this.light.line(path,.021,white,heat*.93)
      }
   }
 }
 wake(g){
   const q=g.p,t=g.time,p=this.pool,k=g.powers
   const power=g.attacking,nitro=!!(q.pad||k[0].active)
   const slip=!!k[2].active
   const color=power?this.color:slip?0xce80ff:ice
   const width=power?.61:nitro?.33:.118
   const length=power?.58:nitro?.35:.19
   const front={x:q.x,s:q.s,h:q.h,yaw:q.yaw,roll:q.roll,time:t}
   if(q.restore>1.16||q.fall)this.tail=[]
   this.tail=this.tail.filter(a=>t-a.time<length)
   if(!this.tail.length||t-this.tail[0].time>.008)this.tail.unshift(front)
   if(g.overdrive||power&&(g.model===1||g.model===5))return
   if(q.v<16||q.fall||q.skid||q.turbo||q.rebuild)return
   for(const side of [-1,1]){
      const lines=this.tail.map(a=>{
        const pt=this.point(a.s-1.04,a.x+side*.87+a.yaw,a.h+.43+side*.7*Math.sin(a.roll))
        pt.a=1-(t-a.time)/length
        return pt
      })
      this.laser(lines,color,width,nitro||power?.91:.5)
   }
   if(nitro||power){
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
   if((slip||q.shield)&&!power&&!q.rebuild){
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
      p.put('core',q.color,0,0,0,r,r*.94,r*7,-a*.61,q.vx*.031)
   }
 }
 burst(e,t,g){
    const a=t-e.time,u=clamp(a/e.duration),k=1-u,p=this.pool
    if(e.kind==='prop')return propFx(this,e,u,g)
    if(['revive','counter','parry','rebuild','struck'].includes(e.kind)){
       const q=g.p,c=e.kind==='struck'?magenta:e.kind==='revive'?0x8affd6:ice
       p.at(this.tr.frame(q.s),q.x,q.h+.57)
       const w=2.36+8.96*Math.sqrt(u)
       p.put('orbit',c,0,0,0,w,w*.88,1,PI2)
       p.put('glare',c,0,.084,0,7.136*k,4.61*k,1)
       for(let j=0;j<4;j++){
          const a=j*1.57+t*3.66
          p.put('core',c,cos(a)*w*.42,.43+u,sin(a)*w*.42,.136*k,3.27*k,.17*k,.94*sin(a),0,-.94*cos(a))
       }
    }
    if(e.kind==='thrust'){
       const q=g.p
       for(let j=-2;j<=2;j++){
         const dx=j*1.73,pts=[]
         for(let i=0;i<14;i++){
           const z=i/13
           pts.push(this.point(q.s+1+(z+u*.86)*10.3,q.x+dx*(z+u*.68),q.h+.34+z*z*.694+.34*u))
         }
         this.laser(pts,j===0?0xff9447:0xff0331,.19*k+.04,.872*k)
       }
    }
    if(e.kind==='merge'){
       const q=g.p,pts=[],s=q.s+10+a*54
       for(let i=-22;i<=22;i++){
          const z=i/22
          pts.push(this.point(s-8*Math.abs(z),q.x*.66+z*(8+9*u),.481+z*z*6.57+2.14*Math.sin(z*3.17+u*8.11)))
       }
       this.laser(pts,0xffa00a,.738*k+.088,k)
       this.light.line(pts,1.841*k,0xffc312,.43*k)
       p.at(this.tr.frame(s),q.x*.66,1.36)
       p.put('glare',0xffc127,0,0,0,13*k,3.86*k,1)
    }
    if(e.kind==='wreck'||e.kind==='splinters'){
       const s=e.s+Math.min(93,g.p.v)*a*.77,sig=e.style===6?0xff2446:e.style===0?0x089dff:0xffac24
       p.at(this.tr.frame(s),e.x,e.h+.47+a*2.9)
       const strength=k*(1-(g.focus?.weight||0)*(g.focus?.hit.id===e.id?.31:.65))
       p.put('glare',sig,0,0,0,10.54*strength,7.26*strength,1)
       if(e.kind==='wreck'&&g.focus?.hit.id===e.id){
          const a=1.7+Math.sqrt(u)*7
          p.put('orbit',sig,0,0,-.36,a,a,1,.32,.46*e.side)
          for(let j=0;j<6;j++){
             const x=cos(j*2.4)*a*.34,y=sin(j*2.4)*a*.25
             p.put('smoke',0x393344,x,y,-.87,1.26+u,1.41+u,1)
          }
       }
       p.put('glare',0xffe7b9,0,0,.14,13*strength,1.016*strength,1)
       for(let i=0;i<(e.kind==='wreck'?21:9);i++){
          const b=i*2.4+e.x,r=(1.3+hash(i+9)*6)*Math.sqrt(u)
          const x=Math.cos(b)*r,y=Math.sin(b)*r*.78
          p.put('core',i%3?0xffb530:white,x,y,0,.064*strength,r*.79*strength,.124*k,0,0,b-PI2)
       }
    }
    if(e.kind==='slam'&&g.model===5)return shockFront(this,g,e,a)
    if(e.kind==='slam'){
       const color=this.color
       const s=e.s+a*62
       const x=lerp(e.x,0,ease(a*1.8))
       p.at(this.tr.frame(s),x,.37)
       for(let j=0;j<3;j++){
         const r=2+Math.sqrt(u)*55-j*2.5
         if(r<.2)continue
         p.put(j===0?'band':'orbit',j===1?white:color,0,.2+j*.17,0,r,r,r*k,PI2)
       }
       p.put('glare',color,0,.1,0,43*k,13*k,1,-1.18)
       for(let j=0;j<44;j++){
         const v=j*2.515,dist=4.7+Math.sqrt(u)*16*hash(j+32)
         const h=18*(hash(j+7)*.66+.43)*sin(PI*u)
         const height=h*.316
            p.put('flare',j%4?color:white,dist*cos(v),height*.379,dist*sin(v),.69*k,height,.83*k,.42*sin(v),0,-.42*cos(v))
            p.put('core',white,dist*cos(v),height*.32,dist*sin(v),.191*k,height*.81,.213*k,.43*sin(v),0,-.43*cos(v))
       }
       this.fissures(e,a,color)
    }
    if(e.kind==='zap'){
       const q=g.p
       this.bolt(this.point(q.s,q.x,q.h+1),this.point(q.s+17+u*32,e.side*9,2),this.color,a,e.s,1.61,.53*k+.11)
    }
    if(e.kind==='pad'||e.kind==='boost'||e.kind==='drift'||e.kind==='special'){
       if(e.id||g.powers[3].active&&e.kind!=='special')return
       p.at(this.tr.frame(g.p.s),g.p.x,g.p.h+1)
       const col=e.kind==='special'?this.color:e.kind==='drift'?DRIFT_COLORS[e.tier]:ice
       for(let i=0;i<5;i++){
          const path=[]
          for(let j=0;j<12;j++){
            const r=j/11,a=(i+.83*r)*TAU/5+u*1.75,radius=1.21+u*6.41
            path.push(this.point(g.p.s+6-u*11-r*1.1,g.p.x+radius*cos(a),g.p.h+.79+radius*sin(a)))
          }
          this.light.line(path,.136*k,col,.791*k)
       }
    }
 }
 fissures(e,age,color){
    const charge=ease(age/.316),u=1-ease((age-.23)/.44),limit=charge*62
    if(u<.021)return
    const lanes=this.eco?5:9
    for(let n=0;n<lanes;n++){
       const z=(n/(lanes-1)-.5)*2
       const pts=[]
       for(let j=0;j<=30;j++){
          const r=j/30,dist=r*61
          if(dist>limit+1)break
          const s=e.s+dist
          const x=lerp(e.x,0,ease(r*4))+z*(1.5+11*ease(r*3.1))+(hash(j+n*78)-.5)*2.26
          const p=this.point(s,x,.076)
          p.a=clamp((limit-dist)*.312)*u
          if(j>0&&j%4===0){
             const side=this.point(s+1.94,x+(n%2?1:-1)*3.34,.076)
             this.ink.line([p,side],.231,0x150d22,.827*u,false)
             this.light.line([p,side],.082,color,u,false)
          }
          pts.push(p)
       }
       this.ink.line(pts,.831,0x14102d,.831)
       this.ink.line(pts,.373,color,.872)
       this.light.line(pts,.096,0xfff6d8,1)
    }
 }
 tornado(g,u,fade){
    const p=this.pool,q=g.p,t=g.time
    // Travel down the pressure funnel in filaments of different lifetimes.
    p.at(this.tr.frame(q.s),q.x,q.h+.52)
    for(let j=0;j<(this.eco?10:22);j++){
       const pts=[],start=hash(j+18),phase=(start+t*(.651+.26*hash(j)))%1
       for(let n=0;n<=23;n++){
          const r=clamp(phase-n/23*(.21+.19*start))
          const a=j*2.39-r*9.18+u*6.91
          const R=(2.121+r*6.68)*(.847+.354*hash(j+212))*(1+.06*Math.sin(u*11+r*17))
          const s=q.s+25-r*29
          const pt=this.point(s,q.x*(.751+r*.249)+R*cos(a),q.h+.642+R*sin(a)*.82)
          pt.a=ease((1-r)*4.13)*ease(r*4.71)
          pts.push(pt)
       }
       this.light.line(pts,j%4?.063:.139,j%3?0xd8fbff:0x2cb9ff,.982*fade)
       if(j%4===0)this.ink.line(pts,.37,0x069bdd,.52*fade)
    }
    for(let j=0;j<63;j++){
       const r=(j*.193+t*1.19)%1
       const a=j*2.4+t*6.6+r*9.7,R=2.62+r*5
       p.put('core',j%3?ice:white,cos(a)*R,sin(a)*R,-r*16,.082,.055,1.271,.41*cos(a),.735*sin(a))
    }
 }
 deathDance(g,t,fade){
    const q=g.p,p=this.pool,d=g.swords
    if(!d)return
    const hot=0xfa0336,flame=0xff6236,power=d.spin*fade
    p.at(this.tr.frame(q.s),q.x,q.h+.126)
    p.put('glare',hot,0,0,0,9.27*fade,10.64*fade,1,-PI2)
    for(let k=-2;k<=2;k++){
       const blade=spear(k,d.reach,d.spread)
       const a=d.angle+q.yaw-Math.atan2(blade.sx,blade.ss)
       const l=Math.hypot(blade.sx,blade.ss)
       const pts=[]
       for(let j=0;j<=17;j++){
         const z=j/17,ang=a-z*d.spin*1.731
         const w=l+.53*z+.06*Math.sin(j*.73)
         pts.push(this.point(q.s+w*cos(ang),q.x-w*sin(ang),q.h+.456+.981*z*z))
       }
       this.ink.line(pts,.433,hot,power*.883)
       this.light.line(pts,.103,k?flame:white,power)
       p.put('glare',0xff2942,-l*sin(a),.439,-l*cos(a),1.113,.495)
       if(d.spin<.78){
          const x=blade.x*cos(d.angle+q.yaw)-blade.s*sin(d.angle+q.yaw)
          const z=blade.s*cos(d.angle+q.yaw)+blade.x*sin(d.angle+q.yaw)
          const line=[this.point(q.s+z,q.x+x,q.h+.529),pts[0]]
          this.light.line(line,.076,0xffe6b7,fade*(1-d.spin),false)
       }
    }
    if(power<.001)return
    for(let k=0;k<(this.eco?8:18);k++){
       const pts=[],depth=hash(43+k)
       for(let j=0;j<23;j++){
          const z=j/22
          const a=k*2.399+t*(7.41+depth*1.874)+z*2.832
          const r=2.755+depth*2+z*1.328
          const h=q.h+.096+(depth*3.428+.221)*z+.362*sin(t*11+k+z*4.32)
          const v=this.point(q.s+r*cos(a)+z*1.573,q.x+r*sin(a),h)
          v.a=.28+.716*ease(.49+cos(a))
          pts.push(v)
       }
       this.ink.line(pts,k%3?.118:.59,k%4?hot:0x7e0321,.943*power)
       this.light.line(pts,k%3?.042:.089,k%4?0xff2c33:0xffcb88,power)
    }
    for(let j=0;j<(this.eco?31:77);j++){
       const z=(j*.4761+t*.971)%1,a=j*2.4+t*5.53+z*6.53,r=2.61+z*3.41
       p.put('flare',j%4?hot:0xffc08c,r*cos(a),.22+z*5.1,-1.21+sin(a)*r,.149*power,.071,.47*power,z*.68,-a,.796)
    }
 }
 slipstream(g,t,fade){
    const p=this.pool,team=g.formation,q=g.p
    if(!team)return
    const sun=0xffbd23
    for(const wing of [team.left,team.right,{...q,side:0}]){
       const side=wing.side,energy=fade*(side?team.gain:1)
       if(energy<.01)continue
       for(let i=0;i<(this.eco?4:9);i++){
         const pts=[]
         for(let j=0;j<=31;j++){
            const v=j/31,z=-6.891+v*32.36,r=clamp((z-1)/19),a=i*2.399+v*9.3-t*5.21
            const x=lerp(wing.x,team.middle*.63,ease(r))
                +cos(a)*(.35+hash(i+66))*(1-v*.39)+side*(1-v)*.473
            const h=wing.h+.416+sin(a)*(.312+v*.88)+v*.812+1.692*ease(r)
            const pt=this.point(wing.s+z,x,h)
            pt.a=.22+.74*Math.sin(v*13.4-t*11.39+i)**2
            pts.push(pt)
         }
         this.ink.line(pts,i%3?.153:.337,side?0xed9121:0xf8c45e,.587*energy)
         this.light.line(pts,i%3?.069:.144,i%2?sun:white,energy)
       }
       p.at(this.tr.frame(wing.s),wing.x,wing.h+.54)
       for(const s of [-1,1]){
         p.put('glare',sun,s*.766,0,1.864,2.44*energy,1.52*energy,1)
         p.put('core',0xffdd6d,s*.731,0,2.909,.33*energy,.22,4.044)
       }
       p.put('glare',sun,0,-.282,0,4.12*energy,7.42*energy,1,-PI2)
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
      this.laser(pts,j%2?0xff4b06:0xffbf04,fade*(j%2?.39:.198),.79)
   }
   for(let j=0;j<81;j++){
      const r=(j*.378+t*1.7)%1
      const s=q.s+23-r*31
      const f=this.tr.frame(s)
      const h=(.51+hash(j*1.34))*(2.14+sin(t*21+j)*1.58)
      p.at(f,z*(f.w-.65-(j%4)*.51),.35)
      const v=(r+t*.971+j*.229)%1
      p.put('core',j%2?0xffdf72:0xff5804,-z*v*3.1,h+3.6*v,v*2.674,.071,fade*(.224+.49*v),.083,.841,0,z*.369)
      if(j%5===0)p.put('glare',0xff5904,0,h*.21,0,5.81*fade,h*1.91,1)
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
            if(!this.eco&&j%2===1){
                this.pool.at(this.tr.frame(s),q.x*(1-t)+w,h)
                const glow=fade*(.216+.251*Math.cos(u*4.73+t*8)**2)
                this.pool.put('glare',0xff4e97,0,0,0,2.41*glow,2.41*glow,1)
                this.pool.put('core',0xffcbeb,0,0,0,.42*glow,.984*glow,.42*glow,0,0,a)
             }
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
 armor(g,u,fade){engineFX(this,g,u,fade)}
 // Keep opponents readable at speed. The closest attacks use the same
 // moving geometry as their owner sees. Distant racers keep colour and jets.
 racers(g,near,eco){
    const pool=this.pool,t=g.time
    const saved=this.eco
    this.eco=true
    let full=eco?1:3
    for(const b of near){
       const c=b.p,s=c.s-g.p.s,charge=b.cut?b.cut.t/b.cut.duration:0
       const hue=gTone(c.type)
       pool.at(this.tr.frame(c.s),c.x,c.h+.46)
       if(charge){
          for(let j=0;j<3;j++){
             const r=4.2*(1-charge)+2.26,a=t*7+j*TAU/3
             pool.put('orbit',hue,0,0,0,r*1.3,r,1,.26+cos(a)*.93,a,t)
             pool.put('glare',hue,cos(a)*r,.35+sin(a)*.66,sin(a)*r,1.57,1.34,1)
          }
          continue
       }
       for(const side of [-1,1]){
          const path=[]
          for(let i=0;i<=8;i++){
             const d=i/8,x=c.x+side*(.72+d*1.36)-c.vx*.13*d
             const a=this.point(c.s-1.8-d*12,x,c.h+.52+.75*d*d+.17*sin(i*.95+t*12))
             a.a=1-d;path.push(a)
          }
          this.laser(path,hue,.17,.9)
       }
       if(!b.powers[3].active||c.type===1||s< -3||s>67||full<=0)continue
       const power=g.attacking?.36:.7
       const u=t-b.special.at,fade=power*ease(b.powers[3].active/.49)*ease(u/.19)
       this[['tornado',null,'burner','electric','web','armor','deathDance','slipstream'][c.type]](b,u,fade)
       full--
    }
    this.eco=saved
 }

 update(g,camera,dt,eco){
   const p=this.pool,t=g.time,q=g.p
   this.lastS=q.s;this.tr=g.road;this.color=g.spec.colors[4];this.eco=eco
   this.airflow.update(g,eco)
   this.combustion.update(g,eco)
   p.reset()
   for(const k of [this.ink,this.light]){k.eye=camera.position;k.n=0}
   this.wake(g)
   const nearby=g.net?.visibleSkills(g)
   const sonic=g.model===1&&g.powers[3].active?g:nearby?.find(v=>v.model===1&&v.powers[3].active)
   this.transonic.update(this,sonic||g)
   const armed=g.overdrive?g:nearby?.find(v=>v.overdrive)
   this.weapon.update(this,armed||g,!!armed&&armed!==g)
   this.drift.update(this,g)
   linkFX(this,g)
   this.shearing(g)
   duelFx(this,g)
   if(g.powers[3].active&&g.model!==1){
      const u=t-g.special.at,fade=clamp(Math.min(g.powers[3].active*3.61,.42+u*4.2))
      this[['tornado',null,'burner','electric','web','armor','deathDance','slipstream'][g.model]](g,u,fade)
   }
   if(nearby?.length)this.racers(g,nearby,eco)
   this.list=this.list.filter(e=>t-e.time<e.duration)
   for(const e of this.list)this.burst(e,t,g)
   for(const c of g.cars){
     if(!c.id||c.wreck||c.s<q.s-12||c.s>q.s+75||c.finish)continue
     p.at(this.tr.frame(c.s),c.x,c.h+.74)
     if(c.web){
        if(c.s>q.s-4&&c.s<q.s+38){
           const anchor=this.point(c.s,c.x,c.h+.78)
           const hook=this.point(q.s+2,q.x,q.h+.997)
           const eye=this.point((c.s+q.s)*.5,(c.x+q.x)*.425,2.28)
           this.light.line([hook,eye,anchor],.107,0xff81cc,.973,false)
        }
        p.put('cage',magenta,0,0,0,5.37,4,5.7,.51,0)
        p.put('glare',magenta,0,0,0,6,5,1)
     }
     if(c.ember){
        for(let k=0;k<11;k++){
          const r=(t*2.7+k*.247)%1
          p.put('flare',k%2?0xff5c0b:0xffb82b,hash(k)*1.64-.821,r*1.27,1.45+r*2.35,.39*(1-r),.718,1.16,-.87)
        }
     }
     if(c.shock){
        if(c.s>=q.s-1&&c.s<q.s+48)this.bolt(this.point(q.s,q.x,q.h+.92),this.point(c.s,c.x,c.h+.861),ice,t,c.id,.751,.093)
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
