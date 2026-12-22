import * as T from 'three'
import {align} from './pool.js'
import {clamp,ease} from './data.js'

// A wind sheet is an open, twisted three-dimensional surface. Advection in
// material space, vertex turbulence and the angular velocity are independent.
// Two layers shear in opposite directions so a vortex never rotates as a disk.
const vertex=`
uniform float time,fade,mode,scale,joinT,hand,bankX;
varying vec3 stream;
varying float weight;
const float TAU=6.283185307;
void main(){
 float u=uv.x,v=uv.y,t=time;
 float fray=sin(u*TAU*5.+t*3.+v*13.7)*.047+sin(u*TAU*9.+v*26.-t*6.73)*.015;
 float theta=u*TAU;
 vec3 P;
 if(mode<.5){
    float a=theta+v*10.5-t*4.73*hand+fray;
    float r=(2.46+5.86*pow(v,.844))*(1.+fray+.067*sin(16.*v-t*8.+a*2.))*scale;
    P=vec3(r*cos(a)-bankX*v*v*.23,r*sin(a)*.79+v*.33,4.5-v*32.);
    weight=(.18+.82*smoothstep(.0,.32,v))*(1.-smoothstep(.68,1.,v));
 }else if(mode<1.5){
    float a=theta+v*8.967+t*6.52*hand+fray;
    float r=(2.26+4.7*pow(v,1.45)+.36*sin(v*14.-t*7.3))*scale*(1.+fray*1.42);
    P=vec3(r*cos(a),v*7.84-.28+fray*2.,r*sin(a)*.86);
    P.x+=v*.84*sin(t*4.73+3.2*v);
    P.z-=v*2.81;
    weight=smoothstep(.0,.131,v)*(1.-smoothstep(.53,1.,v))*(1.-.71*smoothstep(.7,2.91,P.z));
 }else{
    float a=theta-v*10.8*hand+t*3.86+fray;
    float s=smoothstep(.094,.844,v);
    float w=hand*(1.04-s)*(4.9-joinT*2.02);
    float r=(1.05+2.95*sin(v*2.94)+fray*3.)*scale;
    P=vec3(w+r*cos(a)-bankX*v*v*.28,r*sin(a)*.67+.235+1.56*s,6.47-34.*v);
    weight=smoothstep(.0,.18,v)*(1.-smoothstep(.726,1.,v));
 }
 stream=vec3(cos(theta),sin(theta),v);
 weight*=fade;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
}`
const fragment=`
uniform float time,mode,hand,scale;
uniform vec3 deep,light,white;
varying vec3 stream;
varying float weight;
float hash(vec2 p){return fract(52.9821*fract(dot(p,vec2(.06711056,.00583715))));}
float value(vec2 p){
 vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
 return mix(mix(hash(i),hash(i+vec2(1,0)),q.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),q.x),q.y);
}
void main(){
 float a=atan(stream.y,stream.x)/6.283185307+.5;
 float u=a+time*.113*hand+scale*.54;
 float v=stream.z+time*(mode==1.?-.631:.93);
 float n=value(vec2(u*27.,v*6.))*.52+value(vec2(u*53.,v*17.))*.26+value(vec2(u*118.,v*28.))*.22;
 float wave=u*6.+sin(v*7.31+u*25.13274)*.091+n*.153;
 float strand=1.-abs(fract(wave)-.5)*2.;
 float wisp=smoothstep(.33,.942,strand+n*.22);
 float filament=pow(strand,11.)*.7+pow(1.-abs(fract(wave*3.+n*.51)-.5)*2.,17.)*.34;
 float A=weight*(.034+.391*wisp+.48*filament)*smoothstep(.124,.747,n);
 vec3 base=mix(deep,light,clamp(.165+wisp*.52+n*.32,0.,1.));
 vec3 col=mix(base,white,smoothstep(.34,.87,filament)*n);
 gl_FragColor=vec4(col,A);
 #include <colorspace_fragment>
}`
const palettes=[
 [0x025df7,0x73efff,0xf2ffff],
 [0x7e001b,0xfa0b30,0xffcaa0],
 [0xeb6804,0xffcf36,0xfffee7]
]
function sheet(geo,h){
 const color=()=>({value:new T.Color()})
 const uniforms={time:{value:0},fade:{value:0},mode:{value:0},hand:{value:h},scale:{value:1},joinT:{value:0},bankX:{value:0},deep:color(),light:color(),white:color()}
 const material=new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,
    side:T.DoubleSide,depthWrite:false,toneMapped:false
 })
 material.forceSinglePass=true
 const m=new T.Mesh(geo,material)
 m.frustumCulled=false;m.renderOrder=2
 return m
}
export class Airflow{
 constructor(scene){
    const grid=new T.PlaneGeometry(1,1,72,45)
    this.group=new T.Group()
    this.group.add(sheet(grid,1),sheet(grid,-1))
    this.group.visible=false;scene.add(this.group)
 }
 update(g,eco){
    const obj=this.group,p=g.p
    const mode=g.model===0?0:g.model===6?1:g.model===7?2:-1
    const left=g.powers[3].active
    obj.visible=!!left&&mode!==-1
    if(!obj.visible)return
    const t=g.time-g.special.at
    align(obj,g.road.frame(p.s),p.x,p.h+(mode===1?.047:.624))
    if(mode===2&&g.formation)obj.position.copy(g.road.point(p.s,g.formation.middle,p.h+.642))
    const ramp=mode===1?ease((t-.32)/.39):ease(t/.35)
    const opacity=ramp*ease(left/.412)*(g.reduced?.68:1)
    const [deep,light,white]=palettes[mode]
    for(const [i,m] of obj.children.entries()){
       const u=m.material.uniforms
       m.visible=opacity>.008&&(!eco||i===0||mode===2)
       u.mode.value=mode;u.time.value=t*(g.reduced?.637:1)
       u.scale.value=(1-.178*i)*(mode===2?.664:mode===0?1:.94)*(.856+.144*ramp)
       u.deep.value.set(deep);u.light.value.set(light);u.white.value.set(white)
       u.bankX.value=p.x
       u.fade.value=opacity*(mode===0?.926:mode===1?1.36:1.03)*(1-i*.18)
       u.joinT.value=g.formation?.close||0
    }
 }
}
