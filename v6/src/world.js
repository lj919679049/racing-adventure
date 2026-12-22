import * as T from 'three'
import {bindRims,lightRims} from './drift-fx.js'
import {impactCamera} from './impact.js'
import {driveWeapon} from './weapon-mesh.js'
import {mountPress,drivePress,ramPose} from './hammer.js'
import {GhostCar} from './ghost.js'
import {Garage,environment} from './garage.js'
import {RaceReflections} from './reflections.js'
import {Optics} from './optics.js'
import {Horizon} from './horizon.js'
import {Ribbon} from './ribbon.js'
import {Scenery} from './scenery.js'
import {Hazards} from './hazards.js'
import {Effects} from './effects.js'
import {Pool,align} from './pool.js'
import {Precipitation} from './precipitation.js'
import {Breakup} from './breakup.js'
import {repairPose} from './repair.js'
import {GROUND_Y,ROLL_Y,track as gauge,axles} from './mounts.js'
import {finishes,carGeometry,racingCar,fitCar,deploySwords,rivalGeometry} from './models.js'
import {radial,texture,PI2} from './mesh.js'
import {follow,ease,clamp,lerp,CARS,TAU} from './data.js'

class Pack{
 constructor(scene){
   this.scene=scene
   const p=this.pool=new Pool(scene)
   this.mat=finishes(false)
   this.mat.bright.color.setScalar(1.71)
   this.mat.paint.roughness=.318
   this.tail=new T.Color();this.emitter=new T.Color()
   bindRims(p)
   const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x787e98,shininess:36,side:T.DoubleSide})
   // Only a car between the camera and the driver can become translucent.
   // Draw these few separately so the pack keeps the opaque depth pass.
   this.veilColor=new T.Color()
   this.ray=new T.Vector3()
   this.offset=new T.Vector3()
   const add=(key,geo,finish,count)=>{
      p.add(key,geo,finish,count)
      const veil=finish.clone()
      veil.transparent=true
      veil.forceSinglePass=true
      veil.side=T.FrontSide
      veil.onBeforeCompile=shader=>{
         shader.vertexShader='varying float coverage;\n'+shader.vertexShader.replace('#include <project_vertex>',
           '#include <project_vertex>\ncoverage=instanceColor.r;')
            .replace('#include <color_vertex>','#include <color_vertex>\n vColor.rgb=color.rgb;')
         shader.fragmentShader='varying float coverage;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
           'diffuseColor.a=coverage;\n#include <opaque_fragment>')
      }
      p.add('veil'+key,geo,veil,9,true)
   }
   for(let i=0;i<CARS.length;i++)add('racer'+i,carGeometry(i,true).body.lite,mat,24)
   p.add('airBrake','box',new T.MeshPhongMaterial({specular:0xe3f6ff,shininess:78}),9,true)
   add('falcon',rivalGeometry(),new T.MeshPhongMaterial({vertexColors:true,specular:0xc9a3ec,shininess:58,side:T.DoubleSide}),1)
   const ghost=new T.MeshPhongMaterial({color:0xffde8e,vertexColors:true,specular:0xffefa9,shininess:79,emissive:0x794405,transparent:true,opacity:.91,side:T.DoubleSide})
   ghost.forceSinglePass=true
   const lead=carGeometry(7,true).body.lite
   const mirror=lead.clone().scale(-1,1,1)
   for(let i=0;i<mirror.index.count;i+=3){
      const idx=mirror.index.array,a=idx[i]
      idx[i]=idx[i+1];idx[i+1]=a
   }
   p.add('wingman',lead,ghost,2)
   p.add('wingmate',mirror,ghost,2)
   p.add('coupler',mirror,new T.MeshStandardMaterial({vertexColors:true,metalness:.378,roughness:.258,side:T.DoubleSide}),1)
   const map=radial([[0,1],[.29,.97],[.61,.76],[.85,.27],[1,0]])
   p.add('shadow','plane',new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:0x020511,opacity:.819}),164)
   // Light pools live on the banked road, including at very low camera angles.
   const trail=texture(96,256,(c,w,h)=>{
     for(let y=0;y<h;y++){
        const d=y/h,v=Math.pow(1-d,2.34)*Math.min(1,d/.126)
        const r=w*(.154+.347*d),g=c.createLinearGradient(w*.5-r,0,w*.5+r,0)
        for(const [u,k] of [[0,0],[.29,.34],[.5,1],[.71,.34],[1,0]]){
           g.addColorStop(u,'rgba(255,255,255,'+v*k+')')
        }
        c.fillStyle=g;c.fillRect(0,y,w,1)
     }
   })
   p.add('stop','plane',new T.MeshBasicMaterial({map:trail,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),104,true)
   p.add('light','plane',new T.MeshBasicMaterial({map:radial([[0,1],[.17,.45],[.66,.096],[1,0]]),blending:T.AdditiveBlending,transparent:true,depthWrite:false}),142,true)
   this.cars=new Map();this.node=new T.Object3D();this.extra=new T.Object3D()
 }
 pick(id,paint=0){
    const cache=id+(paint?100:0)
    if(this.current===id&&this.paint===paint)return
    if(this.player)this.scene.remove(this.player)
    for(const i of [this.current,id]){
       if(i===undefined)continue
       const shape=carGeometry(i,true,i===id?2:0).body.lite
       for(const prefix of ['racer','veilracer'])this.pool.table[prefix+i].geometry=shape
    }
    if(!this.cars.has(cache))this.cars.set(cache,racingCar(id,this.mat,true,paint))
    this.player=this.cars.get(cache)
    if(id===5&&!this.player.userData.press)mountPress(this.player,this.mat)
    this.player.traverse(m=>m.layers.enable(1))
    this.scene.add(this.player)
    this.current=id;this.paint=paint
 }
 update(g,camera){
   const tr=g.road,t=g.time,p=this.pool
   p.reset()
   this.pick(g.model,g.paint)
   const ace=g.duel.spec
   if(this.ace!==g.duel.ace){
      this.ace=g.duel.ace
      const body=rivalGeometry(this.ace)
      for(const name of ['falcon','veilfalcon'])p.table[name].geometry=body
   }
   const ray=this.ray.copy(tr.point(g.p.s,g.p.x,g.p.h+.71)).sub(camera.position)
   const rayLength=ray.lengthSq()
   repairPose(this.player,g)
   const active=g.powers[3].active
   const w=g.weather,night=tr.world(g.p.s)===2?1:tr.dusk(g.p.s)
   const dusk=clamp(.1+.61*night+.372*w.wet+.19*w.ice+.681*w.roof)
   if(g.model===7&&g.overdrive&&g.special.mate){
      const mate=g.special.mate
      const f=tr.frame(mate.s),alpha=ease(mate.close*2.44)
      p.at(f,mate.x,mate.h)
      p.put('coupler',undefined,0,.044,0,alpha,alpha,alpha,g.p.pitch,g.p.yaw,g.p.roll)
      if(!tr.hole(mate.s,mate.x))p.put('shadow',undefined,0,.077,0,4.12*alpha,6.684*alpha,1,-PI2)
   }
   const team=active?g.formation:g.link.team
   if(g.model===7&&team){
      for(const wing of [team.left,team.right]){
          p.at(tr.frame(wing.s),wing.x,wing.h)
          const k=.97*ease(team.gain*3)
          p.put(wing.side<0?'wingman':'wingmate',undefined,0,0,0,k,k,k,.02,-wing.side*.083)
          p.put('light',0xffb127,0,.163,0,4.86*k,6.22*k,1,-PI2)
          for(const side of [-1,1])p.put('light',0xffe555,side*.72,.46,1.954,1.693*k,2.354*k,1)
      }
   }
   for(const c of g.cars){
      if(c.wreck)continue
      const d=c.s-g.p.s
      if(d< -18||d>202||c.finish&&c.id)continue
      const frame=tr.frame(c.s)
      p.at(frame,c.x)
      let coverage=1
      if(c.id&&(d<0||g.focus)&&g.time>.72){
         const eye=camera.position,at=p.base.position
         const offset=this.offset.subVectors(at,eye)
         offset.y+=c.h+.61
         const depth=offset.dot(ray)/rayLength
         const proximity=offset.length(),margin=c.loft?5.18:4.82
         coverage=ease((proximity-margin)/1.78)
         if(depth<.949){
            const r=offset.addScaledVector(ray,-depth).length()
            coverage*=Math.max(ease((depth-.82)/.129),ease((r-1.71)/1.15))
         }
         if(coverage<.06)continue
      }
      if(!tr.hole(c.s,c.x)&&!c.fall){
         const w=clamp(1-c.h*.076,.43,1)
         p.put('shadow',undefined,0,.049,.06,4.21*w,6.8*w,1,-PI2,c.yaw)
         if(!c.id)p.put('shadow',undefined,0,.036,0,3.43*w,5.38*w,1,-PI2,c.yaw)
         if(c.h<.39&&d<28&&coverage>.69){
            const a=c.yaw+c.spin,cs=Math.cos(a),sn=Math.sin(a)
            const size=1-ease(c.h/.39)
            const wet=g.weather.wet,stop=c.braking||c.knock>.041
            const length=.886+wet*2.21+night*.513+(stop?.74:0)
            const tail=this.tail.set(c.elite?ace.flare:0xff190c).multiplyScalar((stop?.731:.103)*dusk*(.463+wet)*size)
            for(const dir of [-1,1]){
               const tx=dir*gauge[c.type]
               for(const z of axles[c.type]){
                  p.put('shadow',undefined,cs*tx+sn*z,.069,cs*z-sn*tx,.847*size,1.045*size,1,-PI2,a)
               }
               const x=dir*.813,z=1.47+length*.5
               p.put('stop',tail,x*cs+sn*z,.079,z*cs-sn*x,1.271*size,length,1,-PI2,a)
            }
         }
      }
      const driver=c.id?g.net?.seats[c.slot]:g
      const rotated=driver?.powers[3].active
      const roll=rotated&&driver.model===0?TAU*5*ease((t-driver.special.at)/driver.spec.life):0
      const root=this.node
      root.position.set(0,c.h+GROUND_Y,0)
      const blades=driver?.model===6&&(rotated||driver.link.running)&&driver.swords
      const turn=blades?blades.angle:0
      root.rotation.set(c.pitch,c.yaw+c.spin+turn,c.roll+roll,'YXZ')
      root.updateMatrix();root.matrix.premultiply(p.base.matrix)
      this.extra.position.set(0,-ROLL_Y,0)
      this.extra.updateMatrix()
      const matrix=this.extra.matrix.premultiply(root.matrix)
      if(c.id){
        const key=c.elite?'falcon':'racer'+c.type
        if(coverage<.995)p.set('veil'+key,matrix,this.veilColor.setRGB(coverage,coverage,coverage))
        else p.set(key,matrix)
      }else{
        const car=this.player
        if(g.model===5)drivePress(car,g)
        driveWeapon(car,g)
        deploySwords(car,blades?blades.reach:0,blades?blades.spread:0,t)
        car.matrixAutoUpdate=false
        car.matrix.copy(matrix);car.matrixWorldNeedsUpdate=true
        for(const mesh of car.userData.wheels)mesh.rotation.x=-c.rotation
      }
      p.base.matrix.copy(matrix)
      if(c.ace===4&&coverage>.74){
         // Split air brake on the rear deck. Blades pivot up at the
         // leading edge, recoil at discharge and stow flush again.
         const open=g.duel.lock?ease((1.42-g.duel.lock)/.45):ease(g.duel.flash/.31)
         const tilt=.13+open*1.019
         for(const s of [-1,1]){
            const z=1.542+.207*Math.cos(tilt),y=1.31+.207*Math.sin(tilt)
            p.put('airBrake',0x17244f,s*.566,y,z,1.045,.1,.414,-tilt)
            p.put('airBrake',0xf13738,s*.566,y+.176*Math.sin(tilt)+.05,z+.176*Math.cos(tilt),1.062,.046,.092,-tilt)
            p.put('airBrake',0xe6edf2,s*.75,y+.054,z,.14,.025,.323,-tilt,s*.29)
         }
         if(open>.08)p.put('light',0x9ceefe,0,.73,2.238,.76+open,.76+open,1)
      }
      if(!c.id&&!active)lightRims(p,c,t)
      const vivid=c.elite?ace.light:CARS[c.type].colors[4]
      if(d<55&&c.v>7&&coverage>.711){
         if(c.elite){
            p.put('light',ace.light,0,.18,0,4.57,6.29,1,-PI2)
            for(const k of [-1,1])p.put('light',ace.flare,k*.538,.456,2.059,1.46,1.21,1)
         }
         if(c.id&&c.shield)p.put('light',0x7aeaff,0,.71,.5,4.62,2.193,1)
         const strong=!c.id&&(active||c.pad||g.powers[0].active)
         for(const side of [-1,1]){
            const x=side*.802
            const bright=(c.braking||c.knock>.041)?1.72:.218+.556*dusk
            this.emitter.set(c.elite?ace.flare:0xff1c12).multiplyScalar(bright)
            p.put('light',this.emitter,x,.467,1.946,.884+bright*.274,.324+bright*.161,1)
            if(strong)p.put('light',vivid,side*.48,.399,2.062,1.315,.966,1)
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
   this.optics=new Optics(renderer)
   this.track=new Ribbon(this.scene,this.sky)
   this.scenery=new Scenery(this.scene,this.sky,this.track.surface.uniforms.aggregateMap.value)
   this.hazards=new Hazards(this.scene,this.sky)
   this.pack=new Pack(this.scene)
   this.fx=new Effects(this.scene)
   this.ghost=new GhostCar(this.scene)
   this.fracture=new Breakup(this.scene)
   this.scene.traverse(m=>{
     if(m.isLight||m===this.sky.sky)m.layers.enable(1)
     if(m.isInstancedMesh&&!m.material.transparent)m.layers.enable(1)
   })
   for(const [key,obj] of Object.entries(this.pack.pool.table)){
      if(key==='falcon'||key.startsWith('racer'))obj.castShadow=obj.receiveShadow=true
   }
   for(const [key,obj] of Object.entries(this.scenery.pool.table)){
      if(key==='pillar'||/^(overpass|citylamp|seaSpan|directions|hotel|condo).*:solid/.test(key)||key.startsWith('palm')||key.startsWith('gateway')||key.startsWith('fir'))obj.castShadow=true
   }
   for(const [key,obj] of Object.entries(this.hazards.pool.table)){
      if(key==='block'||key.startsWith('case')||key.startsWith('blade'))obj.castShadow=true
   }
   this.sky.sun.target.layers.enable(1)
   this.reflections=new RaceReflections(this)
   this.weather=new Precipitation(this.scene)
   this.root=new T.Object3D();this.aim=new T.Vector3();this.goal=new T.Vector3();this.inverse=new T.Quaternion()
   this.shake=0;this.mode=0
 }
 async prepare(eco){
   // Compile particles, breakaway panels and weather variants during
   // loading. First use may be a frame-critical impact in the opening pack.
   if(this.prepared)return
   const r=this.renderer,to=r.getRenderTarget()
   const o=this.optics,size=r.getDrawingBufferSize(o.size)
   o.resize(size.x,size.y,eco)
   r.toneMapping=T.NoToneMapping
   r.shadowMap.enabled=true
   this.sky.sun.castShadow=true
   let tasks
   try{
      r.setRenderTarget(o.frame)
      tasks=[r.compileAsync(this.scene,this.camera)]
      if(!eco)tasks.push(r.compileAsync(o.lights,o.camera),r.compileAsync(o.reduce,o.camera))
      r.setRenderTarget(to)
      tasks.push(r.compileAsync(o.quick,o.camera))
      if(!eco)tasks.push(r.compileAsync(o.screen,o.camera))
   }finally{r.setRenderTarget(to)}
   await Promise.all(tasks)
   const tone=r.toneMapping
   r.toneMapping=T.NoToneMapping
   try{this.prime(o.frame)}finally{r.toneMapping=tone}
   this.prepared=true
 }
 prime(target){
   // Metal can defer the first buffer upload and pipeline creation to a
   // draw. Touch one instance per effect while the loading page is up.
   const r=this.renderer,dest=r.getRenderTarget(),keep=r.shadowMap.autoUpdate
   const region=target.viewport.clone(),saved=[]
   try{
      r.shadowMap.autoUpdate=false
      target.viewport.set(0,0,4,4)
      r.setRenderTarget(target)
      for(const m of this.scene.children){
         if(!m.isMesh)continue
         saved.push([m,m.visible,m.count,m.frustumCulled])
         m.visible=true;m.frustumCulled=false
         if(m.isInstancedMesh)m.count=1
      }
      r.render(this.scene,this.camera)
   }finally{
      for(const [m,visible,count,culled] of saved){
         m.visible=visible;m.frustumCulled=culled
         if(m.isInstancedMesh)m.count=count
      }
      target.viewport.copy(region)
      r.setRenderTarget(dest);r.shadowMap.autoUpdate=keep
   }
 }
 setup(g){
   if(g.road!==this.road){
      this.road=g.road
      this.track.setTrack(g.road)
      this.scenery.setTrack(g.road)
   }
   this.pack.pick(g.model,g.paint)
   fitCar(this.pack.player,g.model,this.pack.mat,g.loadout,g.paint,g.weapon)
   this.pack.player.userData.weapon?.traverse(m=>m.layers.enable(1))
   this.shake=0;this.impact=0;this.kick=0;this.sway=0;this.camHeight=0;this.camX=g.p.x;this.roll=0;this.zoom=0
   this.fx?.reset();this.weather.reset();this.optics.reset();this.reflections.reset()
 }
 event(e){
   if(['special','weapon','rebuild','revive','struck','slam','linkFire','linkLand'].includes(e.kind))this.shake=.45
   if(!e.id&&['crash','boost','land','pad','drift','bump','rail'].includes(e.kind))this.shake=e.kind==='crash'?.35:.135
   if(e.kind==='detonate')this.shake=e.model===5||e.model===0?.37:.16
   if(e.kind==='wreck'||e.kind==='merge'){this.impact=.419;this.kick=e.side||1;this.shake=.245}
   this.fx?.event(e)
 }
 follow(g,w,h,dt,starting,finishTime){
    const p=g.p,tr=g.road,t=g.time,portrait=w/h<.91,cam=this.camera
    const boost=!!(p.pad||g.powers[0].active||g.attacking||g.link.running)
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
    this.impact=Math.max(0,this.impact-dt)
    const active=g.powers[3].active,elapsed=active?t-g.special.at:0
    const raised=ease(elapsed/.406)*ease(active/.517)*(subtle?.48:1)
    const red=g.model===6?ease(elapsed/.19)*ease(active/.517)*(subtle?.6:1):0,gold=g.model===7?raised:0
    const dash=g.model===6&&g.link.running?ease(g.link.age/.17)*ease(g.link.left/.4)*(subtle?.14:1):0
    const swordIntro=red*ease((1.23-elapsed)/.82)+dash*.547
    const arm=g.overdrive?g.special.out:0,ex=g.model
    const arc=arm*(subtle?.11:1)
    const claws=ex===5?arm:0
    const gun=arc*(ex===5?4.59:ex===0?2.56:ex===1?2.881:1.71)
    const press=g.model===5?raised:0,stroke=press?ramPose(elapsed):null
    const pound=(stroke?.hit||0)*press*(subtle?0:1)
    const sonic=g.model===1&&!subtle?raised:0
    const sweep=sonic*ease((1.53-elapsed)/.96)
    const boom=sonic*ease((.307-elapsed%.81)/.307)
    const bump=(subtle?0:ease(this.impact/.416))
    const slide=g.reduced?0:Math.abs(p.sliding)
    const jet=g.reduced?0:clamp(p.turbo*4)
    const next=tr.at(p.s+clamp(p.v*.48,16,39))
    const curve=clamp(next.angle-f.angle,-.62,.62)
    this.sway=follow(this.sway,curve*(far?2.22:1.67)*(subtle?.34:1),6.9,dt)
    const back=range+pace*.34+stage*(this.keyboard?5.71:4.1)+finish*1.71+(portrait?4.22:0)
      +red*(.74-swordIntro*.61)+gold*(portrait?3.9:1.36)+bump*.277+slide*.46+jet*.43-.67*sweep+.243*boom+press*(portrait?2.534:.12)-pound*.694+arm*(portrait?2.18:0)-gun*(portrait?.21:.344)
    const h0=height+(portrait&&!far?1.37:0)+stage*3.38+finish*1.77
      +red*(far?.21:2.72+.836*Math.sin(elapsed*2.16))+swordIntro*1.18+gold*1.197+slide*.27-(low?0:.96*sweep+.287*sonic)+press*(.694+(stroke?.lift||0)*.689)-pound*.77+arm*(far?.34:ex===5?2.43:ex===1?1.83:ex===2?.72:1.27)
    this.camX=follow(this.camX,p.x,alter?11.9:9.8,dt)
    this.camHeight=follow(this.camHeight,clamp(p.h,-.92,6.1),p.h>this.camHeight?7:9.6,dt)
    this.camX=clamp(this.camX,p.x-3.83,p.x+3.83)
    const cx=clamp(this.camX*(onWall?.72:.91),-f.w+3,f.w-3)
    const cutShift=swordIntro*(portrait?1.6:3.29)+bump*this.kick*.673+sweep*(portrait?1.12:3.14)
       +press*(portrait?0:1.74)*Math.sin(elapsed*2.17)*speed
       +gun*(portrait?.329:ex===3?.34:ex===7?.396:1)*(g.special?.side||1)
    const x=clamp(cx-this.sway*.38-stage*1.85+finish*3.28+rumble*Math.sin(t*98)+cutShift,-f.w+1.76,f.w-1.76)
    // Let the car rise into the frame rather than following a jump through
    // the lamp arms, tunnel braces or a checkpoint's crossbar.
    const y=h0+Math.min(this.camHeight*.68,Math.max(.24,7.92-height-(portrait&&!far?1.37:0)))+rumble*Math.cos(t*82)
    const eye=tr.point(p.s-back,x,y)
    cam.position.copy(eye)
    const ahead=(low?8.6:far?13.8:11.5)-red*7.45-gold*4.52-dash*3.632-sweep*6.4-press*3.41-arm*4.67+claws*2.11
    const look=tr.point(p.s+ahead,p.x*(alter?.39:.68)+p.vx*.032+this.sway*1.81,Math.max(0,p.h)*.23+.52+stage*2.27)
    const since=!!(p.fall||p.restore>.97)
    if(since)look.y-=.93
    this.aim.copy(look)
    if(claws&&!subtle){
       const blade=g.special.jaw
       const shift=claws*(.489+.511*(blade?.out||0))
       const viewSide=g.special.viewSide
       const side=clamp(p.x+(portrait?5.578:8.367)*viewSide,-f.w+1.737,f.w-1.737)
       cam.position.lerp(tr.point(p.s-(portrait?10.68:3.341),side,3.51+Math.max(0,p.h)),shift)
       this.aim.lerp(tr.point(p.s+3.264,p.x,1.41+Math.max(0,p.h)),shift)
    }
    if(arm&&ex===7&&g.special.mate){
       const other=g.special.mate
       this.aim.lerp(tr.point(p.s+6.92,(p.x+other.x)*.5,1.24+p.h*.428),arm*other.close*.917)
    }
    if(ex===6&&arm&&!subtle){
       const age=t-g.special.at
       const turn=arm*(1-ease((age%.975-.394)/.37))*(Math.floor(age/.975)%2===0?1:0)
       this.aim.lerp(tr.point(p.s+2.28,p.x,p.h+.641),turn*.841)
    }
    const shot=g.focus?.weight||0
    if(shot)impactCamera(g,cam,this.aim,portrait)
    if(p.rebuild&&!subtle){
       const k=ease(p.rebuild/.31)*ease(((g.net?1:1.35)-p.rebuild)/.26)
       cam.position.lerp(tr.point(p.s-(portrait?10.2:7.7),p.x-1.86,4.29),k)
       this.aim.lerp(tr.point(p.s+2.43,p.x,1.86),k)
    }
    cam.up.set(0,1,0)
    cam.lookAt(this.aim)
    this.roll=follow(this.roll,(f.bank*.61+.037*p.sliding)*speed,6.1,dt)
    cam.rotateZ((1-shot)*this.roll+(g.focus?.side||1)*shot*.086+rumble*.013*Math.sin(t*119)-swordIntro*.078-sweep*.069-arc*.052*(g.special?.bank||0)+bump*this.kick*.014)
    const fov=(low?62:far?54:57.5)+(portrait?7:0)+(pace*6.9+this.zoom*6.44+jet*3.49-slide*1.48)*speed-stage*3.4-finish*4.48-bump*4.36-red*4.12+boom*4.37-sweep*5.18-press*4.81+pound*6.78-arc*(portrait?2.65:5.67)
    cam.aspect=w/h;cam.fov=lerp(fov,portrait?59:48.4,shot);cam.updateProjectionMatrix()
    // Anticipate the exit without losing a sideways car at the narrow
    // edge of a phone. Correct in camera space, including the bank angle.
    if(!p.fall&&!p.rebuild&&shot<1){
       const local=this.goal.copy(tr.point(p.s,p.x,p.h+.74)).sub(cam.position)
       local.applyQuaternion(this.inverse.copy(cam.quaternion).invert())
       const weight=(1-shot)*(1-stage)*(1-finish)*(1-claws*(portrait?.369:.81))
       const angle=Math.atan2(local.x,-local.z)
       cam.rotateY(-angle*(portrait?.911:arm&&ex===3?.836:.49+.21*slide)*weight)
       const slope=Math.atan2(local.y,Math.hypot(local.x,local.z))
       const lowest=Math.atan((portrait?-.236:-.38+slide*.073)*Math.tan(cam.fov*Math.PI/360))
       cam.rotateX(Math.min(0,slope-lowest)*weight)
    }
    cam.updateMatrixWorld()
 }
 draw(g,w,h,dt,{start=0,finish=0,eco=false}={}){
   this.follow(g,w,h,dt,start,finish)
   const s=g.p.s
   this.sky.update(this.camera,g.road,s,eco,g)
   this.renderer.shadowMap.enabled=true
   this.sky.sun.shadow.autoUpdate=!eco
   if(eco)this.sky.sun.shadow.intensity=0
   this.track.update(s,eco)
   this.scenery.update(s,g.time,eco,g.weather)
   this.hazards.update(g)
   this.pack.update(g,this.camera)
   this.ghost.update(g)
   this.fracture.update(g,this.camera,eco)
   this.fx?.update(g,this.camera,dt,eco)
   this.weather.update(g,this.camera,start,eco)
   this.renderer.toneMapping=T.NoToneMapping
   this.reflections.update(this,g,eco)
   this.track.surface.update(g,this,eco)
   this.optics.draw(this,g,eco)
 }
}
export function makeRenderer(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.setClearColor(0,0)
 renderer.shadowMap.type=T.PCFShadowMap
 const env=environment(renderer)
 const garage=new Garage(renderer,env)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.21
 return {renderer,env,garage}
}
