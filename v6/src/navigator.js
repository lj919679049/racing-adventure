import {clamp} from './data.js'
import {DRIFT_COLORS,DRIFT_TEXT,TURBO_TIME,levelOf} from './driving.js'
const css=DRIFT_COLORS.map(n=>'#'+n.toString(16).padStart(6,'0'))
const el=id=>document.getElementById(id)
const put=(id,value)=>{const e=el(id);if(e.textContent!==value)e.textContent=value}
export class Navigator{
 constructor(){
   this.ctx=el('turnMap').getContext('2d')
   this.reset()
 }
 reset(){
   el('navigator').hidden=el('driftGauge').hidden=true
   this.last=-5
 }
 update(g,state){
    const p=g.p,tr=g.road,t=g.time
    const show=state==='run'&&!p.fall&&!p.rebuild&&!g.focus
    const corner=tr.turnAt(p.s,clamp(p.v*2.35,111,184))
    const panel=el('navigator'),gauge=el('driftGauge')
    panel.hidden=!show
    if(show){
       if(t-this.last>.036||this.last>t||this.target!==corner){
          this.map(g,corner)
          this.last=t;this.target=corner
       }
       const dir=corner?.dir>0?'右':'左'
       const meters=corner?corner.start-p.s:0
       panel.dataset.phase=!corner?'straight':meters>36?'entry':'apex'
       put('turnName',!corner?'直道':(corner.dir<0?'‹ ':'')+dir+(corner.degrees>=112?'急弯':'弯')+(corner.dir>0?' ›':''))
       put('turnDistance',!corner?'':meters>0?Math.ceil(meters)+' m':corner.link?'接'+(corner.dir>0?'左':'右')+'弯':
          corner.end-p.s<=24?'出弯':corner.degrees+'°')
       // Teach the first successful drift on the actual road. Stop prompting
       // once the driver gets a burst, or after the first few bends.
       const hint=el('slideCue')
       hint.hidden=!corner||corner.index>=4||g.stats.drifts>0||p.skid||p.knock||p.h>.045||p.v<25||
          g.powers[2].active||g.attacking||meters>88||meters< -47
       if(!hint.hidden){
          const now=meters<15,phone=el('game').classList.contains('touch')
          hint.classList.toggle('ready',now)
          const input=phone?dir+'推 + 漂移':'按住 '+(corner.dir>0?'D':'A')+' + E'
          put('slideCue',now?input:phone?'准备漂移':'准备漂移 · E')
       }
    }
    const active=show&&(p.drift>.015||p.turbo>0)&&!g.attacking
    gauge.hidden=!active
    if(!active)return
    const level=p.turbo?p.tier:levelOf(p.drift),hue=css[level]
    const rate=p.turbo?p.turbo/TURBO_TIME[level]:p.drift
    gauge.style.setProperty('--glow',hue)
    gauge.dataset.mode=p.turbo?'firing':'charging'
    gauge.style.opacity=String(p.turbo?clamp(p.turbo*6):1)
    el('slipArc').style.strokeDashoffset=String(100-100*rate)
    el('drift').style.background=hue
    el('band').style.stroke=hue
    put('driftLabel',p.turbo?DRIFT_TEXT[level]:['漂移','蓝焰','紫电','金焰'][level]+'  '+Math.floor(p.drift*100)+'%')
    put('driftTip',p.turbo?'':level?(el('game').classList.contains('touch')?'松开喷射':'松开 '+el('driftKey').firstElementChild.textContent+' 喷射'):'保持转向')
 }
 // Rotate the next piece of the physical road into the driver's heading.
 // Fit the path to its actual extents so a switchback never leaves the dial.
 map(g,corner){
    const tr=g.road,p=g.p,origin=tr.frame(p.s)
    const ctx=this.ctx,path=[]
    const span=clamp(p.v*3.67,212,286),end=Math.min(tr.length,p.s+span)
    let minX=-52,maxX=52,minY=-100,maxY=9
    for(let s=p.s-24;s<end+5;s+=5){
       const u=Math.min(end,s),a=tr.at(u)
       const x=(a.x-origin.x)*origin.cs+(a.z-origin.z)*origin.sn
       const y=(a.z-origin.z)*origin.cs-(a.x-origin.x)*origin.sn
       minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY)
       path.push({x,y,u})
    }
    const sc=Math.min(241/(maxX-minX),171/(maxY-minY))
    const x=164-(minX+maxX)*sc*.5,y=118-(minY+maxY)*sc*.5
    ctx.clearRect(0,0,328,238)
    const line=(a,b,color,width)=>{
       ctx.beginPath()
       for(const pt of path){
          if(pt.u<a||pt.u>b)continue
          ctx.lineTo(x+pt.x*sc,y+pt.y*sc)
       }
       ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
    }
    ctx.lineJoin=ctx.lineCap='round'
    line(-Infinity,Infinity,'#040e20cf',30)
    line(-Infinity,Infinity,'#c0ddf7',16)
    if(corner){
       ctx.shadowBlur=15;ctx.shadowColor='#20ffe3'
       line(corner.start,corner.end,'#28ffdb',17)
       ctx.shadowBlur=0
    }
    const pos=(c)=>{
       const q=tr.point(c.s,c.x)
       return [x+((q.x-origin.x)*origin.cs+(q.z-origin.z)*origin.sn)*sc,
          y+((q.z-origin.z)*origin.cs-(q.x-origin.x)*origin.sn)*sc]
    }
    for(const c of g.cars){
       if(!c.id||c.s>end||c.s<p.s-22||c.finish||c.wreck||c.fall)continue
       const [a,b]=pos(c)
       ctx.beginPath();ctx.arc(a,b,c.elite?9:4.1,0,Math.PI*2)
       ctx.fillStyle=c.elite?'#ff71fb':'#203956';ctx.fill()
    }
    ctx.save();ctx.translate(...pos(p));ctx.rotate(-p.yaw*.43)
    ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(15,14);ctx.lineTo(0,8);ctx.lineTo(-15,14);ctx.closePath()
    ctx.lineWidth=8;ctx.strokeStyle='#00122b';ctx.stroke()
    ctx.fillStyle='#edff42';ctx.fill();ctx.restore()
 }
}
