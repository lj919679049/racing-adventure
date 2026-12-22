import * as T from 'three'
import {texture,geometry} from './mesh.js'
import {Surface} from './surface.js'
import {clamp,rng} from './data.js'

const stripLength=132
const accents=['#17caff','#ff521d','#eb31af','#fd944f']
const lights=['#cbfbff','#ffec86','#32f9ff','#ffe0a8']
function asphalt(id){
 return texture(1024,1024,(g,w,h)=>{
   const f=rng(391+id),night=id===2
   const base=id===3?[80,77,79]:id===0?[69,78,94]:night?[33,34,61]:[81,69,72]
   const bits=g.createImageData(w,h)
   for(let x=0,i=0;x<w;x++){
      const edge=Math.abs(.5-x/w)*2
      const line=Math.sin(x*.025)-.35*Math.cos(x*.1)
      const col=(f()-.5)*3-edge**6*21+line*1.8
      for(let y=0;y<h;y++){
         const n=col+(f()-.5)*21+(f()-.5)*11
         i=(y*w+x)*4
         for(let k=0;k<3;k++)bits.data[i+k]=base[k]+n
         bits.data[i+3]=255
      }
   }
   g.putImageData(bits,0,0)
   const fill=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
   const shine=(x,width,c,a)=>{
      const gradient=g.createLinearGradient(x-width/2,0,x+width/2,0)
      gradient.addColorStop(0,c+'00');gradient.addColorStop(.5,c+a);gradient.addColorStop(1,c+'00')
      g.fillStyle=gradient;g.fillRect(x-width/2,0,width,h)
   }
   for(let i=0;i<810;i++){
     fill(32+f()*960,f()*h,.7+f()*.9,10+f()*184,f()>.5?'#0000000e':'#e5edff0f')
   }
   for(let i=0;i<5;i++){
     const x=70+i*221
     fill(x,0,2,h,'#1014276b');fill(x+2,0,1,h,'#c3dbed42')
     if(i>0&&i<4){
       for(let y=0;y<h;y+=512){
         fill(x-3,y+47,7,198,night?'#ced2fcbd':'#f9ffffba')
         fill(x-5,y+128,2,72,'#feffff55')
         fill(x-4,y+323,9,7,night?'#36ffed':'#ddf1ff')
       }
     }
   }
   for(let j=0;j<2;j++){
     const rand=j?f()*.4+.6:.4*f()+.08
     g.save()
     g.strokeStyle='#050d1c24';g.lineWidth=8
     for(const side of [0,54]){
       g.beginPath();g.moveTo(rand*w+side,h+6)
       g.bezierCurveTo(rand*w+side+15,h*.72,rand*w+side+92,h*.17,rand*w+side+90,-3)
       g.stroke()
     }
     g.restore()
   }
   for(const flip of [false,true]){
     g.save()
     if(flip){g.translate(w,0);g.scale(-1,1)}
     const color=night?(flip?'#20eaff':'#fc278e'):id===1?'#ff6e14':'#ee2837'
     shine(78,205,color,night?'55':'11')
     for(let j=0;j<91;j++)fill(52+f()**2*128,0,1+f()*3,h,color+(night?'0b':'02'))
     fill(0,0,38,h,'#16223a')
     for(let y=0;y<h;y+=128){
       fill(0,y,31,128,y%256?color:'#f2f2ef')
       fill(0,y,32,3,'#10111d54')
     }
     fill(0,0,12,h,'#09152b55')
     fill(42,0,3,h,id===2?color:'#fff1b7')
     fill(49,0,7,h,night?'#fdfffa':'#ffe763')
     for(let y=0;y<h;y+=256){
        g.fillStyle=night?color:'#fdfdfd68'
        g.beginPath();g.moveTo(81,y+48);g.lineTo(93,y+29);g.lineTo(93,y+58);g.lineTo(81,y+77);g.fill()
     }
     g.restore()
   }
   if(id===3){
      for(const x of [503,517])fill(x,0,5,h,'#ffbc54')
      for(let i=0;i<196;i++){
         const lane=.18+.215*(i%4)
         g.lineCap='round'
         g.strokeStyle=i%2?'#1d0c1017':'#05071121';g.lineWidth=3+f()*7
         const x=lane*1024+(i%3?36:-36)+f()*39,y=h*f()
         g.beginPath();g.moveTo(x,y);g.lineTo(x+1.8,y+99*f());g.stroke()
      }
      for(const x of [0,993])fill(x,0,31,h,'#595354')
      for(const x of [32,987])fill(x,0,5,h,'#fff0c6')
   }
   // Embedded glass reflectors, paint chips and old tar seams.
   for(let i=0;i<3;i++){
      const x=291+i*221
      for(let j=0;j<129;j++){
         fill(x+(f()-.5)*9,f()*h,.5+2*f(),.38+3.1*f(),f()>.5?'#3c3a4659':'#16132250')
      }
      for(const y of [323,835]){
         fill(x-5,y,10,8,'#12171e')
         fill(x-4,y,8,6,'#65707c');fill(x-4,y+4,8,2,'#d3dcec')
         fill(x-3,y+1,6,2,night?'#adfbff':'#fff3cc')
      }
   }
   for(let j=0;j<8;j++){
      const dx=(.5-f())*4,dy=2+f()*2
      let x=f()*w,y=f()*h
      g.beginPath();g.moveTo(x,y)
      for(let k=0;k<25;k++){
         x+=dx+(f()-.5)*6.4;y+=dy+(f()-.5)*4.7
         g.lineTo(x,y)
      }
      g.lineWidth=.68+f()*1.17;g.strokeStyle='#0b101c49';g.stroke()
      g.lineWidth=3.6;g.strokeStyle='#0e15230c';g.stroke()
   }
   shine(w*.54,172,'#abc8ff',night?'14':'11')
   for(let y of [0,512]){
     fill(0,y,w,2,'#030710c2');fill(0,y+2,w,1,'#cdd7e57d')
   }
 },true)
}
function wall(id,tunnel=false){
 return texture(1024,256,(g,w,h)=>{
   const night=id===2,c=accents[id],b=lights[id]
   const fill=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b)}
   if(id===3&&!tunnel){
     const r=rng(918)
     fill(0,0,w,h,'#9e8d82')
     for(let i=0;i<26500;i++)fill(r()*w,r()*h,r()*3,r()*6,i%2?'#433e3734':'#eee9db45')
     for(const x of [0,512]){
       fill(x,0,5,h,'#574e4e');fill(x+6,0,2,h,'#c6b9a6')
       for(const y of [44,192])for(const dx of [53,459])fill(x+dx,y,9,9,'#6b5f54')
       fill(x+170,27,160,31,'#29232a');fill(x+176,31,148,21,'#ffeacf');fill(x+181,32,117,18,'#f5893a')
     }
     fill(0,77,w,7,'#dfc6a2');fill(0,85,w,4,'#77695e');fill(0,183,w,73,'#58525362')
     const grime=g.createLinearGradient(0,0,0,h)
     grime.addColorStop(0,'#f0dccc22');grime.addColorStop(.36,'#47352626')
     grime.addColorStop(.6,'#15142040');grime.addColorStop(.817,'#090b1aa2')
     fill(0,0,w,h,grime)
     for(let j=0;j<110;j++){
        const x=r()*w,a=2+r()*11
        fill(x,89,a,21+r()*147,'#4a302c14')
        fill(x-.7,92,.81,25+r()*141,'#eddebd0e')
     }
     for(const x of [0,512]){
        for(let j=0;j<26;j++)fill(x+170+r()*151,23+r()*21,3,4,'#fff3e259')
        for(const a of [43,475]){
           fill(x+a,106,12,12,'#201e2447')
           fill(x+a+1,107,9,9,'#484047')
           fill(x+a+3,109,6,6,'#9f8c7a')
        }
     }
     return
   }
   fill(0,0,w,h,'#172031')
   if(tunnel){
     for(let x=0;x<w;x+=256){
       fill(x+4,8,248,240,'#23304a')
       fill(x+8,19,240,208,'#141c30')
       fill(x+12,22,232,170,'#1a2237')
       fill(x+29,44,202,7,c);fill(x+29,48,202,2,b)
       for(let y=77;y<164;y+=12)fill(x+37,y,181,6,'#090e1c')
     }
     fill(0,245,w,3,b);return
   }
   fill(0,3,w,43,night?'#2f3561':'#f0fbff')
   fill(0,51,w,9,c);fill(0,61,w,4,b)
   fill(0,211,w,17,c)
   fill(0,233,w,7,'#131831')
   for(let x=0;x<w;x+=256){
     fill(x+3,78,250,117,night?'#191734':'#64718a')
     fill(x+6,83,244,108,night?'#121129':'#424e65')
     fill(x+12,91,232,90,night?'#2b255c':'#36435c')
     fill(x+2,11,3,33,'#33394e')
     fill(x+202,94,8,71,'#172334')
     fill(x+218,94,8,71,'#172334')
     fill(x+20,105,10,10,'#95b2be')
     fill(x+51,123,132,20,night?c:'#fff5cb')
     fill(x+51,128,132,6,b)
   }
 },true)
}

