import * as T from 'three'
import {Parts,texture,PI2,radial} from './mesh.js'
import {bindProps,drawProp} from './props.js'
import {Pool} from './pool.js'
import {TAU,pad,SECTOR,clamp,ease} from './data.js'

const steel=0x1b2437,silver=0xb8c2d1,fire=0xff2943,gold=0xffc428,tangerine=0xff7015,ice=0x27edff
function panel(type){
 return texture(type==='gate'?1024:512,256,(g,w,h)=>{
   if(type==='flag'){
      for(let y=0;y<4;y++)for(let x=0;x<8;x++){
         g.fillStyle=(x+y)%2?'#14192c':'#ffffff';g.fillRect(x*64,y*64,64,64)
      }
      return
   }
   if(type==='boost'||type==='ramp'){
      const ramp=type==='ramp'
      const color=ramp?'#ff8000':'#00e9ff'
      g.fillStyle=ramp?'#b62d05':'#0841b5';g.fillRect(0,0,w,h)
      const k=g.createLinearGradient(0,0,0,h)
      k.addColorStop(0,color);k.addColorStop(.73,ramp?'#ffac09':'#1693f7');k.addColorStop(1,'#041336')
      g.fillStyle=k;g.fillRect(9,0,w-18,h)
      g.fillStyle='#fdffff';g.shadowBlur=12;g.shadowColor='#edffff'
      for(let j=0;j<3;j++){
         const y=j*82+6
         g.beginPath();g.moveTo(63,y+29);g.lineTo(256,y);g.lineTo(449,y+29)
         g.lineTo(449,y+62);g.lineTo(256,y+33);g.lineTo(63,y+62);g.fill()
      }
      for(const x of [15,478])g.fillRect(x,0,19,h)
      return
   }
   if(type==='warning'){
      g.fillStyle='#ee1830';g.fillRect(0,0,w,h)
      g.save();g.transform(1,0,-.62,1,0,0)
      for(let x=0;x<w+256;x+=136){g.fillStyle='#201926';g.fillRect(x,0,62,h)}
      g.restore()
      g.fillStyle='#ef3929';g.fillRect(0,0,w,14);g.fillRect(0,h-14,w,14)
      g.fillStyle='#ffef81';g.fillRect(0,8,w,6);g.fillRect(0,h-12,w,4)
      return
   }
   const start=type==='START',finish=type==='FINISH',tint=start?'#dfff19':finish?'#fff748':'#32fbff'
   g.fillStyle='#101527';g.fillRect(0,0,w,h)
   for(let x=0;x<w;x+=9)for(let y=0;y<h;y+=9){
      g.fillStyle='#252f4c';g.fillRect(x+1,y+1,3,3)
   }
   for(let y of [8,h-17]){g.fillStyle=tint;g.fillRect(0,y,w,9)}
   g.save();g.translate(w*.5,136);g.transform(1,0,-.13,1,0,0)
   g.textAlign='center';g.textBaseline='middle'
   g.fillStyle='#fffef7';g.font='900 '+(finish||start?159:106)+'px Bar, sans-serif'
   g.fillText(type,0,3,w*(start||finish?.46:.62))
   g.restore()
   for(const flip of [0,1]){
      g.save()
      if(flip){g.translate(w,0);g.scale(-1,1)}
      if(finish||start){
         for(let y=0;y<6;y++)for(let x=0;x<4;x++){
            g.fillStyle=(x+y)%2?'#191f2a':tint;g.fillRect(7+x*32,32+y*32,32,32)
         }
      }else{
         for(let x=19;x<80;x+=48){
            g.fillStyle=tint;g.beginPath()
            g.moveTo(x,36);g.lineTo(x+28,36);g.lineTo(x+85,125);g.lineTo(x+28,215)
            g.lineTo(x,215);g.lineTo(x+56,125);g.fill()
         }
      }
      g.restore()
   }
 })
}
function block(){
 const b=new Parts()
 b.add('box','solid',steel,0,0,0,3.36,1.81,2.31)
 b.add('box','solid',0xe32715,0,.14,0,3.15,1.4,2.37)
 for(const side of [-1,1]){
    b.add('box','solid',tangerine,side*1.48,.02,0,.29,1.88,2.41)
    b.add('box','glow',gold,side*1.48,.54,1.21,.24,.41,.13)
    b.add('box','glow',0xfff4c5,0,.023,1.223,.156,1.62,.11,0,0,side*.99)
    b.add('box','solid',0x3a2733,0,.023,1.31,.22,.28,.12)
 }
 b.add('box','glow',gold,0,.83,0,1.94,.18,2.37)
 b.add('box','glow',fire,0,.88,0,.98,.12,2.38)
 return b.build()
}
function cell(){
 const b=new Parts()
 b.add('hex','solid',0xfd880c,0,0,0,1.53,.35,1.53,PI2)
 b.add('hex','glow',gold,0,0,0,1.31,.41,1.31,PI2)
 b.add('hex','solid',0xff8201,0,0,0,1.03,.47,1.03,PI2)
 b.add('box','glow',0xffffb2,-.052,.114,0,.248,.64,.53,0,0,-.47)
 b.add('box','glow',0xffffb2,.052,-.114,0,.248,.64,.53,0,0,-.47)
 b.add('rim','glow',0xffee54,0,0,0,1.71)
 return b.build()
}
function blade(){
 const b=new Parts()
 b.add('post','solid',steel,0,-.13,0,2.12,1.49,2.12)
 b.add('post','glow',fire,0,.64,0,2.25,.22,2.25)
 b.add('post','glow',0xff841c,0,.92,0,1.33,.39,1.33)
 b.add('box','solid',steel,0,0,0,19.4,1.14,.97)
 b.add('box','glow',fire,0,0,0,19.4,.68,1.03)
 for(const side of [-1,1]){
   b.add('post','solid',0x475267,side*9.22,0,0,1.37,1.72,1.37)
   b.add('post','glow',gold,side*9.22,0,0,1.54,.61,1.54)
   for(let j=0;j<6;j++)b.add('box','glow',0xfff4be,side*(1.53+j*1.27),0,0,.52,.98,1.07,0,0,.52*side)
 }
 return b.build()
}
// Keep the road ahead opaque and instanced. Only props crossing the short
// interval between the axles and chase camera need an alpha pass. Recycle
// a few single meshes so a separate car or gate never inherits their fade.
class PropPool extends Pool{
 constructor(scene){
   super(scene)
   this.fading={}
   this.coverage=1
 }
 reset(){
   super.reset()
   this.coverage=1
   for(const group of Object.values(this.fading)){
      for(let i=0;i<group.used;i++)group.meshes[i].visible=false
      group.used=0
   }
 }
 set(key,matrix,color){
   const alpha=this.coverage
   if(alpha>=.999)return super.set(key,matrix,color)
   if(alpha<.012)return
   const group=this.fading[key]??={used:0,meshes:[]}
   const original=this.table[key]
   let obj=group.meshes[group.used++]
   if(!obj){
      const mat=original.material.clone()
      mat.transparent=true;mat.depthWrite=false;mat.forceSinglePass=true
      obj=new T.Mesh(original.geometry,mat)
      obj.matrixAutoUpdate=false
      obj.renderOrder=original.renderOrder
      group.meshes.push(obj);this.scene.add(obj)
   }
   if(color!==undefined)obj.material.color.set(color)
   obj.material.opacity=original.material.opacity*alpha*alpha
   obj.matrix.copy(matrix);obj.matrixWorldNeedsUpdate=true;obj.visible=true
 }
}
export class Hazards{
 constructor(scene,sky){
   const p=this.pool=new PropPool(scene)
   const bright=sky.shade(new T.MeshBasicMaterial({side:T.DoubleSide}))
   const raw=sky.shade(new T.MeshLambertMaterial())
   const mats={solid:sky.shade(new T.MeshLambertMaterial({vertexColors:true})),glow:sky.shade(new T.MeshBasicMaterial({vertexColors:true}))}
   p.add('block','box',raw,280,true)
   p.add('led','box',bright,310,true)
   p.add('pipe','post',raw,80,true)
   p.add('wheel','rim',bright,70,true)
   bindProps(p,sky,mats)
   p.bind('case',block(),mats,40)
   p.bind('energy',cell(),mats,64)
   p.bind('blade',blade(),mats,12)
   const gradient=radial([[0,.95],[.18,.64],[.5,.21],[1,0]])
   p.add('halo','plane',new T.MeshBasicMaterial({map:gradient,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),240,true)
   p.add('shade','plane',new T.MeshBasicMaterial({map:gradient,color:0x020417,transparent:true,depthWrite:false,opacity:.92}),100)
   for(const k of ['boost','ramp','flag','warning','START','FINISH','CHECKPOINT']){
     const m=sky.shade(new T.MeshBasicMaterial({map:panel(k),side:T.DoubleSide}))
     p.add(k,'plane',m,72)
   }
 }
 gate(tr,s,type,t){
   const p=this.pool,f=tr.frame(s),last=type==='FINISH',start=type==='START'
   const tone=last||start?0xedff3b:ice
   p.at(f,0,start?-1.14:0)
   for(const a of [-1,1]){
     const x=a*(f.w+.92)
     p.put('block',steel,x,5.4,0,2.66,15.7,2.51)
     p.put('block',silver,x,11,0,3.1,4.27,2.78)
     p.put('led',tone,x,6.23,1.31,.52,9.87,.11)
     for(let i=0;i<6;i++)p.put('led',tone,x,1.2+i*1.26,1.47,1.41,.33,.21,0,0,-a*.28)
     p.put('led',tone,x,13.24,0,3.21,.39,3.06)
     p.put('block',steel,(x-a*3.15),10.81,0,8,1.98,2.24)
     p.put('led',tone,(x-a*3.15),9.86,1.32,8,.16,.31)
     p.put('halo',tone,x,11,1.91,5,8,1)
   }
   p.put('block',0x171e2b,0,11,0,19,4.67,2.38)
   p.put(type,undefined,0,11,1.198,18.91,4.59,1)
   p.at(f)
   if(last||start){
      for(let i=0;i<6;i++)p.put('flag',undefined,(i-2.5)*f.w/3,.067,0,f.w/3,2.47,1,-PI2)
   }else{
      p.put('led',ice,0,.054,0,f.w*2,.03,.14)
      p.put('led',ice,0,.054,1,f.w*2,.03,.37)
   }
   if(start)for(let row=0;row<4;row++)for(let lane=0;lane<6;lane++){
      p.put('led',0xffffff,(lane-2.5)*4.18,.054,4.33+row*6.2,3.07,.048,.16)
   }
 }
 update(g){
   const tr=g.road,t=g.time,s=g.p.s,p=this.pool
   p.reset()
   if(s<45)this.gate(tr,0,'START',t)
   for(const gate of tr.gates)if(gate.s>s-31&&gate.s<s+296)this.gate(tr,gate.s,gate.finish?'FINISH':'CHECKPOINT',t)
   for(const o of tr.objects){
     const d=o.s-s
     if(d< -43)continue
     // Ground markings and ramps remain visible under the car.
     const solid=o.light||o.type==='block'||o.type==='slider'||o.type==='piston'||o.type==='blade'||o.type==='energy'
     if(solid&&d< -1.95)continue
     if(d>245)break
     if(g.used.has(o.id)||g.broken.has(o.id))continue
     p.coverage=solid?ease((d+1.95)/2.29):1
     const f=tr.frame(o.s)
     if(o.light){
        drawProp(p,o,f,t,g.damage.fuses.has(o.id),tr)
        continue
     }
     if(o.type==='gap'){
        if(o.left===-20&&o.right===20)continue
        const left=Math.max(-f.w,o.left),right=Math.min(f.w,o.right)
        const w=(right-left),x=(left+right)*.5
        for(const length of [3.31,9.1,15.1]){
           p.at(tr.frame(o.s-length),x)
           p.put('warning',undefined,0,.13,0,w,length<4?3.1:1.61,1,-PI2)
        }
        continue
     }
     if(o.type==='energy'){
        if(g.focus&&d<.2+5*g.focus.weight)continue
        p.at(f,o.x,o.h+.16*Math.cos(o.s*.12+t*4))
        p.energy(p.transform(0,0,0,1,1,1,0,Math.sin(t*3.4+o.s*.09)*.86,.11))
        p.put('halo',0xffad14,0,0,.39,3.57,3.57,1)
        p.put('halo',0xff9802,0,-o.h+.23,0,2.58,3.54,1,-PI2)
        continue
     }
     if(o.type==='boost'||o.type==='ramp'){
        const ramp=o.type==='ramp',color=ramp?0xffa500:0x16f5ff
        const w=Math.min(o.width,f.w*2-.2)
        const n=ramp&&w>10?4:1
        p.at(f,o.x)
        const h=ramp?.57:.114
        if(ramp)p.put('block',0x7d3915,0,h-.54,0,w,.99,o.len,.113)
        for(let j=0;j<n;j++){
           p.put(o.type,undefined,((j+.5)/n-.5)*w,h,0,w/n,o.len,1,-PI2+(ramp?.113:0))
        }
        p.put('halo',color,0,h+.09,0,w*1.46,o.len*1.64,1,-PI2+(ramp?.113:0))
        const z=(1-(t*1.98%1)-.5)*o.len
        p.put('led',0xe8ffff,0,h+.028-(ramp?z*.113:0),z,w,.048,.15)
        continue
     }
     const {x,h,angle}=tr.moving(o,t)
     p.at(f,x,.054)
     p.put('shade',undefined,0,0,0,(o.width||6)*2.72,8.64,1,-PI2)
     if(o.type==='block')p.case(p.transform(0,.87,0))
     if(o.type==='blade'){
        p.blade(p.transform(0,h,0,1,1,1,0,angle))
        p.put('wheel',fire,0,.01,0,19.3,19.3,.1,-PI2)
        p.put('halo',fire,0,1.44,1,5,5)
     }
     if(o.type==='piston'||o.type==='slider'){
        const piston=o.type==='piston'
        p.put('block',steel,0,h,0,o.width,o.height,o.len)
        p.put('block',0xc22930,0,h,.12,o.width*.89,o.height*.83,o.len)
        p.put('warning',undefined,0,h,o.len*.5+.14,o.width*.83,o.height*.72)
        p.put('led',fire,0,h-o.height*.48,0,o.width,.18,o.len+.4)
        for(const side of [-1,1]){
           p.put('led',gold,side*o.width*.44,h,0,.3,o.height+.17,o.len+.37)
           p.put('halo',fire,side*o.width*.44,h,2,3.2,4.2,1)
        }
        if(piston){
           p.put('pipe',silver,0,h+3,0,1.32,6,1.32)
           p.put('pipe',steel,0,9.9,0,1.96,7.91,1.96)
           p.put('block',steel,0,12.18,0,7.95,1.86,2.52)
           p.put('led',fire,0,.012,0,o.width,.026,o.len)
           p.put('halo',fire,0,.09,0,10,7.8,1,-PI2)
        }else{
           p.put('pipe',silver,-x,.076,0,.24,f.w*2,.24,0,0,PI2)
           p.put('led',fire,-x,.04,1.21,f.w*2,.05,.12)
        }
     }
   }
   p.end()
 }
}
