import * as T from 'three'
import {Parts,meshes,slab,PI2} from './mesh.js'
import {WEAPONS} from './arsenal.js'
import {ease,lerp,TAU} from './data.js'
import {jawClock} from './weapon-race.js'

const ink=0x0a101d,iron=0x202938,blueSteel=0x55667b,steel=0xcad6e0,gold=0xf8b228,red=0xcf0b16
const geometry=new Map()
function axle(b,x,y,z,d,l,body,tone){
 const ring=(r,offset,len,c,m='trim')=>b.add('cylinder',m,c,x+offset,y,z,r,len,r,0,0,PI2)
 ring(d,0,l,iron)
 ring(d*.897,l*.501,l*.24,body,'paint')
 ring(d*.742,l*.628,l*.044,tone,'bright')
 ring(d*.619,l*.662,l*.114,blueSteel)
 b.add('hex','trim',steel,x+l*.748,y,z,d*.42,l*.12,d*.42,0,0,PI2)
 b.add('hex','matte',ink,x+l*.817,y,z,d*.213,l*.033,d*.212,0,0,PI2)
 for(let i=0;i<6;i++){
    const a=TAU*i/6
    b.add('hex','trim',gold,x+l*.641,y+.408*d*Math.cos(a),z+.408*d*Math.sin(a),d*.067,l*.048,d*.066,0,0,PI2)
 }
}
function rail(b,c,top,y,z,w,h,d){
 b.add('box','trim',iron,0,y,z,w,h,d)
 b.add('box','paint',c,0,y+h*.39,z,w*1.03,h*.24,d*1.03)
 for(const side of [-1,1]){
    b.add('cylinder','trim',steel,w*.42*side,y+h*.27,z,w*.129,d*1.22,w*.129,PI2)
    b.add('box','bright',top,w*.201*side,y+h*.518,z,w*.12,.026,d*.857)
 }
}
function chamber(b,tone,c=iron){
 for(const [d,z,l,col,material] of [[.591,-.647,.267,ink],[.721,-.396,.397,c,'paint'],[.759,-.164,.102,steel],
   [.682,.152,.554,iron],[.716,.392,.084,tone,'bright'],[.724,.512,.116,blueSteel],[.618,.64,.218,ink],
   [.611,.771,.092,steel],[.54,.833,.077,ink],[.459,.873,.034,tone,'bright'],[.261,.897,.018,0xfffaf4,'bright']]){
    b.add('cylinder',material||'trim',col,0,0,z,d,l,d,PI2)
 }
 for(let j=0;j<12;j++){
   const a=TAU*j/12
   b.add('box','trim',j%2?blueSteel:steel,.345*Math.cos(a),.345*Math.sin(a),.131,.074,.046,.427,0,0,a)
   b.add('box','trim',j%2?iron:steel,.286*Math.cos(a),.286*Math.sin(a),.71,.088,.12,.299,0,0,a)
 }
}
function damper(b,c,hot){
 b.add('cylinder','trim',steel,0,0,0,.256,1.796,.256)
 for(const y of [-.699,.699]){
   b.add('cylinder','trim',iron,0,y,0,.586,.315,.586)
   b.add('cylinder','paint',c,0,y,0,.64,.186,.64)
   b.add('cylinder','bright',hot,0,y+.073,0,.652,.052,.652)
   b.add('hex','trim',gold,0,y*1.269,0,.359,.139,.359)
 }
 const helix=t=>[.244*Math.cos(t*TAU*5),t*1.186-.593,.244*Math.sin(t*TAU*5)]
 for(let i=0;i<70;i++)b.connect('post','trim',gold,helix(i/70),helix((i+1.15)/70),.104)
}
function vanes(b,c,hot){
 const fin=slab([[-.99,-.24],[.25,-.256],[1.18,.886],[.68,.926],[-.962,.069]],.105,.036)
 b.add(fin,'paint',c,0,0,0,1,1,1,0,-PI2)
 b.add(fin,'trim',steel,-.161,-.041,.02,1.074,.904,.404,0,-PI2)
 b.add(fin,'bright',hot,-.122,.019,-.049,1.021,.95,.77,0,-PI2)
 b.add(fin,'trim',ink,.024,-.012,.11,.67,.824,.21,0,-PI2)
 for(let j=0;j<3;j++)b.add('box','bright',hot,.056,.147+.113*j,.119+j*.236,.034,.084,.249,-.778)
}
function shield(b,c,hot){
 const bevel=slab([[-1.54,-.117],[-.81,-.421],[.87,-.31],[1.54,.166],[1.17,.51],[-.57,.597]],.275,.051)
 b.add(bevel,'trim',steel,0,0,0,1,1,1,0,-PI2)
 b.add(bevel,'matte',ink,.031,.018,0,.931,.901,.36,0,-PI2)
 b.add(bevel,'paint',c,.066,.042,-.07,.811,.749,.251,0,-PI2)
 b.add('box','trim',gold,.115,.073,-.46,.035,.059,1.57,.14)
 for(let j=0;j<5;j++){
   b.add('box','matte',iron,.101,.143,.157+.161*j,.071,.638,.135,.49)
   b.add('box','bright',hot,.141,.139,.154+.161*j,.036,.421,.049,.49)
 }
}
function wheel(b,c,hot,cutter=false){
 const disc=(r,x,w,col,m='trim')=>b.add('cylinder',m,col,x,0,0,r,w,r,0,0,PI2)
 disc(1.4,0,.125,iron);disc(1.191,.073,.064,c,'paint')
 disc(1.07,.114,.058,hot,'bright');disc(.974,.148,.06,ink)
 const spear=slab([[.02,-.091],[.44,-.092],[.72,.301],[.274,.101],[0,.121]],.092,.016)
 const n=cutter?9:6
 for(let i=0;i<n;i++){
    const a=TAU*i/n,cs=Math.cos(a),sn=Math.sin(a)
    b.add('box','trim',steel,.187,.292*cs,.292*sn,.075,.525,.103,a+.29)
    b.add('box','bright',hot,.238,.34*cs,.34*sn,.043,.362,.046,a+.249)
    if(cutter){
       b.world.makeRotationX(a)
       b.add(spear,'trim',i%3?steel:0xe58da9,.068,0,.568,.918,1,1,0,-PI2)
       b.world.identity()
    }
    else b.add('box','paint',c,.017,.641*cs,.641*sn,.219,.191,.481,a+.431)
 }
 axle(b,.227,0,0,.474,.181,c,hot)
}
function fork(b,upper){
 // Open truss, serrated side arms and alternating tungsten carbide fangs.
 // Leave a gap along the spine so the captive chassis remains visible.
 const deep=upper?red:blueSteel,ht=upper?.69:.386
 const sideProfile=slab([[-.481,.07],[-.121,-.294],[3.67,-.243],[4.31,.19],[3.43,.592],[1.59,.486]],.36,.051)
 for(const s of [-1,1]){
   const x=s*1.453
   b.add(sideProfile,'trim',iron,x-.18,.053,0,1,ht/.69,1,0,PI2)
   b.add(sideProfile,'paint',deep,x+s*.209,.117,0,.916,ht/.728,.278,0,PI2)
   b.add('box','bright',0xff9309,x+s*.323,.181,-1.83,.062,.082,2.86,.03)
   for(let k=0;k<6;k++){
      b.add('hex','trim',steel,x,.566*ht/.69,-.26-k*.526,.157,.164,.157)
      b.add('box','trim',ink,x,.333,-.414-k*.519,.441,.244,.086,-.27)
      b.add('box','bright',0xff7336,x,.461,-.414-k*.519,.258,.048,.039)
   }
   b.add('cylinder','trim',steel,x*.781,.383,-1.863,.213,2.914,.213,PI2)
   b.add('cylinder','paint',deep,x*.781,.37,-1.142,.351,1.77,.351,PI2)
   for(const z of [-.261,-.373,-1.836])b.add('cylinder','trim',gold,x*.781,.368,z,.381,.079,.381,PI2)
   b.world.makeScale(s,1,1)
   axle(b,1.453,.162,-.031,1.224,.68,deep,0xff7d16)
   b.world.identity()
   for(let j=0;j<4;j++){
     const z=-1.063-j*.862+(upper?0:.302)
     b.add('cone','trim',steel,x*.977,-.514,z,.691,upper?.89:.693,.716,Math.PI+.169,0,s*.147)
     b.add('hex','trim',gold,x*.977,-.176,z,.688,.194,.685)
   }
 }
 b.add('cylinder','trim',steel,0,0,0,.472,3.12,.472,0,0,PI2)
 rail(b,deep,0xff6314,.163,-3.784,2.84,.418,.747)
 b.add('box','trim',ink,0,.113,-4.153,2.762,.213,.134)
 for(let j=0;j<7;j++){
   b.add('box','paint',gold,(j-3)*.396,.116,-4.228,.211,.194,.037,0,0,-.352)
 }
 for(let j=0;j<(upper?5:4);j++){
    const x=(j-(upper?2:1.5))*.563
    b.add('cone','trim',steel,x,-.33,-3.919,.583,upper?1.09:.817,.662,Math.PI+.19,0,.146*x)
 }
}

