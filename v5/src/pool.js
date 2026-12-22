import * as T from 'three'
import {primitive} from './mesh.js'

export function align(node,f,x=0,h=0,flat=false){
 node.position.set(f.x+f.cs*x,f.y+x*f.bank+h,f.z+f.sn*x)
 node.rotation.set(flat?0:Math.atan(f.grade),-f.angle,flat?0:Math.atan(f.bank),'YXZ')
 return node
}
// Each entry is one draw call for all visible copies of one finish/geometry.
// Geometry stays on the GPU; only transforms and optional tints are streamed.
export class Pool{
 constructor(scene){
   this.scene=scene
   this.table={}
   this.base=new T.Object3D()
   this.local=new T.Object3D()
   this.color=new T.Color()
   this.tmp=new T.Matrix4()
 }
 add(name,g,mat,count=72,colors=false){
   const m=new T.InstancedMesh(primitive(g),mat,count)
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   m.frustumCulled=false
   m.count=0
   if(colors)m.setColorAt(0,this.color.set(0xffffff))
   this.scene.add(m)
   this.table[name]=m
   return m
 }
 bind(name,geo,mats,count=60){
   for(const [id,g] of Object.entries(geo))this.add(name+':'+id,g,mats[id],count)
   const ids=Object.keys(geo).map(id=>name+':'+id)
   this[name]=m=>{for(const id of ids)this.set(id,m)}
 }
 reset(){
   for(const m of Object.values(this.table))m.count=0
 }
 at(frame,x=0,h=0,flat=false){
   align(this.base,frame,x,h,flat)
   this.base.scale.setScalar(1)
   this.base.updateMatrix()
   return this.base.matrix
 }
 set(name,matrix,color){
   const m=this.table[name]
   if(m.count>=m.instanceMatrix.count)return
   m.setMatrixAt(m.count,matrix)
   if(color!==undefined)m.setColorAt(m.count,this.color.set(color))
   m.count++
 }
 transform(x=0,y=0,z=0,w=1,h=w,d=w,rx=0,ry=0,rz=0){
   const a=this.local
   a.position.set(x,y,z)
   a.rotation.set(rx,ry,rz,'YXZ')
   a.scale.set(w,h,d)
   a.updateMatrix()
   return this.tmp.multiplyMatrices(this.base.matrix,a.matrix)
 }
 put(k,color,...pose){
   this.set(k,this.transform(...pose),color)
 }
 end(){
   for(const m of Object.values(this.table)){
      m.visible=m.count>0
      if(m.count){
        m.instanceMatrix.needsUpdate=true
        if(m.instanceColor)m.instanceColor.needsUpdate=true
      }
   }
 }
}
