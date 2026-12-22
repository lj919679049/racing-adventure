import * as T from 'three'
import {rng,TAU} from './data.js'
import {Parts,meshes,texture,geometry,radial,PI2} from './mesh.js'
import {contact} from './packaging.js'

const steel=0xb7c0c9,alloy=0x707984,brass=0xc4873b,black=0x101620,iron=0x26303d
export const W=10,H=7.26,dx=2.976,dz=2.085
export const positions=id=>[(id%3-1)*dx,.29,(Math.floor(id/3)-1)*dz-.012]
export const colors=[[0x387cff,0xf8391c,0xe6aa38],[0xc3c9d1,0xff5029,0x38ddfa],[0xffb633,0xf45427,0x27cfff]]
const draw=(geo,mats)=>meshes(geo.build(),mats)
const soft=radial
const plate=(b,x,y,z,width,height,depth,color,r=.09)=>{
 const w=width/2,d=depth/2
 const shape=new T.Shape()
 shape.moveTo(-w+r,-d)
 shape.lineTo(w-r,-d);shape.lineTo(w,-d+r);shape.lineTo(w,d-r);shape.lineTo(w-r,d)
 shape.lineTo(-w+r,d);shape.lineTo(-w,d-r);shape.lineTo(-w,-d+r);shape.closePath()
 const body=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:true,bevelThickness:.017,bevelSize:.016,bevelSegments:2,steps:1})
 b.add(body,'matte',color,x,y,z,1,1,1,-PI2)
}
function liner(){
 const map=texture(1420,1010,(c,w,h)=>{
   const f=rng(167)
   c.fillStyle='#445063';c.fillRect(0,0,w,h)
   c.save()
   c.translate(w*.5,h*.5)
   c.scale(w/8.962,h/6.297)
   for(let id=0;id<9;id++){
     const [x,,z]=positions(id)
     c.save();c.translate(x,z)
     const rect=(w,h,col,r=.096)=>{
        c.fillStyle=col;c.beginPath();c.roundRect(-w*.5,-h*.5,w,h,r);c.fill()
     }
     rect(dx-.036,dz-.034,'#617083')
     rect(dx-.071,dz-.067,'#17202b')
     const well=c.createLinearGradient(0,-1,.45,1)
     well.addColorStop(0,'#050911');well.addColorStop(.44,'#101827')
     well.addColorStop(.85,'#1e2b3b');well.addColorStop(1,'#192030')
     rect(dx-.135,dz-.122,well)
     c.fillStyle='#0f1520';c.fillRect(-.98,.343,1.96,.051)
     for(let i=0;i<2;i++)for(const s of [-1,1]){
        c.fillStyle='#5c6c7b6b';c.fillRect(s*1.286-.017,-.92+.092*i,.034,.054)
     }
     c.restore()
   }
   c.restore()
   const pixels=c.getImageData(0,0,w,h),a=pixels.data
   for(let i=0;i<a.length;i+=4){
      const k=(f()-.5)*14+(f()-.5)*9
      a[i]+=k;a[i+1]+=k;a[i+2]+=k
   }
   c.putImageData(pixels,0,0)
 })
 const m=new T.Mesh(new T.PlaneGeometry(8.975,6.313),new T.MeshBasicMaterial({map,toneMapped:false}))
 m.rotation.x=-PI2;m.position.y=.294
 return m
}
export function toolCase(mats){
 const b=new Parts(),caseRoot=new T.Group()
 plate(b,0,-.271,0,9.908,.45,7.144,0x080d17,.31)
 plate(b,0,-.102,0,9.952,.102,7.207,0x566575,.29)
 plate(b,0,.031,0,9.836,.199,7.091,0x182231,.263)
 plate(b,0,.215,0,9.312,.041,6.657,0x677584,.122)
 for(const side of [-1,1]){
    // Aluminium extrusions, shock guards, latches and hinge pins.
    b.add('box','trim',alloy,0,.272,side*3.359,9.194,.125,.091)
    b.add('box','trim',steel,0,.31,side*3.421,8.948,.082,.051)
    b.add('box','trim',0x87919e,side*4.658,.289,0,.112,.132,6.711)
    b.add('box','trim',0x444a5b,side*4.725,.287,0,.083,.122,6.68)
    b.add('box','matte',black,side*4.783,.308,0,.302,.123,1.48)
    for(let i=0;i<6;i++)b.add('box','trim',0xe4ad48,side*4.8,.395,(i-2.5)*.204,.202,.028,.104,0,side*.318)
    for(const end of [-1,1]){
       plate(b,side*4.682,.219,end*3.271,.5,.197,.499,0x252f3e,.104)
       b.add('hex','trim',steel,side*4.682,.436,end*3.27,.187,.045,.187)
       b.add('hex','matte',black,side*4.682,.461,end*3.27,.085,.018,.085)
       b.add('box','matte',iron,side*2.891,.299,end*3.396,1.13,.26,.385)
       b.add('box','trim',alloy,side*2.891,.431,end*3.4,.864,.067,.34)
       b.add('cylinder','trim',steel,side*2.891,.471,end*3.388,.111,.617,.111,0,0,PI2)
       for(let i=-1;i<=1;i+=2)b.add('box','matte',black,side*2.891+i*.361,.457,end*3.388,.136,.107,.255)
       b.add('box','paint',0xfeba21,side*3.853,.358,end*3.39,.54,.014,.053)
       for(let j=0;j<5;j++)b.add('box','trim',0x485463,side*4.795,.315,end*(2.14+j*.133),.222,.097,.046)
    }
    for(let k=0;k<9;k++)b.add('box','matte',0x293348,side*4.791,.291,(k-4)*.461,.134,.042,.19)
 }
 caseRoot.add(draw(b,mats),liner())
 const shadow=contact(10.15,7.46,.874,.059)
 shadow.position.set(.082,-.31,.227);caseRoot.add(shadow)
 const map=soft([[0,1],[.37,.946],[.711,.527],[1,0]])
 for(let id=0;id<9;id++){
   const [x,,z]=positions(id)
   const contact=new T.Mesh(new T.PlaneGeometry(2.59,1.43),new T.MeshBasicMaterial({map,color:0x00040a,transparent:true,opacity:.928,depthWrite:false}))
   contact.rotation.x=-PI2;contact.position.set(x+.031,.305,z-.069)
   caseRoot.add(contact)
 }
 return caseRoot
}
function sticker(i){
 const map=texture(512,208,(g,w,h)=>{
   g.fillStyle=['#173b7b','#a4141e','#f5c944'][i];g.fillRect(0,0,w,h)
   g.fillStyle=['#2288ff','#f4351d','#ff8d14'][i]
   g.beginPath();g.moveTo(0,0);g.lineTo(216,0);g.lineTo(71,h);g.lineTo(0,h);g.fill()
   for(let j=0;j<4;j++){
      g.fillStyle=j%2?'#ffffffa3':'#050c25'
      g.fillRect(0,11*j+146,w,9)
   }
   g.font='italic 1000 106px Arial,sans-serif';g.textAlign='center'
   g.fillStyle=i===2?'#141d2e':'#ffffff'
   g.fillText(['STOCK','RPM','TORQUE'][i],w*.51,118,426)
 })
 const v=[],uv=[],index=[]
 for(let j=0;j<=14;j++){
    const t=j/14,a=(t-.5)*1.82-.12
    for(let k=0;k<2;k++){
       v.push(k*.928-.464,Math.cos(a)*.494,Math.sin(a)*.494);uv.push(k,1-t)
    }
    const p=2*j
    if(j)index.push(p-2,p,p-1,p-1,p,p+1)
 }
 const geo=geometry(v,index,uv)
 return new T.Mesh(geo,new T.MeshStandardMaterial({map,metalness:.22,roughness:.32,side:T.DoubleSide}))
}
function motor(i,mats){
 const b=new Parts(),hue=colors[0][i]
 const d=(x,r,width,col,mat='trim',kind='cylinder')=>b.add(kind,mat,col,x,0,0,2*r,width,2*r,0,0,PI2)
 d(0,.476,1.355,[steel,0xaeb7c3,0xc08c4c][i])
 d(.132,.085,2.184,steel)
 d(-.793,.237,.164,brass);d(-.86,.172,.165,steel)
 d(.719,.459,.241,i===1?iron:hue,'paint','post')
 d(.872,.328,.104,black,'matte','post')
 for(const s of [-1,1]){
    d(s*.551,.491,.072,0xd5e1e6)
    d(s*.621,.476,.057,iron)
    b.add('box','trim',brass,.963,0,s*.321,.271,.124,.134)
    b.add('box','trim',steel,.991,.072,s*.321,.072,.041,.08)
    for(let j=0;j<4;j++)b.add('box','matte',black,s*.619,.431,(j-1.5)*.119,.059,.056,.073)
 }
 d(-1.058,.14,.219,brass)
 for(let j=0;j<11;j++){
   const a=j*TAU/11
   b.add('box','trim',0xffcd82,-1.058,Math.cos(a)*.137,Math.sin(a)*.137,.211,.052,.041,a)
 }
 if(i===1)for(const s of [-1,1])d(s*.479,.497,.041,hue,'paint')
 if(i===2)d(.586,.488,.087,0x259d98,'paint')
 const obj=draw(b,mats)
 obj.add(sticker(i))
 obj.rotation.set(-.031,.214,.064)
 return obj
}
function tyre(i,mats){
 const b=new Parts(),tint=colors[1][i],spokes=[5,8,3][i]
 const cyl=(r,y,h,c,m='trim')=>b.add('cylinder',m,c,0,y,0,2*r,h,2*r)
 cyl(.594,0,.527,0x0b0e16,'matte')
 cyl(.572,0,.567,0x1c1e23,'matte')
 cyl(.519,.053,.489,0x12131c,'matte')
 for(let j=0;j<34;j++){
    const a=TAU*j/34
    const x=.591*Math.sin(a),z=.591*Math.cos(a)
    b.add('box','matte',0x151b25,x,0,z,.079,.512,.023,0,a,i===2?.226:-.213)
    if(j%2===0)b.add('box','paint',i?0xb6becb:0x525862,x*.909,.289,z*.909,.044,.014,.023,0,a)
 }
 b.add('ring','paint',tint,0,.298,0,.961,.961,.961,PI2)
 b.add('ring','trim',steel,0,.309,0,.838,.838,.838,PI2)
 cyl(.417,.298,.018,0x090f18,'matte')
 cyl(.361,.31,.019,0x303748)
 for(let j=0;j<spokes;j++){
    const a=TAU*j/spokes
    b.add('box','paint',tint,Math.sin(a)*.248,.354,Math.cos(a)*.248,i===2?.171:.095,.078,.362,0,a+.18)
    b.add('box','trim',i===0?steel:0xc2e1f5,Math.sin(a)*.251,.396,Math.cos(a)*.251,.015,.009,.297,0,a+.21)
 }
 cyl(.156,.374,.118,tint,'paint')
 cyl(.116,.43,.03,0x272b39,'matte')
 b.add('hex','trim',steel,0,.476,0,.147,.063,.147)
 cyl(.029,.507,.009,black,'matte')
 const a=draw(b,mats),unit=new T.Group(),mate=a.clone()
 a.position.set(.441,.073,.091);a.rotation.set(.363,.461,-.289)
 mate.position.set(-.48,-.131,-.104);mate.rotation.set(-.136,.242,.795)
 unit.add(a,mate)
 return unit
}
function gear(size,count,paint,mats){
 const b=new Parts()
 const cyl=(r,y,h,c,m='trim')=>b.add('cylinder',m,c,0,y,0,2*r,h,2*r)
 cyl(.911,0,.324,paint,'paint');cyl(.71,.138,.116,0x121927,'matte')
 cyl(.677,.191,.032,0x394253);cyl(.23,.225,.203,brass)
 cyl(.135,.34,.117,steel);cyl(.098,.408,.029,black,'matte')
 for(let j=0;j<count;j++){
    const a=j*TAU/count
    b.add('box','paint',paint,Math.sin(a)*.93,0,Math.cos(a)*.93,2.747/count,.286,.206,0,a)
 }
 for(let j=0;j<6;j++){
    const a=j*TAU/6
    b.add('box','paint',paint,Math.sin(a)*.482,.211,Math.cos(a)*.482,.111,.13,.556,0,a+.144)
    b.add('hex','trim',steel,Math.sin(a)*.662,.276,Math.cos(a)*.662,.092,.031,.092)
 }
 const unit=draw(b,mats);unit.scale.setScalar(size)
 return unit
}
function gearing(i,mats){
 const unit=new T.Group()
 const r=[.652,.701,.567][i],c=[19,22,16][i]
 const first=gear(r,c,colors[2][i],mats),second=gear(1.054-r,31-c,0xd8deea,mats)
 first.position.set(-.332,0,0);second.position.set(.644,-.025,-.247)
 const small=gear(.294,9,[0xe64628,0xffbf26,0x674fce][i],mats)
 small.position.set(.546,.001,.353)
 unit.add(first,second,small)
 unit.rotation.x=.23
 return unit
}
export function samplePart(id,mats){
 const pivot=new T.Group(),index=id%3
 const model=[motor,tyre,gearing][Math.floor(id/3)](index,mats)
 pivot.add(model)
 pivot.userData.model=model
 return pivot
}
