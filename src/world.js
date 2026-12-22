import * as T from 'three'
import {Garage,environment} from './garage.js'
import {Horizon} from './horizon.js'
import {Ribbon} from './ribbon.js'
import {Scenery} from './scenery.js'
import {Hazards} from './hazards.js'
import {Effects} from './effects.js'
import {Pool,align} from './pool.js'
import {finishes,carGeometry,racingCar} from './models.js'
import {radial,PI2} from './mesh.js'
import {follow,ease,clamp,lerp,CARS,TAU} from './data.js'

class Pack{
 constructor(scene){
   this.scene=scene
   const p=this.pool=new Pool(scene)
   this.mat=finishes(false)
   const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x787e98,shininess:36,side:T.DoubleSide})
   for(let i=0;i<6;i++)p.add('racer'+i,carGeometry(i,true).body.lite,mat,24)
   const map=radial([[0,1],[.29,.97],[.61,.76],[.85,.27],[1,0]])
   p.add('shadow','plane',new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:0x040815,opacity:.83}),64)
   p.add('light','plane',new T.MeshBasicMaterial({map:radial([[0,1],[.17,.45],[.66,.096],[1,0]]),blending:T.AdditiveBlending,transparent:true,depthWrite:false}),142,true)
   this.cars=new Map();this.node=new T.Object3D();this.extra=new T.Object3D()
 }
 pick(id){
    if(this.current===id)return
    if(this.player)this.scene.remove(this.player)
    if(!this.cars.has(id))this.cars.set(id,racingCar(id,this.mat))
    this.player=this.cars.get(id)
    this.scene.add(this.player)
    this.current=id
 }
 update(g,camera){
   const tr=g.road,t=g.time,p=this.pool
   p.reset()
   this.pick(g.model)
   const active=g.powers[3].active
   for(const c of g.cars){
      const d=c.s-g.p.s
      if(d< -18||d>202||c.finish&&c.id)continue
      const frame=tr.frame(c.s)
      p.at(frame,c.x)
      if(c.id&&d<0&&g.time>.72){
         const eye=camera.position,at=p.base.position
         if(Math.hypot(eye.x-at.x,eye.y-at.y-c.h-.74,eye.z-at.z)<3.26)continue
      }
      if(!tr.hole(c.s,c.x)&&!c.fall){
         const w=clamp(1-c.h*.076,.43,1)
         p.put('shadow',undefined,0,.049,.06,4.21*w,6.8*w,1,-PI2,c.yaw)
         if(!c.id)p.put('shadow',undefined,0,.036,0,3.41*w,5.28*w,1,-PI2,c.yaw)
      }
      const roll=!c.id&&active&&g.model===0?TAU*5*ease((t-g.special.at)/g.spec.life):0
      const root=this.node
      root.position.set(0,c.h+.56,0)
      root.rotation.set(c.pitch,c.yaw+c.spin,c.roll+roll,'YXZ')
      root.updateMatrix();root.matrix.premultiply(p.base.matrix)
      this.extra.position.set(0,-.53,0)
      this.extra.updateMatrix()
      const matrix=this.extra.matrix.premultiply(root.matrix)
      if(c.id){
        p.set('racer'+c.type,matrix)
      }else{
        const car=this.player
        car.matrixAutoUpdate=false
        car.matrix.copy(matrix);car.matrixWorldNeedsUpdate=true
        for(const mesh of car.userData.wheels)mesh.rotation.x=-c.rotation
      }
      p.base.matrix.copy(matrix)
      const vivid=CARS[c.type].colors[4]
      if(d<55&&c.v>7){
         const strong=!c.id&&(active||c.pad||g.powers[0].active)
         for(const side of [-1,1]){
            const x=side*.68
            p.put('light',strong?vivid:0xff2a1c,x,.51,1.86,strong?1.53:.69,strong?1.16:.44,1)
         }
         if(!c.id)p.put('light',c.flash?0xff2311:vivid,0,.32,0,2.87,4.14,1,-PI2)
      }
   }
   p.end()
 }
}
export class World{
 constructor(renderer,env,art){
   this.renderer=renderer;this.scene=new T.Scene()
   this.scene.environment=env.texture
   this.camera=new T.PerspectiveCamera(61,1,.17,500)
   this.sky=new Horizon(this.scene,art)
   this.track=new Ribbon(this.scene,this.sky)
   this.scenery=new Scenery(this.scene,this.sky)
   this.hazards=new Hazards(this.scene,this.sky)
   this.pack=new Pack(this.scene)
   this.fx=new Effects(this.scene)
   this.root=new T.Object3D();this.aim=new T.Vector3();this.goal=new T.Vector3()
   this.shake=0;this.mode=0
 }
 setup(g){
   if(g.road!==this.road){
      this.road=g.road
      this.track.setTrack(g.road)
      this.scenery.setTrack(g.road)
   }
   this.pack.pick(g.model)
   this.shake=0;this.sway=0;this.camHeight=0;this.camX=g.p.x;this.roll=0;this.zoom=0
   this.fx?.reset()
 }
 event(e){
   if(e.kind==='special'||e.kind==='slam')this.shake=.45
   if(!e.id&&['crash','pulse','boost','land','pad','drift','bump','rail'].includes(e.kind))this.shake=e.kind==='crash'?.35:.135
   this.fx?.event(e)
 }
 follow(g,w,h,dt,starting,finishTime){
    const p=g.p,tr=g.road,t=g.time,portrait=w/h<.91,cam=this.camera
    const boost=!!(p.pad||g.powers[0].active||g.powers[3].active)
    const stage=starting>0?ease((starting-.22)/2.56):0
    const finish=ease(finishTime/2.27)
    const f=tr.frame(p.s)
    const onWall=g.model===2&&g.powers[3].active
    const alter=g.model===3&&g.powers[3].active
    const pace=clamp((p.v-36)/51)
    const far=this.mode===1,low=this.mode===2
    const subtle=g.reduced
    const speed=subtle?.36:1
    this.zoom=follow(this.zoom,boost?1:0,6,dt)
    this.shake*=Math.exp(-dt*5.81)
    const rumble=subtle?0:this.shake
    const range=far?13.1:low?6.15:8.6
    const height=far?7.71:low?2.26:4.23
    const back=range+pace*.34+stage*4.1+finish*1.71+(portrait?2:0)
    const h0=height+stage*3.38+finish*1.77
    this.camX=follow(this.camX,p.x,alter?11.9:9.8,dt)
    this.camHeight=follow(this.camHeight,clamp(p.h,-.92,6.1),p.h>this.camHeight?7:9.6,dt)
    this.camX=clamp(this.camX,p.x-3.83,p.x+3.83)
    const cx=clamp(this.camX*(onWall?.72:.91),-f.w+3,f.w-3)
    const x=cx+(stage*-1.85)+(finish*3.28)+rumble*Math.sin(t*98)
    // Let the car rise into the frame rather than following a jump through
    // the lamp arms, tunnel braces or a checkpoint's crossbar.
    const y=h0+Math.min(this.camHeight*.68,Math.max(.26,7.95-height))+rumble*Math.cos(t*82)
    const eye=tr.point(p.s-back,x,y)
    cam.position.copy(eye)
    const ahead=low?8.6:far?13.8:11.5
    const look=tr.point(p.s+ahead,p.x*(alter?.39:.68)+p.vx*.032,Math.max(0,p.h)*.23+.52+stage*2.27)
    const since=!!(p.fall||p.restore>.97)
    if(since)look.y-=.93
    this.aim.copy(look)
    cam.up.set(0,1,0)
    cam.lookAt(this.aim)
    this.roll=follow(this.roll,(f.bank*.61+.037*p.sliding)*speed,6.1,dt)
    cam.rotateZ(this.roll+rumble*.013*Math.sin(t*119))
    const fov=(low?62:far?54:57.5)+(portrait?7:0)+(pace*6.9+this.zoom*6.44)*speed-stage*3.4-finish*4.48
    cam.aspect=w/h;cam.fov=fov;cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
 }
 draw(g,w,h,dt,{start=0,finish=0,eco=false}={}){
   this.follow(g,w,h,dt,start,finish)
   const s=g.p.s
   this.sky.update(this.camera,g.road,s,eco)
   this.track.update(s,eco)
   this.scenery.update(s,g.time,eco)
   this.hazards.update(g)
   this.pack.update(g,this.camera)
   this.fx?.update(g,this.camera,dt,eco)
   this.renderer.toneMapping=T.NoToneMapping
   this.renderer.render(this.scene,this.camera)
 }
}
export function makeRenderer(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.setClearColor(0,0)
 const env=environment(renderer)
 const garage=new Garage(renderer,env)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.21
 return {renderer,env,garage}
}
