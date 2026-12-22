import * as T from 'three'
import {texture,radial} from './mesh.js'
import {CARS,follow,clamp,ease,asset,TAU} from './data.js'
import {poseRig} from './weapon-mesh.js'
import {mountPress,pressPose} from './hammer.js'
import {finishes,racingCar,deploySwords,fitCar} from './models.js'

export function environment(renderer){
 const map=texture(1024,512,(g,w,h)=>{
   const gradient=g.createLinearGradient(0,0,0,h)
   for(const [f,c] of [[0,'#dcf0ff'],[.31,'#7e94b1'],[.47,'#354159'],[.55,'#19191f'],[1,'#515f68']])gradient.addColorStop(f,c)
   g.fillStyle=gradient;g.fillRect(0,0,w,h)
   for(let i=0;i<6;i++){
      g.fillStyle=i%2?'#cde9ff':'#ffffff';g.fillRect(i*173+11,103,152,21)
      g.fillStyle='#1e2733';g.fillRect(i*173+11,128,152,12)
      g.fillStyle='#f3ffff';g.fillRect(i*173+3,164,120,21)
      g.fillStyle=i%3?'#d8f7ff':'#ffa463';g.fillRect(i*173+9,202,15,83)
   }
   g.fillStyle='#f4ffff';g.fillRect(11,236,297,13)
   g.fillStyle='#ff9a42';g.fillRect(541,234,211,11)
 })
 map.mapping=T.EquirectangularReflectionMapping
 const pmrem=new T.PMREMGenerator(renderer)
 const rt=pmrem.fromEquirectangular(map)
 pmrem.dispose();map.dispose()
 return rt
}

