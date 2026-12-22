import * as T from 'three'
import {Pool} from './pool.js'
import {tyreBody} from './props.js'
import {Parts,PI2,radial,slab} from './mesh.js'
import {shellGeometry} from './models.js'
import {CARS,ease,clamp} from './data.js'

const colors=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0xc0cae8,shininess:39})
function exposedFrame(){
 const b=new Parts()
 b.add('box','d',0x162031,0,0,0,1.526,.29,3.39)
 for(const k of [-1,1]){
    b.add('post','d',0xa9bace,0,0,k*1.16,.103,2.2,.103,0,0,PI2)
    b.add('post','d',k===1?0xffab21:0x2463a6,k*.266,.221,0,.36,1.43,.36,PI2)
    b.add('box','d',0x3c475c,0,.06,k*1.945,2.58,.14,.205)
    for(const a of [-1,1])b.add('post','d',0x9fb0c1,a*1.24,.13,k*1.946,.32,.234,.32)
 }
 return b.build().d
}
export class Breakup{
 constructor(scene){
   const p=this.pool=new Pool(scene)
   const enamel=new T.MeshPhongMaterial({shininess:58,specular:0x8c879a})
   const shell=(name,parts,count)=>{
     for(const [part,geo] of Object.entries(parts))p.add(name+part,geo,colors,count)
   }
   for(let i=0;i<CARS.length;i++)shell('shell'+i,shellGeometry(i),14)
   shell('falcon',shellGeometry(4,true),2)
   p.add('frame',exposedFrame(),colors,20)
   p.add('rubber','post',new T.MeshPhongMaterial({color:0x13151d,shininess:9}),96)
   p.add('hub','post',enamel,96,true)
   p.add('hubcap','hex',new T.MeshPhongMaterial({color:0x302c35}),96)
   p.add('plate','box',enamel,164,true)
   p.add('gear','hex',enamel,42,true)
   p.add('tyre',tyreBody,new T.MeshPhongMaterial({shininess:16}),32,true)
   p.add('cap','cylinder',enamel,26,true)
   const prism=slab([[-.86,-.71],[.67,-.5],[.48,1.315]],.109,.03)
   const glass=new T.MeshPhongMaterial({specular:0xffffff,shininess:121,side:T.DoubleSide,emissive:0x18567a,transparent:true,opacity:.82})
   glass.forceSinglePass=true
   p.add('glass',prism,glass,112,true)
   p.add('triangle','spike',enamel,154,true)
   p.add('contact','plane',new T.MeshBasicMaterial({color:0x080c19,transparent:true,opacity:.63,map:radial([[0,.93],[.42,.6],[1,0]]),depthWrite:false}),160)
   p.add('halo','plane',new T.MeshBasicMaterial({map:radial([[0,.88],[.15,.53],[.47,.15],[1,0]]),depthWrite:false,transparent:true,blending:T.AdditiveBlending}),92,true)
 }
 update(g,camera,eco){
   const p=this.pool,tr=g.road
   if(this.ace!==g.duel.ace){
      this.ace=g.duel.ace
      const parts=shellGeometry(g.rival.type,true,false,this.ace)
      for(const [key,geo] of Object.entries(parts))p.table['falcon'+key].geometry=geo
   }
   if(this.model!==g.model){
      for(const i of [this.model,g.model]){
        if(i===undefined)continue
        const parts=shellGeometry(i,false,i===g.model)
        for(const [key,geo] of Object.entries(parts))p.table['shell'+i+key].geometry=geo
      }
      this.model=g.model
   }
   p.reset()
   for(const q of g.net?g.net.debris(g):g.damage.items){
     const d=q.s-g.p.s
     if(d< -12||d>105||q.h< -3||(eco&&q.kind==='shard'&&q.id%2))continue
     const f=tr.frame(q.s)
     p.at(f,q.x,q.h)
     const dist=p.base.position.distanceTo(camera.position)
     const tracked=g.focus?.hit.id===q.owner
     const close=tracked&&g.focus.weight>.06
     if(dist<(close?1.28:4.51)||!close&&d< -3.5&&Math.abs(q.x-g.p.x)<2.137)continue
     const big=q.kind==='hull'||q.kind==='frame'||q.kind==='panel'
     const foreground=!close&&d<.83&&big?ease((Math.abs(q.x-g.p.x)-1.52)/2.54):1
     const weight=g.focus?.weight||0
     const margin=tracked?3.92+1.36*(1-weight):4.47+weight*1.63
     const k=ease((dist-margin)/2.57)*ease((q.life-q.age)/.33)*foreground
     const r=q.r*k
     if(k<.03)continue
     const turn=[q.ax,q.ay,q.az]
     const color=q.color
     if(q.kind==='hull'||q.kind==='wing'||q.kind==='panel'){
        const name=q.elite?'falcon':'shell'+q.model
        const part=q.kind==='panel'?(q.side<0?'port':'starboard'):q.kind
        p.put(name+part,undefined,0,0,0,k,k,k,...turn)
     }
     else if(q.kind==='frame')p.put('frame',undefined,0,0,0,k,k,k,...turn)
     else if(q.kind==='wheel'){
        p.base.matrix.copy(p.transform(0,0,0,k,k,k,...turn))
        p.put('rubber',undefined,0,0,0,q.r*2,.431,q.r*2,0,0,PI2)
        p.put('hub',color,0,0,0,q.r*1.3,.495,q.r*1.3,0,0,PI2)
        p.put('hubcap',undefined,0,0,0,.201,.532,.201,0,0,PI2)
     }else if(q.kind==='rotor'){
        p.base.matrix.copy(p.transform(0,0,0,k,k,k,...turn))
        p.put('hubcap',undefined,0,0,0,.34,.31,.34)
        p.put('plate',0x313a4b,0,0,0,1.28,.075,.14)
        p.put('plate',0xffbf42,0,0,0,.14,.075,1.28)
     }else if(q.kind==='tyre'){
        p.put('tyre',color,0,0,0,k,k,k,q.ax+PI2,q.ay,q.az)
     }else if(q.kind==='glass'){
        p.put('glass',color,0,0,0,1.61*r,1.927*r,r,...turn)
     }else if(q.kind==='cap'){
        p.put('cap',color,0,0,0,r*2.72,.126*k,r*2.72,...turn)
     }else if(q.kind==='supply'){
        p.put('plate',color,0,0,0,r*1.99,r*.495,r*2.96,...turn)
     }else if(q.kind==='slab'){
        p.base.matrix.copy(p.transform(0,0,0,r,r,r,...turn))
        p.put('plate',color,0,0,0,2.65,.642,1.54)
        p.put('plate',q.style===5?0xecabff:0xff8129,0,-.33,0,2.71,.124,1.56)
     }else if(q.kind==='block'||q.kind==='gear'){
        p.base.matrix.copy(p.transform(0,0,0,r,r,r,...turn))
        p.put(q.kind==='gear'?'gear':'plate',color,0,0,0,1.93,1.212,1.57)
        if(!eco)p.put('plate',0x2e3748,0,.078,0,2.094,.413,1.686)
     }else p.put('triangle',color,0,0,0,r*1.796,r*.49,r*3.186,...turn)
     if(!eco&&q.kind!=='glass'&&q.kind!=='shard'&&!tr.hole(q.s,q.x)){
       p.at(f,q.x,.061)
       const span=(big?4.381:r*3.13)*clamp(1-q.h*.089,.27,1)
       p.put('contact',undefined,0,0,0,span,span*1.427,1,-PI2)
     }
     if(q.age<.37){
       p.at(f,q.x,q.h)
       const power=ease((.37-q.age)/.38)
       const size=(q.kind==='hull'?5.24:r*5.2)*power*(1-weight*.78)
       p.put('halo',q.kind==='glass'?0x46f4ff:q.style===0?0x6ae2ff:q.style===6?0xff2539:0xff882c,0,0,.379,size,size,1)
     }
   }
   p.end()
 }
}
