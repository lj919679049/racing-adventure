import * as T from 'three'
import {clamp,ease} from './data.js'

// Three curved, advected layers cling to the actual outside wall. The
// leading edge burns white while the trailing tip breaks into orange embers.
const vs=`
 varying vec2 flameUV;
 void main(){
   flameUV=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`
const fs=`
 uniform float elapsed,sheet,power;
 varying vec2 flameUV;
 float hash(vec2 x){
   vec3 p=fract(vec3(x.xyx)*vec3(.1031,.11369,.13787));
   p+=dot(p,p.yzx+19.19);
   return fract((p.x+p.y)*p.z);
 }
 float smoothValue(vec2 p){
   vec2 u=floor(p),v=fract(p);
   v=v*v*(3.-2.*v);
   return mix(mix(hash(u),hash(u+vec2(1.,0.)),v.x),
              mix(hash(u+vec2(0.,1.)),hash(u+vec2(1.)),v.x),v.y);
 }
 float cloud(vec2 x){
   return smoothValue(x)*.51+smoothValue(x*2.07)*.26+smoothValue(x*4.18)*.151+smoothValue(x*8.16)*.079;
 }
 void main(){
   vec2 uv=flameUV;
   float t=elapsed+sheet*2.17;
   float rise=uv.y;
   vec2 a=vec2(uv.x*9.+rise*1.32+t*1.78,uv.y*2.-t*2.67);
   float warp=cloud(a*1.32+vec2(.5,-t*.77));
   float streak=cloud(vec2(a.x*2.13,a.y*.634)+4.1*warp);
   float height=(warp*.483+streak*.517)*1.217;
   float taper=smoothstep(0.,.189,uv.x)*(1.-smoothstep(.69,.995,uv.x));
   float k=(height-rise*.852)*taper;
   float alpha=smoothstep(.051,.306,k)*power*(1.-.196*sheet);
   float flicker=smoothstep(.31,.59,streak+.399*warp);
   vec3 col=mix(vec3(.582,.008,.001),vec3(1.,.096,.004),smoothstep(.08,.24,k));
   col=mix(col,vec3(1.,.479,.016),smoothstep(.285,.48,k));
   col=mix(col,vec3(1.,.966,.62),smoothstep(.459,.701,k));
   col*=.737+flicker*.316;
   gl_FragColor=vec4(col,alpha*(1.-smoothstep(.846,1.,rise)));
   #include <colorspace_fragment>
 }`
function fire(layer){
 const geo=new T.PlaneGeometry(1,1,30,5)
 const mat=new T.ShaderMaterial({
    vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{elapsed:{value:0},sheet:{value:layer},power:{value:0}},
    blending:layer===0?T.NormalBlending:T.AdditiveBlending
 })
 mat.forceSinglePass=true
 geo.attributes.position.setUsage(T.DynamicDrawUsage)
 const m=new T.Mesh(geo,mat)
 m.frustumCulled=false;m.renderOrder=layer+1
 return m
}
export class Combustion{
 constructor(scene){
   this.group=new T.Group()
   this.group.add(fire(0),fire(1),fire(2))
   this.group.visible=false
   scene.add(this.group)
 }
 update(g,eco){
   const left=g.powers[3].active,group=this.group
   group.visible=g.model===2&&left>.01
   if(!group.visible)return
   const side=g.wallSide,t=g.time-g.special.at
   const power=ease(t/.21)*ease(left/.41)*(g.reduced?.65:1)
   for(const [j,m] of group.children.entries()){
      m.visible=!eco||j!==2
      if(!m.visible)continue
      const u=m.material.uniforms
      u.elapsed.value=t;u.power.value=power
      const pos=m.geometry.attributes.position
      for(let k=0;k<=30;k++){
         const a=k/30,s=g.p.s-9.81+a*43.84
         const h=(6.27+Math.sin(12*a+5*t+j*2.01)*1.37)*clamp(power+.137)
         for(let l=0;l<=5;l++){
            const v=1-l/5,f=g.road.frame(s-v*(2.62+1.86*j))
            const x=side*(f.w-.182-j*.47-v*v*(1.69+j*2.11)+.28*v*Math.cos(21*a+t*8))
            const y=.058+h*v*(j===2?.39:j===1?.756:1)
            pos.setXYZ(k+l*31,f.x+x*f.cs,f.y+f.bank*x+y,f.z+x*f.sn)
         }
      }
      pos.needsUpdate=true
   }
 }
}