export class Garage{
 constructor(renderer,env){
   this.renderer=renderer
   this.scene=new T.Scene()
   this.scene.environment=env.texture
   this.scene.environmentIntensity=.92
   this.camera=new T.PerspectiveCamera(29,1,.1,69)
   this.materials=finishes(true)
   this.cars=new Map()
   this.root=new T.Group()
   this.scene.add(this.root)
   this.shadow=new T.Group()
   this.root.add(this.shadow)
   const ground=(x,z,w,h,alpha,color=0x020408,glow=false)=>{
     const map=radial([[0,1],[.42,.94],[.67,.69],[.86,.19],[1,0]],256)
     const material=new T.MeshBasicMaterial({map,color,transparent:true,opacity:alpha,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending})
     const plane=new T.Mesh(new T.PlaneGeometry(w,h),material)
     plane.rotation.x=-Math.PI/2;plane.position.set(x,.0,z);this.shadow.add(plane)
     return plane
   }
   ground(0,0,5.9,7.8,.52);ground(0,-.06,3.56,5.96,.78)
   for(const side of [-1,1])for(const dir of [-1,1])ground(side*.98,dir*1.1,.9,.91,.93)
   this.pool=ground(0,0,3.36,4.08,.31,0x178bfb,true);this.pool.renderOrder=3
   const light=(col,intensity,x,y,z)=>{
     const l=new T.DirectionalLight(col,intensity);l.position.set(x,y,z);this.scene.add(l)
     return l
   }
   this.scene.add(new T.HemisphereLight(0xdeeaff,0x7c7382,.69))
   this.key=light(0xfff6f1,2.26,-4,6,-5)
   this.rim=light(0xa9daff,3.6,5,3,3)
   this.back=light(0xffc882,1.42,-4,2,6)
   this.spin=0;this.lean=0;this.motion=0;this.auto=0
   this.pick(0)
 }
 pick(id,paint=0){
    const cache=id+(paint?100:0)
   if(this.current===id&&this.paint===paint)return
   if(this.car)this.root.remove(this.car)
   if(!this.cars.has(cache))this.cars.set(cache,racingCar(id,this.materials,true,paint))
   this.car=this.cars.get(cache)
   this.root.add(this.car)
   this.current=id;this.paint=paint;this.time=0;this.motion=0;this.spin=0;this.lean=0;this.auto=0
   this.pool.material.color.set(CARS[id].colors[4])
 }
 outfit(loadout,weapon=false){
   fitCar(this.car,this.current,this.materials,loadout,this.paint,weapon)
 }
 point(w,h,cx,cy,size,elev=.455,az=-.90){
   const camera=this.camera
   const base=4.96/size
   const dist=base/(2*Math.tan(camera.fov*Math.PI/360))
   camera.position.set(Math.sin(az)*Math.cos(elev)*dist,.573+dist*Math.sin(elev),-Math.cos(az)*Math.cos(elev)*dist)
   camera.lookAt(0,.573,0)
   camera.setViewOffset(w,h,w*(.5-cx),h*(.5-cy),w,h)
   camera.updateProjectionMatrix()
 }
 draw(width,height,dt,minimal=false){
   const portrait=width/height<.96
   const horizontal=height<505&&!portrait
   this.time+=dt
   this.auto+=dt
   if(!this.touch){
     this.spin+=this.motion*dt
     this.motion*=Math.exp(-dt*4.9)
     if(this.auto>3.4)this.spin=follow(this.spin,Math.round(this.spin/TAU)*TAU,1.7,dt)
   }
   const start=minimal?0:1-ease(this.time/.5)
   const u=minimal?0:Math.sin(this.auto*.67)*.104
   this.root.rotation.set(0,this.spin+u-start*.28,0)
   this.root.position.set(0,0,start*.39)
   const scale=portrait?Math.min(.421,.872*width/height):Math.min(horizontal?.832:.853,.525*width/height)
   this.point(width,height,portrait?.506:.687,portrait?.269:.432,scale*(1-start*.088),clamp(.488+this.lean,.12,1.24),-.93)
   this.shadow.visible=true
   deploySwords(this.car,0)
   this.renderer.render(this.scene,this.camera)
 }
 cutscene(w,h,t,weapon=false){
   this.shadow.visible=false
   const aspect=w/h
   const f=ease(t)
   const portrait=aspect<1.08
   const size=portrait?Math.min(.478,aspect*.843):Math.min(.78,aspect*.536)
   this.point(w,h,portrait?.533:.719,portrait?.422:.469,size*(1+.094*f),.29+.19*f,-1.05+f*.57)
   this.root.rotation.set(-.074,.01,-.19+.24*f,'ZYX')
   this.root.position.set(.08,0,0)
   if(weapon){
      deploySwords(this.car,0)
      const grip=ease((t-.072)/.247),show=grip*ease((1-t)/.177)
      const fang=this.current===5,rear=this.current>=6
      const lt=fang?.214+.612*f:t*1.28
      poseRig(this.car.userData.weapon,show,lt,{bank:.742*show},true)
      this.point(w,h,portrait?.538:.704,portrait?.418:.466,size*(fang?.521:.863)*(1+.087*f),fang?.156+.087*f:.28+.216*f,fang?-1.367+.239*f:rear?-1.79-.62*f:-1.15+.41*f)
      this.root.rotation.set(-.068,.017,-.113+.163*f,'ZYX')
      this.root.position.z=fang?1.57*show:rear?-.394*show:0
      if(fang)this.root.position.y=-.521*show
   }else if(this.current===5){
      if(!this.car.userData.press)mountPress(this.car,this.materials)
      const wind=ease((t-.081)/.33),hit=ease((t-.536)/.121)
      const carry=wind*(1-hit)
      this.point(w,h,portrait?.55:.708,portrait?.418:.462,size*(.79+.17*hit),.193+.22*f,-.86+f*.45)
      this.root.rotation.set(.097-.18*hit,.04-.21*carry,-.177+.29*f,'ZYX')
      pressPose(this.car,wind,carry,hit,true)
   }else if(this.current===1){
      const kick=ease((t-.19)/.487)
      this.point(w,h,portrait?.554:.691,portrait?.419:.467,size*(1+.135*kick),.296+.068*kick,-1.36+kick*.746)
      this.root.rotation.set(.03-.067*f,.131-.18*kick,-.21+.321*kick,'ZYX')
   }else if(this.current===6){
      const fan=ease((t-.155)/.36)
      this.root.rotation.set(-.073-.077*f,.11-.31*fan,-.112+.205*f,'ZYX')
      this.root.position.z=.66*fan
      deploySwords(this.car,ease((t-.11)/.27),fan,t)
   }
   for(const mesh of this.car.userData.wheels)mesh.rotation.x=-t*15
   this.renderer.render(this.scene,this.camera)
   if(weapon)poseRig(this.car.userData.weapon)
   if(this.current===5)pressPose(this.car)
 }
 photo(w,h,angle=-.815,el=.532,size=1.37){
   deploySwords(this.car,0)
   this.root.rotation.set(0,0,0)
   this.root.position.set(0,0,0)
   this.shadow.visible=false
   this.point(w,h,.5,.455,size,el,angle)
   this.renderer.render(this.scene,this.camera)
 }
 bind(zone){
   zone.addEventListener('pointerdown',e=>{
     zone.setPointerCapture(e.pointerId);this.touch={x:e.clientX,y:e.clientY,id:e.pointerId};this.auto=0
   })
   zone.addEventListener('pointermove',e=>{
     if(e.pointerId!==this.touch?.id)return
     this.auto=0
     const dx=e.clientX-this.touch.x
     this.spin+=dx*.011;this.motion=clamp(dx*.67,-3.8,3.8)
     this.lean=clamp(this.lean+(e.clientY-this.touch.y)*.005,-.31,.57)
     this.touch.x=e.clientX;this.touch.y=e.clientY
   })
   zone.addEventListener('lostpointercapture',()=>{this.touch=null;this.auto=0})
   zone.addEventListener('dblclick',()=>{this.lean=this.spin=0})
 }
}
