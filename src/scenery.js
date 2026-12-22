import * as T from 'three'
import {Parts,texture,PI2,radial} from './mesh.js'
import {plants,cliffs} from './landscape.js'
import {rng,LENGTH,TAU,clamp,WORLDS} from './data.js'
import {bindMarina,planMarina,renderMarina,cityLamp} from './marina.js'
import {Pool} from './pool.js'

const aqua=0x18feff,pearl=0xf9ffff,gunmetal=0x24304b,shale=0x41475c,red=0xe51937
const colors=[0x03bce8,0xff741c,0xbc29f8,0x0b846f]
const signal=[0x1dffff,0xffd336,0xf9289b,0xffb965]
function sail(){
 const b=new Parts()
 b.add('hex','solid',0xf1f4ee,0,.15,0,10,2.23,2.87)
 b.add('post','solid',gunmetal,0,6,0,.17,13,.17)
 b.add('spike','solid',pearl,-2,6.87,0,4.8,11.6,.6,0,0,-.32)
 b.add('spike','solid',0xff6e32,2.1,5,0,4.4,8.3,.6,0,0,.41)
 return b.build()
}
function balloon(){
 const b=new Parts()
 b.add('ball','solid',pearl,0,0,0,11,13,11)
 b.add('cone','solid',0xff8c2d,0,-5.86,0,8,7.4,8,Math.PI)
 b.add('cylinder','solid',0xf53b37,0,0,0,11.35,2.88,11.35)
 b.add('cylinder','solid',0xff9316,0,0,0,11.37,1.48,11.37)
 b.add('box','solid',0x853d21,0,-9.51,0,2.9,2.25,2.9)
 return b.build()
}
function wheel(){
 const b=new Parts()
 b.add('wire','solid',0xf43c18,0,0,0,38)
 b.add('wire','solid',pearl,0,0,0,35.52)
 b.add('disk','glow',0xffc105,0,0,1.1,5.8)
 for(let i=0;i<24;i++){
   const a=i*TAU/24
   b.add('box','solid',i%2===0?0xfa3052:0xf6fbf5,-9.24*Math.sin(a),9.24*Math.cos(a),0,.141,18.5,.26,0,0,a)
   const x=19*Math.cos(a),y=19*Math.sin(a)
   b.add('box','solid',[0xf52342,0xffb41f,0x1b70f6][i%3],x,y-.6,0,1.96,2.44,2.44)
   b.add('box','glow',0xc9faff,x,y-.51,.01,2,1.06,2.54)
 }
 return b.build()
}
function turbine(){
 const b=new Parts()
 b.add('post','solid',0x5f5968,0,0,0,2.64,2.8,2.64,PI2)
 for(let j=0;j<3;j++){
    const a=j*TAU/3
    b.add('spike','solid',pearl,-Math.sin(a)*7.12,Math.cos(a)*7.12,0,1.97,14.4,.86,.21,0,a)
    b.add('box','solid',red,-Math.sin(a)*12.36,Math.cos(a)*12.36,.8,.69,1.4,.29,0,0,a)
 }
 return b.build()
}
function windows(){
 return texture(256,512,(g,w,h)=>{
   const f=rng(9182)
   g.fillStyle='#141935';g.fillRect(0,0,w,h)
   for(let x=0;x<256;x+=16)for(let y=0;y<512;y+=13){
      g.fillStyle=f()>.72?['#fce99f','#7ce6ff','#b7e7ff','#e0a9ff','#ffd2bd'][Math.floor(f()*5)]:(f()>.4?'#1d2449':'#283163')
      g.fillRect(x+2,y+2,10+f()*4,6+f()*3)
   }
   for(let y=0;y<512;y+=128){
      g.fillStyle='#2f436a';g.fillRect(0,y,w,3)
   }
   for(let x=0;x<256;x+=64){
      g.fillStyle='#111832';g.fillRect(x,0,3,h)
   }
 },true)
}
function roadBoard(direction){
 return texture(256,96,(g,w,h)=>{
   g.fillStyle='#1a2036';g.fillRect(0,0,w,h)
   g.fillStyle='#e8ff34'
   g.fillRect(0,4,w,4);g.fillRect(0,h-8,w,4)
   if(direction<0){g.translate(w,0);g.scale(-1,1)}
   for(let x=9;x<220;x+=61){
      g.beginPath();g.moveTo(x,16);g.lineTo(x+29,16);g.lineTo(x+57,48);g.lineTo(x+29,80);g.lineTo(x,80);g.lineTo(x+27,48);g.fill()
   }
 })
}
function citysign(){
 return texture(384,768,(g,w,h)=>{
   g.fillStyle='#202253';g.fillRect(0,0,w,h)
   g.strokeStyle='#ff37b2';g.lineWidth=14;g.strokeRect(8,8,w-16,h-16)
   g.shadowColor='#fc1e96';g.shadowBlur=12
   g.fillStyle='#ffcae1'
   g.textAlign='center';g.font='900 218px Race, sans-serif'
   for(let i=0;i<3;i++)g.fillText('极速街'[i],187,232+i*235)
 })
}
function truss(b,dir){
 const x=dir*17
 b.add('box','solid',0xbc232e,x,3,0,3.66,77,4.2)
 b.add('box','solid',0xe8452c,x,5,0,2.23,79,5.2)
 b.add('box','glow',0xffae57,x,41,0,3.8,.41,4.27)
 b.add('box','glow',0xffd8b6,x,44.96,0,.54,1,.54)
 for(let j=0;j<6;j++)b.add('box','solid',0xf77145,x,3+j*6.1,0,4,.68,5.4)
}
function gateway(){
 const b=new Parts()
 truss(b,1);truss(b,-1)
 for(let y=18;y<44;y+=10.4){
    b.add('box','solid',0xd33227,0,y,0,34,2.1,3.6)
    b.add('box','solid',0xff7044,0,y-1.01,0,35,.18,4.3)
    if(y<34)for(const sign of [-1,1])b.connect('box','solid',0xc12c2b,[sign*-14,y+1,0],[sign*14,y+9,0],1.14,1.82)
 }
 return b.build()
}
export class Scenery{
 constructor(scene,sky,aggregate){
   const p=this.pool=new Pool(scene)
   const shaded=m=>sky.shade(m)
   const solid=shaded(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
   const glow=shaded(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
   const mats={solid,glow}
   bindMarina(p,sky,mats)
   plants(p,sky,solid)
   cliffs(p,sky,aggregate)
   for(const [name,fn] of Object.entries({sail,balloon,wheel,turbine,gateway}))p.bind(name,fn(),mats,50)
   const raw=shaded(new T.MeshLambertMaterial({side:T.DoubleSide}))
   const luminous=shaded(new T.MeshBasicMaterial({side:T.DoubleSide}))
   p.add('pillar','box',raw,980,true)
   p.add('light','box',luminous,1030,true)
   p.add('concrete','post',raw,100,true)
   p.add('rock','rock',raw,260,true)
   const halo=new T.MeshBasicMaterial({map:radial([[0,1],[.158,.35],[.487,.089],[1,0]]),transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.43})
   p.add('halo','plane',halo,180,true)
   p.add('snowbank','rock',raw,236,true)
   const image=map=>shaded(new T.MeshBasicMaterial({map,side:T.DoubleSide}))
   p.add('building','box',image(windows()),135,true)
   p.add('ad','plane',image(citysign()),30)
   p.add('left','plane',image(roadBoard(-1)),70)
   p.add('right','plane',image(roadBoard(1)),70)
   this.tmp=new T.Object3D()
   this.a=new T.Vector3();this.b=new T.Vector3();this.up=new T.Vector3(0,1,0)
 }
 setTrack(tr){
   this.track=tr
   this.list=[]
   const f=rng(4778)
   const add=(s,kind,x=0,h=0,w=1,dir=1,rot=0,extra={})=>{
     this.list.push({s,kind,x,h,w,dir,rot,f:tr.frame(s),world:tr.world(s),...extra})
   }
   // Check nearby road segments when placing broad distant buildings.
   // Inside switchbacks, an offset from one section may cross another.
   const clear=(s,x,r)=>{
     const a=tr.point(s,x)
     for(let b=s-228;b<=s+228;b+=9){
        const v=tr.at(b)
        if(Math.hypot(a.x-v.x,a.z-v.z)<v.w+r)return false
     }
     return true
   }
   for(let s=-52;s<tr.length+156;s+=8){
     const a=tr.frame(s),tunnel=tr.tunnel(s),w=tr.world(s),u=s%LENGTH
     const bridge=w===0&&u>351&&u<952
     add(s,'hardware',0,0,1,1,0,{tunnel,bridge,lamp:(s+52)%32===0,sign:Math.abs(a.bend)>.0042&&(s+52)%16===0})
     if(tunnel||s>tr.length+90)continue
     for(const dir of [-1,1]){
       const side=a.w+2.2+f()*4
       const d=dir*(28+f()*74)
       if(w===0){
          if(!bridge&&f()<.72){
            if(f()>.3)add(s,'palm',dir*(side+4.05),-.82,.74+f()*.78,dir,f()*TAU)
            add(s,'islet',dir*(side+5.14),-3.74,7+f()*9,dir)
          }
          if(f()>.92)add(s,'balloon',d,14+f()*25,.47+f()*.93,dir)
          if(f()>.868&&clear(s,d,9))add(s,'sail',d,-9.46,f()+.8,dir,f())
       }
       if(w===1){
          if(f()<.67)add(s,'rocks',dir*(side+3.42),-5.6,3+f()*7.92,dir,f())
          if(f()<.24&&clear(s,d,18))add(s,'butte',d,-7,.82+f()*1.57,dir,f()*TAU)
          if(f()<.055&&clear(s,d,14))add(s,'turbine',d,16+f()*10,.81+f()*.42,dir,f())
       }
       if(w===2){
         if(f()<.71&&clear(s,d,15)){
           const h=16+79*f(),width=11+f()*17
           add(s,'tower',d,h,width,dir,f()*.32-.16,{color:[0x17fdea,0x2c71ff,0xff29ab,0xd841ff,0xff7447][Math.floor(f()*5)]})
         }
         if(f()<.16&&clear(s,dir*24,6))add(s,'close',dir*24,19+f()*38,8,dir)
       }
     }
   }
   tr.map.forEach((id,i)=>{
     const base=i*LENGTH
     if(id===3)planMarina(tr,base,add,clear)
     if(id===0){
        for(let d of [411,594,785,936]){
           add(base+d,'gateway')
           for(const dir of [-1,1])for(const v of [-1,1])for(let j=1;j<=8;j++){
              const s=base+d+v*(j*9.4)
              add(s,'cable',dir*(tr.at(s).w+5.12),.3,1,dir,0,{end:tr.point(base+d,dir*17,26+j*1.64)})
           }
        }
        for(const [n,x] of [[175,-52],[1065,60],[1360,-44],[1936,49]]){
          add(base+n,'wheel',x,16,1.05,Math.sign(x),-.44*Math.sign(x))
        }
     }
     if(id===1)for(const n of [212,394,751,1045,1301,1808,1992])add(base+n,'arch')
   })
   // The far cliffs can be more than twice their unit scale. Cap their
   // silhouette against the entire nearby road, including the inside of a
   // switchback. Towers and rotors use their own swept horizontal bounds.
   for(const o of this.list){
     if(!['butte','tower','wheel','turbine','sail','balloon','close','palm'].includes(o.kind))continue
     const room=this.clearance(o)
     if(o.kind==='butte')o.w=Math.min(o.w,(room-2.45)/18.55)
     if(o.kind==='tower')o.w=Math.min(o.w,(room-2.6)/.68)
     if(o.kind==='wheel')o.w=Math.min(o.w,(room-2.6)/20.8)
     if(o.kind==='turbine')o.w=Math.min(o.w,(room-2.6)/15.65)
     if(o.kind==='sail')o.w=Math.min(o.w,(room-2.6)/5.3)
     if(o.kind==='balloon')o.w=Math.min(o.w,(room-2.6)/5.9)
     if(o.kind==='close'&&room<10.1)o.w=0
     if(o.kind==='palm')o.crown=Math.min(o.w,(room-.52)/9.42)
   }
   this.list=this.list.filter(o=>o.w>.16).sort((a,b)=>a.s-b.s)
 }
 clearance(o){
   const tr=this.track
   const a=tr.point(o.s,o.x)
   let room=Infinity
   for(let s=o.s-332;s<=o.s+332;s+=2){
      const p=tr.at(s)
      room=Math.min(room,Math.hypot(a.x-p.x,a.z-p.z)-p.w)
   }
   return room
 }
 beam(start,end,size,col,light=false){
   const a=this.a.copy(start),b=this.b.copy(end),q=this.tmp
   q.position.copy(a).lerp(b,.5)
   b.sub(a);q.scale.set(size,b.length(),size)
   q.quaternion.setFromUnitVectors(this.up,b.normalize())
   q.updateMatrix()
   this.pool.set(light?'light':'pillar',q.matrix,col)
 }
 update(s,t,eco,weather={snow:0,rain:0}){
   const snow=weather.snow>.45,rain=weather.rain>.4
   const tr=this.track,p=this.pool,dusk=tr.dusk(s)
   p.reset()
   for(const o of this.list){
      const d=o.s-s
      if(d< -68)continue
      if(d>(eco?283:369))break
      const {kind,x,h,w,rot,f,dir,world}=o
      // Retire small details only when the distance fog covers them.
      if(d>(eco?210:275)&&kind!=='tower'&&kind!=='butte')continue
      if((kind==='palm'||kind==='islet'||kind==='rocks')&&(d< -27||d>(eco?178:rain||snow?203:240)))continue
      if((rain||snow)&&(kind==='balloon'||kind==='sail'))continue
      if(kind==='hardware'){
        p.at(f)
        const u=f.w
        const glow=signal[world],main=colors[world]
        for(const side of [-1,1]){
          const left=side<0
          const a=side*(u+.63),accent=world===2&&left?aqua:glow
          p.put('pillar',o.bridge?red:gunmetal,a,.14,0,.82,3.43,.64)
          p.put('light',accent,a,1.92,0,.82,.19,.68)
          if(!o.tunnel&&snow){
             const depth=.67+.433*Math.sin(o.s+side)
             p.put('snowbank',0xd3e7f5,a+side*.317,1.12,0,1.84,.821,10.47)
             p.put('snowbank',0xe6f2fc,a-side*.606,.21,0,1.763,depth,7.12)
          }
          if(!eco&&(rain||world===2||o.tunnel)&&d<147)p.put('halo',accent,a,1.95,.45,1.893,1.076,1)
          if(!eco&&d<90){
             p.put('pillar',shale,a,1.651,0,1.01,.132,.84)
             p.put('light',0xf8d99d,a-.422*side,.77,.267,.193,.26,.372)
          }
          if(o.sign&&Math.sign(f.bend)===-side){
             const y=2.83
             p.put('pillar',gunmetal,a,y-.52,0,.39,3.25,.67)
             p.put(side<0?'right':'left',undefined,a+side*.4,y,0,6.34,2.07,1,0,-side*.84)
          }
          if(o.tunnel){
             p.put('pillar',shale,a,5,0,.81,10,.87)
             p.put('light',accent,a-side*.43,5.6,0,.13,5.43,.57)
             p.put('pillar',gunmetal,side*(u*.84+.28),10.95,0,.59,8.12,.82,0,0,side*.706)
             p.put('light',accent,side*(u*.84-.29),10.92,0,.22,6.8,.54,0,0,side*.706)
             p.put('pillar',gunmetal,side*u*.325,14.49,0,u*.73,.9,.91,0,0,-side*.19)
             p.put('light',pearl,side*u*.379,13.88,0,4.64,.29,.87,0,0,-side*.19)
          }else if(o.lamp&&world===3){
             cityLamp(p,a,side,eco,dusk+weather.rain*.46)
          }else if(o.lamp){
             p.put('pillar',gunmetal,a,4.12,0,.28,10.81,.34)
             p.put('pillar',gunmetal,a-side*1.49,9.56,0,3.6,.46,.95,0,0,-side*.12)
             p.put('light',0xf1ffff,a-side*1.98,9.2,0,2.63,.26,.87,0,0,-side*.12)
             if(!eco){
                if(world===2||rain||snow)p.put('halo',world===2?0x91cbff:0xfadfbb,a-side*1.99,9.27,.546,6.68,2.209,1,0,0,-side*.12)
                p.put('pillar',snow?0xdfefff:0x6c7c8f,a-side*1.49,9.81,0,3.7,.08,.996,0,0,-side*.12)
                p.put('pillar',shale,a,2.72,0,.48,2.216,.48)
                p.put('light',accent,a,3.89,0,.497,.17,.467)
             }
             p.put('light',accent,a,6,.19,.23,5.43,.12)
             p.put('light',main,a+side*.92,5,0,1.36,4.42,.16)
             p.put('light',pearl,a+side*.92,5.75,.21,1.24,.46,.12,0,0,side*.36)
             p.put('light',pearl,a+side*.92,4.86,.21,1.24,.46,.12,0,0,side*.36)
          }
        }
        continue
      }
      if(world===3&&renderMarina(this,o,t,d,eco,weather,dusk))continue
      if(kind==='cable'){
         const shoe=tr.point(o.s,x,h)
         this.beam(o.end,shoe,.174,0xffb993)
         this.beam(shoe,tr.point(o.s,dir*f.w,-.52),.63,0xbc232e)
         this.beam(shoe,tr.point(o.s,dir*f.w,1.14),.25,0xed542a)
         continue
      }
      if(kind==='gateway'){p.at(f);p.gateway(p.transform());continue}
      if(kind==='arch'){
        p.at(f)
        for(const a of [-1,1]){
           p.put('sandstone',0xad452d,a*(f.w+8),-1,0,14,54,22,0,.13,a*.09)
           p.put('sandstone',0xee8b54,a*(f.w+6),14.5,0,14,34,18,0,.12,a*.24)
           p.put('sandstone',0xe78b48,a*(f.w*.76),23,0,28,12,14,0,0,-a*.22)
           p.put('sandstone',0x913f2b,a*(f.w*.68),20.23,0,28,6,13,0,0,-a*.28)
        }
        continue
      }
      p.at(f,x,0,true)
      p.base.position.y-=x*f.bank;p.base.updateMatrix()
      if(kind==='palm'){
         if(o.crown<=.14)continue
         if(snow){
            const r=Math.min(w*.913,o.crown*1.43)
            p.fir(p.transform(0,h-.311,0,r,w*1.118,r,0,rot))
         }else p.palm(p.transform(0,h,0,o.crown,w,o.crown,0,rot))
      }else if(kind==='wheel'){
         for(const a of [-1,1])p.put('pillar',pearl,a*5,h-16,0,.94,34,1,0,rot,a*.31)
         p.wheel(p.transform(0,h,0,w,w,w,0,rot,t*.094))
      }else if(kind==='islet'){
         p.put('rock',0x365660,0,h,0,w*.92,6.4,w*1.24)
         p.put('rock',snow?0xb5cede:rain?0x254536:0x307243,1.12,h+1.37,0,w*.74,4.46,w*1.11)
         p.put('rock',snow?0xe0edfa:0x356b4e,-.25,h+2.18,1.76,w*.55,3.73,w*.68)
         if(!snow&&d<(eco?74:152)){
            p.bush(p.transform(-1.61,h+3.226,.312,1.46,1.73,1.41,0,w))
            if(!eco)p.bush(p.transform(.45,h+3.461,-2.216,1.841,1.23,1.651,0,w*4))
         }
      }else if(kind==='rocks'){
         p.put('sandstone',0xc56039,0,h,0,w,w*1.62,12,0,rot)
         p.put('sandstone',0xe5854e,dir*1.6,h+w*.61,0,w*.91,w*.52,11.5,0,rot)
         if(!eco&&d<148){
           p.put('sandstone',0xcb603a,-dir*w*.291,h+1.16,2.59,w*.864,w*.843,5.791,.147,rot*.42,.232)
           p.put('sandstone',0xbf5133,dir*w*.462,h+w*.73,2.2,w*.61,w*.51,3.18,.036,rot+.41,.074)
         }
         if(w>9.6&&!snow){
            p.put('concrete',0x788020,0,h+w+1,2,.58,6,.58)
            p.put('pillar',0x609847,dir*.71,h+w+.91,2,1.4,.49,.57)
            p.put('concrete',0x609847,dir*1.42,h+w+1.57,2,.52,1.66,.52)
         }
      }else if(kind==='turbine'){
         p.put('concrete',0xf9f1d7,0,h-25,0,1.2,50,1.2)
         p.turbine(p.transform(0,h,1,w,w,w,0,rot,t*.88+x))
      }else if(kind==='tower'||kind==='close'){
         const a=kind==='close',c=a?aqua:o.color
         p.put('building',a?0xb5a1fb:0xcae9ff,0,(h-40)*.5,0,w,h+40,w*.84,0,rot)
         p.put('pillar',snow?0xe2f0ff:gunmetal,0,h+.5,0,w*1.03,1.4,w*.9)
         p.put('light',c,0,h,0,w*1.052,.71,w*.93)
         p.put('light',c,-dir*w*.54,h*.5-9,0,.22,h+18,.37)
         p.put('light',red,dir*w*.24,h+5.3,0,.26,.43,.26)
         p.put('pillar',shale,dir*w*.24,h+2.53,0,.16,5,.16)
         if(a)p.put('ad',undefined,-dir*w*.69,10.82,1,6.8,14.4,1,0,-dir*1.07)
      }else{
         p[kind](p.transform(0,h+(kind==='balloon'?Math.sin(t*.72+o.s)*2:0),0,w,w,w,0,rot))
      }
   }
   p.end()
 }
}
