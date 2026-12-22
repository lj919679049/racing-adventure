import {clamp,lerp,ease,rng,ROUTES,WORLDS,LAP_GROUPS,LENGTH,SECTOR,TAU} from './data.js'

// Heading in degrees, longitudinal slope in percent, and half-width in metres.
// A continuous centre line drives both car movement and the rendered circuit.
const maps=[
 [[0,0,14],[0,-7,14],[23,-11,13],[51,-3,12],[22,9,12],[-31,3,12],[-45,-11,11.7],[8,-6,12],[38,1,14],[12,9,13],[-29,-2,11.9],[-51,-13,11.6],[-26,-5,12],[25,11,12.6],[48,4,12],[4,-6,12],[0,0,14]],
 [[0,0,14],[-12,-12,13],[-44,-21,12],[-13,-5,11],[34,9,12.5],[58,7,11.6],[26,-10,12],[-38,-18,12.7],[-26,-12,14],[32,4,13],[47,15,12.5],[9,-8,12],[-32,-14,12],[-51,-3,11.5],[-11,7,12],[13,-2,12.4],[0,0,14]],
 [[0,0,14],[11,-6,12],[44,-12,12.8],[9,-4,12],[-43,4,11.3],[-19,10,12],[34,3,11.6],[48,-12,13],[9,-9,14],[-52,0,12],[-27,8,11.8],[33,-3,12],[47,-14,12.7],[-28,-11,12.8],[-43,2,11.8],[0,5,12.5],[0,0,14]],
 [[0,0,14],[0,-4,14],[19,-7,13.5],[34,1,12.7],[8,7,12.5],[-18,6,12.5],[-36,-1,12.8],[-28,-7,13],[2,-5,13.5],[38,-1,13],[42,4,12],[17,7,12.8],[-24,1,13.7],[-32,-8,12.9],[-1,-4,12.2],[23,2,12.2],[0,0,14]]
]
function sequence(w,leg){
 if(!leg)return maps[w]
 const m=maps[w],n=maps[(w+leg)%4]
 return m.map((v,j)=>{
    if(j===0||j===16)return v
    const r=n[leg===2?16-j:j]
    const a=v[0]*(leg===2?.339:-.5)+r[0]*(leg===2?-.712:.573)+Math.sin(j*.84+leg)*11.6
    const slope=v[1]*.44+r[1]*(leg===3?-.69:.571)
    return [clamp(a,-56,56),clamp(slope,w===3?-12:-22,w===3?11:16),lerp(v[2],r[2],.573)]
 })
}
export class Circuit{
 constructor(course=0){
   this.id=course
   this.map=ROUTES[course].worlds
   this.length=this.map.length*LENGTH
   this.gates=Array.from({length:this.map.length*4},(_,i)=>({s:(i+1)*SECTOR,finish:(i+1)*SECTOR===this.length,crossing:i%4===3}))
   this.path=[]
   this.min=-96
   const splines=this.map.map((w,i)=>sequence(w,this.id?i:0))
   let x=0,y=0,z=96,prev=0
   for(let s=this.min;s<=this.length+276;s+=2){
     const sector=this.zone(s)
     const u=clamp((s-LENGTH*sector)/(LENGTH/16),0,16),n=Math.min(15,Math.floor(u))
     const seq=splines[sector]
     const blend=i=>lerp(seq[n][i],seq[n+1][i],ease(u-n))
     const angle=blend(0)*Math.PI/180,grade=blend(1)*.01,w=blend(2)
     const flat=1/Math.sqrt(1+grade*grade)
     const bend=(angle-prev)*.5,bank=clamp(-bend*13,-.178,.178)
     this.path.push({x,y,z,angle,grade,w,bank,bend,sn:Math.sin(angle),cs:Math.cos(angle)})
     x+=Math.sin(angle)*2*flat;z-=Math.cos(angle)*2*flat;y+=grade*2*flat
     prev=angle
   }
   this.objects=[];this.seams=[];this.cover=[]
   this.map.forEach((w,i)=>{
     this.decorate(w,i*LENGTH,this.id?i:0)
     this.dress(w,i*LENGTH,i)
   })
   this.scatterDrones()
   this.objects.sort((a,b)=>a.s-b.s)
   this.objects.forEach((o,id)=>o.id=id)
   this.bins=[]
   for(let s=this.min;s<=this.length+150;s+=32)this.bins.push(this.objects.filter(o=>o.s>=s-45&&o.s<=s+156))
 }
 zone(s){return clamp(Math.floor(s/LENGTH),0,this.map.length-1)}
 world(s){return this.map[this.zone(s)]}
 title(index){
   const zone=Math.min(this.map.length-1,Math.floor(index/4)),w=this.map[zone]
   const title=WORLDS[w].chapters[index%4]
   return (this.id?LAP_GROUPS[w][zone]+' · ':'')+title
 }
 dusk(s){
   return this.id===4?ease((s-2630)/4430):0
 }
 section(s){return clamp(Math.floor(s/SECTOR),0,this.gates.length-1)}
 near(s){return this.bins[clamp(Math.floor((s-this.min)/32),0,this.bins.length-1)]}
 at(s){return this.path[clamp(Math.round((s-this.min)/2),0,this.path.length-1)]}
 frame(s){
   const u=clamp((s-this.min)/2,0,this.path.length-1)
   const i=Math.min(Math.floor(u),this.path.length-2),t=u-i,a=this.path[i],b=this.path[i+1]
   const angle=lerp(a.angle,b.angle,t)
   return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),angle,sn:Math.sin(angle),cs:Math.cos(angle),
     w:lerp(a.w,b.w,t),grade:lerp(a.grade,b.grade,t),bank:lerp(a.bank,b.bank,t),bend:lerp(a.bend,b.bend,t)}
 }
 point(s,x=0,h=0){
   const f=this.frame(s)
   return {x:f.x+f.cs*x,y:f.y+x*f.bank+h,z:f.z+f.sn*x}
 }
 hole(s,x){return this.seams.find(o=>s>o.a&&s<o.b&&x>o.left&&x<o.right)}
 tunnel(s){return this.cover.find(o=>s>o.a&&s<o.b)}
 moving(o,t){
  if(o.type==='drone')return {x:Math.sin(o.phase+t*o.speed)*o.swing,h:3.06+.392*Math.sin(t*3.78+o.phase)}
  if(o.type==='slider')return {x:o.x+Math.sin(o.phase+t*o.speed)*o.swing,h:.92}
  if(o.type==='blade')return {x:o.x,h:.83,angle:o.phase+t*o.speed}
  if(o.type==='piston'){
    const a=Math.sin(o.phase+t*o.speed)
    return {x:o.x,h:1.12+5.3*Math.max(0,a)}
  }
  return {x:o.x,h:.74}
 }
 scatterDrones(){
   // Supply drones patrol the quiet stretches of road. Leave the approach
   // to every ramp, pit and checkpoint clear, and a full lane underneath.
   const f=rng(7103+this.id*467)
   const solid=this.objects.filter(o=>o.light||['slider','piston','block','blade'].includes(o.type))
   const stops=[0,...new Set(solid.map(o=>o.s).sort((a,b)=>a-b)),this.length]
   const unsafe=s=>s<85||s>this.length-63||this.seams.some(q=>s>q.a-29&&s<q.b+7)||
      this.objects.some(o=>o.type==='ramp'&&Math.abs(o.s-s)<28)||
      this.gates.some(g=>Math.abs(g.s-s)<23)
   for(let i=1;i<stops.length;i++){
      const start=stops[i-1],end=stops[i],size=end-start
      if(size<(start<1120?114:146))continue
      const count=size>251?2:1
      for(let j=0;j<count;j++){
         const center=Math.round(start+(j+1)*size/(count+1))
         let s
         for(let d=0;d<size*.343&&s===undefined;d+=4){
            s=[center+d,center-d].find(pos=>pos>start+44&&pos<end-44&&!unsafe(pos)&&!this.objects.some(o=>o.type==='drone'&&Math.abs(pos-o.s)<66))
         }
         if(s===undefined)continue
         this.objects.push({type:'drone',s,x:0,w:this.world(s),light:true,width:3.69,height:1.66,len:2.31,swing:5.6+f()*1.96,phase:f()*TAU,speed:1.09+f()*.46})
      }
   }
 }
 dress(w,base,leg){
   // Light gates, tyre racks, supply crates and volatile barrel clusters
   // alternate between the racing line and the shoulders. No debris on jumps.
   const rand=rng(3187+8111*w+leg*236)
   const candidates=['glass','cache','tyres','drums']
   const skip=s=>this.seams.some(h=>s>h.a-40&&s<h.b+25)
       ||this.objects.some(o=>Math.abs(s-o.s)<(o.type==='energy'?6:o.type==='boost'?16:22))
   for(let j=0;j<18;j++){
      let s=base+87+j*105+Math.floor(25*rand())
      for(let i=0;i<20&&skip(s);i++)s+=(i%2?-1:1)*(i+1)*4
      if(skip(s)||s>base+1967||s<base+59)continue
      const type=candidates[(j+w+leg)%4],side=rand()<.5?1:-1
      const width=this.at(s).w
      const item=(type,x,r,h,d)=>this.objects.push({type,w,x,s,width:r,height:h,len:d,light:true})
      if(type==='glass'){
         const offset=rand()<.56?0:side*4.34
         for(const x of [-4.1,0,4.1])item(type,offset+x,4.02,2.81,.235)
      }else if(type==='cache'){
         item(type,side*(2.55+rand()*3.62),2.46,2.06,2.51)
         if(j%3===0)item(type,0,2.46,2.06,2.51)
      }else if(type==='tyres'){
         for(const x of [width-1.26,width-3.34])item(type,x*side,2,1.86,2)
         if(j%2)item(type,(1.71+rand()*1.66)*-side,2,1.86,2)
      }else{
         const start=rand()<.62?1.6:width-5.2
         for(let i=0;i<3;i++)item(type,side*(start+1.98*i),1.68,2.06,1.68)
      }
   }
 }
 decorate(w,base,leg){
   const layout=leg?(w+leg)%4:w
   const sign=leg%2?-1:1
   const next=rng(728+w*217+leg*800)
   const item=(type,s,x,props={})=>this.objects.push({type,s:base+s,x:x*sign,w,...props})
   const arrow=(s,...xs)=>xs.forEach(x=>item('boost',s,x,{width:5.3,len:14}))
   const ramp=(s,x,width=6.4)=>item('ramp',s,x,{width,len:8})
   const pack=(s,...xs)=>xs.forEach(x=>item('block',s,x,{width:3.37,len:2.31,height:1.88}))
   const energy=(s,x,n=5,dx=0,ds=9.5)=>{for(let j=0;j<n;j++)item('energy',s+j*ds,x+dx*j,{h:1.27})}
   const slider=(s,v=1.55)=>item('slider',s,0,{speed:v,swing:7.15,phase:next()*TAU,width:6.51,len:3.13,height:2.38})
   const blade=(s,v=1.62)=>item('blade',s,0,{speed:v,phase:next()*TAU,width:9.7})
   const piston=(s,...xs)=>xs.forEach((x,j)=>item('piston',s,x,{speed:2.31,phase:next()*.68+j*2.1,width:6.52,len:3.38,height:2.87}))
   const gap=(s,len,left=-20,right=20)=>{
      const a=base+s,b=a+len
      if(sign<0)[left,right]=[-right,-left]
      this.seams.push({a,b,left,right})
      item('gap',s,0,{len,left,right})
      if(left===-20&&right===20){
        ramp(s-8,0,31)
        for(let i=0;i<5;i++)item('energy',s+5+i*(len-7)/4,0,{h:4.8+Math.sin(i*.79)*1.8})
      }
   }
   const tunnel=(a,b)=>this.cover.push({a:a+base,b:b+base,w})
   if(layout===0){
     energy(35,0,7);energy(48,-8,5);arrow(119,-7,4)
     pack(189,-9,-5.5,4.8,8.3);energy(198,0,5,-.98)
     slider(272);arrow(327,-5);energy(339,-5,4)
     ramp(398,4.6);pack(428,1,4.5,8);energy(451,4.6,4)
     arrow(534,-7,0,7);energy(549,0,6);blade(661)
     gap(752,71,-20,-2);energy(739,5.8,9);arrow(777,5.8)
     pack(865,-3,0,3);arrow(922,-7);slider(969,1.87)
     energy(1038,-6,6,1.26);blade(1118,-1.79);gap(1196,38)
     energy(1270,5,6);piston(1360,-7.2,0,7.2)
     arrow(1419,-6,6);gap(1454,52,-3.7,3.7)
     tunnel(1546,1776);arrow(1562,0);energy(1580,0,5)
     pack(1652,-8,-4.6,0);slider(1718);energy(1750,6,6)
     arrow(1823,-6,6);blade(1888);energy(1918,-5,6,.96);arrow(1989,0)
   }else if(layout===1){
     energy(36,0,7);arrow(116,0,8);slider(184);pack(261,-7,-3.6,0)
     energy(263,5.1,5);gap(352,42);arrow(436,-6.8,0,6.8);energy(447,-6.7,5)
     blade(555);ramp(629,6);pack(655,1,4.5,8);energy(701,6,5,-1)
     slider(778,1.82);gap(874,66,2,20);arrow(881,-5.5);energy(905,-6,5)
     piston(983,-7.2,0,7.2);arrow(1057,-5.9,5.9);gap(1132,46)
     energy(1211,0,6,1.33);blade(1308,-1.99);energy(1374,-5.4,6)
     gap(1446,56,-3.6,3.6);arrow(1468,6,-6)
     tunnel(1555,1701);pack(1592,-9,-5.5,1,4.5);slider(1670)
     energy(1726,5.4,6,-1.05);gap(1810,43);arrow(1901,-7,6.4)
     energy(1917,6.4,7,-.97);arrow(1980,0)
   }else if(layout===2){
     energy(36,0,7);arrow(110,0,-7);piston(195,-7.2,0,7.2);energy(237,-6,5,1.47)
     slider(309,2.15);blade(389,2.32);arrow(446,0,7)
     tunnel(513,815);energy(530,0,6,1.39);pack(628,-4.9,-1.5,3.9,7.3)
     arrow(691,-6);piston(746,-7,0,7);energy(776,-6,4,1.1)
     gap(874,44);blade(958,-1.65);arrow(1036,0,7)
     gap(1105,77,-20,-2.6);energy(1099,5.1,9);slider(1238,2.07)
     pack(1323,-8,-4.6,3.7,7.1);arrow(1380,0);gap(1464,40)
     tunnel(1542,1723);blade(1594,1.99);slider(1684,1.89);energy(1711,6.4,6,-1.02)
     piston(1805,-7,0,7);arrow(1861,-7,0,7);energy(1875,0,7);arrow(1972,-7,0,7)
   }else{
     energy(44,-1,6,.96);arrow(122,-6,6);pack(213,-8,-4,5,8.4)
     energy(241,0,6);slider(324,1.76);arrow(387,5);ramp(434,-5)
     pack(459,-7.7,-4.2);energy(522,-6,7,1.62);arrow(608,-7,0,7)
     gap(671,64,-20,-3.12);energy(655,6,9);blade(814,-1.17)
     arrow(866,5,-5);energy(904,-7,8,1.63);gap(1056,39)
     piston(1166,-7,0,7);energy(1223,-4,7,1.32);arrow(1302,0)
     gap(1366,56,3.6,20);slider(1484,1.826);pack(1544,-8.1,0,3.5)
     arrow(1628,-4,6);energy(1631,-4,6,1.683);blade(1743)
     gap(1828,33);energy(1904,6,6,-1.1);arrow(1970,-7,0,7)
   }
 }
}
