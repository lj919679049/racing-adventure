import * as T from 'three'
import {WEAPONS} from './arsenal.js'
import {specimen,poseRig} from './weapon-mesh.js'
import {armed,unlocked,objectives,stars} from './career.js'
import {icon} from './icons.js'
import {CARS,carNumber,clamp} from './data.js'

export function armoryView(app){
 const id=app.settings.model,kit=app.pit.kit,m=WEAPONS[id]
 const lock=!unlocked(kit),installed=armed(kit)
 const goal=objectives(id).filter((row,i)=>!(kit.badges&1<<i)).map(v=>v[1])
 const instruction=app.touch?'点第二枚技能键':'按 X 或数字 2'
 return '<section class="arm-card" style="--tint:'+m.tone+';--hot:'+m.accent+'">'+
  '<div class="arm-stage"><canvas id="toolStudio" tabindex="0" role="img" aria-label="'+m.part+'，左右拖动或按方向键旋转"></canvas>'+
  '<div><b>EX</b>　'+carNumber(id)+'　/　'+CARS[id].name+'</div><small>↔　拖动旋转</small></div>'+
  '<div class="arm-title">'+icon(m.id)+'<div><small>'+m.part+'　/　'+m.move+'</small><strong>'+m.name+'</strong></div><b>'+m.cd+'s<span>冷却</span></b></div>'+
  '<p>'+m.desc+'<br><small>'+m.origin+'</small></p>'+
  '<div class="arm-instructions"><strong>'+(lock?icon('lock')+'还差 '+(2-stars(kit))+' 星解锁':icon('check')+(installed?'已装备':'两星已解锁'))+'</strong>'+
  (lock?'<p>用'+CARS[id].name+'完成任意两项专属挑战。尚可获取星级的目标有'+goal.join('、')+'。</p>':
   '<p>'+instruction+'释放。与「'+CARS[id].skill+'」独立冷却，等前一招和追击结束后即可使用。</p>')+'</div>'+
  '<button class="'+(installed?'arm-remove':'primary')+'" id="fitWeapon" data-action="'+(lock?'challenges':'mountWeapon')+'">'+(lock?'查看专属挑战':installed?'卸下武器':'装备「'+m.name+'」')+icon('next')+'</button></section>'
}
// Inspect a full-scale working specimen with the same shared chassis
// materials and GPU context as the workbench. No fixed product images.
export class Armory{
 constructor(app){
    this.assets=new Map()
    this.scene=new T.Scene()
    this.scene.environment=app.garage.scene.environment
    this.scene.environmentIntensity=1
    this.camera=new T.OrthographicCamera(-5,5,3,-3,.1,80)
    this.camera.position.z=25
    this.anchor=new T.Group()
    this.scene.add(this.anchor,new T.HemisphereLight(0xfafcff,0xa69893,1.27))
    for(const [color,intensity,x,y,z] of [[0xfff2dd,2.43,-4,6,5],[0xabecff,3.51,4,5,-6],[0xffd4be,1.16,-4,-4,3]]){
       const lamp=new T.DirectionalLight(color,intensity)
       lamp.position.set(x,y,z);this.scene.add(lamp)
    }
 }
 enter(app){
   const id=this.id=app.settings.model
   this.anchor.clear()
   if(!this.assets.has(id))this.assets.set(id,specimen(id,app.garage.materials))
   this.tool=this.assets.get(id)
   this.anchor.add(this.tool)
   this.last=0;this.t=0;this.drag=null;this.spin=0;this.pitch=[.26,.28,.558,.357,.891,.266,.641,.49][id]
   const c=this.canvas=document.getElementById('toolStudio')
   this.ctx=c.getContext('2d')
   c.onpointerdown=e=>{
      if(this.drag)return
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY}
      c.setPointerCapture(e.pointerId)
   }
   c.onpointermove=e=>{
      if(this.drag?.id!==e.pointerId)return
      this.spin+=(e.clientX-this.drag.x)*.018
      this.pitch=clamp(this.pitch+(e.clientY-this.drag.y)*.012,-1.39,1.39)
      this.drag.x=e.clientX;this.drag.y=e.clientY
      this.changed=true
   }
   c.onlostpointercapture=()=>{this.drag=null}
   c.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
         e.preventDefault()
         this.spin+=e.key==='ArrowLeft'?-.23:.23;this.changed=true
      }
   }
 }
 draw(app,ms){
    const canvas=this.canvas
    if(!canvas?.isConnected||!canvas.clientWidth)return
    const reduce=app.settings.reduced
    if(this.last&&!app.needs&&!this.changed&&(reduce||ms-this.last<32))return
    const {tool,camera,ctx}=this,ratio=app.renderer.getPixelRatio()
    const w=Math.min(canvas.clientWidth,app.w),h=Math.min(canvas.clientHeight,app.h)
    const pw=Math.floor(w*ratio),ph=Math.floor(h*ratio)
    if(!pw||!ph)return
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
    const radius=tool.userData.radius
    const size=radius*Math.max(h/w*1.23,[.613,.636,.629,.571,.512,.903,.686,.63][this.id])
    camera.left=-w*size/h;camera.right=w*size/h;camera.top=size;camera.bottom=-size
    camera.updateProjectionMatrix()
    if(this.last&&!this.drag&&!reduce)this.t+=Math.min(.076,(ms-this.last)*.001)
    this.last=ms;this.changed=false
    const angle=this.t*.844,amount=reduce?.33:.5-.5*Math.cos(2.44*this.t)
    this.anchor.rotation.set(this.pitch,[2.95,2.91,2.146,2.478,2.751,2.012,3.15,3.17][this.id]+this.spin+.457*Math.sin(angle),-.081,'XYZ')
    poseRig(tool.userData.rig,1,this.id===3||this.id===4?.114+this.t*.05:.311+amount*.429,{bank:.16+.66*amount})
    const r=app.renderer,mode=r.toneMapping,before=r.shadowMap.enabled
    r.toneMapping=T.ACESFilmicToneMapping;r.shadowMap.enabled=false
    r.setViewport(0,0,w,h);r.render(this.scene,camera)
    ctx.clearRect(0,0,pw,ph);ctx.drawImage(app.view,0,app.view.height-ph,pw,ph,0,0,pw,ph)
    r.setViewport(0,0,app.w,app.h);r.shadowMap.enabled=before;r.toneMapping=mode
    app.draw(0)
 }
}
