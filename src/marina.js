import * as T from 'three'
import {Parts,PI2,span,texture} from './mesh.js'
import {TAU,LENGTH,rng,clamp} from './data.js'

const sand=0xf6e5cf,pearl=0xfcf6ed,seafoam=0x80d4ca,porcelain=0xfad3bc
const metal=0x8493a2,steels=0x444e62,black=0x131a2c,amber=0xffbf76
const accents=[0x57ead7,0xff6c85,0xffb055]
const names=['PALMA','AZUL','LUNA']
const randIndex=(f,n)=>Math.floor(f()*n)
function district(seed){
 // Set back curtains, shafts of warm interior light, reflected skyline and
 // individual balcony doors. Frames and balcony edges also have depth.
 return texture(1024,1024,(c,w,h)=>{
    const f=rng(seed)
    const paint=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    const sky=c.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#467592');sky.addColorStop(.29,'#618096');sky.addColorStop(.62,'#9a858c');sky.addColorStop(1,'#404659')
    paint(sky,0,0,w,h)
    for(let i=0;i<16;i++)for(let j=0;j<12;j++){
       const x=j*w/12,y=i*64,a=w/12
       paint(['#0c18365a','#26395460','#07203493','#040d2a77','#25385688'][randIndex(f,5)],x,y,a,64)
       if(f()<.39){
          const light=c.createRadialGradient(x+a*f(),y+12,5,x+38,y+24,68)
          light.addColorStop(0,f()<.78?'#ffdb99':'#f7c7ba')
          light.addColorStop(.68,'#ab6755');light.addColorStop(1,'#47374e')
          paint(light,x+3,y+1,a-4,51)
          paint('#3b192886',x+5,y+38,f()*46,15)
          if(f()<.25)paint('#faaf5580',x+4,y+14,a-12,3)
       }
       if(f()<.46){
          const wide=9+f()*39
          paint(f()<.4?'#cdb2ac91':'#8894a28c',x+6,y+3,wide,46)
          for(let u=10;u<wide;u+=4)paint('#26233335',x+u,y+3,1.58,46)
       }
       paint('#070f237d',x,y,6,64);paint('#e2d4d780',x+5,y,1.6,64)
       paint('#1821318a',x+a*.58,y,2,64)
       paint('#2928368f',x,y,a,12);paint('#162035',x,y+53,a,11)
       paint('#edb393aa',x,y+55,a,2);paint('#051328',x,y+60,a,4)
    }
    for(let i=0;i<90;i++){
       const y=424+f()*470,x=w*f(),a=f()*23
       paint(i%2?'#14122b19':'#ffa68d0a',x,y,a,h-y)
    }
    const sheen=c.createLinearGradient(0,0,w,0)
    ;['#78bff316','#889dee00','#ff9c7520','#fff4b237','#ffbb790e','#97ced410','#60598800'].forEach((v,i)=>sheen.addColorStop(i/6,v))
    paint(sheen,0,0,w,h)
 },true)
}
function marquee(i){
 return texture(160,1024,(c,w,h)=>{
    const tint=['#66ffdf','#ff8199','#ffc473'][i]
    c.fillStyle='#161f39';c.fillRect(0,0,w,h)
    c.shadowColor=tint;c.shadowBlur=18
    c.lineWidth=7;c.strokeStyle=tint;c.strokeRect(12,14,w-24,h-29)
    c.font='900 115px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle'
    const word=names[i]
    for(let j=0;j<word.length;j++){
       c.fillStyle=tint;c.fillText(word[j],80,512+(j-word.length*.5+.5)*157,117)
    }
    c.fillStyle='#fff7d2'
    for(const k of [61,h-69])for(const x of [52,80,108])c.fillRect(x-5,k-4,10,10)
 })
}
function direction(i){
 return texture(1024,288,(c,w,h)=>{
   c.fillStyle='#142f33';c.fillRect(0,0,w,h)
   c.fillStyle='#006359';c.fillRect(9,9,w-18,h-18)
   c.strokeStyle='#fffbea';c.lineWidth=5;c.strokeRect(18,18,w-36,h-36)
   c.fillStyle='#f9f9e8';c.font='bold 91px Arial, sans-serif';c.textAlign='left'
   c.fillText(['Palm Avenue','Island Causeway','South Marina','Ocean Drive'][i],171,145,703)
   c.font='bold 43px Arial, sans-serif';c.fillText(['PALMA   /   WEST','BAY   /   EAST','YACHT   CLUB','BEACH   /   PORT'][i],176,220)
   c.fillStyle='#fcfaff';c.fillRect(48,66,98,140)
   c.fillStyle='#12233d';c.textAlign='center';c.font='900 36px Arial';c.fillText('SR',97,109)
   c.font='900 68px Arial';c.fillText('0'+(i+1),97,181)
   c.strokeStyle='#f8f5ee';c.lineWidth=16;c.beginPath()
   c.moveTo(929,207);c.lineTo(929,89);c.moveTo(887,134);c.lineTo(929,89);c.lineTo(971,134);c.stroke()
 })
}
function streetlight(){
   const b=new Parts()
   b.add('cylinder','solid',0x777880,0,3.4,0,.209,11.68,.209)
   b.add('post','solid',steels,0,1.59,0,.382,2.67,.382)
   b.add('post','solid',metal,0,2.928,0,.292,.621,.292)
   b.add('post','solid',metal,0,9.241,0,.256,.41,.256)
   b.connect('post','solid',metal,[0,8.439,0],[-1.483,9.761,0],.126)
   b.connect('post','solid',metal,[0,9.23,0],[-1.506,9.747,0],.167)
   b.connect('post','solid',metal,[-1.47,9.734,0],[-4.376,10.04,0],.16)
   b.add('box','solid',steels,-4.453,10.042,0,1.62,.257,.577,0,0,-.086)
   b.add('box','glow',0xffedb9,-4.538,9.902,0,1.39,.074,.428,0,0,-.086)
   return b.build()
}
function hotel(i){
   const b=new Parts(),paint=[0xa2d4ce,0xe89e92,0xe2c293][i],neon=accents[i]
   // Long art-deco frontage faces negative local X. A stack of projecting
   // rounded balconies and a glazed lobby stand proud of the main volume.
   b.add('box','solid',paint,.52,5,0,17.3,30,25)
   b.add('box','windows',0xf6fcff,-.53,9.65,0,16.79,19.64,25.244)
   b.add('box','solid',sand,.15,-3,0,19,9.62,26.4)
   for(const k of [-1,1]){
      b.add('cylinder','windows',0xffffff,-6.067,10.183,k*10.371,6.38,18.59,6.38)
      for(let j=0;j<6;j++){
         const y=2.12+j*3.592
         b.add('cylinder','solid',sand,-6.067,y,k*10.371,8.44,.44,8.44)
         b.add('cylinder','glow',j%2?neon:pearl,-6.067,y-.14,k*10.371,8.491,.064,8.491)
         if(j<5)b.add('cylinder','solid',paint,-6.067,y+.51,k*10.371,7.851,.556,7.851)
      }
      b.add('box','solid',sand,0,10.407,k*2.769,19.38,20.84,.689)
      for(let n=0;n<3;n++)b.add('box','solid',pearl,1+n*2.563,10.01,k*12.685,.57,19,.464)
   }
   for(let j=0;j<6;j++){
      const y=2.12+j*3.592
      b.add('box','solid',pearl,-1.119,y,0,17.995,.37,21.021)
      b.add('box','glow',j%2?neon:pearl,-10.167,y-.106,0,.098,.095,21.314)
      if(j<5)b.add('box','solid',paint,-9.741,y+.517,0,.21,.582,22.031)
   }
   b.add('box','solid',paint,0,20.41,0,17.48,.77,22.14)
   b.add('box','solid',pearl,-8.871,12.36,0,2.51,24.17,4.81)
   b.add('box','solid',paint,-9.543,14.05,0,2.75,19.86,3.331)
   b.add('box','solid',black,-10.83,13.07,0,1.81,15.34,1.11)
   for(const k of [-1,1])b.add('box','glow',neon,-11.02,14.23,k*1.294,.161,19.464,.216)
   for(let j=0;j<3;j++)b.add('box','solid',sand,-9.181,22.312+j*1.03,0,3.75-j*.53,.543,6.4-j*.85)
   for(let j=0;j<4;j++){
      b.add('box','solid',metal,-1.16+j*2.28,21,-3.22,1.972,1.76,4.74)
      b.add('post','solid',steels,-1.14+j*2.28,21.895,-2,1.74,.12,1.74)
   }
   b.add('post','solid',steels,-4.11,23.497,6.8,.106,7.27,.106)
   b.add('post','glow',0xff263c,-4.116,27.17,6.8,.21,.36,.21)
   return b.build()
}
function condo(){
   const b=new Parts()
   b.add('cylinder','windows',0xffffff,0,15,0,21,81,27)
   b.add('cylinder','solid',0xaab3b8,0,-12,0,22,26,29)
   b.add('box','solid',sand,4.741,19.74,0,13.56,75.26,10.43)
   b.add('box','windows',0xe2e8ed,4.72,27,0,13.82,52.77,8.14)
   for(let j=0;j<=17;j++){
      const y=1.25+j*3.14
      b.add('cylinder','solid',j%3?0xcbb8ac:0xf9efdb,0,y,0,22.414,.39,28.646)
      if(j%3===0)b.add('cylinder','glow',0xffd5b6,0,y-.17,0,22.481,.082,28.713)
   }
   for(let j=0;j<5;j++){
      const a=(j-2)*.539
      b.add('box','solid',pearl,-10.39*Math.cos(a),27,13.451*Math.sin(a),.403,56.9,.732,0,a)
   }
   b.add('cylinder','solid',0xa6b1b8,0,55.727,0,22.9,.579,28.93)
   b.add('cylinder','glow',0xff9a62,0,56.058,0,22.921,.096,28.997)
   b.add('cylinder','solid',sand,1.151,57,1.043,17.6,1.844,21.93)
   b.add('box','solid',metal,4.41,59,0,8.3,3.35,8.7)
   for(let i=0;i<3;i++)b.add('box','solid',steels,4.41,60.15+i*.293,0,8.361,.123,8.784)
   b.add('post','solid',metal,5.661,64.56,2,.164,10.33,.164)
   b.add('post','glow',0xff2c3c,5.661,69.77,2,.279,.624,.279)
   return b.build()
}

