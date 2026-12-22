import * as T from 'three'
import {coachwork,wingPrint} from './coachwork.js'
import {rareColors} from './career.js'
import {spear} from './maneuvers.js'
import {CARS,BADGES,TAU,carNumber} from './data.js'
import {radius,track,axles,PANEL_X,WING_H,WING_Z,SHELL_H} from './mounts.js'
import {Parts,span,slab,meshes,texture,PI2} from './mesh.js'

const graphite=0x161d2b, carbon=0x0b1119,alloy=0xb6cbdc, black=0x060913
const bolts=0xe7f2fd
const width=[1.03,.99,.955,1.015,1.02,1.085,.991,1.012]
export const tyreRadius=i=>radius[i]
const smoothMat=(o={})=>new T.MeshStandardMaterial({vertexColors:true,side:T.FrontSide,...o})
export function finishes(studio){
 return {
    paint:studio?new T.MeshPhysicalMaterial({vertexColors:true,metalness:.22,roughness:.23,clearcoat:.94,clearcoatRoughness:.14,envMapIntensity:1.27}):smoothMat({metalness:.18,roughness:.31,envMapIntensity:1.08}),
    glass:smoothMat({metalness:.54,roughness:.097,envMapIntensity:1.5}),
    matte:smoothMat({metalness:.19,roughness:.6}),
    bright:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    trim:smoothMat({roughness:.28,metalness:.73,envMapIntensity:1.51}),
    stripe:smoothMat({roughness:.29,metalness:.19,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
    lite:new T.MeshStandardMaterial({roughness:.36,metalness:.15,vertexColors:true,envMapIntensity:1.05,side:T.DoubleSide})
 }
}
// Each loft row gives longitudinal station, centre, half width, sill, crown.
function coach(rows,roof=.73){
 return span(rows,([z,c,w,lo,hi])=>{
   const h=hi-lo
   return [[c+w*.85,lo,z],[c+w,lo+h*.19,z],[c+w,hi-h*.29,z],[c+w*.92,hi-h*.115,z],[c+w*roof,hi-h*.034,z],
     [c+w*roof*.77,hi,z],[c,hi+h*.009,z],[c-w*roof*.77,hi,z],[c-w*roof,hi-h*.034,z],[c-w*.92,hi-h*.115,z],
     [c-w,hi-h*.29,z],[c-w,lo+h*.19,z],[c-w*.85,lo,z]]
 })
}
function fairing(b,points,y,thick,col,bevel=.018,material='paint'){
 const g=slab(points.map(([x,z])=>[x,-z]),thick,bevel)
 b.add(g,material,col,0,y,0,1,1,1,-PI2)
}
function wheel(i,low=false,c=CARS[i].colors){
  const b=new Parts()
  const r=radius[i],w=i===5?.443:.39
  if(low)b.materialOverride='lite'
  function disc(st,mat,col,x,rad,dep){b.add(st,mat,col,x,0,0,rad*2,dep,rad*2,0,0,PI2)}
  disc(low?'post':'cylinder','matte',0x10131c,0,r,w*.93)
  disc(low?'post':'cylinder','matte',0x191b23,0,r*.94,w)
  if(!low){
    for(const x of [-w*.32,0,w*.32])disc('cylinder','matte',0x23252b,x,r*1.004,.018)
    for(let j=0;j<28;j++){
      const a=j*TAU/28
      b.add('box','matte',0x15191e,0,Math.cos(a)*r,Math.sin(a)*r,w*.87,.006,.016,a,0,0)
    }
  }
  const end=w*.5
  disc(low?'post':'cylinder','trim',alloy,end,.72*r,.027)
  disc(low?'post':'cylinder','matte',low?c[3]:black,end+.014,.63*r,.029)
  if(!low){
    disc('cylinder','trim',0x485064,end+.032,.46*r,.012)
    disc('cylinder','matte',black,end+.04,.4*r,.01)
    b.add('rim','paint',c[3],end+.039,0,0,1.35*r,1.35*r,1.35*r,0,PI2)
    b.add('wire','trim',bolts,end+.052,0,0,1.29*r,1.29*r,1.29*r,0,PI2)
    const n=[5,6,3,6,6,5,6,5][i]
    for(let j=0;j<n;j++){
      const a=j*TAU/n
      b.add('box','paint',c[3],end+.048,Math.cos(a)*r*.36,Math.sin(a)*r*.36,.055,r*.56,r*(i===2?.27:.15),a+.18)
      b.add('box','trim',alloy,end+.079,Math.cos(a)*r*.41,Math.sin(a)*r*.41,.008,r*.4,r*.03,a+.18)
    }
    disc('cylinder','paint',c[3],end+.063,.24*r,.07)
    disc('hex','trim',bolts,end+.101,.15*r,.029)
    disc('hex','matte',graphite,end+.12,.082*r,.01)
  }
  return b.build()
}
function roller(b,side,z,x,h,col,low){
 const pos=side*x
 const bearing=(type,mat,color,y,r,d)=>b.add(type,mat,color,pos,y,z,r,d,r)
 bearing(low?'post':'cylinder','matte',graphite,h,.338,.11)
 bearing(low?'post':'cylinder','paint',col,h+.029,.32,.1)
 if(low)return
 bearing('cylinder','trim',alloy,h+.096,.266,.031)
 bearing('cylinder','matte',carbon,h+.12,.199,.018)
 bearing('cylinder','paint',col,h+.14,.144,.027)
 bearing('hex','trim',bolts,h+.17,.079,.05)
 bearing('hex','matte',graphite,h+.2,.04,.013)
 b.add('ring','matte',carbon,pos,h+.055,z,.314,.314,.314,PI2)
 for(let k=0;k<6;k++){
    const a=TAU*k/6
    b.add('box','trim',0x8da1b8,pos+Math.cos(a)*.092,h+.141,z+Math.sin(a)*.092,.063,.011,.033,0,-a)
 }
}
function chassis(b,i,c,low,guards){
  const wide=width[i]
  b.add('box','matte',graphite,0,.194,.04,1.53,.204,3.49)
  if(!low){
    // Separate open battery cradle, bus bars, gearbox covers and screw posts.
    for(const side of [-1,1]){
      const x=side*.253
      b.add('box','matte',carbon,x,.306,-.237,.405,.024,1.426)
      for(const j of [-1,1]){
        b.add('box','trim',0x956331,x,.345,-.237+j*.66,.197,.083,.051)
        b.add('box','trim',0xdfb258,x,.385,-.237+j*.659,.103,.026,.052)
        b.add('box','matte',0x364157,side*.682,.35,1.142*j,.136,.189,.51)
        for(let k=0;k<4;k++)b.add('box','matte',carbon,side*.685,.447,1.142*j+(k-1.5)*.117,.139,.027,.042)
      }
      b.add('box','matte',0x495666,side*.515,.355,-.249,.064,.161,1.443)
      b.add('box','trim',0x8a95a2,side*.712,.354,-.196,.038,.113,1.297)
      for(let j=0;j<6;j++)b.add('box','matte',0x323d50,x,.332,-.723+j*.198,.402,.051,.031)
      for(const z of [-1.561,-.667,.304,1.542]){
        b.add('post','matte',0x2f3b4d,side*.625,.371,z,.201,.163,.201)
        b.add('hex','trim',bolts,side*.625,.456,z,.116,.028,.116)
      }
    }
    b.add('box','matte',graphite,0,.361,.726,1.144,.13,.491)
    b.add('box','matte',0x495563,0,.391,-.251,.055,.169,1.429)
    for(const z of [-1.173,1.213]){
      b.add('box','matte',0x354352,0,.351,z,1.261,.116,.433)
      for(let k=-3;k<=3;k++)b.add('box','matte',carbon,k*.136,.409,z,.081,.027,.336)
    }
    for(const x of [-.354,.354])b.add('box','paint',c[3],x,.415,-1.553,.313,.078,.097)
  }
  b.add('box','trim',0x334356,0,.152,.12,1.62,.13,3.2)
  b.add('box','paint',i===4?c[1]:graphite,0,.232,0,2.29,.14,1.36)
  for(const side of [-1,1]){
    for(const front of [-1,1]){
      const z=front*(front<0?2.03:1.98)
      const x=wide*1.245
      b.add('box','matte',carbon,0,.227,z,2.21,.086,.176)
      b.add('box','trim',0x677782,0,.245,z,.91,.061,.212)
      b.connect('box','matte',0x202436,[side*.38,.232,1.46*front],[side*x,.24,z],.19,.109)
      b.connect('box','matte',0x1a202c,[side*.78,.232,1.52*front],[side*x,.245,z],.093,.135)
      b.connect('box','matte',graphite,[side*.93,.227,z],[side*x,.24,z-.046*front],.22,.117)
      if(!low){
        for(let j=0;j<4;j++){
          b.add('hex','trim',bolts,(.16+.24*j)*side,.284,z,.072,.042,.072)
          b.add('cylinder','matte',black,(.16+.24*j)*side,.315,z,.034,.022,.034)
        }
        for(let j=0;j<3;j++)b.add('box','paint',c[3],side*(.53+.15*j),.237,z+front*.095,.078,.079,.013,0,0,-.37)
      }
      roller(guards,side,z,x,.324,i===7?alloy:'#1435bb',low)
    }
    b.add('box','matte',carbon,side*1.106,.247,.065,.298,.15,1.17)
    b.add('box','paint',i===4?c[0]:c[1],side*1.14,.364,.04,.156,.094,1.12)
    if(!low){
      for(let j=0;j<5;j++)
        b.add('box','matte',graphite,side*1.213,.35,-.41+j*.21,.047,.168,.075,-.3)
      b.add('box','trim',alloy,side*.89,.335,.03,.068,.081,1.57)
      for(const z of [-1.92,1.83]){
        b.add('box','matte',carbon,side*.65,.243,z,.16,.21,.39)
        b.add('box','paint',c[1],side*.65,.31,z,.104,.095,.41)
      }
    }
  }
  for(let j=-3;j<=3;j++)
    b.add('box','matte',graphite,j*.184,.223,1.8,.04,.226,.54,.27)
}
function modelParts(i,low,shellOnly=false,c=CARS[i].colors,elite=false){
 const b=new Parts()
 if(low)b.materialOverride='lite'
 const unit=()=>low?b:new Parts()
 const under=unit(),guards=unit(),cabin=unit(),spoiler=unit()
 if(!shellOnly)chassis(under,i,c,low,guards)
 coachwork(b,cabin,spoiler,i,c,low,shellOnly)
 if(low&&!shellOnly){
   const r=radius[i]
   for(const side of [-1,1])for(const z of axles[i]){
      b.add('post','lite',0x101521,side*track[i],r,z,r*2,.431,r*2,0,0,PI2)
      b.add('post','lite',c[3],side*(track[i]+.225),r,z,r*1.3,.038,r*1.3,0,0,PI2)
      b.add('post','lite',carbon,side*(track[i]+.246),r,z,r*1.07,.041,r*1.07,0,0,PI2)
      const count=[5,6,3,6,6,5,6,5][i]
      for(let j=0;j<count;j++){
        const a=j*TAU/count
        b.add('box','lite',c[3],side*(track[i]+.27),r*(1+.315*Math.cos(a)),z+.315*r*Math.sin(a),.027,r*.546,r*(count>4?.131:.21),a+.138)
      }
      b.add('hex','lite',alloy,side*(track[i]+.279),r,z,r*.283,.032,r*.283,0,0,PI2)
   }
 }
 if(elite&&!shellOnly){
     for(const side of [-1,1]){
       b.add('box','lite',0x1c142c,side*1.062,1.18,1.41,.082,.617,.786,-.29,0,-.22*side)
       b.add('box','lite',0xff3ac3,side*1.144,1.49,1.555,.094,.079,.821,-.29,0,-.22*side)
       b.add('box','lite',0x941cb5,side*.91,.698,.55,.132,.251,1.46,.063,-.11*side)
       b.add('box','lite',0xfff0d5,side*.68,.601,1.737,.76,.12,.23,-.1,0,-.29*side)
       b.add('box','lite',0xff3569,side*.68,.582,1.762,.69,.083,.243,-.1,0,-.29*side)
       b.add('post','lite',0x232333,side*.53,.449,1.891,.331,.287,.331,PI2)
       b.add('post','lite',0xff63f0,side*.53,.449,1.926,.243,.291,.243,PI2)
     }
   }
   if(low)return {body:b.build()}
 const drive=new Parts(),motor=new Parts()
 transmission(drive,motor,i)
 return {body:b.build(),drive:drive.build(),motor:motor.build(),chassis:under.build(),guards:guards.build(),canopy:cabin.build(),wing:spoiler.build(),tyre:wheel(i,false,c)}
}
const caches=new Map()
const falconPaint=[0x201336,0xa31cfd,0xffd5ea,0xff379b,0xd651ff]
export function falconGeometry(){
   if(!caches.has(300))caches.set(300,modelParts(4,true,false,falconPaint,true).body.lite)
   return caches.get(300)
}
// Cars sharing the player's chassis run in a separate factory-team
// livery. Their mass, wheelbase, AI seed and replay identity never change.
const club=[
 [0x168382,0x102b4c,0xf8d552],[0x164481,0xf7c321,0xe4f2ff],
 [0xd9d8da,0x382759,0xf95738],[0xa32938,0x181829,0xf6dc8b],
 [0x4b3188,0xe4e8ef,0xffae32],[0xd4dce6,0x243753,0xf4521d],
 [0x21497e,0x071733,0xb5dfed],[0xe0e5ec,0x334364,0xe54a29]
]
const factory=i=>[...club[i],0xb5bfcb,0xff8832]
export function carGeometry(i,lod=false,paint=0){
 const key=i+(lod?100:0)+paint*400
 if(!caches.has(key))caches.set(key,modelParts(i,lod,false,paint===2?factory(i):paint?rareColors(i):CARS[i].colors))
 return caches.get(key)
}
export function shellGeometry(i,elite=false,club=false){
 const key=elite?301:(club?320:200)+i
 if(!caches.has(key)){
   const mesh=modelParts(i,true,true,elite?falconPaint:club?factory(i):CARS[i].colors).body
   // Each detached section spins about its own mounting point.
   mesh.lite.translate(0,-SHELL_H,0)
   mesh.port.translate(PANEL_X,-SHELL_H,0)
   mesh.starboard.translate(-PANEL_X,-SHELL_H,0)
   mesh.wing.translate(0,-WING_H,-WING_Z)
   caches.set(key,{hull:mesh.lite,port:mesh.port,starboard:mesh.starboard,wing:mesh.wing})
 }
 return caches.get(key)
}
const labels=new Map()
function badge(i){
 if(labels.has(i))return labels.get(i)
 const map=texture(512,128,(c,w,h)=>{
   c.textAlign='center';c.textBaseline='middle'
   c.fillStyle=i===0?'#0e34a7':i===1?'#cc1224':i===7?'#ffde82':'#ffffff'
   c.save();c.translate(w/2,h/2+2);c.transform(1,0,-.18,1,0,0)
   const name=['MAGNUM','SONIC','ZMC','SPIN COBRA','BEAK SPIDER','GIGANT','DIOSPADA','BERGKAISER'][i]
   if(i===6){
      c.font='italic 1000 108px Verdana,Arial,sans-serif'
      c.lineWidth=13;c.lineJoin='round';c.strokeStyle='#220c17'
      c.strokeText(name,19,2,412);c.fillText(name,19,2,412)
      c.beginPath();c.moveTo(-232,-48);c.lineTo(-183,-48);c.lineTo(-213,-10)
      c.lineTo(-184,-10);c.lineTo(-236,43);c.lineTo(-224,5);c.lineTo(-242,5);c.closePath()
      c.lineWidth=7;c.stroke();c.fill()
   }else{
      c.font=i===7?'italic 1000 114px Georgia,serif':'1000 96px Arial,sans-serif'
      c.fillText(name,0,0,474)
   }
   c.restore()
 })
 const mat=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.15,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 labels.set(i,mat);return mat
}
export function racingCar(i,materials,decals=true,paint=0){
 const car=new T.Group(),wheels=[]
 const parts=carGeometry(i,false,paint)
 const pieces={}
 for(const name of ['chassis','drive','motor','body','canopy','wing','guards']){
    const piece=meshes(parts[name],materials)
    piece.name=name;pieces[name]=piece;car.add(piece)
 }
 car.userData.parts=pieces
 if(i===6)mountSwords(car,pieces.body,materials)
 const r=radius[i]
 for(const side of [-1,1])for(const z of axles[i]){
   const node=meshes(parts.tyre,materials)
   node.position.set(side*track[i],r,z)
   node.scale.x=side
   node.name='wheel'+wheels.length;pieces[node.name]=node;car.add(node);wheels.push(node)
 }
 if(decals){
    const [py,pz,pw,ph,slopeTag]=wingPrint[i]
    const tag=new T.Mesh(new T.PlaneGeometry(pw,ph),badge(i))
    tag.rotation.x=-PI2-slopeTag;tag.position.set(0,py+.024,pz)
    tag.rotateZ(Math.PI)
    pieces.wing.add(tag)
    livery(i,pieces,paint)
 }
 car.userData.wheels=wheels
 return car
}

function transmission(b,m,i){
 const axle=axles[i],r=radius[i]
 const gear=(x,z,rad,teeth,col)=>{
   b.add('cylinder','paint',col,x,r,z,2*rad,.073,rad*2,0,0,PI2)
   b.add('cylinder','matte',graphite,x+.043,r,z,rad*1.38,.021,rad*1.38,0,0,PI2)
   b.add('hex','trim',bolts,x+.06,r,z,rad*.61,.032,rad*.61,0,0,PI2)
   for(let k=0;k<teeth;k++){
     const a=k*TAU/teeth
     b.add('box','paint',col,x,r+Math.cos(a)*rad,z+Math.sin(a)*rad,.075,.037,.039,a)
   }
 }
 for(const z of axle){
   b.add('cylinder','trim',alloy,0,r,z,.082,2.077,.082,0,0,PI2)
   for(const side of [-1,1]){
     b.add('cylinder','trim',0xe7bb67,.731*side,r,z,.184,.122,.184,0,0,PI2)
     b.add('post','matte',carbon,.657*side,r,z,.164,.078,.164,0,0,PI2)
   }
   gear(.52,z,.159,14,0xe7a626)
 }
 b.add('cylinder','trim',bolts,.615,.417,.035,.061,2.17,.061,PI2)
 gear(.512,axle[1]-.275,.11,9,0xe84b24)
 const z=.71
 m.add('cylinder','trim',0xbac9ca,0,.451,z,.395,.86,.395,0,0,PI2)
 for(const side of [-1,1]){
    m.add('post','paint',0x1664b1,.398*side,.451,z,.407,.173,.407,0,0,PI2)
    m.add('hex','trim',0xe6ac31,.48*side,.451,z,.18,.073,.18,0,0,PI2)
    m.add('box','trim',0xc7863c,.291*side,.38,.375,.111,.084,.333)
 }
 for(let j=-2;j<=2;j++)m.add('box','matte',black,j*.112,.643,z,.049,.024,.117)
 for(const side of [-1,1]){
   m.add('cylinder','paint',side>0?0xfaac20:0x214a88,side*.249,.42,-.243,.305,1.315,.305,PI2)
   m.add('cylinder','trim',bolts,side*.249,.42,-.886,.31,.097,.31,PI2)
   m.add('cylinder','trim',0xc18738,side*.249,.42,.297,.305,.151,.305,PI2)
 }
}

function mountSwords(car,shell,mats){
 const geo=new Parts()
 // A bevelled, two-tone spear with an illuminated central fuller.
 geo.add(coach([[-2.24,0,.003,-.006,.006],[-1.36,0,.106,-.048,.056],[-.31,0,.145,-.079,.083],[0,0,.084,-.081,.078]],.17),'trim',0xc9d5ec)
 fairing(geo,[[0,-2.23],[.024,-.27],[.187,-.49],[.139,-1.17]],0,.006,0xf0f9ff,0,'bright')
 fairing(geo,[[0,-2.22],[-.024,-.24],[-.179,-.49],[-.137,-1.17]],.003,.008,0x72829d,0,'paint')
 geo.add('box','bright',0xff193c,0,.068,-.831,.047,.033,1.164,-.03)
 geo.add('box','paint',graphite,0,.008,-.208,.296,.157,.316)
 geo.add('cylinder','paint',0xf22534,0,.096,-.248,.134,.056,.134)
 geo.add('hex','trim',bolts,0,.138,-.248,.084,.034,.084)
 const shape=geo.build(),swords=[]
 for(let k=-2;k<=2;k++){
   const pivot=meshes(shape,mats)
   pivot.name='spada'+(k+2)
   shell.add(pivot);swords.push(pivot)
 }
 car.userData.swords=swords
 deploySwords(car,0)
}
export function deploySwords(car,reach,spread=reach,phase=0){
 if(!car?.userData.swords)return
 car.userData.swords.forEach((blade,j)=>{
   const k=j-2,{x,s,u,length,yaw}=spear(k,reach,spread)
   blade.visible=u>.006
   blade.scale.set(.95,1,length)
   blade.position.set(x,.355+.035*Math.abs(k),-s)
   blade.rotation.set(.046+.023*Math.sin(phase*13+j),yaw,-.08*k)
 })
}

const pod=i=>({x:[1.307,1.307,1.307,1.324,1.308,1.353,1.321,1.329][i],y:i===5?.578:.413})
function livery(i,pieces,paint){
 // Small screen-printed numbers, striping and a maker's mark on the side pods.
 const key=200+i+(paint?50:0)
 if(!labels.has(key)){
   const map=texture(512,128,(c,w,h)=>{
     const col=paint?rareColors(i):CARS[i].colors
     c.fillStyle=paint?'#14192b':i===6?'#a1081e':i===7?'#1b1425':'#121724'
     c.beginPath();c.moveTo(0,h);c.lineTo(50,0);c.lineTo(w,0);c.lineTo(w-40,h);c.fill()
     c.fillStyle=col[3];c.fillRect(36,4,472,7);c.fillRect(1,117,475,7)
     c.fillStyle='#fff';c.textBaseline='middle';c.font='italic 1000 76px Arial, sans-serif'
     c.fillText(BADGES[i],45,68,338)
     c.fillStyle=col[3];c.font='italic 1000 63px Arial, sans-serif';c.fillText(paint?'★':carNumber(i),396,68,73)
   })
   labels.set(key,new T.MeshBasicMaterial({map,transparent:true,alphaTest:.3,depthWrite:false,side:T.DoubleSide,toneMapped:false}))
 }
 for(const side of [-1,1]){
   const m=new T.Mesh(new T.PlaneGeometry(.986,.236),labels.get(key))
   m.rotation.y=side*PI2
   m.position.set(side*pod(i).x,pod(i).y,.042)
   pieces.body.add(m)
 }
}
