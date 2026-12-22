import * as T from 'three'
import {CARS,asset,ease,clamp,TAU,lerp,follow} from './data.js'
import {PitRig} from './pit-rig.js'
import {racingCar} from './models.js'
import {compartments,printedLid,contact,tray} from './packaging.js'
import {radial,PI2} from './mesh.js'

export const COMPONENTS=[
 ['车身整流罩','弧形外壳把气流引向两端的导流槽。'],
 ['底盘与导轮','四角导轮贴住护栏，减轻过弯时的摩擦。'],
 ['四组轮胎','橡胶胎套住轻量轮毂，四轮同时驱动。'],
 ['传动轴组','纵向传动轴把马达的扭矩送到前后车轴。'],
 ['马达与电池','双电池给微型马达供电，带动齿轮组。'],
 ['座舱风挡','透明风挡扣入外壳中央的卡槽。'],
 ['尾翼','尾翼卡进后轮上方的支架，高速入弯更稳。']
]
export const STAGES=['展开组件','锁定底盘','接入传动轴','装入马达','压入四轮','扣合车身','安装座舱','锁紧尾翼','四驱自检']
const up=new T.Vector3(0,1,0)
const slotScale=.791
// Group, tray centre, centre inside the finished car, assembly time in
// seconds and the additional offset of each part in the exploded view.
const plan={
 chassis:[1,[-1.737,.553,1.052],[0,.231,0],1.02,[0,-.265,0]],
 guards:[1,[-1.737,.665,1.052],[0,.388,0],1.26,[0,.21,0]],
 drive:[3,[1.204,.523,-.023],[0,.365,0],1.73,[0,.634,0]],
 motor:[4,[2.971,.563,.033],[0,.441,0],2.16,[0,1.23,.355]],
 body:[0,[-1.755,.681,-1.193],[0,.575,0],3.38,[0,1.92,0]],
 canopy:[5,[1.014,.656,1.622],[0,.825,.049],3.89,[0,2.64,.041]],
 wing:[6,[2.78,.757,1.645],[0,.981,1.511],4.36,[0,2.36,.9]]
}
const duration=5.28
const scratch=new T.Vector3()
function rack(car){
 const set=[]
 for(const [key,node] of Object.entries(car.userData.parts)){
   const tire=key.startsWith('wheel')
   const j=tire?Number(key.at(-1)):0
   const side=j<2?-1:1
   const [slot,location,anchor,time,apart]=tire?
     [2,[.668+j*.879,.568,-1.751],node.position.toArray(),2.63+j*.086,[side*1.22,.131,0]]:plan[key]
   const pivot=new T.Group()
   car.add(pivot);pivot.add(node)
   const home=new T.Vector3(...anchor)
   node.position.sub(home)
   const facing=new T.Quaternion().setFromEuler(new T.Euler(0,tire||key==='drive'||key==='motor'||key==='wing'?0:PI2,tire?side*PI2:0))
   set.push({key,pivot,home,slot,location:new T.Vector3(...location),facing,offset:new T.Vector3(...apart),time})
 }
 return set
}
const ringMap=()=>radial([[0,.16],[.49,.129],[.791,.052],[.806,.71],[.813,.076],[.856,.09],[.881,.22],[.894,.085],[1,0]],384)
function effectRing(color){
 const obj=new T.Mesh(new T.PlaneGeometry(7,7),new T.MeshBasicMaterial({color,map:ringMap(),blending:T.AdditiveBlending,transparent:true,opacity:.5,depthWrite:false}))
 obj.rotation.x=-PI2
 return obj
}
export class Workshop{
 constructor(garage,audio){
   this.garage=garage;this.audio=audio
   const scene=this.scene=new T.Scene()
   scene.environment=garage.scene.environment;scene.environmentIntensity=.91
   for(const l of garage.scene.children)if(l.isLight)scene.add(l.clone())
   this.camera=new T.PerspectiveCamera(22,1,.1,110)
   this.root=new T.Group()
   this.bed=tray()
   this.base=contact(8.29,5.28,.92,.093)
   this.base.position.set(.061,-.037,.155)
   this.edge=contact(7.99,5.071,.84,.026);this.edge.position.y=-.021
   this.root.add(this.bed,this.base,this.edge)
   this.shadow=new T.Mesh(new T.PlaneGeometry(7.47,10.86),new T.MeshBasicMaterial({
      map:radial([[0,1],[.38,.96],[.599,.83],[.83,.291],[1,0]]),color:0x02030b,transparent:true,depthWrite:false
   }))
   this.shadow.rotation.x=-PI2
   this.glow=effectRing(0x4cfaff)
   this.seats=[]
   for(const [x,z,a,b] of compartments){
      const shade=contact(a*.884,b*.69,.715,.127)
      shade.position.set(x,.342,z-.04)
      this.bed.add(shade);this.seats.push(shade)
   }
   this.clicks=new T.Group()
   const map=radial([[0,1],[.29,.7],[1,0]])
   this.sparkMat=new T.SpriteMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false,color:0xffde87})
   for(let i=0;i<60;i++)this.clicks.add(new T.Sprite(this.sparkMat))
   scene.add(this.clicks)
   this.focus=effectRing(0xffc644)
   this.parts=new T.Group()
   this.root.add(this.parts,this.focus)
   scene.add(this.root,this.shadow,this.glow)
   this.cache=new Map();this.prints=new Map()
   this.drag=0;this.dir=0;this.selected=-1
   this.ray=new T.Raycaster();this.plane=new T.Plane()
   this.normal=new T.Vector3()
   this.slotPoint=new T.Vector3()
   this.pose=new T.Quaternion()
   this.mode='box';this.t=0;this.entry=1
 }
 choose(id,dir=1,paint=0){
   if(this.id===id&&paint===this.paint)return
   this.paint=paint
   const key=id+(paint?100:0)
   if(this.lid)this.root.remove(this.lid)
   if(this.car)this.parts.remove(this.car)
   this.id=id;this.lid=null;this.entry=0;this.dir=dir;this.drag=0
   this.selected=-1
   if(!this.cache.has(key)){
      const car=racingCar(id,this.garage.materials,true,paint)
      this.cache.set(key,{car,pivots:rack(car)})
   }
   Object.assign(this,this.cache.get(key))
   this.parts.add(this.car)
   this.glow.material.color.set(CARS[id].colors[4])
   const attach=lid=>{
     if(id!==this.id||this.lid)return
     this.lid=lid;this.root.add(lid)
   }
   this.lidReady=Promise.resolve()
   if(this.prints.has(id))attach(this.prints.get(id))
   else{
     const img=new Image()
     let finish
     this.lidReady=new Promise(r=>finish=r)
     img.fetchPriority='high'
     img.onload=()=>{
       const lid=this.prints.get(id)||printedLid(id,img)
       this.prints.set(id,lid);attach(lid);finish()
     }
     img.onerror=()=>{attach(printedLid(id,null));finish()}
     img.src=asset('car-'+id+'.webp')
   }
 }
 equip(kit){
    if(!this.rig)this.rig=new PitRig(this.garage,this.audio)
    this.rig.show(this.id,kit)
    this.rig.resize()
 }
 set(mode){
    this.mode=mode;this.t=0;this.selected=-1;this.lastStep=-1
    this.spin=this.lean=this.velocity=0;this.drag=0;this.pointer=null
    if(mode==='opening')this.audio.cue('unbox')
    if(mode==='building')this.audio.cue('build')
    if(mode==='box'){this.dir=-1;this.entry=0}
 }
 bind(zone,act){
    this.zone=zone
    zone.addEventListener('pointerdown',e=>{
      if(this.pointer||!['box','tray','ready'].includes(this.mode))return
      this.pointer={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,lastY:e.clientY,time:e.timeStamp}
      zone.setPointerCapture(e.pointerId)
      this.velocity=0
    })
    zone.addEventListener('pointermove',e=>{
      const p=this.pointer
      if(!p||e.pointerId!==p.id)return
      if(this.mode==='box')this.drag=clamp((e.clientX-p.x)/zone.offsetWidth,-1,1)
      if(this.mode==='ready'){
        this.velocity=clamp((e.clientX-p.last)*.43,-4,4)
        this.spin+=(e.clientX-p.last)*.012
        this.lean=clamp(this.lean+(e.clientY-p.lastY)*.006,-.32,.79)
      }
      p.last=e.clientX;p.lastY=e.clientY
    })
    zone.addEventListener('pointerup',e=>{
      const p=this.pointer
      if(p?.id!==e.pointerId)return
      const dx=e.clientX-p.x,dy=e.clientY-p.y
      this.pointer=null
      if(this.mode==='box'){
        if(Math.abs(dx)>Math.min(59,zone.offsetWidth*.102)&&Math.abs(dx)>Math.abs(dy))act(dx>0?'prev':'next')
        else if(Math.hypot(dx,dy)<10)act('unbox')
      }else if(this.mode==='tray'&&Math.hypot(dx,dy)<20){
        const id=this.locate(e.clientX,e.clientY)
        if(id!==-1)act('inspect',id)
      }
    })
    for(const k of ['pointercancel','lostpointercapture'])zone.addEventListener(k,e=>{if(this.pointer?.id===e.pointerId)this.pointer=null})
    zone.addEventListener('dblclick',()=>{this.spin=0;this.lean=0;this.velocity=0})
 }
 locate(x,y){
    const b=this.garage.renderer.domElement.getBoundingClientRect()
    this.ray.setFromCamera({x:(x-b.left)/b.width*2-1,y:1-(y-b.top)/b.height*2},this.camera)
    this.normal.copy(up).applyQuaternion(this.root.quaternion)
    this.plane.setFromNormalAndCoplanarPoint(this.normal,this.root.localToWorld(this.slotPoint.set(0,.596,0)))
    if(!this.ray.ray.intersectPlane(this.plane,this.slotPoint))return -1
    this.root.worldToLocal(this.slotPoint)
    return compartments.findIndex(([a,b,w,h])=>Math.abs(this.slotPoint.x-a)<w*.5+.022&&Math.abs(this.slotPoint.z-b)<h*.5+.022)
 }
 resize(){
   const zone=this.zone.getBoundingClientRect(),box=this.garage.renderer.domElement.getBoundingClientRect()
   if(this.mode==='ready')this.rig?.resize()
   this.area={cx:(zone.x-box.x+zone.width/2)/box.width,cy:(zone.y-box.y+zone.height/2)/box.height,x:zone.width,y:zone.height}
 }
 tick(dt,reduced){
    this.delta=dt
    this.t+=dt*(reduced?2.65:1)
    this.entry=clamp(this.entry+dt*(reduced?9:2.69))
    if(!this.pointer){
      this.drag=follow(this.drag,0,11,dt)
      this.spin+=this.velocity*dt;this.velocity*=Math.exp(-dt*4.5)
    }
    if(this.mode==='opening'&&this.t>=.92)return {mode:'tray'}
    if(this.mode==='building'){
       const progress=clamp(this.t/duration)
       const step=[.83,1.375,1.85,2.35,3.052,3.569,4.097,4.572].filter(t=>this.t>=t).length
       if(step!==this.lastStep){
         if(step>0)this.audio.cue('snap',step)
         this.lastStep=step
       }
       if(progress===1){this.audio.cue('acquired');return {mode:'ready'}}
       return {progress,step}
    }
 }
 draw(w,h,reduced){
    if(this.mode==='ready'&&this.rig)return this.rig.draw(w,h,this,reduced)
    const {scene,camera,root,bed,base,lid,glow,mode,shadow,edge}=this
    if(!this.area)this.resize()
    const area=this.area
    const opening=mode==='opening',building=mode==='building',ready=mode==='ready'
    const closed=mode==='box',open=closed?0:opening?ease(this.t/.89):1
    const t=ready?duration:building?this.t:0
    const rise=ease(t/.992),show=ease((t-3.88)/1.4),built=mode==='ready'
    const slide=closed&&!reduced?1-ease(this.entry):0
    root.position.set(1.51*slide*this.dir+this.drag*5.36,slide*.25,0)
    root.rotation.set(0,lerp(.151+.122*this.drag+.096*slide*this.dir,.013,open)*(1-rise),closed?this.drag*.032:0)
    if(lid){
       lid.visible=closed||opening
       const lift=ease(this.t/.43)
       const fly=ease((this.t-.215)/.656)
       lid.position.set(opening?-11.6*fly:0,.03+(opening?lift*2.171+fly*3:0),opening?-3*fly:0)
       lid.rotation.set(opening?.13*lift:0,opening?-.38*fly:0,opening?-.211*lift:0)
    }
    const leave=ease((t-.164)/.751)
    bed.visible=base.visible=edge.visible=leave<1
    bed.position.set(0,-leave*1.66,leave*9.58)
    base.position.z=leave*9.58+.155;edge.position.z=leave*9.58
    this.parts.visible=!closed
    const zoom=lerp(slotScale,1.279,rise)+show*.366
    const az=lerp(1.57,2.362,rise)+(reduced?0:.367*ease((t-.87)/3.5)-.28*show)+this.spin+(built&&!this.pointer&&!reduced?.138*Math.sin(this.t*.62):0)
    this.pose.setFromAxisAngle(up,az)
    let focusIndex=mode==='tray'?this.selected:-1
    this.seats.forEach((s,i)=>s.material.opacity=(1-rise)*.79*(i===focusIndex?.65:1))
    this.focus.visible=focusIndex>=0
    if(focusIndex>=0){
       const [x,z,a,b]=compartments[focusIndex]
       this.focus.position.set(x,.349,z)
       this.focus.scale.set(a*.151,b*.162,1)
       this.focus.material.opacity=.737+.1*Math.sin(this.t*3.4)
    }
    if(this.parts.visible)for(const a of this.pivots){
       const {pivot,home,time,slot,offset}=a
       const clip=ease((t-time+.44)/.491)
       const recoil=reduced?0:-Math.sin(clamp((t-time-.045)*5.6)*Math.PI)*.053
       const move=1-clip
       scratch.copy(home).multiplyScalar(zoom).addScaledVector(offset,move)
       scratch.applyQuaternion(this.pose)
       scratch.y+=.134+.331*(1-show)+recoil
       pivot.position.lerpVectors(a.location,scratch,rise)
       pivot.position.y+=Math.sin(rise*Math.PI)*1.47
       a.float=follow(a.float||0,focusIndex===slot?.232:0,15,this.delta||.033)
       pivot.position.y+=a.float*(1-rise)
       pivot.quaternion.copy(a.facing).slerp(this.pose,rise)
       if(a.key.startsWith('wheel'))pivot.rotateX((reduced?0:TAU*ease((t-1)/1.83))+TAU*.112*show)
       const fit=[.94,.912,.97,.971,1,.935,.808][slot]
       pivot.scale.setScalar(zoom*lerp(fit,1,rise))
    }
    this.clicks.visible=building&&!reduced
    if(this.clicks.visible){
       const pulse=[1.097,1.342,1.817,2.232,2.711,2.94,3.442,3.968,4.426,4.822].filter(n=>t>=n).pop()
       const f=clamp((t-(pulse||-1))/.498)
       this.sparkMat.opacity=1-f
       this.clicks.children.forEach((particle,k)=>{
          const a=k*2.39999+f*.31,rad=(.86+f*(1.23+.5*Math.sin(k*14)))*(k%2?1:.902)
          particle.position.set(rad*Math.sin(a),.493+(1.74+.2*Math.sin(k*91))*Math.sin(f*Math.PI*.822)*(k%9)/9,rad*Math.cos(a)*1.69).applyQuaternion(this.pose)
          particle.scale.setScalar((1-f)*(.081+.17*(k%5)/4))
       })
    }
    shadow.visible=glow.visible=rise>.04
    shadow.material.opacity=rise;shadow.position.y=.031;shadow.rotation.order='YXZ';shadow.rotation.y=az
    glow.position.y=.067
    glow.material.opacity=rise*(.217+.38*Math.exp(-((t-4.75)**2)*31))
    glow.scale.setScalar(1.331)
    const el=lerp(lerp(1.038,1.384,open),.579+this.lean,rise)
    const targetY=.595+rise*1.426-show*.915
    const extentX=lerp(9.152,8.43,open)+rise*.632+show*.44
    const extentY=lerp(6.39,5.51,open)+rise*1.371-show*.366
    const view=Math.max(extentX*h/Math.max(1,area.x),extentY*h/Math.max(1,area.y))
    const dist=view/(2*Math.tan(camera.fov*Math.PI/360))
    camera.position.set(0,targetY+dist*Math.sin(el),dist*Math.cos(el))
    camera.lookAt(0,targetY,0)
    camera.setViewOffset(w,h,w*(.5-area.cx),h*(.5-area.cy),w,h)
    camera.updateProjectionMatrix()
    this.garage.renderer.render(scene,camera)
 }
}