function yacht(){
   const b=new Parts()
   // A flared bow, continuous wraparound windshield, double flybridge and
   // twin radar domes. Each yacht has a rigid transform and a gentle heave.
   const hull=(rows,mat,col)=>{
      b.add(span(rows,([z,width,base,top])=>[
        [.78*width,base,z],[width,top,z],[-width,top,z],[-.78*width,base,z]
      ]),mat,col)
   }
   hull([[-13,.14,.47,2.91],[-10,2.78,-.47,2.273],[-4,3.682,-1.3,1.99],[6,3.793,-1.12,1.898],[11,3.18,-.68,1.56]],'solid',pearl)
   hull([[-12,.63,1.32,1.61],[-10,2.812,.688,.981],[-4,3.697,.598,.973],[6,3.8,.51,.932],[11,3.213,.43,.78]],'solid',black)
   hull([[-8,.51,2.07,2.21],[-5,2.42,1.98,3.52],[2,3.031,1.91,4.42],[7,2.78,1.834,3.992]],'solid',sand)
   hull([[-5.9,1.967,2.872,3.038],[-2,2.878,2.933,3.98],[3,3.033,2.861,4.14],[7,2.459,2.72,3.734]],'solid',0x17334c)
   b.add('box','solid',pearl,0,4.141,2.94,6.11,.29,10.08)
   b.add('box','solid',black,0,4.742,2.82,4.32,1.11,5.668)
   b.add('box','solid',pearl,0,5.423,2.9,5.649,.275,7.218)
   b.add('box','solid',pearl,0,5.672,3.896,.646,4.784,1.211,-.521)
   b.add('post','solid',metal,0,8.481,5.013,.088,4.01,.088)
   for(const k of [-1,1]){
      b.add('ball','solid',sand,k*.924,5.942,3.624,1)
      b.add('box','glow',0xffc77b,k*3.041,4.056,2.914,.066,.106,9.28)
      for(let j=0;j<7;j++){
         b.add('box','solid',metal,k*3.571,2.224,j*1.9-5.43,.052,.766,.052)
         b.add('post','solid',black,k*3.547,1.424,j*1.87-5.114,.46,.32,.46,0,0,PI2)
      }
      b.add('box','solid',metal,k*3.571,2.591,.261,.076,.076,11.61)
   }
   return b.build()
}
function sailBridge(){
   const b=new Parts()
   for(const side of [-1,1]){
      const col=0xf4dbc2
      b.add('box','solid',0xc5a489,side*18,-14,0,4.5,48,5.143)
      b.connect('box','solid',col,[side*18,7,0],[side*11,47,0],3.127,4.148)
      b.connect('box','glow',0xffae64,[side*16.891,7,2.1],[side*9.9,47,2.1],.27,.118)
      b.connect('box','solid',0xe6c7ac,[side*18,7,1.51],[side*11,47,1.51],.537,1.43)
      b.add('post','glow',0xff3535,side*10.95,47.695,0,.381,1.1,.381)
   }
   b.add('box','solid',0xc4ae98,0,39,0,23.048,1.86,3.218)
   b.add('box','glow',0xffc084,0,38.141,1.36,22.467,.188,.67)
   return b.build()
}
function flyover(){
   const b=new Parts()
   for(const a of [-1,1]){
      b.add('box','solid',0x96867d,a*20,-3.5,0,3.47,30,3.92)
      b.add('box','solid',0xd7c5ab,a*20,10.414,0,5.47,2.381,10.53)
      b.add('box','solid',0x6f6561,0,11.415,a*3.21,125,1.59,2.43)
      b.add('box','solid',0xdfd1bf,0,12.7,a*5.783,125,1.534,.429)
      b.add('box','glow',0xffb45e,0,12.57,a*6,125,.146,.15)
      b.add('box','solid',steels,0,14.044,a*5.65,125,.144,.191)
   }
   b.add('box','solid',0x786d6d,0,12.12,0,125,1,11.37)
   for(let j=-12;j<=12;j++){
      b.add('post','solid',steels,j*4.28,13.74,5.655,.133,1.047,.133)
      b.add('post','solid',metal,j*4.28,13.74,-5.655,.145,1.012,.145)
      if(j%4===2){
         b.add('post','solid',steels,j*4.28,16.62,5.63,.131,7.267,.131)
         b.add('box','solid',metal,j*4.28,20.15,4.42,.153,.173,2.548)
         b.add('box','glow',amber,j*4.28,19.98,3.67,.327,.126,1.47)
      }
   }
   return b.build()
}
function signs(){
   const b=new Parts()
   for(const side of [-1,1]){
      const x=side*16.467
      b.add('post','solid',steels,x,4.57,0,.579,15.43,.579)
      b.add('post','solid',metal,x,7.01,.297,.143,8.732,.143)
      b.add('post','solid',metal,x,1.39,0,.962,1.576,.962)
      b.add('box','solid',metal,0,11.1+side*.84,0,33.57,.24,.74)
   }
   for(let j=-12;j<=12;j++)b.add('box','solid',metal,j*1.35,11.1,0,.153,2.44,.166,0,0,j%2?.758:-.758)
   return b.build()
}
export function bindMarina(p,sky,mats){
   const glass=map=>sky.shade(new T.MeshPhongMaterial({map,vertexColors:true,shininess:53,specular:0xabb5b7,emissiveMap:map,emissive:0x4f3b47,side:T.DoubleSide}))
   const pane=district(155)
   pane.repeat.y=.36
   const windows=glass(pane)
   const sign=map=>sky.shade(new T.MeshBasicMaterial({map,side:T.DoubleSide}))
   for(let i=0;i<3;i++){
      p.bind('hotel'+i,hotel(i),{...mats,windows},12)
      p.add('marquee'+i,'plane',sign(marquee(i)),12)
   }
   p.bind('condo',condo(),{...mats,windows:glass(district(765))},28)
   p.bind('seaSpan',sailBridge(),mats,6)
   p.bind('yacht',yacht(),mats,18)
   p.bind('overpass',flyover(),mats,6)
   p.bind('citylamp',streetlight(),mats,40)
   p.bind('directions',signs(),mats,6)
   for(let i=0;i<4;i++)p.add('guide'+i,'plane',sign(direction(i)),8)
   p.add('windows','box',glass(district(1143)),52,true)
   p.add('bollard','post',sky.shade(new T.MeshLambertMaterial()),168,true)
}
export function planMarina(tr,base,add,clear){
   const zone=tr.id===4?tr.zone(base):0,F=rng(50413+243*zone)
   const where=base<1?-40:0,end=base+LENGTH===tr.length?LENGTH+64:LENGTH
   const flip=zone%2?-1:1
   const deck=(u,v,kind,x,h=0,w=1,rot=0,extra)=>add(base+u,kind,x*v,h,w,v,rot,extra)
   for(let u=where;u<end;u+=8){
      const s=base+u
      if(tr.tunnel(s))continue
      const a=tr.frame(s),sector=clamp(Math.floor(u/500),0,3)
      const bridge=sector===1
      for(const dir of [-1,1]){
         const hotels=sector===3||sector===0&&dir===flip
         const town=hotels||sector===2&&dir===-flip
         const gap=a.w
         if(!bridge&&(town||sector===0||u%48===0)){
            deck(u,dir,'quay',gap+4.955,-.77,1,0,{garden:F()>.183})
            if((u+8)%16===0&&F()<.91)deck(u,dir,'palm',gap+5.11+F()*1.311,-.34,.904+F()*.644,F()*TAU)
         }
         if(town&&u%40===0){
            const city=sector===2||u%120===80
            const x=gap+20.17+F()*3
            if(!clear(s,dir*x,17.6))continue
            if(city){
               deck(u,dir,'condo',x,-4,.841+.236*F(),F()*.25-.121,{lift:.62+F()*.831})
            }else{
               deck(u,dir,'hotel',x,-1.374,.92+.112*F(),(F()-.5)*.083,{tint:randIndex(F,3),lift:.87+F()*.462})
            }
         }
         if(!town&&!bridge&&u%48===0&&u>0&&F()<.76){
            const x=29+F()*10
            if(clear(s,dir*x,12))deck(u,dir,'yacht',x,-4.1-F()*1.5,1.074+F()*.37,F()*.523-dir*.421)
         }
         if(bridge&&u%88===0&&F()<.6){
            const x=35+F()*19
            if(clear(s,dir*x,18))deck(u,dir,'yacht',x,-6.69,1.019+F()*.51,F()*TAU)
         }
         if(!bridge&&u%32===0&&(town||F()<.182)){
            const x=53+F()*38
            if(clear(s,dir*x,19))deck(u,dir,'residence',x,20+F()*64,12+F()*15,F()*.431,{tint:randIndex(F,3)})
         }
      }
   }
   for(const [j,u] of [177,446,965,1442,1906].entries()){
      if(!tr.tunnel(base+u))deck(u,1,'directions',0,0,1,0,{board:Math.min(3,j)})
   }
   for(const u of [309,1576,1843]){
      if(!tr.tunnel(base+u))deck(u,1,'overpass',0,0,1,.065*(zone%2?1:-1))
   }
   if(!tr.tunnel(base+1253))deck(1253,flip,'wheel',55,15,1.02,-.624*flip)
   for(const u of [572,744,926]){
      if(tr.tunnel(base+u)||tr.seams.some(hole=>hole.a<base+u+9&&hole.b>base+u-9))continue
      deck(u,1,'seaSpan',0)
      for(const dir of [-1,1])for(const v of [-1,1])for(let j=1;j<=7;j++){
         const s=base+u+v*(j*10)
         const end=tr.point(base+u,dir*(14.238-j*.463),26.23+j*2.894)
         const x=tr.frame(s).w+3.67
         if(!tr.tunnel(s))add(s,'stays',dir*x,.86,1,dir,0,{end})
      }
   }
}

