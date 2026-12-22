import * as T from 'three'
import {TAU} from './data.js'

// Aggregate static parts by finish instead of drawing every bolt separately.
const source={
 box:new T.BoxGeometry(), plane:new T.PlaneGeometry(), ball:new T.SphereGeometry(.5,16,10),
 cylinder:new T.CylinderGeometry(.5,.5,1,24),hex:new T.CylinderGeometry(.5,.5,1,6),
 post:new T.CylinderGeometry(.5,.5,1,9),cone:new T.ConeGeometry(.5,1,12),
 rock:new T.DodecahedronGeometry(.52,0),spike:new T.OctahedronGeometry(.5),
 ring:new T.TorusGeometry(.5,.025,8,36),rim:new T.TorusGeometry(.5,.052,8,40),
 wire:new T.TorusGeometry(.5,.009,5,48),disk:new T.CircleGeometry(.5,32)
}
export const primitive=kind=>typeof kind==='string'?source[kind]:kind
export function geometry(v,i,uv,n,color){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 if(i)g.setIndex(i)
 if(n)g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
 else g.computeVertexNormals()
 if(color)g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 return g
}
export function span(rows,cross,seal=true){
 const v=[],i=[],uv=[]
 let n=0
 for(const [j,row] of rows.entries()){
    const pts=cross(row,j)
    n=pts.length
    pts.forEach((p,m)=>{v.push(...p);uv.push(m/(n-1),j/(rows.length-1))})
    if(!j)continue
    for(let k=0;k<n-(seal?0:1);k++){
      const a=(j-1)*n+k,b=(j-1)*n+(k+1)%n
      i.push(a,b,a+n,b,b+n,a+n)
    }
 }
 if(seal){
   const end=(rows.length-1)*n
   for(let k=1;k<n-1;k++)i.push(0,k+1,k,end,end+k,end+k+1)
 }
 return geometry(v,i,uv)
}
export function slab(points,depth,bevel=.035){
 const p=new T.Shape()
 points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
 p.closePath()
 return new T.ExtrudeGeometry(p,{depth,bevelEnabled:!!bevel,bevelSegments:2,steps:1,bevelThickness:bevel,bevelSize:bevel,curveSegments:5})
}
export function texture(w,h,paint,repeat=false){
 const node=document.createElement('canvas')
 node.width=w;node.height=h
 paint(node.getContext('2d'),w,h)
 const map=new T.CanvasTexture(node)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
export function radial(stops,size=128){
 return texture(size,size,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
    for(const [o,a]of stops)g.addColorStop(o,'rgba(255,255,255,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,w,h)
 })
}
export class Parts{
 constructor(){
   this.bins=new Map()
   this.o=new T.Object3D()
   this.tint=new T.Color()
   this.world=new T.Matrix4()
   this.vec=new T.Vector3()
   this.normal=new T.Matrix3()
   this.materialOverride=null
 }
 add(shape,material,color,x=0,y=0,z=0,w=1,h=w,d=w,rx=0,ry=0,rz=0){
   const key=this.materialOverride||material,g=primitive(shape)
   const obj=this.o
   let b=this.bins.get(key)
   if(!b){b={v:[],i:[],c:[],uv:[],n:[]};this.bins.set(key,b)}
   obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz,'YXZ')
   obj.updateMatrix()
   const m=obj.matrix.premultiply(this.world)
   const det=m.determinant()<0
   const off=b.v.length/3
   const co=this.tint.set(color)
   const p=this.vec
   const normal=this.normal.getNormalMatrix(m)
   const a=g.attributes
   for(let k=0;k<a.position.count;k++){
     p.fromBufferAttribute(a.position,k).applyMatrix4(m)
     b.v.push(p.x,p.y,p.z)
     p.fromBufferAttribute(a.normal,k).applyNormalMatrix(normal)
     b.n.push(p.x,p.y,p.z)
     b.c.push(co.r,co.g,co.b)
     if(a.uv)b.uv.push(a.uv.getX(k),a.uv.getY(k));else b.uv.push(0,0)
   }
   const count=g.index?g.index.count:a.position.count
   const id=k=>off+(g.index?g.index.getX(k):k)
   for(let k=0;k<count;k+=3)if(det)b.i.push(id(k),id(k+2),id(k+1));else b.i.push(id(k),id(k+1),id(k+2))
   return this
 }
 connect(shape,material,color,start,end,radius,depth=radius){
   const a=new T.Vector3(...start),b=new T.Vector3(...end)
   const dir=b.clone().sub(a)
   const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize())
   const e=new T.Euler().setFromQuaternion(q,'YXZ')
   return this.add(shape,material,color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,radius,dir.length(),depth,e.x,e.y,e.z)
 }
 build(){
    const geo={}
    for(const [k,b] of this.bins)geo[k]=geometry(b.v,b.i,b.uv,b.n,b.c)
    this.bins.clear()
    return geo
 }
}
export function meshes(geo,mats,group=new T.Group()){
 for(const [name,g] of Object.entries(geo)){
   const mesh=new T.Mesh(g,mats[name])
   mesh.name=name
   mesh.castShadow=!mesh.material.transparent
   mesh.receiveShadow=true
   group.add(mesh)
 }
 return group
}
export const PI2=TAU/4
