import * as T from 'three'
import {clamp,ease,follow,TAU,lerp} from './data.js'
import {racingCar,fitCar} from './models.js'
import {specimen,poseRig} from './weapon-mesh.js'
import {armed} from './career.js'
import {radial,PI2} from './mesh.js'
import {W,H,toolCase,samplePart,positions} from './pit-parts.js'

// All pieces and the grounded car are drawn by one orthographic camera.
// A part can leave its own recess, follow the pointer and dock at its mount
// without a change of coordinate system or an intermediate image.
const ref=new T.Vector3()
const measure=e=>{
 const r=e.getBoundingClientRect()
 return {x:r.left+r.width*.5,y:r.top+r.height*.5,w:r.width,h:r.height}
}
export class PitRig{
 constructor(garage,audio){
   this.garage=garage;this.mats=garage.materials;this.audio=audio
   this.camera=new T.OrthographicCamera(-1,1,1,-1,1,14000)
   this.camera.position.z=7000
   this.scene=new T.Scene()
   this.scene.environment=garage.scene.environment
   this.scene.environmentIntensity=.868
   const key=new T.DirectionalLight(0xfff1d2,2.54)
   key.position.set(-4,6.7,4)
   const rim=new T.DirectionalLight(0xaddbff,3.53)
   rim.position.set(3,5,-3)
   const fill=new T.DirectionalLight(0xffe8de,1.16)
   fill.position.set(-3,-4,3)
   this.scene.add(key,rim,fill,new T.HemisphereLight(0xe7f8ff,0xc7cffe,.81))
   this.root=new T.Group();this.scene.add(this.root)
   this.box=toolCase(this.mats)
   this.box.rotation.x=1.429
   this.hub=new T.Group()
   this.root.add(this.box,this.hub)
   const shade=new T.Mesh(new T.PlaneGeometry(4.4,6.47),new T.MeshBasicMaterial({
       transparent:true,depthWrite:false,color:0x01040a,map:radial([[0,1],[.55,.91],[.91,.19],[1,0]],256)
   }))
   shade.rotation.x=-PI2;shade.position.set(0,-.463,.11)
   this.hub.add(shade)
   this.flare=new T.Mesh(new T.PlaneGeometry(5.523,5.523),new T.MeshBasicMaterial({
       map:radial([[0,.06],[.63,.069],[.81,.411],[.844,.05],[1,0]],256),
       transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0x59e3ff
   }))
   this.flare.rotation.x=-PI2;this.flare.position.y=-.421
   this.hub.add(this.flare)
   const map=radial([[0,1],[.17,.791],[.636,.13],[1,0]])
   this.flash=new T.Sprite(new T.SpriteMaterial({map,color:0xffcc49,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
   this.root.add(this.flash)
   this.parts=Array.from({length:9},(_,i)=>{
      const sample=samplePart(i,this.mats)
      sample.userData.lift=0
      this.root.add(sample)
      return sample
   })
   this.cars=new Map();this.tools=new Map()
   this.selected=-1;this.hover=-1;this.flight=null
 }
 show(id,kit){
    const key=id+100*kit.paint
    if(this.id!==key){
       if(this.car)this.hub.remove(this.car)
       if(!this.cars.has(key))this.cars.set(key,racingCar(id,this.mats,true,kit.paint))
       this.car=this.cars.get(key);this.car.position.y=-.49
       this.hub.add(this.car);this.id=key
    }
    if(this.tool)this.root.remove(this.tool)
    if(!this.tools.has(id))this.tools.set(id,specimen(id,this.mats))
    this.tool=this.tools.get(id)
    this.root.add(this.tool)
    this.model=id;this.kit=kit
    this.selected=kit.loadout[0]
    this.reset()
 }
 reset(){
    this.flight=this.drag=this.installing=null;this.hover=-1
    fitCar(this.car,this.model,this.mats,this.kit.loadout,this.kit.paint,armed(this.kit))
    this.pose(0,0)
 }
 resize(){
   this.bay=measure(document.getElementById('spin'))
   this.layout=measure(document.getElementById('pitCase'))
   this.rack=measure(document.getElementById('weaponView'))
 }
 attach(drag){
   const installing=armed(this.kit)
   this.reset()
   fitCar(this.car,this.model,this.mats,this.kit.loadout,this.kit.paint,!installing)
   this.installing={t:0,add:installing,drag}
 }
 swap(id,from,drag){
   if(this.installing)this.reset()
   this.selected=id;this.drag=null
   if(id===from)return
   if(this.flight){
      const prior=this.kit.loadout.slice()
      prior[Math.floor(id/3)]=from%3
      fitCar(this.car,this.model,this.mats,prior,this.kit.paint,armed(this.kit))
   }
   this.flight={id,from,slot:Math.floor(id/3),t:0,drag}
 }
 pose(lift,kind,t=0){
   const {parts,wheels}=this.car.userData,open=kind===1?lift*.215:lift
   for(const node of [parts.body,parts.canopy,parts.wing]){
      node.position.set(.251*open,1.046*open,open*.704)
      node.rotation.z=-.133*open
   }
   parts.drive.position.y=kind===2?.29*lift:0
   parts.motor.position.y=kind===2?lift*.952:kind===0?.32*lift:0
   const show=t<.217||t>.786
   parts.motor.visible=kind!==0||show
   parts.drive.visible=kind!==2||show
   for(const wheel of wheels){
     wheel.visible=kind!==1||show
     wheel.position.x=Math.sign(wheel.position.x)*(Math.abs(wheel.userData.placed??=wheel.position.x)+(kind===1?lift*.583:0))
     wheel.rotation.x=kind===1?TAU*ease(t):0
   }
 }
 draw(w,h,shop,reduced){
   const {root,box,hub,layout:q,bay,flight,drag,camera}=this
   if(!q?.w||!bay?.w){this.resize();return}
   const dt=shop.delta||0,enter=reduced?1:ease(shop.t/.495)
   camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2
   camera.updateProjectionMatrix()
   const n=Math.min(q.w/W,q.h/H)
   box.position.set(q.x-w*.5+(1-enter)*w*.615,h*.5-q.y-4,0)
   box.scale.setScalar(n)
   const t=flight?clamp(flight.t+=dt*(reduced?5.2:1.01)):0
   const lift=flight&&!reduced?ease(t/.23)*ease((1-t)/.219):0
   const carSize=Math.min(bay.w/5.21,bay.h/(3.49+lift*.557))
   hub.position.set(bay.x-w*.5,h*.5-bay.y-lift*carSize*.277,0)
   hub.rotation.set(.569+shop.lean+.127*lift,2.402+shop.spin+(reduced||shop.pointer?0:.105*Math.sin(shop.t*.787)),0,'XYZ')
   hub.scale.setScalar(carSize*(1+.074*(1-enter)))
   if(flight&&!flight.fitted&&t>=.721){
      fitCar(this.car,this.model,this.mats,this.kit.loadout,this.kit.paint,armed(this.kit))
      flight.fitted=true
      this.audio.cue('snap',flight.slot+3)
   }
   this.pose(lift,flight?.slot??0,t)
   const item=this.tool,track=this.rack,fitting=this.installing
   const u=fitting?clamp(fitting.t+=dt*(reduced?12:1.34)):0
   const mix=fitting?(fitting.add?ease(u/.785):1-ease(u/.846)):0
   if(fitting&&!fitting.done&&(reduced||u>=(fitting.add?.711:.132))){
       fitCar(this.car,this.model,this.mats,this.kit.loadout,this.kit.paint,armed(this.kit))
       fitting.done=true;this.audio.cue('snap',4)
   }
   const place=drag?.id===9?drag:fitting?.drag||track
   const rate=reduced?0:Math.sin(shop.t*.94)
   item.rotation.set(this.model===4?.937:.481,this.model===5?2.14+.187*rate:2.68+.429*rate,-.06)
   item.position.set(place.x-w*.5,h*.5-place.y,drag?.id===9?1510:316)
   const radius=item.userData.radius,base=Math.min(track.w*.513,track.h*(this.model===5?.601:.762))/radius
   item.scale.setScalar(base*(drag?.id===9?1.73:1))
   poseRig(item.userData.rig,1,.456+rate*.21,{bank:.48+.39*rate})
   if(fitting){
      const fly=Math.sin(mix*Math.PI)
      item.position.lerp(ref.copy(hub.position),mix)
      item.position.y+=fly*h*.087+carSize*.184*mix
      item.position.z+=fly*479+176*mix
      item.quaternion.slerp(hub.quaternion,mix)
      const size=base+fly*1.24*carSize/radius
      item.scale.setScalar(size*(1-ease((mix-.791)/.209)))
      if(fitting.add&&u>.803){
         item.position.set(track.x-w*.5,h*.5-track.y,312)
         item.scale.setScalar(base*ease((u-.803)/.183))
      }
      if(u>=1)this.installing=null
   }
   const snap=flight&&!reduced?Math.exp(-((t-.786)**2)*144):fitting&&!reduced?Math.exp(-((mix-.946)**2)*234):0
   this.flare.material.opacity=.191+snap*.681+(drag?.over?.27:0)
   this.flash.visible=snap>.01
   this.flash.position.set(hub.position.x,hub.position.y+carSize*.29,carSize*3.6)
   this.flash.scale.setScalar(3.7*carSize)
   this.flash.material.opacity=.531*snap
   box.updateMatrixWorld();hub.updateMatrixWorld()
   const hover=drag?.id??(this.hover>=0?this.hover:this.selected)
   for(let i=0;i<9;i++){
      const part=this.parts[i],slot=Math.floor(i/3)
      const [x,,z]=positions(i),hero=i===hover
      const k=part.userData.lift=follow(part.userData.lift,hero?1:0,13,dt)
      const height=[.915,.903,.661][slot]+.232*k
      const scale=[.871,.889,.976][slot]*n*(1+.062*k)
      part.position.set(x,height,z-.146).applyMatrix4(box.matrixWorld)
      part.scale.setScalar(scale)
      part.quaternion.copy(box.quaternion)
      const phase=reduced?0:.157*k*Math.sin(shop.t*2.34)
      part.rotateY(phase)
      if(slot===2){
         const gears=part.userData.model.children
         const yaw=reduced?0:shop.t*.24+.145*i
         gears[0].rotation.y=yaw;gears[1].rotation.y=-yaw*[19/12,22/9,16/15][i%3]
         gears[2].rotation.y=yaw*[19/9,22/9,16/9][i%3]
      }
      if(drag?.id===i){
        part.position.set(drag.x-w*.5,h*.5-drag.y+h*.032,1550)
        part.scale.setScalar(scale*1.227);part.rotateY(.183)
      }else if(flight&&!reduced&&(i===flight.id||i===flight.from)){
        const incoming=i===flight.id
        const v=incoming?ease((t-.214)/.551):1-ease((t-.091)/.479)
        if(incoming&&flight.drag&&t<.75){
           part.position.set(flight.drag.x-w*.5,h*.5-flight.drag.y+h*.032,1550)
        }
        if(v>0){
           const mount=ref.set(0,.681,slot===0?.468:0).applyMatrix4(hub.matrixWorld)
           const arc=Math.sin(Math.PI*v)
           part.position.lerp(mount,v)
           part.position.y+=arc*h*(incoming?.097:-.063)
           part.position.z+=arc*750+v*carSize*.19
           const size=lerp(scale,carSize*(slot===1?.601:.544),v)+arc*scale*.316
           part.scale.setScalar(size)
           part.quaternion.slerp(hub.quaternion,v)
           part.rotateY(arc*.534*(incoming?1:-1))
           if(incoming)part.visible=t<.761
        }
      }
      part.visible=!(flight&&i===flight.id&&!reduced&&t>=.761&&t<.795)
      if(flight&&i===flight.id&&!reduced&&t>=.795){
         part.position.set(x,height,z-.146).applyMatrix4(box.matrixWorld)
         part.quaternion.copy(box.quaternion);part.scale.setScalar(scale*ease((t-.795)/.182))
      }
   }
   if(flight&&t>=1)this.flight=null
   this.garage.renderer.render(this.scene,camera)
 }
}