export function cityLamp(p,a,side,eco,dusk){
   p.citylamp(p.transform(a,0,0,side,1,1))
   if(!eco){
      p.put('halo',0xffcc84,a-side*4.44,9.91,.218,3.55+2.72*dusk,.94+.4*dusk,1)
      if(dusk>.25)p.put('halo',0xffb160,a-side*4.34,9.91,.48,8.16,1.714,1)
   }
}
export function renderMarina(sc,o,t,d,eco,weather,dusk){
   const {kind,x,h,w,rot,f,dir}=o,p=sc.pool
   if(kind==='stays'){
      const foot=sc.track.point(o.s,x,h)
      sc.beam(o.end,foot,.127,0xe0bfa6)
      sc.beam(foot,sc.track.point(o.s,dir*f.w,0),.478,0xb9a195)
      return true
   }
   if(kind==='directions'||kind==='overpass'||kind==='seaSpan'){
      p.at(f,0,kind==='directions'?2.53:0,true)
      p[kind](p.transform(0,0,0,1,1,1,0,rot))
      if(kind==='directions'){
         const a=o.board%2?-4.96:5.11
         p.put('guide'+o.board,undefined,a,10.908,.49,14.1,3.966,1)
         p.put('pillar',steels,a,8.842,.78,14.2,.22,1.81)
         for(const i of [-1,0,1]){
            p.put('light',0xffefc4,a+i*4,9.066,1.42,1.58,.138,.417)
            if(dusk>.41&&!eco&&d>0)p.put('halo',0xffda91,a+i*4,9.172,1.42,2.3,.983,1)
         }
      }
      return true
   }
   if(kind==='quay'){
      p.at(f,x,h)
      // Slabs overlap below the kerb on the inside of curves.
      p.put('pillar',0xa09b93,0,-3.187,0,8.015,7.157,9.114)
      p.put('pillar',0xdfcaaa,0,.552,0,8.082,.316,9.184)
      p.put('pillar',0x748061,-dir*.32,.744,0,5.176,.196,9.187)
      p.put('pillar',0x514a42,dir*3.671,1.33,0,.093,.122,9.23)
      p.put('bollard',metal,dir*3.693,1.034,0,.114,1.207,.114)
      if(o.garden&&d<(eco?72:128)&&d> -26){
         p.bush(p.transform(-dir*.081,1.092,0,.974,1.21,1.042,0,o.s))
         if(!eco)p.bush(p.transform(dir*1.961,1.01,1.862,1.08,1.27,1.371,0,o.s*.723))
      }
      return true
   }
   if(!['residence','hotel','condo','yacht'].includes(kind))return false
   p.at(f,x,0,true)
   p.base.position.y-=x*f.bank;p.base.updateMatrix()
   if(kind==='hotel'){
      const i=o.tint,scale=o.lift
      p['hotel'+i](p.transform(0,h,0,dir*w,scale,w,0,rot))
      const marker=-dir*w*11.264
      p.put('marquee'+i,undefined,marker*Math.cos(rot),h+scale*13.043,.646-marker*Math.sin(rot),2.38,14.588*scale,1,0,-dir*.293)
      if(!eco&&d>0){
         p.put('halo',accents[i],marker,12*scale,.934,5.4+2*dusk,17.4*scale,1)
         p.put('halo',accents[i],marker,4.1,1.072,5.7,6.32,1)
      }
   }else if(kind==='condo'){
      p.condo(p.transform(0,h,0,dir*w,o.lift,w,0,rot))
   }else if(kind==='residence'){
      p.put('windows',[0xaba9de,0x93b8cd,0xeedbca][o.tint],0,(h-15)/2,0,w,h+15,w*.79,0,rot)
      p.put('pillar',steels,0,h,0,w*1.033,1.73,w*.821,0,rot)
      p.put('light',accents[o.tint],0,h-.75,0,w*1.053,.188,w*.831,0,rot)
      p.put('pillar',metal,2,h+1.94,0,w*.65,3.018,w*.49,0,rot)
      p.put('bollard',metal,2.16,h+5.36,0,.261,7.513,.26)
      p.put('light',0xff3b46,2.16,h+9.104,0,.51,.651,.51)
   }else{
      const swell=Math.sin(o.s+t*1.28),y=h+swell*.193
      p.yacht(p.transform(0,y,0,w,w,w,0,rot,swell*.053))
      p.put('halo',0xffae72,0,y+3,0,6.1,2.391,1)
   }
   return true
}
