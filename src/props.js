import * as T from 'three'
import {Parts,PI2,slab,texture} from './mesh.js'

// Repeated trackside objects are batched by finish. The colliders in
// Circuit.dress use the outer bounds, including the edges of glass panels.
const graphite=0x171b29,metal=0x8796a5
export const tyreBody=new T.TorusGeometry(.686,.304,9,32)
function tyres(){
   const b=new Parts()
   for(let i=0;i<3;i++){
      const y=.319+i*.608
      b.add(tyreBody,'solid',i===1?0xcf322b:0x191d25,0,y,0,1,1,1,PI2)
      b.add('cylinder','solid',0x101421,0,y,0,1.43,.455,1.43)
      for(const offset of [-1,1]){
         b.add('ring','solid',i===1?0xffde96:0x363940,0,y+.065*offset,0,1.937,1.937,.65,PI2)
         b.add('wire','solid',0x121525,0,y+.155*offset,0,1.88,1.88,1,PI2)
      }
   }
   for(const x of [-.52,.52])b.add('box','solid',metal,x,.928,0,.078,1.883,1.81)
   return b.build()
}
function drums(){
   const b=new Parts()
   b.add('cylinder','solid',0xdf1a12,0,1.022,0,1.601,1.99,1.601)
   for(const [j,h] of [.058,.47,1.56,1.991].entries()){
      b.add('cylinder','solid',j%3?0x7c1a1b:graphite,0,h,0,1.706,.109,1.706)
      b.add('cylinder','solid',j%3?0xff6541:metal,0,h+.049,0,1.712,.032,1.712)
   }
   b.add('cylinder','solid',0x9f281a,0,2.026,0,1.604,.064,1.604)
   b.add('cylinder','solid',0x401826,.331,2.073,.39,.26,.065,.26)
   b.add('cylinder','solid',0x391e27,0,1.02,0,1.624,.94,1.624)
   for(const side of [-1,1])b.add('cylinder','glow',0xff9422,0,1.01+side*.374,0,1.637,.072,1.637)
   const label=slab([[-.42,0],[0,.43],[.42,0],[0,-.43]],.019,.01)
   b.add(label,'glow',0xffce29,0,1.01,.812)
   b.add('box','solid',graphite,0,1.093,.847,.088,.28,.04)
   b.add('box','solid',graphite,0,.855,.847,.09,.092,.04)
   return b.build()
}
function kit(){
   const b=new Parts(),gold=0xff9500
   b.add('box','solid',0x8a4710,0,1,0,2.38,1.97,2.36)
   b.add('box','solid',gold,0,1,0,2.41,1.64,2.43)
   b.add('box','solid',graphite,0,1,0,1.49,1.55,2.46)
   for(const x of [-1,1]){
      b.add('box','glow',0xffc52d,0,1+x*.878,0,2.46,.252,2.51)
      b.add('box','solid',graphite,x*.918,1,0,.154,2.06,2.54)
      b.add('box','glow',0xfffcaf,x*.916,1,0,.081,.921,2.55)
      b.add('box','glow',0xffffdf,0,1,0,x===1?.39:1.08,x===1?1.08:.39,2.53)
      for(const s of [-1,1]){
         b.add('box','solid',0xb9792a,x*1.082,1+s*.815,0,.264,.246,2.58)
         b.add('box','glow',0xffcc2b,x*1.099,1+s*.813,0,.132,.127,2.592)
      }
   }
   return b.build()
}
function tempered(){
   const b=new Parts()
   for(const side of [-1,1]){
      b.add('box','solid',0x006b82,side*1.974,1.41,0,.074,2.78,.122)
      b.add('box','glow',0x72f5ff,side*1.968,1.421,.09,.065,2.81,.091)
      b.add('box','glow',0x20d6ff,0,1.407+side*1.378,0,4,.051,.12)
      b.add('box','glow',0xabffff,0,1.41+side*1.333,.021,3.91,.024,.12)
      b.add('box','solid',graphite,side*1.757,.162,0,.392,.35,.347)
      b.add('box','glow',0x24edff,side*1.755,.178,.124,.23,.156,.124)
   }
   return b.build()
}
function pane(){
   return texture(512,384,(c,w,h)=>{
      const tone=c.createLinearGradient(0,0,0,h)
      tone.addColorStop(0,'#40dcfdac');tone.addColorStop(.18,'#017d9783')
      tone.addColorStop(.53,'#00c2ff42');tone.addColorStop(1,'#078affa1')
      c.fillStyle=tone;c.fillRect(0,0,w,h)
      c.save();c.transform(1,0,-.55,1,0,0);c.fillStyle='#f5fdff45'
      for(const [x,width] of [[166,114],[301,11],[503,21],[581,101]])c.fillRect(x,0,width,h)
      c.restore()
      c.strokeStyle='#b6fbff8f';c.lineWidth=1.4
      for(let j=-3;j<8;j++)for(let i=0;i<5;i++){
         const x=j*83+i*42,y=i*91
         c.beginPath();c.moveTo(x-42,y-23);c.lineTo(x,y-46);c.lineTo(x+42,y-23);c.lineTo(x+42,y+22);c.stroke()
      }
      c.strokeStyle='white';c.lineWidth=24
      c.shadowBlur=17;c.shadowColor='#078cec'
      for(let j=0;j<2;j++){
         c.beginPath();c.moveTo(129,199+j*68);c.lineTo(256,127+j*68);c.lineTo(383,199+j*68);c.stroke()
      }
   })
}
function drone(){
   const b=new Parts()
   b.add('hex','solid',graphite,0,.212,0,1.826,.79,1.76)
   b.add('hex','solid',0xffcd36,0,.57,0,1.593,.287,1.531)
   b.add('box','solid',0xf5f4d6,0,-.165,0,1.443,.494,1.27)
   b.add('box','glow',0xe98710,0,-.346,0,1.09,.718,1.43)
   b.add('box','solid',graphite,0,.211,.559,1.498,.698,.541)
   b.add('box','glow',0x49ffee,0,.348,.843,1.214,.117,.076)
   b.add('box','glow',0xfffda8,-.062,-.184,.806,.23,.584,.071,0,0,-.426)
   b.add('box','glow',0xfffda8,.061,-.432,.806,.23,.539,.071,0,0,-.426)
   for(const side of [-1,1])for(const k of [-1,1]){
      const x=side*1.397,z=k*.776
      b.connect('box','solid',graphite,[side*.44,.217,k*.27],[x,.415,z],.201,.241)
      b.add('post','solid',0xa9bcc5,x,.411,z,.267,.49,.267)
      b.add('rim','solid',graphite,x,.631,z,1.146,1.146,1.492,PI2)
      b.add('wire','glow',0xffcc54,x,.636,z,1.278,1.278,1.488,PI2)
      b.add('post','glow',side>0?0xff4126:0x2cffdf,x,.217,z,.239,.083,.239)
   }
   return b.build()
}
export function bindProps(p,sky,mats){
   const make={tyres,glass:tempered,cache:kit,drums,drone}
   for(const [type,builder] of Object.entries(make))p.bind('set'+type,builder(),mats,18)
   const clear=sky.shade(new T.MeshBasicMaterial({map:pane(),transparent:true,depthWrite:false,side:T.DoubleSide}))
   clear.forceSinglePass=true
   p.add('tempered','plane',clear,18).renderOrder=1
}
export function drawProp(p,o,f,t,lit,tr){
   const type=o.type
   if(type==='drone'){
      const a=tr.moving(o,t)
      const bank=-.145*Math.cos(o.phase+t*o.speed)
      p.at(f,a.x,.06)
      p.put('shade',undefined,0,0,0,5.6,4.6,1,-PI2)
      p.put('halo',0xff9719,0,.082,0,3.3,3.3,1,-PI2)
      p.put('wheel',0xffb920,0,.143,0,2.79,2.79,1,PI2)
      p.at(f,a.x,a.h)
      p.base.matrix.copy(p.transform(0,0,0,1,1,1,-.081,0,bank))
      p.setdrone(p.base.matrix)
      for(const side of [-1,1])for(const k of [-1,1]){
         const x=side*1.397,z=k*.776,angle=t*48*side+k
         p.put('block',0x3d4554,x,.645,z,1.087,.041,.111,0,angle)
         p.put('led',0x889bb5,x,.66,z,.111,.042,1.087,0,angle)
         p.put('halo',0xd6faff,x,.67,z,1.513,1.513,1,-PI2)
      }
      p.put('halo',0xffb315,0,-.495,.881,1.881,1.864,1)
      p.put('wheel',0xffd32f,0,.06,0,2.56,2.56,.64)
      return
   }
   p.at(f,o.x,.052)
   p['set'+type](p.base.matrix)
   p.put('shade',undefined,0,.005,0,o.width*1.87,o.len*1.65+1.2,1,-PI2)
   if(type==='glass'){
      p.put('tempered',undefined,0,1.41,0,3.94,2.737,1)
      p.put('halo',0x008dff,0,.054,.43,4.22,2.75,1,-PI2)
   }else if(type==='cache'){
      const scale=1+Math.sin(t*6.1)*.1
      p.put('halo',0xffc628,0,.057,0,6.3,6.62,1,-PI2)
      p.put('halo',0xffa600,0,1,1.321,3.1*scale,3.56*scale,1)
      for(let j=0;j<2;j++){
         const a=2.81+Math.sin(t*4.25)*.16
         p.put('led',0xffec87,0,a,0,j===1?.168:.612,j===0?.166:.653,.16)
      }
   }else if(type==='drums'){
      p.put('halo',lit?0xffbd21:0xea3017,0,lit?1.8:.08,0,lit?5.4:3,lit?5.4:3.5,1,lit?0:-PI2)
   }
}
