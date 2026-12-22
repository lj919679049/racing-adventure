import * as T from 'three'
import {CARS,BADGES,carNumber,rng} from './data.js'
import {texture,PI2} from './mesh.js'

// The printing plates are generated from a high-resolution studio photograph
// of the very same mesh that goes in the tray. They never contain UI controls.
const ink='#101c36',paper='#fffef6',scarlet='#dc2636'
const print=['#1347be','#d22a27','#f75212','#008acb','#a61e43','#592991','#d6132b','#cf8a16']
function letters(g,text,x,y,size,fill=ink,limit=1690,weight=900,italic=false,align='left'){
 g.save();g.translate(x,y)
 if(italic)g.transform(1,0,-.197,1,0,0)
 g.textAlign=align;g.fillStyle=fill
 g.font=weight+' '+size+'px "Arial Black",Helvetica,Arial,sans-serif'
 g.fillText(text,0,0,limit);g.restore()
}
function poly(g,color,...q){
 g.beginPath();g.moveTo(q[0],q[1])
 for(let i=2;i<q.length;i+=2)g.lineTo(q[i],q[i+1])
 g.closePath();g.fillStyle=color;g.fill()
}
function rect(g,color,...p){g.fillStyle=color;g.fillRect(...p)}
function gradient(g,colors,x=0,y=0,w=0,h=1100){
 const grad=g.createLinearGradient(x,y,w,h)
 colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
 return grad
}
function crest(g,x,y,k=1){
 g.save();g.translate(x,y);g.scale(k,k)
 poly(g,scarlet,19,0,90,0,72,73,0,73)
 poly(g,'#0b3e86',98,0,169,0,151,73,80,73)
 for(const a of [0,78]){
   poly(g,paper,a+18,21,a+49,21,a+55,31,a+43,53,a+24,53,a+38,33)
   poly(g,paper,a+54,49,a+66,26,a+72,54)
 }
 letters(g,'APEX WORKS',78,102,27,ink,156,1000,true,'center')
 g.restore()
}
function barcode(g,x,y,w,h,i){
 const rnd=rng(633+i)
 g.save();g.translate(x,y)
 for(let n=0;n<w-5;){
   const b=Math.ceil(rnd()*3)+1
   rect(g,ink,n,0,b,h-21)
   n+=b+1+Math.ceil(rnd()*3)
 }
 letters(g,'4  921807  3200'+carNumber(i),0,h-1,22,ink,w,500);g.restore()
}
function portrait(g,img,x,y,w,h){
 // Transparent margin in studio renders includes the antenna rollers.
 g.save()
 g.shadowColor='#0b0b1dc9';g.shadowBlur=22;g.shadowOffsetX=12;g.shadowOffsetY=42
 g.drawImage(img,x,y,w,h)
 g.restore()
}
function grain(g,w,h,i){
 const rnd=rng(151+i)
 for(let n=0;n<16000;n++)rect(g,n%2?'#11172a0c':'#fff4ee24',rnd()*w,rnd()*h,rnd()*2.3+1,1.25)
}
function cover(i,img){
 return texture(1760,1100,(g,w,h)=>{
   const spec=CARS[i],color=print[i],no=carNumber(i)
   rect(g,gradient(g,['#fffef9','#faf8ef','#e9e6d8','#fdfbf5']),0,0,w,h)
   // A stripe of hand-set halftone, two-colour offset and perspective lines.
   g.save()
   g.beginPath();g.moveTo(0,514);g.lineTo(w,304);g.lineTo(w,875);g.lineTo(0,h-39);g.closePath();g.clip()
   rect(g,gradient(g,[color,'#1b243e','#17203c'],0,0,w,1240),0,0,w,h)
   for(let y=225;y<1080;y+=14)for(let x=-7;x<1767;x+=14){
      const r=3.65+1.8*Math.sin(x*.005+y*.012)
      g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='#ffffff20';g.fill()
   }
   const rnd=rng(721)
   for(let j=0;j<48;j++){
     const a=240+rnd()*1050
     poly(g,j%5?'#ffffff38':color,1300,489,w,a,w,a+5+rnd()*30)
   }
   poly(g,color,0,801,1760,376,1760,513,0,994)
   poly(g,paper,0,806,1760,403,1760,422,0,861)
   poly(g,paper,0,884,1760,443,1760,449,0,894)
   g.restore()
   poly(g,color,0,451,w,282,w,291,0,489)
   poly(g,ink,0,501,w,281,w,300,0,512)
   poly(g,color,0,1087,1760,901,1760,917,0,1097)
   crest(g,56,51,1.24)
   letters(g,'1/32',298,110,59,ink,150,950,true)
   letters(g,'MINI 4WD',294,149,31,ink,166,900,true)
   letters(g,'RACING SERIES',285,180,24,ink,169,700)
   const name=spec.english
   const titleWidth=img?1218:1070
   letters(g,name,1709,171,161,ink,titleWidth,1000,true,'right')
   g.strokeStyle=ink;g.lineWidth=3.6;g.beginPath();g.moveTo(491,198);g.lineTo(1709,198);g.stroke()
   letters(g,'FULLY COWLED  /  FOUR-WHEEL DRIVE',513,246,27,ink,660,900)
   letters(g,'COMPETITION',1694,264,64,color,477,1000,true,'right')
   // Short glossy print reflections are confined to the box artwork.
   g.save()
   g.translate(983,1047);g.scale(1,.15)
   const shade=g.createRadialGradient(0,0,0,0,0,764)
   shade.addColorStop(0,'#171729d4');shade.addColorStop(1,'#221e2900')
   g.fillStyle=shade;g.fillRect(-815,-800,1630,1600);g.restore()
   if(img){
     g.save()
     g.translate(886,644);g.rotate(.13)
     g.filter='contrast(1.08) saturate(1.18)'
     portrait(g,img,-961,-527,1940,1068)
     g.restore()
   }
   poly(g,ink,34,899,285,899,241,1058,0,1058)
   poly(g,color,49,882,294,882,286,909,40,909)
   letters(g,'NO.',48,963,36,paper,72,950,true)
   letters(g,no,101,1034,146,paper,150,1000,true)
   rect(g,ink,1418,957,288,95)
   letters(g,'SUPER  4WD',1435,1002,39,paper,254,1000,true)
   letters(g,'SNAP-FIT  MODEL  KIT',1433,1037,21,paper,250,800)
   letters(g,'MOTOR INCLUDED',1705,1080,19,ink,286,800,false,'right')
   grain(g,w,h,i)
   rect(g,gradient(g,['#ffffff44','#ffffff00','#ffffff08','#21130f1c'],0,0,w,0),0,0,w,h)
   g.lineWidth=6;g.strokeStyle='#fffef29c';g.strokeRect(4,4,w-8,h-8)
 })
}
function spine(i,img,end){
 return texture(end?1100:1760,264,(g,w,h)=>{
    const name=CARS[i].english,c=print[i]
    rect(g,paper,0,0,w,h)
    rect(g,c,0,0,w,18);rect(g,ink,0,h-22,w,22)
    if(end){
      crest(g,29,59,1.22)
      letters(g,BADGES[i],288,142,98,ink,699,950,true)
      letters(g,'AW  /  SERIES '+carNumber(i)+'   ·   1:32',277,201,34,c,650,850,true)
      return
    }
    poly(g,ink,0,18,248,18,173,245,0,245)
    letters(g,carNumber(i),29,179,157,paper,161,900,true)
    if(img)g.drawImage(img,213,12,383,228)
    letters(g,name,605,119,89,ink,774,950,true)
    letters(g,'1:32   MINI 4WD    /    '+CARS[i].move,595,180,37,c,738,850,true)
    letters(g,'APEX WORKS   '+[202,203,207,308,306,401,502,504][i]+'     •     ABS  +  METAL     •     SNAP FIT',593,221,24,ink,765,550)
    barcode(g,1445,69,257,126,i)
    rect(g,gradient(g,['#05061106','#05061110','#20180e23'],0,0,0,264),0,0,w,h)
 })
}
export function printedLid(i,img){
 const lid=new T.Group(),w=8.04,d=5.025,h=1.21
 const maps=[cover(i,img),spine(i,img,false),spine(i,img,true)]
 const paperM=maps.map((map,j)=>{
    map.anisotropy=8
    const m=new T.MeshBasicMaterial({map,color:j===0?0xffffff:j===1?0xd1cabc:0xa29e93,toneMapped:false,side:T.DoubleSide})
    return m
 })
 const plate=(x,y,z,w,d,rx,ry,k)=>{
   const face=new T.Mesh(new T.PlaneGeometry(w,d),paperM[k])
   face.position.set(x,y,z);face.rotation.set(rx,ry,0);lid.add(face)
 }
 plate(0,h,0,w,d,-PI2,0,0)
 for(const side of [-1,1]){
    plate(0,h*.5,side*d*.5,w,h,0,side<0?Math.PI:0,1)
    plate(side*w*.5,h*.5,0,d,h,0,side*PI2,2)
 }
 // Light catches the four folded edges separately from the printed faces.
 const material=new T.MeshStandardMaterial({color:0xfdf4db,roughness:.43})
 for(const side of [-1,1])for(const across of [false,true]){
    const rim=new T.Mesh(new T.BoxGeometry(across?w:.029,.028,across?.028:d),material)
    rim.position.set(across?0:side*w*.5,h-.014,across?side*d*.5:0)
    lid.add(rim)
 }
 return lid
}
export function contact(width,depth,strength=.86,blur=.067){
 const map=texture(384,256,(g,w,h)=>{
    g.shadowColor='#000';g.shadowBlur=h*blur;g.shadowOffsetX=0;g.shadowOffsetY=0
    for(let n=0;n<2;n++)rect(g,'#000',w*.139,h*.139,w*.722,h*.722)
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(width*1.38,depth*1.38),new T.MeshBasicMaterial({map,transparent:true,opacity:strength,depthWrite:false,toneMapped:false}))
 mesh.rotation.x=-PI2
 return mesh
}
export const compartments=[
 [-1.737,-1.128,3.86,2.196,'A    AERO BODY', ['body']],
 [-1.737,1.146,3.86,2.167,'B    CHASSIS + ROLLERS',['chassis','guards']],
 [1.998,-1.684,3.512,1.086,'C    WHEEL SET',['wheel0','wheel1','wheel2','wheel3']],
 [1.204,.035,1.907,2.239,'D    AXLES',['drive']],
 [2.975,.035,1.501,2.239,'E    MOTOR',['motor']],
 [1.022,1.726,1.526,1.023,'F    CANOPY',['canopy']],
 [2.81,1.726,1.824,1.023,'G    WING',['wing']]
]
export function tray(){
 const tray=new T.Group()
 const wall=new T.MeshStandardMaterial({color:0xede8da,metalness:.033,roughness:.68})
 const insert=new T.MeshStandardMaterial({color:0x323b4a,roughness:.54})
 const box=(m,x,y,z,w,h,d)=>{
   const n=new T.Mesh(new T.BoxGeometry(w,h,d),m)
   n.position.set(x,y,z);tray.add(n)
 }
 box(wall,0,.101,0,7.941,.199,4.946)
 for(const a of [-1,1]){
   box(wall,0,.548,2.425*a,7.95,.991,.088)
   box(wall,3.923*a,.548,0,.094,.991,4.942)
 }
 box(insert,0,.262,0,7.764,.147,4.743)
 const map=texture(1580,962,(c,w,h)=>{
    rect(c,'#29313c',0,0,w,h)
    const rnd=rng(55)
    for(let k=0;k<37000;k++)rect(c,rnd()>.41?'#fff1':'#0002',rnd()*w,rnd()*h,2.01,1.64)
    c.save();c.translate(w/2,h/2);c.scale(w/7.76,h/4.74)
    for(const [x,z,a,b,label] of compartments){
      c.beginPath();c.roundRect(x-a/2,z-b/2,a,b,.081)
      c.lineWidth=.018;c.strokeStyle='#9ea6ae';c.stroke()
      c.fillStyle='#131b26';c.fill()
      c.beginPath();c.roundRect(x-a/2+.04,z-b/2+.043,a-.08,b-.086,.062)
      c.lineWidth=.03;c.strokeStyle='#0a0c13';c.stroke()
      c.save();c.translate(x-a/2+.087,z+b/2-.074);c.scale(.0055,.0055)
      letters(c,label,0,0,21,'#d5dee8',a*150,750)
      c.restore()
    }
    c.restore()
 })
 const surface=new T.Mesh(new T.PlaneGeometry(7.766,4.748),new T.MeshBasicMaterial({map,toneMapped:false}))
 surface.position.y=.338;surface.rotation.x=-PI2;tray.add(surface)
 return tray
}