function meshBuffer(){
 const v=[],i=[],uv=[],color=[]
 const c=new T.Color()
 function quad(a,b,d,e,u0=0,u1=1,v0=0,v1=1,clr=0xffffff){
   const n=v.length/3
   v.push(...a,...b,...d,...e)
   i.push(n,n+1,n+2,n+1,n+3,n+2)
   uv.push(u0,v0,u1,v0,u0,v1,u1,v1)
   c.set(clr)
   for(let j=0;j<4;j++)color.push(c.r,c.g,c.b)
 }
 function build(){
    if(v.length)return geometry(v,i,uv,null,color)
 }
 return {quad,build}
}
export class Ribbon{
 constructor(scene,env){
   this.scene=scene;this.chunks=[]
   const make=(map,lit=false)=>env.shade(new (lit?T.MeshLambertMaterial:T.MeshBasicMaterial)({map,vertexColors:true,side:T.DoubleSide}))
   this.surface=new Surface()
   this.asphalt=[0,1,2,3].map(i=>this.surface.pave(make(asphalt(i),true)))
   this.rail=[0,1,2,3].map(i=>make(wall(i),i===3))
   this.roof=[0,1,2,3].map(i=>make(wall(i,true)))
   this.flat=make(null)
 }
 setTrack(tr){
   this.tr=tr
   for(const a of this.chunks){
     this.scene.remove(a.group)
     for(const mesh of a.group.children)mesh.geometry.dispose()
   }
   this.chunks=[]
   const end=tr.length+136
   for(let s=-60;s<end;s+=stripLength){
      this.chunks.push({s,group:this.part(s,s+stripLength)})
   }
 }
 part(start,end){
   const tr=this.tr
   const group=new T.Group()
   const material=tr.world((start+end)*.5)
   const road=meshBuffer(),wall=meshBuffer(),trim=meshBuffer(),tunnel=meshBuffer()
   const holes=tr.seams.filter(o=>o.a<=end&&o.b>=start)
   const marks=new Set([start,end])
   for(let s=start+2;s<end;s+=2)marks.add(s)
   for(const o of [...holes,...tr.cover])for(const k of [o.a,o.b])if(k>start&&k<end)marks.add(k)
   const rows=Array.from(marks).sort((a,b)=>a-b).map(s=>{
      const f=tr.frame(s)
      const point=(x,h=0)=>[f.x+x*f.cs,f.y+h+f.bank*x,f.z+x*f.sn]
      return {f,s,w:f.w,p:point}
   })
   const line=(src,a,b,x,y,x2,y2,x3,y3,x4,y4,clr,len=16)=>{
     src.quad(a.p(x,y),a.p(x2,y2),b.p(x3,y3),b.p(x4,y4),a.s/len,b.s/len,0,1,clr)
   }
   for(let j=0;j<rows.length-1;j++){
     const a=rows[j],b=rows[j+1],mid=(a.s+b.s)*.5
     const hole=holes.find(o=>mid>o.a&&mid<o.b)
     const dark=tr.tunnel(mid)
     const paths=hole?[[ -20,hole.left],[hole.right,20]]:[[-20,20]]
     for(const [l,r] of paths){
       if(l>=r)continue
       const al=Math.max(l,-a.w),ar=Math.min(r,a.w),bl=Math.max(l,-b.w),br=Math.min(r,b.w)
       road.quad(a.p(al),a.p(ar),b.p(bl),b.p(br),al/(2*a.w)+.5,ar/(2*a.w)+.5,a.s/26,b.s/26,dark?0xa7b1d8:0xffffff)
       if(hole){
         const lEdge=l> -20,edge=lEdge?l:r,sign=lEdge?1:-1
         trim.quad(a.p(edge,.032),a.p(edge+.37*sign,.032),b.p(edge,.032),b.p(edge+.37*sign,.032),0,1,0,1,j%2?0xff3d31:0xffcd39)
         line(trim,a,b,edge,0,edge,-1.08,edge,0,edge,-1.08,0x262633)
       }
       if(holes.some(g=>g.a===b.s||g.b===a.s)){
          const exit=holes.some(g=>g.b===a.s),f=exit?a:b
          const left=exit?al:bl,right=exit?ar:br
          trim.quad(f.p(left),f.p(right),f.p(left,-1),f.p(right,-1),0,1,0,1,0xca5125)
          trim.quad(f.p(left,-.1),f.p(right,-.1),f.p(left,-.31),f.p(right,-.31),0,1,0,1,0xffe573)
       }
     }
     for(const dir of [-1,1]){
        const x=dir*a.w,y=dir*b.w
        wall.quad(a.p(x,-.61),b.p(y,-.61),a.p(x,1.35),b.p(y,1.35),a.s/10,b.s/10,0,1)
        if(!hole&&Math.abs(a.f.bend)>.0068){
           const inner=dir===Math.sign(a.f.bend)
           const k=(inner?1.31:.87)*dir,tint=Math.floor(a.s/4)%2?0xe52b30:0xf3f5fa
           line(trim,a,b,x,.056,x-k,.04,y,.056,y-k,.04,tint)
           line(trim,a,b,x-k,.041,x-k-.11*dir,.041,y-k,.041,y-k-.11*dir,.041,0xe9f9ff)
        }
        const w=.52*dir
        line(trim,a,b,x,1.35,x+w,1.35,y,1.35,y+w,1.35,material===2?0x808dff:0xf0fcff)
        line(trim,a,b,x,1.365,x+w*.39,1.365,y,1.365,y+w*.39,1.365,material===2?(dir>0?0x58fcff:0xff469e):accents[material])
        if(dark){
          let prev=[x+w,1],prev2=[y+w,1]
          for(const [cross,h] of [[1,8],[.65,13.9],[0,15.6]]){
            const q=[(x+w)*cross,h],q2=[(y+w)*cross,h]
            tunnel.quad(a.p(...prev),b.p(...prev2),a.p(...q),b.p(...q2),a.s/21,b.s/21,0,1)
            prev=q;prev2=q2
          }
          for(const [cross,h] of [[1,4],[.65,13.8]]){
             line(trim,a,b,x*cross,h,x*cross,h+.19,y*cross,h,y*cross,h+.19,dir>0?lights[material]:accents[material])
          }
        }
     }
   }
   for(const [src,mat] of [[road,this.asphalt[material]],[wall,this.rail[material]],[trim,this.flat],[tunnel,this.roof[material]]]){
      const g=src.build()
      if(!g)continue
      const chunk=new T.Mesh(g,mat)
      if(src===road||src===wall&&material===3)chunk.receiveShadow=true
      if(src!==road)chunk.layers.enable(1)
      chunk.layers.enable(2)
      group.add(chunk)
   }
   group.visible=false;this.scene.add(group)
   return group
 }
 update(s,economy){
   const max=economy?272:369
   for(const a of this.chunks)a.group.visible=a.s<s+max&&a.s+stripLength>s-47
 }
}
