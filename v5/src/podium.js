import {TEAM} from './rivals.js'
import * as T from 'three'
import {CARS,ease,rng,TAU} from './data.js'
import {board} from './career.js'
import {texture,radial,PI2} from './mesh.js'
import {racingCar,fitCar,rivalGeometry} from './models.js'

const medals=['#ffcb39','#cce5ff','#ff9d61']
const arrangement=[1,0,2]
const height=[2.67,1.87,1.39]
const offset=[0,-4.87,4.87]
const lifts=[.31,.15,0]
const mesh=(obj,geo,mat,x,y,z)=>{
 const node=new T.Mesh(geo,mat)
 node.position.set(x,y,z);obj.add(node)
 return node
}
const glass=(color,map,opacity=1)=>new T.MeshBasicMaterial({
  color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity,map,toneMapped:false
})
function front(rank){
 const map=texture(1054,356,(g,w,h)=>{
    const col=medals[rank]
    const line=g.createLinearGradient(0,0,0,h)
    line.addColorStop(0,col);line.addColorStop(.016,'#071425')
    line.addColorStop(.78,'#101a2b');line.addColorStop(1,'#060a11')
    g.fillStyle=line;g.fillRect(0,0,w,h)
    for(const side of [-1,1]){
       g.save();g.translate(w/2,0);g.scale(side,1)
       for(let k=0;k<9;k++){
         g.fillStyle=col;g.globalAlpha=.35-k*.028
         const x=148+k*41
         g.beginPath();g.moveTo(x,h*.67);g.lineTo(x+46,h*.48);g.lineTo(x,h*.29);g.lineTo(x+19,h*.29)
         g.lineTo(x+65,h*.48);g.lineTo(x+19,h*.67);g.fill()
       }
       g.globalAlpha=1
       for(const j of [0,1,2]){
          g.fillStyle=col
          g.fillRect(367+j*57,h-33,44,4)
       }
       g.restore()
    }
    g.fillStyle=col
    g.font='italic 800 281px Bar,Arial,sans-serif'
    g.textAlign='center';g.textBaseline='middle';g.shadowBlur=36;g.shadowColor=col+'66'
    g.fillText(rank+1,w*.494,h*.467)
    g.shadowBlur=0
 })
 return new T.MeshBasicMaterial({map,toneMapped:false})
}
const railLight=()=>radial([[0,1],[.08,.79],[.31,.27],[1,0]])
function wall(){
 return texture(1550,702,(g,w,h)=>{
   const r=rng(6)
   const sky=g.createLinearGradient(0,0,0,h)
   sky.addColorStop(0,'#040c17');sky.addColorStop(.65,'#25365a');sky.addColorStop(1,'#070c17')
   g.fillStyle=sky;g.fillRect(0,0,w,h)
   const ray=g.createRadialGradient(w*.5,h*.294,0,w*.5,h*.43,w*.4)
   ray.addColorStop(0,'#ffe39661');ray.addColorStop(.61,'#c3552700')
   g.fillStyle=ray;g.fillRect(0,0,w,h)
   g.save();g.translate(0,10);g.transform(1,0,-.26,1,0,0)
   for(let j=0;j<5;j++)for(let k=0;k<38;k++){
      g.fillStyle=(k+j)%2===0?'#9abedf0a':'#b6d6ff20'
      g.fillRect(k*47,j*47,46,46)
   }
   g.restore()
   for(let j=0;j<3;j++){
     g.fillStyle=['#94c9ff6a','#ffffff3d','#ffffff3f'][j]
     g.fillRect(0,268+j*6,w,2)
   }
   for(let i=0;i<3600;i++){
      const x=r()*w,y=300+r()*h*.496
      g.globalAlpha=r()*.67
      g.fillStyle=['#c1ecff','#ffffff','#ffcc89','#89adff','#cbe8f5'][i%5]
      g.fillRect(x,y,1+r()*4,1+r()*4)
   }
 })
}
// Championship prizes are awarded on points. Earlier stops and ordinary
// races use exactly the same finish order as the timing and scoring code.
export function winners(app){
 const g=app.g
 if(app.heatResult?.final)return board(app.settings.career.cup).slice(0,3).map(row=>{
    const car=g.cars[row.id]
    return car.elite?{...car,name:TEAM}:car
 })
 return g.order.slice(0,3)
}
export function podiumView(app){
 const top=winners(app)
 const names=arrangement.map(rank=>{
   const c=top[rank],name=c.name
   return '<li data-rank="'+(rank+1)+'" data-driver="'+c.id+'" style="--medal:'+medals[rank]+'">'+
     '<b>'+(c.id?'':'<i>★</i> ')+name+'</b><small>'+(c.elite?app.g.duel.spec.skill:CARS[c.type].name)+'</small></li>'
 }).join('')
 const speech=top.map((c,i)=>'第 '+(i+1)+' 名 '+c.name+' '+(c.elite?app.g.duel.spec.skill:CARS[c.type].name)).join('，')
 return '<figure class="ceremony"><canvas id="rostrum" aria-label="'+speech+'"></canvas><ol>'+names+'</ol></figure>'
}
export class Podium{
 constructor(app){
   const {garage}=app
   this.scene=new T.Scene()
   this.scene.environment=garage.scene.environment
   this.scene.environmentIntensity=1.12
   this.scene.background=new T.Color(0x040e1c)
   this.camera=new T.OrthographicCamera(-7.58,7.58,3.68,-3.68,.1,68)
   this.camera.position.set(0,9.57,22)
   this.camera.lookAt(0,2,0)
   this.scene.add(new T.HemisphereLight(0xcfe8ff,0x828cac,.86))
   for(const [x,y,z,col,power] of [[-4,7,4,0xfff3de,2.18],[1,7,-4,0xffd886,4.76],[6,3,-2,0x92d2ff,3.2],[0,-1,4,0xffe9dd,.59]]){
     const light=new T.DirectionalLight(col,power)
     light.position.set(x,y,z);this.scene.add(light)
   }
   this.mat=garage.materials
   this.falcon=new T.Mesh(rivalGeometry(),this.mat.lite)
   const dark=new T.MeshBasicMaterial({color:0x0a1524,toneMapped:false})
   const base=new T.MeshStandardMaterial({color:0x17243b,metalness:.63,roughness:.39})
   const warm=new T.MeshBasicMaterial({color:0xffe39f,toneMapped:false})
   const shade=new T.MeshBasicMaterial({color:0x050917,opacity:.93,transparent:true,depthWrite:false,
      map:radial([[0,1],[.38,.98],[.66,.8],[.94,.1],[1,0]])})
   const plane=new T.PlaneGeometry(1,1),block=new T.BoxGeometry()
   const curtain=mesh(this.scene,plane,new T.MeshBasicMaterial({map:wall(),toneMapped:false}),0,1.1,-3.64)
   curtain.scale.set(17,8,1);curtain.rotation.x=-.19
   mesh(this.scene,block,dark,0,-.16,0).scale.set(26,.24,14)
   const glow=railLight(),ray=texture(256,400,(g,w,h)=>{
     for(let j=0;j<h;j++){
        const t=j/h,spread=w*(.5-t*.4)
        const l=g.createLinearGradient(w*.5-spread,0,w*.5+spread,0)
        l.addColorStop(0,'#fff0');l.addColorStop(.5,'#ffffffa8');l.addColorStop(1,'#fff0')
        g.globalAlpha=(1-t)**.61;g.fillStyle=l;g.fillRect(0,j,w,1)
     }
   })
   this.beams=[]
   this.stands=height.map((h,rank)=>{
     const x=offset[rank],tone=medals[rank],group=new T.Group(),spot=new T.Group()
     const lip=new T.MeshBasicMaterial({color:tone,toneMapped:false})
     const pad=new T.MeshStandardMaterial({color:tone,roughness:.234,metalness:.764})
     const box=(p,x,y,z,w,h,d)=>mesh(group,block,p,x,y,z).scale.set(w,h,d)
     this.scene.add(group);group.add(spot)
     group.position.set(x,h,rank?0:.16)
     box(dark,0,-1.722,0,4.813,3.344,4.071)
     box(base,0,-1.487,0,4.79,.061,4.089)
     for(let j=0;j<8;j++)box(base,0,-1.622-j*.137,2.036,4.749,.028,.019)
     box(pad,0,-.143,0,4.835,.205,4.16)
     box(lip,0,-.094,0,4.851,.066,4.187)
     box(base,0,-.031,0,4.817,.055,4.134)
     mesh(group,plane,front(rank),0,-.816,2.054).scale.set(4.769,1.276,1)
     const band=mesh(group,new T.RingGeometry(1.781,1.808,72),lip,0,.012,0)
     band.rotation.x=-PI2
     mesh(group,new T.RingGeometry(1.847,1.883,72),pad,0,.011,0).rotation.x=-PI2
     const shadow=mesh(spot,plane,shade,0,.042,0)
     shadow.rotation.x=-PI2;shadow.scale.set(3.6,5.06,1)
     const halo=mesh(this.scene,plane,glass(tone,glow,.42),x,1.15,-2.8)
     halo.scale.set(9.2,7,1)
     for(const dir of [-1,1]){
        const lamp=new T.Group()
        lamp.position.set(x+dir*1.62,.28,-2.971)
        this.scene.add(lamp)
        const beam=mesh(lamp,plane,glass(tone,ray,.58),0,4,0)
        beam.scale.set(2.681,8,1)
        this.beams.push({node:lamp,rank,dir})
        for(let k=0;k<4;k++){
           const light=mesh(this.scene,plane,glass(k%2?tone:0xffffff,glow,.75),x+dir*(.82+k*.292),2.69,-3.215)
           light.scale.set(.61,.82,1)
           mesh(this.scene,block,warm,light.position.x,2.68,-3.197).scale.set(.119,.072,.092)
        }
     }
     return {group,spot,rank,cache:new Map()}
   })
   this.flutter=new T.InstancedMesh(new T.PlaneGeometry(.138,.054),new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false}),132)
   this.flutter.frustumCulled=false
   const f=rng(84)
   this.bits=Array.from({length:132},(_,i)=>{
      this.flutter.setColorAt(i,new T.Color([0xffcd48,0xffeb99,0xfff6d8,0x8bebff,0xff6855][i%5]))
      return {x:f()*16.2-8.1,z:f()*6.7-3.3,offset:f()*8,spin:TAU*f(),rate:1.117+f()*2.09}
   })
   this.obj=new T.Object3D();this.scene.add(this.flutter)
 }
 enter(app){
   const g=app.g,top=winners(app)
   this.canvas=document.getElementById('rostrum')
   this.ctx=this.canvas.getContext('2d',{alpha:false})
   this.reduced=app.settings.reduced
   for(const {spot,rank,cache} of this.stands){
      const c=top[rank]
      const finish=!c.id?g.paint||0:c.type===g.model?2:0
      const key=c.type+finish*100
      if(spot.children[1])spot.remove(spot.children[1])
      if(c.elite){this.falcon.geometry=rivalGeometry(c.ace);spot.add(this.falcon)}
      else{
         if(!cache.has(key))cache.set(key,racingCar(c.type,this.mat,finish!==2,finish))
         const car=cache.get(key)
         fitCar(car,c.type,this.mat,c.id?undefined:g.loadout,finish,!c.id&&g.weapon)
         spot.add(car)
      }
      spot.scale.setScalar(rank?.813:.89)
   }
   this.t=this.last===g?1.31:0
   this.last=g;this.ms=0
 }
 draw(app,ms){
   const reduced=this.reduced,canvas=this.canvas
   if(!canvas?.isConnected||!canvas.offsetWidth)return
   const ratio=app.renderer.getPixelRatio()
   const width=Math.floor(Math.min(app.w,canvas.clientWidth)),h=Math.floor(Math.min(app.h,width/2.045))
   const pw=Math.floor(width*ratio),ph=Math.floor(h*ratio)
   if(!pw||!ph)return
   const resize=canvas.width!==pw||canvas.height!==ph
   if(!resize&&this.ms&&(reduced||ms-this.ms<32))return
   if(resize){canvas.width=pw;canvas.height=ph}
   const t=this.t+=this.ms?Math.min(.088,Math.max(0,(ms-this.ms)*.001)):0
   this.ms=ms
   for(const stand of this.stands){
      const {group,spot,rank}=stand,a=reduced?1:ease((t-lifts[rank])/.568)
      group.position.y=height[rank]-(1-a)*.666
      spot.rotation.y=Math.PI+[.675,-.693,.793][rank]+(reduced?0:Math.sin(t*.82+rank)*.172+(1-a)*.21)
   }
   for(const {node,rank,dir} of this.beams)
      node.rotation.z=dir*(.163+(reduced?0:.444*Math.cos(1.06*t-rank)))
   this.flutter.visible=!reduced&&t<9
   if(this.flutter.visible){
     for(const [i,q] of this.bits.entries()){
        const angle=t*q.rate+q.spin
        const y=6.713-(t*q.rate+q.offset)%8-Math.max(0,t-6)*3
        this.obj.position.set(q.x+.492*Math.cos(angle*2),y+.196*Math.sin(angle),q.z)
        this.obj.rotation.set(angle*3.91,q.spin+2.77*t,angle*1.45)
        this.obj.updateMatrix();this.flutter.setMatrixAt(i,this.obj.matrix)
     }
     this.flutter.instanceMatrix.needsUpdate=true
   }
   // Render the ceremony through the existing game context. No second
   // WebGL context, network portraits or CPU read-back are required.
   const r=app.renderer,mode=r.toneMapping,shadows=r.shadowMap.enabled
   r.toneMapping=T.ACESFilmicToneMapping;r.shadowMap.enabled=false
   r.setViewport(0,0,width,h)
   r.render(this.scene,this.camera)
   this.ctx.drawImage(app.view,0,app.view.height-ph,pw,ph,0,0,pw,ph)
   r.setViewport(0,0,app.w,app.h)
   r.shadowMap.enabled=shadows;r.toneMapping=mode
 }
}
