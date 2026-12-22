import * as T from 'three'
import {clamp,rng,carNumber,ease,TAU} from './data.js'
const white='#ffffff',ink='#040812'
const tones=[
 ['#31f8ff','#1175ff','#001747'],
 ['#a7fdff','#108cf5','#061b46'],
 ['#ffec59','#ff5b0c','#370d0a'],
 ['#7dfffc','#0074ff','#071d50'],
 ['#ff99dd','#f40963','#3a092f'],
 ['#ffdd53','#f64b05','#380909'],
 ['#ffe4ba','#fc143b','#530921'],
 ['#ffe36b','#de8214','#08174c']
]
function path(c,pts,color){
 c.beginPath()
 pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
 c.closePath()
 if(color){c.fillStyle=color;c.fill()}
}
function stroke(c,pts,color,w){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath()
 pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
 c.stroke()
}
function gradient(c,x,y,x1,y1,...colors){
 const g=c.createLinearGradient(x,y,x1,y1)
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
 return g
}
function shine(c,x,y,r,fill){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#ffffff');g.addColorStop(.12,fill);g.addColorStop(1,fill+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function stars(c,w,h,t,color,f,compact){
 c.save()
 c.translate(w*(compact?.55:.65),h*.54)
 const n=compact?62:121
 const radius=Math.hypot(w,h)
 for(let i=0;i<n;i++){
    const a=f()*TAU,offset=(f()+t*2)%1
    const dx=Math.cos(a),dy=Math.sin(a)
    const r=.15*h+.62*offset*radius
    const width=radius*(f()*.0027+.0006)
    const end=r+f()*radius*.26+.061*radius
    c.globalAlpha=(.15+f()*.61)*(1-offset)
    path(c,[[dx*r,dy*r],[dx*end-dy*width,dy*end+dx*width],[dx*end+dy*width,dy*end-dx*width]],i%3?white:color)
 }
 c.restore()
}
export class Director{
 constructor(canvas,view,garage){
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.view=view;this.garage=garage
    this.freeze=document.createElement('canvas')
    this.cell=this.freeze.getContext('2d',{alpha:false})
 }
 capture(){
    this.freeze.width=this.view.width;this.freeze.height=this.view.height
    this.cell.drawImage(this.view,0,0)
 }
 hide(){this.canvas.hidden=true}
 draw(g,w,h,ratio){
    const cut=g.cut
    if(!cut){this.hide();return}
    const c=this.c,t=clamp(cut.t/cut.duration)
    const reduced=g.reduced
    const portrait=w/h<1.08,primary=g.model
    const [a,b,dark]=cut.weapon?[g.weapon.tone,g.weapon.accent,'#101428']:tones[primary],f=rng(555+primary+(cut.weapon?48:0))
    const intensity=reduced?0:1
    const reveal=ease(t/.142),closing=ease((t-.809)/.19)
    const pan=(1-reveal+closing)*intensity
    const band=(portrait?.447:.416)*h*(1-.93*pan)
    const tilt=(portrait?-.093:-.057)*w
    const mid=h*(.5+.13*((1-reveal)-closing)*intensity)
    const top=mid-band/2,bottom=mid+band/2
    const y=(x,b)=>b+(x/w-.5)*tilt
    const ss=Math.max(1,Math.min(w/1120,h/620))
    if(this.canvas.width!==this.view.width||this.canvas.height!==this.view.height){
      this.canvas.width=this.view.width;this.canvas.height=this.view.height
    }
    this.canvas.hidden=false
    c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0)
    c.drawImage(this.freeze,0,0,w,h)
    c.fillStyle='rgba(4,7,17,'+(.49*(1-.87*pan))+')';c.fillRect(0,0,w,h)
    if(!reduced)stars(c,w,h,t,a,f,portrait)
    const edge=([v,sgn])=>{
      c.save()
      c.shadowColor=a;c.shadowBlur=15*ss
      stroke(c,[[0,y(0,v)],[w,y(w,v)]],a,6*ss)
      c.restore()
      for(let j=0;j<28;j++){
         const x=f()*w,k=f()*.19*w
         const off=v+sgn*(.005+f()*.049)*h
         path(c,[[x,y(x,off)],[x+k,y(x+k,off)],[x+k*.61,y(x+k*.61,v+sgn*4)],[x-11,y(x-11,v)]],j%7?ink:a)
      }
    }
    if(pan<.93){edge([top,-1]);edge([bottom,1])}
    c.save()
    path(c,[[0,y(0,top)],[w,y(w,top)],[w,y(w,bottom)],[0,y(0,bottom)]])
    c.clip()
    c.fillStyle=gradient(c,0,0,w,h*.4,ink,dark,b,dark)
    c.fillRect(0,0,w,h)
    c.save()
    c.globalCompositeOperation='screen'
    shine(c,w*.71,h*.396,h*.53,a)
    c.restore()
    // Ink halftone and slashed highlights inside the time-stop window.
    const dots=clamp(Math.round(h*.013),6,15)
    c.fillStyle='#03051c70'
    for(let j=0;j<Math.ceil(h*.7/dots);j++){
      const ypos=h*.14+dots*j
      for(let x=0;x<w;x+=dots){
         const px=x+j%2*dots*.5,shade=Math.abs(px/w-.65)
         c.beginPath();c.arc(px,ypos,dots*(.053+shade*.63),0,TAU);c.fill()
      }
    }
    for(let i=0;i<106;i++){
       const x=((f()+1-t*(.31+f()*1.7)*intensity)%1)*1.72*w-.51*w
       const k=w*(f()*.67+.035)
       const z=top+f()*band,s=(i%18===0?.048:.009)*f()*h
       path(c,[[x,y(x,z)],[x+k,y(x+k,z)-s],[x+k*.91,y(x+k*.91,z)+s]],(i%3?white:a)+(i%4?'8f':'fc'))
    }
    c.save();c.globalCompositeOperation='lighter'
    this.signature(g,c,w,h,portrait,t,a,b,f)
    c.restore()
    // The same live car mesh as the garage, rendered with a separate moving
    // camera. The race buffer underneath stays unchanged throughout the cut.
    this.garage.renderer.toneMapping=T.ACESFilmicToneMapping
    this.garage.cutscene(w,h,reduced?.39:t,cut.weapon)
    c.save()
    c.shadowBlur=18*ss;c.shadowColor=ink;c.shadowOffsetY=9*ss
    const slide=((1-reveal)*w*.61+closing*w*.29)*intensity
    if(primary===7&&!cut.weapon){
      // Two wing cars converge into the gold slipstream before time resumes.
      for(const side of [-1,1]){
        const s=portrait?.48:.598
        const ox=portrait?.511:.722,oy=portrait?.418:.485
        c.save()
        c.globalAlpha=.706-.316*ease((t-.52)*3.6)
        c.translate(w*(ox+side*(.188-.047*ease(t*1.55)))+slide,h*(oy-.062+.129*side))
        c.scale(s,s);c.translate(-ox*w,-oy*h)
        c.shadowColor='#ffd969';c.shadowBlur=16
        c.drawImage(this.view,0,0,w,h);c.restore()
      }
    }
    c.drawImage(this.view,slide,0,w,h)
    c.restore()
    const cover=gradient(c,0,0,portrait?0:w*.65,portrait?h*.73:0,...(portrait?[ink+'00',ink+'00',ink+'00',dark+'de']:[ink,ink+'df',dark+'99',ink+'00']))
    c.fillStyle=cover;c.fillRect(0,0,w,h)
    this.letter(c,w,h,t,portrait,g,reveal,closing,a,b,dark)
    c.restore()
    for(const v of [top,bottom]){
      stroke(c,[[0,y(0,v)],[w,y(w,v)]],white,2.2*ss)
    }
    if(!reduced){
      const pulse=Math.max(0,1-t*8.7,(t-.932)*13.3)
      if(pulse>0){c.fillStyle='rgba(236,252,255,'+pulse*.86+')';c.fillRect(0,0,w,h)}
    }
 }
 signature(g,c,w,h,portrait,t,a,b,f){
    const x=w*(portrait?.55:.69),y=h*(portrait?.421:.46)
    c.translate(x,y)
    const r=Math.min(h*.28,w*.41)
    for(let k=0;k<9;k++){
       const dir=k%2?1:-1,start=k*1.58
       const pts=[]
       for(let i=0;i<26;i++){
          const z=i/25
          const q=start+z*2.4+t*3
          let x,y
          if(g.model===0){
             x=r*(.71+k*.099)*Math.cos(q)*1.71;y=r*(.41+k*.094)*Math.sin(q)
          }else if(g.model===1){
             const e=TAU*z,rim=r*(.531+1.02*((k*.303+t*2.67)%1))
             x=(k-3.62)*r*.216+rim*.35*Math.cos(e);y=rim*Math.sin(e)-x*.069
          }else if(g.model===2){
             x=(z-.5)*w;y=r*(Math.sin(z*16+k+t*14)*.29+.79*Math.cos(k*2)+f()*.17)
          }else if(g.model===3){
             x=(z-.5)*w;y=r*(Math.sin(z*7+k+t*12)*.73+(f()-.5)*.44)
          }else if(g.model===4){
             const angle=Math.round(z*14)*TAU/14
             x=(k+1)*.19*r*Math.cos(angle);y=(k+1)*.13*r*Math.sin(angle)
          }else if(g.model===6){
             const blade=k*TAU/5+t*.77,reach=(.33+1.65*z)*r
             x=reach*Math.cos(blade+z*.824)
             y=.68*reach*Math.sin(blade+z*.824)
          }else if(g.model===7){
             x=(z-.47)*w
             y=dir*r*(.62+Math.sin(k)*.32)*Math.pow(z,1.09)+.033*r*Math.sin(z*14+k+13*t)
          }else{
             const mark=(k-4)*.613
             x=r*(z*mark+f()*.142);y=r*(.271-z*(.894+Math.cos(k*1.45)*1.44)+.126*f())
          }
          pts.push([x,y])
       }
       stroke(c,pts,(k%2?b:a)+'c6',r*.041)
       stroke(c,pts,white,r*.009)
    }
 }
 letter(c,w,h,t,portrait,g,inset,out,a,b,dark){
    const f=g.cut.weapon?{skill:g.weapon.name,move:g.weapon.move,english:'EX   /   '+g.spec.english}:g.spec
    const m=portrait?Math.min(w*.146,h*.073):Math.min(w*.085,h*.144)
    const x=w*(portrait?.102:.056)
    const offset=g.reduced?0:-(1-inset)*.57*w+out*.7*w
    c.save()
    c.translate(x+offset,h*(portrait?.589:.487))
    c.rotate(-.065)
    c.transform(1,0,-.183,1,0,0)
    c.textAlign='left';c.textBaseline='middle'
    const w1=(portrait?.848:.493)*w
    const size=Math.min(m,w1/f.skill.length)
    const len=size*f.skill.length
    c.font='900 '+size+'px Race, "PingFang SC", "Microsoft YaHei", sans-serif'
    c.lineJoin='round'
    c.strokeStyle=ink;c.lineWidth=size*.165
    c.strokeText(f.skill,0,m*.099,w1)
    c.strokeStyle=b;c.lineWidth=m*.085
    c.strokeText(f.skill,0,m*.049,w1)
    c.strokeStyle=ink;c.lineWidth=m*.055;c.strokeText(f.skill,0,0,w1)
    c.fillStyle=gradient(c,0,-m*.44,0,m*.39,white,'#fffefe',a)
    c.fillText(f.skill,0,0,w1)
    c.fillStyle=a;c.fillRect(0,-m*.899,m*.79,m*.354)
    c.textAlign='center';c.font='800 '+m*.319+'px Bar, sans-serif';c.fillStyle=ink
    c.fillText(g.cut.weapon?'II':carNumber(g.model),m*.395,-m*.731)
    c.textAlign='left'
    c.fillStyle=white
    c.font='800 '+m*.298+'px Bar, sans-serif';c.fillText(f.english,m*.92,-m*.729,w1-m)
    c.font='800 '+m*.34+'px Bar, sans-serif'
    const bw=Math.min(c.measureText(f.move).width+m*.49,len*.98)
    c.fillStyle=ink;c.fillRect(0,m*.585,bw,m*.43)
    c.fillStyle=a;c.fillRect(0,m*.585,m*.061,m*.43)
    c.fillStyle=white;c.fillText(f.move,m*.17,m*.789,bw-m*.28)
    for(let j=0;j<3;j++){
       c.fillStyle=[b,a,white][j];c.fillRect(bw+m*(.05+j*.116),m*.585,m*.075,m*.43)
    }
    c.restore()
 }
}