function stocks(model){
 if(geometry.has(model))return geometry.get(model)
 const b=new Parts(),spec=WEAPONS[model]
 let pieces={}
 if(model===5){
    fork(b,true);pieces.top=b.build()
    fork(b,false);pieces.base=b.build()
    for(const s of [-1,1]){
      b.add('cylinder','trim',steel,s*1.25,0,0,.23,1,.23)
      b.add('cylinder','trim',gold,s*1.25,.18,0,.33,.51,.33)
    }
    pieces.ram=b.build()
 }else{
    const hue=[0x194bcf,red,0x292934,0x1033a4,0xa2072a,red,red,0x151926][model]
    const color=spec.tone
    axle(b,0,0,0,.739,.504,hue,color)
    b.add('box','trim',iron,-.381,0,0,.773,.295,.498)
    b.add('box','trim',steel,-.435,.156,0,.629,.077,.31)
    pieces.pivot=b.build()
    if(model===0)damper(b,hue,color)
    if(model===1)vanes(b,hue,color)
    if(model===2)shield(b,hue,0xff6a06)
    if(model===3||model===4)wheel(b,hue,color,model===4)
    if(model===6||model===7)chamber(b,model===6?0xff192b:0xffc31c,hue)
    pieces.tool=b.build()
 }
 geometry.set(model,pieces)
 return pieces
}
function add(r,part,mats){
 const q=meshes(part,mats);r.add(q)
 return q
}
function make(model,mats){
 const rig=new T.Group(),geo=stocks(model),d=rig.userData
 d.model=model;rig.name=WEAPONS[model].part
 if(model===5){
    for(const name of ['top','base','ram'])d[name]=add(rig,geo[name],mats)
 }else{
    d.sides=[]
    for(const side of [-1,1]){
       const mount=new T.Group();rig.add(mount)
       const pivot=add(mount,geo.pivot,mats),tool=add(mount,geo.tool,mats)
       d.sides.push({mount,pivot,tool,side})
    }
 }
 return rig
}
// This is the same mechanism in the closed kit, workbench, time-stop and
// race. Only the animation clock and the amount of extension are changed.
export function poseRig(rig,v=0,t=0,a=null,display=false){
 if(!rig)return
 const d=rig.userData,m=d.model
 if(m===5){
    const j=a?.jaw||jawClock(t)
    const k=v*j.out,gape=j.gape*v
    const scale=lerp(.421,display?.761:1,k)
    const wide=.41+.39*v+.21*k
    rig.scale.set(wide,scale,scale*(.281+.451*v+.46*k))
    rig.position.set((a?.offset||0)*.27,.458+.065*k,-1.585-.212*k)
    rig.rotation.y=-Math.atan2(a?.offset||0,4.76)
    d.base.scale.y=-.601
    d.base.position.y=-.17-.14*k
    d.top.position.y=.526+.42*k+.83*gape
    d.top.rotation.x=.016+.451*gape
    d.ram.position.y=(d.top.position.y+d.base.position.y)*.5
    d.ram.scale.y=d.top.position.y-d.base.position.y
    return
 }
 const spin=a?.bank||0
 for(const {mount,pivot,tool,side} of d.sides){
    const config=[
      [.98,.551,.169,.398,.789],[1.023,.611,1.043,.447,.799],[.997,.517,.037,.529,1.077],
      [1.119,.521,.159,.452,.917],[1.097,.544,.121,.386,.982],[0,0,0,1,1],
      [.631,.502,1.577,.485,.959],[.789,.443,1.476,.551,1.039]
    ][m]
    const [x,y,z,fixed,open]=config
    const unit=lerp(fixed,open,v)
    const rear=m===6||m===7,swing=m===6?Math.abs(spin):0
    mount.scale.set(side*unit,unit,unit)
    mount.position.set(side*(x+v*(rear?.411:.392))*(d.sample?.706:1),y+v*(rear?.146:.231),z)
    pivot.rotation.x=t*.46*v
    tool.rotation.set(0,0,0)
    tool.position.set(rear?.289:.397,.016,0)
    tool.scale.setScalar(1)
    if(m===0){
       tool.rotation.z=-.21*v
       tool.scale.y=1-.52*Math.abs(spin)
       tool.position.y=-.052+.051*Math.sin(t*12.6)*v
    }else if(m===1){
       tool.rotation.z=-.25-.481*v+spin*.46*side;tool.rotation.y=.07+spin*.42
       tool.position.set(.411,.13,.32)
    }else if(m===2){
       tool.rotation.z=-.16-v*.317
       tool.position.x=.351+.31*spin
       tool.rotation.y=-.131*v
    }else if(m===3||m===4){
       tool.rotation.x=-t*13.7*v
       tool.position.y=.021
       tool.position.x=.419
       if(m===4){
          tool.rotation.set(t*17.9*v,0,PI2*ease(v),'ZXY')
          tool.position.x+=.816*v
       }
    }else if(m===6){
       tool.rotation.y=side*.131+.933*swing
       tool.position.z=.321+.171*swing
    }else if(m===7){
       tool.rotation.x=-v*.111;tool.position.z=.446
    }
 }
}
export function fitWeapon(car,model,mats,active){
 const data=car.userData
 if(active&&!data.weapon){
    data.weapon=make(model,mats)
    car.add(data.weapon)
 }
 if(data.weapon){
    data.weapon.visible=!!active
    poseRig(data.weapon)
 }
}
export function driveWeapon(car,g){
 const rig=car.userData.weapon
 if(!rig||!g.weapon)return
 rig.visible=!g.p.rebuild
 if(g.overdrive)poseRig(rig,g.special.out,g.time-g.special.at,g.special)
 else poseRig(rig)
}
// Re-centre the deployed tool, for the small tray and the rotatable detail.
export function specimen(model,mats){
 const root=new T.Group(),holder=new T.Group(),rig=make(model,mats)
 root.add(holder);holder.add(rig)
 rig.userData.sample=true
 poseRig(rig,1,.457,{bank:.44})
 const box=new T.Box3().setFromObject(rig)
 const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
 holder.position.copy(center).multiplyScalar(-1)
 root.userData={rig,radius:.5*size.length(),center}
 return root
}
