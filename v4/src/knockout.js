import {asset,CARS,clamp,ease,rng,TAU} from './data.js'

export function titleFor(e){
   if(e.total===1)return ['首杀','FIRST STRIKE']
   if(e.multi>=6)return [e.multi+' 连杀',e.multi>=8?'UNSTOPPABLE':'OVERDRIVE']
   if(e.multi>1)return [['',''],['',''],['双杀','DOUBLE KILL'],['三杀','TRIPLE KILL'],['四杀','QUAD KILL'],['五杀','PENTA KILL']][e.multi]
   if(e.elite)return ['劲敌击破','ACE DOWN']
   if(e.streak>=8)return ['超神','UNSTOPPABLE']
   return ['击杀','TAKEDOWN']
}
const metal=['#fff9d6','#fad079','#aa531b','#fff49d','#a15620','#ffde7e']
const palettes=[
   ['#59faff','#164b72','#08233c'],
   ['#a39bff','#39348a','#190f47'],
   ['#ff6eff','#923bb8','#3f145e'],
   ['#ff7862','#bb240d','#560a25'],
   ['#ffce41','#e85916','#7f120b']
]
const gradient=(ctx,from,to,colors)=>{
   const g=ctx.createLinearGradient(0,from,0,to)
   colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
   return g
}
const poly=(c,fill,points,line,width=1)=>{
   c.beginPath()
   for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
   c.closePath();c.fillStyle=fill;c.fill()
   if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
}
function medal(c,img,tint,bad,hot,slash){
   c.save()
   c.translate(bad?266:-266,1)
   const ring=(r,color)=>{
      c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,TAU);c.fill()
   }
   ring(101,'#070c25')
   ring(95,gradient(c,-90,90,metal))
   ring(88,'#130d21')
   ring(83,bad?'#ff3745':'#37f5fe')
   ring(78,gradient(c,-70,85,['#080d20',tint,'#0f1425']))
   c.save();c.clip()
   for(let i=0;i<7;i++){
      const x=-151+i*46
      poly(c,'#ffffff2b',[x-14,88,x+89,-89,x+103,-89,x+2,88])
   }
   if(img.complete&&img.naturalWidth){
      c.save()
      if(!bad)c.scale(-1,1)
      const wz=253,imgH=wz*img.naturalHeight/img.naturalWidth
      c.rotate(-.213);c.drawImage(img,-wz*.513,-imgH*.45,wz,imgH)
      c.restore()
   }
   if(bad){
      ring(82,hot?'#96006d40':'#7c001d3b')
      for(let i=0;i<2;i++){
         const s=i?6:-6
         poly(c,'#260916c7',[65+s,-80,2+s,10,-67+s,80,-9+s,-5])
      }
   }
   c.restore()
   if(bad){
      c.scale(slash,slash)
      c.shadowColor='#ff2442';c.shadowBlur=13
      poly(c,'#ff263b',[90,-122,-2,16,-97,112,-8,-13])
      poly(c,'#fff9ed',[90,-122,-2,4,-97,112,-5,-7])
   }
   c.restore()
}
function wings(c,rank,slide,accent,base,metallic){
   for(const dir of [-1,1]){
      c.save();c.scale(dir,1);c.translate(31*(1-slide),0)
      const n=rank>=3?4:3
      for(let j=0;j<n;j++){
         const end=(rank>=3?557:516)-j*48
         const y=-58+j*32,lift=42+13*Math.min(rank,4)-j*17
         const a=end-45-j*9
         poly(c,'#271932',[251,y+19,a,y-4,end,y-lift,end-29,y+6,351,y+43,276,y+38])
         poly(c,metallic,[288,y+8,a,y-14,end,y-lift,end-34,y+3,335,y+36,279,y+23])
         poly(c,base,[298,y+13,a-1,y-5,end-13,y-lift+24,end-45,y-1,325,y+27])
         poly(c,accent,[294,y+9,a,y-9,end-11,y-lift+20,a+2,y-4,327,y+21])
         poly(c,'#fffad4',[307,y+7,a,y-17,end,y-lift,a,y-10])
      }
      c.restore()
   }
}
// A bounded queue keeps the first impact readable when one blast destroys
// several cars on the same tick. Later hits promote the same crest.
export class Knockout{
 constructor(canvas){
    this.node=canvas;this.c=canvas.getContext('2d')
    this.cars=CARS.map((_,i)=>{
       const img=new Image();img.src=asset('car-'+i+'.webp');return img
    })
    const f=rng(866)
    this.sparks=Array.from({length:54},()=>[f(),f(),f(),f()])
    this.reset()
 }
 reset(){
   this.node.hidden=true;this.current=null;this.pending=null;this.t=0
 }
 hit(e){
   if(e.kind==='rebuild'){this.reset();return}
   if(e.kind!=='wreck')return
   if(!this.current||this.t>=.4)this.take(e)
   else this.pending=e
 }
 take(e){
   this.current=e;this.pending=null;this.t=0
   const [name,english]=titleFor(e)
   this.head=name;this.sub=english
   this.node.setAttribute('aria-label',name+' · 击毁'+e.car+'的'+CARS[e.model].name)
   this.node.dataset.multi=e.multi
 }
 update(g,dt,allowed){
   if(!this.current)return false
   this.node.hidden=!allowed
   if(!allowed)return false
   this.t+=dt
   if(this.pending&&this.t>=.39)this.take(this.pending)
   const e=this.current,rank=Math.min(5,e.multi),t=this.t,hold=1.27+rank*.052
   if(t>=hold){this.reset();return false}
   const c=this.c,still=g.reduced
   const intro=still?1:ease((t+.02)/.18),exit=ease((t-hold+.249)/.249)
   const slash=still?1:ease((t-.07)/.156)
   const [accent,mid,base]=palettes[rank-1]
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,1200,380)
   c.save()
   c.translate(600,188-(still?0:exit*26))
   c.globalAlpha=(.27+.73*intro)*(1-exit)
   const size=still?1:.74+.26*intro+.083*Math.sin(Math.PI*clamp((t-.01)/.3))
   c.scale(size,size)
   const aura=c.createRadialGradient(0,0,40,0,0,536)
   aura.addColorStop(0,mid);aura.addColorStop(.53,mid+'ab');aura.addColorStop(1,base+'00')
   c.save();c.scale(1,.337);c.fillStyle=aura;c.fillRect(-567,-552,1134,1104);c.restore()
   const gold=gradient(c,-107,109,metal)
   c.lineJoin='round'
   wings(c,rank,intro,accent,base,gold)
   poly(c,gold,[-322,-79,-157,-84,-59,-98,0,-127,59,-98,157,-84,322,-79,313,35,217,74,112,80,0,116,-112,80,-217,74,-313,35],'#452413',5)
   poly(c,gradient(c,-88,81,[mid,base,'#080c23','#0d1831',base]),[-276,-71,-76,-79,0,-108,76,-79,276,-71,248,61,134,69,0,101,-134,69,-248,61],accent,3)
   for(const d of [-1,1]){
      c.save();c.scale(d,1)
      poly(c,gold,[10,-95,80,-151,60,-106,153,-133,86,-87,34,-81])
      poly(c,accent,[10,-93,72,-138,42,-98,124,-122,77,-96])
      poly(c,'#ffd974',[0,104,137,70,221,67,121,84])
      poly(c,'#fffbc9',[10,103,175,67,77,88])
      c.restore()
   }
   poly(c,gold,[0,-164,38,-117,0,-75,-38,-117])
   poly(c,mid,[0,-154,28,-117,0,-89,-28,-117])
   poly(c,accent,[0,-154,0,-89,-26,-117])
   poly(c,'#fffce2',[0,-148,7,-113,0,-98,-7,-115])
   medal(c,this.cars[g.model],'#1a92b4',false,false,1)
   medal(c,this.cars[e.model],e.elite?'#b524fb':'#e9462a',true,e.elite,slash)
   c.save()
   c.transform(1,0,-.102,1,0,0)
   c.textAlign='center';c.textBaseline='middle'
   c.font='900 '+(this.head.length>=4?76:99)+'px Race, "PingFang SC", sans-serif'
   c.lineWidth=12;c.strokeStyle='#180c23';c.strokeText(this.head,0,-15,303)
   c.fillStyle='#a34815';c.fillText(this.head,1,-9,303)
   c.fillStyle=gradient(c,-58,37,['#fffbdc','#fffdee','#ffeb8a','#efa544','#fff1bd'])
   c.fillText(this.head,0,-17,303)
   c.restore()
   c.font='italic 800 31px Bar, sans-serif';c.textAlign='center'
   c.fillStyle='#fff6d5';c.fillText(this.sub,0,63,268)
   const n=Math.min(rank,5)
   for(let j=0;j<n;j++){
      const x=(j-(n-1)*.5)*26,y=109-Math.abs(x)*.186
      poly(c,'#ffde7b',[x,y-12,x+9,y,x,y+12,x-9,y],'#693017',2)
   }
   if(!still){
      c.globalCompositeOperation='lighter'
      c.save()
      c.globalAlpha*=1-ease((t-.067)/.28)
      const beam=c.createLinearGradient(-526,0,526,0)
      beam.addColorStop(0,'#ffffff00');beam.addColorStop(.5,'#fffddedd');beam.addColorStop(1,'#ffffff00')
      c.fillStyle=beam;c.fillRect(-553,-5,1106,9);c.restore()
      const fade=(1-exit)*intro
      for(const [a,b,d,f] of this.sparks){
         const k=clamp((t+.031)/(.4+d*.83)),dir=a>.5?-1:1
         const x=dir*(81+195*b+k*(164+d*176)),y=(2*f-1)*(78+130*k)
         const r=(1-k)*(.9+b*4.6)
         c.globalAlpha=fade*(1-k)
         poly(c,b>.46?accent:'#fff6a1',[x-r*5,y+1,x,y-r,x+r*4,y-2,x,y+r])
      }
      c.globalAlpha=fade
      for(const side of [-1,1]){
         const x=side*266+91*Math.cos(t*5),y=92*Math.sin(t*5)
         const s=7+8*Math.sin(t*7+.81*side)**2
         poly(c,'#fffbe0',[x,y-s*1.84,x+3,y-3,x+s*2.2,y,x+3,y+2,x,y+s*1.84,x-3,y+2,x-s*2.2,y,x-3,y-3])
      }
   }
   c.restore()
   return true
 }
}
