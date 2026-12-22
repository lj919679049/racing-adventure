import * as T from 'three'
import {pointAt} from './telemetry.js'
import {carGeometry} from './models.js'
import {ease} from './data.js'
import {align} from './pool.js'
import {GROUND_Y,ROLL_Y} from './mounts.js'

// This is an optical time reference, not a driver. No AI, collision, pickup,
// rank, camera tracking, targeting or shadow-caster is attached to it.
export class GhostCar{
 constructor(scene){
   this.node=new T.Group();this.pose=new T.Group();this.node.add(this.pose);this.state={}
   const material=new T.ShaderMaterial({
     transparent:true,depthWrite:false,uniforms:{amount:{value:0},t:{value:0}},
     vertexShader:`
       varying vec3 N,eye;varying float height;
       void main(){
         vec4 mv=modelViewMatrix*vec4(position,1.);
         gl_Position=projectionMatrix*mv;
         N=normalize(normalMatrix*normal);eye=-mv.xyz;height=position.y;
       }`,
     fragmentShader:`
       uniform float amount,t; varying vec3 N,eye;varying float height;
       void main(){
         float edge=pow(1.-max(0.,dot(normalize(eye),normalize(N))),2.4);
         float strip=smoothstep(.83,1.,sin((height-t*.59)*57.));
         vec3 rgb=mix(vec3(.008,.23,.43),vec3(.17,1.16,1.41),min(1.,edge+strip*.72));
         gl_FragColor=vec4(rgb,amount*(.182+edge*.48+strip*.197));
         #include <colorspace_fragment>
       }`
   })
   this.mesh=new T.Mesh(carGeometry(0,true).body.lite,material)
   this.mesh.position.y=-ROLL_Y;this.mesh.renderOrder=2
   this.pose.add(this.mesh)
   this.node.visible=false;scene.add(this.node)
 }
 update(g){
   const t=g.ghost,p=g.p
   this.node.visible=false
   if(!t||g.focus||g.time>=t.time||g.ended)return
   const state=pointAt(t,g.time,this.state)
   if(!state||state.state===1||state.h<-.15)return
   const d=state.s-p.s
   if(d< -6.8||d>172)return
   const sep=Math.hypot(d,state.x-p.x)
   const fade=(.21+.79*ease((sep-.9)/3.3))*ease((d+6.8)/5.2)*ease((172-d)/51)
   this.node.visible=fade>.018
   align(this.node,g.road.frame(state.s),state.x,state.h+GROUND_Y)
   this.pose.rotation.set(state.pitch,state.yaw,state.roll,'YXZ')
   const m=this.mesh
   m.geometry=carGeometry(t.model,true,t.paint).body.lite
   m.material.uniforms.amount.value=fade
   m.material.uniforms.t.value=g.time
 }
}
