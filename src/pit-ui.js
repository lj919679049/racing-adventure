import {CARS,clamp} from './data.js'
import {PARTS,EDITIONS,stars,install,tune,permit,armed,unlocked,arm} from './career.js'
import {WEAPONS} from './arsenal.js'
import {LINKS} from './follow-up.js'
import {icon} from './icons.js'
const el=id=>document.getElementById(id)
const metric=[['极速','speed',71],['加速','thrust',48],['操控','grip',49]]
const advice=[
 ['稳定输出，适合连续弯道','提高最高车速，出弯加速稍慢','起步和再加速更强，极速略降'],
 ['抓地与速度均衡','入弯更稳，牺牲少量极速','提速轻快，湿滑弯道需提前收油'],
 ['兼顾起步与尾速','快速出弯，适合反复加速','长直道更快，起步需多留空间']
]
const format=v=>(v>0?'+':'')+v.toFixed(1)
export class PitDesk{
 constructor(app){
   this.app=app
   const buttons=el('sockets')
   buttons.innerHTML=PARTS.map(({choices},s)=>choices.map(([name],i)=>
     '<button class="socket" data-action="swap" data-id="'+(3*s+i)+'"><em></em><b>'+name+'</b></button>').join('')).join('')
   this.buttons=[...buttons.children,el('armory')]
   for(const [i,b] of this.buttons.entries()){
      b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!this.grab)this.inspect(i)})
      b.addEventListener('focus',()=>{if(!this.grab)this.inspect(i)})
      b.addEventListener('pointerleave',()=>{if(!this.grab&&this.live)this.inspect(this.rig.selected)})
      b.addEventListener('pointerdown',e=>{
        if(this.grab||e.button!==0||!this.live)return
        this.inspect(i)
        if(!this.allowed(i)||i===9&&armed(this.kit))return
        b.setPointerCapture(e.pointerId)
        this.grab={pointer:e.pointerId,id:i,x:e.clientX,y:e.clientY}
      })
      b.addEventListener('pointermove',e=>{
         const p=this.grab
         if(!p||p.pointer!==e.pointerId||!this.live)return
         const x=e.clientX,y=e.clientY
         if(!p.moved&&Math.hypot(x-p.x,y-p.y)<8)return
         if(!p.moved){
            this.app.audio.cue('pick')
            this.rig.reset()
            p.moved=true
         }
         const r=el('spin').getBoundingClientRect()
         const over=x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom
         this.rig.drag={x,y,id:i,over}
         el('spin').classList.add('drop-here')
         el('spin').classList.toggle('drop-ok',over)
         b.classList.add('held')
      })
      b.addEventListener('pointerup',e=>{
         const p=this.grab
         if(!p||p.pointer!==e.pointerId)return
         const drag=this.rig?.drag
         if(p.moved){
            this.suppress={id:i,until:e.timeStamp+575}
            if(drag?.over&&this.live){
               if(i===9)this.toggle(drag)
               else this.exchange(i,drag)
            }
         }
         this.cancel()
      })
      b.addEventListener('click',e=>{
         if(this.suppress?.id===i&&e.detail&&e.timeStamp<=this.suppress.until){
            this.suppress=null;e.preventDefault();e.stopPropagation()
         }
      })
      for(const k of ['pointercancel','lostpointercapture'])b.addEventListener(k,e=>{
        if(this.grab?.pointer===e.pointerId)this.cancel()
      })
   }
 }
 get rig(){return this.app.shop.rig}
 get live(){return this.app.shop.mode==='ready'&&this.app.state==='home'&&!this.app.modal&&!this.app.busy}
 get kit(){return this.app.settings.career.garage[this.app.settings.model]}
 allowed(id){return id===9?unlocked(this.kit):permit(this.kit,Math.floor(id/3),id%3)}
 cancel(){
   if(!this.grab)return
   this.buttons[this.grab.id].classList.remove('held')
   this.grab=null
   if(this.rig)this.rig.drag=null
   el('spin').classList.remove('drop-here','drop-ok')
 }
 refresh(){
   const model=this.app.settings.model,car=CARS[model],kit=this.kit
   el('pitName').textContent=car.name
   el('pitLivery').textContent=kit.paint?EDITIONS[model][0]:'经典原色'
   el('pitSkill').textContent=car.skill+'　›　'+LINKS[model].name
   const w=WEAPONS[model],lock=!unlocked(kit),on=armed(kit),panel=el('armory')
   el('weaponLabel').textContent='第二绝招　/　'+w.part
   el('weaponName').textContent=w.name
   el('weaponState').innerHTML=lock?icon('lock')+'2 星解锁':on?icon('check')+'已装备':'可装备'
   panel.dataset.status=lock?'locked':on?'mounted':'ready'
   panel.style.setProperty('--tint',w.tone)
   panel.setAttribute('aria-label',w.name+'，'+el('weaponState').textContent+'，查看第二绝招')
   for(const [i,b] of this.buttons.entries()){
      if(i===9)break
      const slot=Math.floor(i/3),enabled=this.allowed(i),on=kit.loadout[slot]===i%3
      const label=on?'已装':enabled?'':(slot===0?1:2)+' 星'
      b.classList.toggle('locked',!enabled)
      b.setAttribute('aria-pressed',on)
      b.setAttribute('aria-label',PARTS[slot].choices[i%3][0]+(on?'，已安装':enabled?'，点击更换':'，'+label+'解锁'))
      b.querySelector('em').innerHTML=on?icon('check'):enabled?'':icon('lock')+label
   }
   this.inspect(this.rig.selected)
 }
 inspect(id){
   if(!this.live||id<0||id===9||!this.rig)return
   const model=this.app.settings.model,kit=this.kit
   const n=Math.floor(id/3),i=id%3,slot=PARTS[n],item=slot.choices[i]
   const m=tune(model,kit),test={...kit,loadout:kit.loadout.slice()}
   test.loadout[n]=i
   const after=tune(model,test),on=kit.loadout[n]===i,allowed=this.allowed(id)
   this.rig.hover=id
   for(const [j,b] of this.buttons.entries())b.classList.toggle('inspected',j===id)
   el('pitDials').innerHTML=metric.map(([label,k,max])=>{
       const diff=after[k]-m[k]
       const ratio=clamp(m[k]/max)*100,to=clamp(after[k]/max)*100
       return '<div><span>'+label+'</span><b>'+m[k].toFixed(1)+'</b><small class="'+(diff<0?'down':'up')+'">'+(Math.abs(diff)<.01?'':format(diff))+'</small>'+
         '<i style="--score:'+Math.min(ratio,to)+'%;--delta:'+Math.abs(to-ratio)+'%;--diff:'+(diff<0?'#ff7862':'#88ffcb')+'"></i></div>'
   }).join('')
   const name=on?'已装':allowed?'可换':(n?2:1)+' 星解锁'
   const note=el('fittingNote')
   const values=item.slice(1).map((d,k)=>d?metric[k][0]+format(d):'').filter(Boolean).join('　')
   note.innerHTML='<div><b>'+item[0]+'</b><em class="'+(allowed?'':'needed')+'">'+name+'</em></div><span>'+(values||advice[n][i])+'</span>'
   note.title=advice[n][i]
 }
 toggle(drag){
    const kit=this.kit,app=this.app
    if(!this.live||!arm(kit,!armed(kit)))return
    this.rig.attach(drag)
    app.garage.outfit(kit.loadout,armed(kit))
    this.refresh();app.refreshShelf();app.save()
    app.toast(armed(kit)?'已装备 '+WEAPONS[app.settings.model].name+(app.touch?'，点第二枚技能键释放':'，按 X 或 2 释放'):'已卸下第二绝招')
 }
 exchange(id,drag){
    if(!this.live||!Number.isInteger(id)||!this.buttons[id]||id===9)return
    const app=this.app,slot=Math.floor(id/3),kit=this.kit,from=slot*3+kit.loadout[slot]
    if(!install(kit,slot,id%3)){
       this.rig.selected=id;this.inspect(id)
       app.toast('完成本车专属挑战，还差 '+((slot?2:1)-stars(kit))+' 星')
       return
    }
    this.rig.swap(id,from,drag)
    this.refresh()
    if(from===id)return
    app.garage.outfit(kit.loadout,armed(kit))
    app.refreshShelf();app.save()
    app.audio.cue('snap',slot)
 }
}
