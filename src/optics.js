import * as T from 'three'
import {ease} from './data.js'

// The game, car cut-ins and HUD share a canvas. Only the live track goes
// through this lens. All lighting, bloom and motion samples are linear RGB.
const vertex=`
varying vec2 v;
void main(){
 v=position.xy*.5+.5;
 gl_Position=vec4(position.xy,0.,1.);
}`
const down=`
varying vec2 v;
uniform sampler2D source;
uniform vec2 pitch;
void main(){
 vec2 x=vec2(pitch.x*1.6,0.),y=vec2(0.,pitch.y*1.6);
 vec3 c=texture2D(source,v).rgb*.25;
 c+=(texture2D(source,v+x).rgb+texture2D(source,v-x).rgb+
     texture2D(source,v+y).rgb+texture2D(source,v-y).rgb)*.09375;
 c+=(texture2D(source,v+x+y).rgb+texture2D(source,v-x-y).rgb+
     texture2D(source,v+x-y).rgb+texture2D(source,v-x+y).rgb)*.03125;
 c+=(texture2D(source,v+(x+y)*.5).rgb+texture2D(source,v-(x+y)*.5).rgb+
     texture2D(source,v+(x-y)*.5).rgb+texture2D(source,v-(x-y)*.5).rgb)*.0625;
 #ifdef BRIGHTS
   float high=max(c.r,max(c.g,c.b));
   float knee=clamp((high-.604)*1.51,0.,1.);
   c=clamp(c,vec3(0.),vec3(4.))*(knee*knee*(3.-2.*knee));
 #endif
 gl_FragColor=vec4(c,1.);
}`
const finish=`
varying vec2 v;
uniform sampler2D source,depthMap,glow,wide,air;
uniform vec2 pitch,planes;
uniform vec3 sun;
uniform vec4 wave;
uniform mat4 previous;
uniform float shutter,aspect,wet,snow,night,coast,clockLens,focal,pulse;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float depthAt(vec2 uv){
 float d=texture2D(depthMap,uv).r;
 return planes.x/(1.-d*planes.y);
}
vec3 colorAt(vec2 uv){return texture2D(source,uv).rgb;}
vec3 tent(sampler2D map,vec2 uv,vec2 d){
 vec2 o=d*vec2(-1.,1.);
 return .25*(texture2D(map,uv+d).rgb+texture2D(map,uv-d).rgb+
              texture2D(map,uv+o).rgb+texture2D(map,uv-o).rgb);
}
// Pairs of samples at opposite azimuths cancel one another on a planar
// incline. Gaps much larger than a wheel are unrelated surfaces.
float horizon(float z, vec2 uv, vec2 off, float radius){
 vec2 delta=z-vec2(depthAt(uv+off),depthAt(uv-off));
 vec2 a=delta*inversesqrt(vec2(radius*radius)+delta*delta);
 a*=1.-smoothstep(vec2(.65),vec2(2.62),abs(delta));
 return max(0.,a.x+a.y-.075);
}
float contact(vec2 uv,float z,float noise){
 if(z>69.)return 1.;
 vec2 dir=vec2(1./aspect,1.)*(focal/z);
 vec2 r=vec2(cos(noise),sin(noise));
 float ao=0.;
 for(int i=0;i<4;i++){
    float rad=.146+.203*float(i);
    ao+=horizon(z,uv,dir*r*rad,rad);
    r=mat2(.36236,.93204,-.93204,.36236)*r;
 }
 return 1.-min(.44,ao*.175)*(1.-smoothstep(25.,69.,z));
}
// Derive a camera velocity vector by projecting a fragment into the last
// frame. Reject other depth layers so edge trails cannot erase the driver.
vec3 shutterColor(vec2 uv,float raw,float z,vec3 c,float noise){
 vec4 prev=previous*vec4(uv*2.-1.,raw*2.-1.,1.);
 vec2 vel=(uv-.5-.5*prev.xy/max(prev.w,.001))*shutter;
 vec2 q=(uv-.5)*vec2(aspect,1.);
 float speed=length(vel*vec2(aspect,1.));
 float edge=smoothstep(.22,.71,length(q+vec2(0.,.105)));
 float allowed=.0038+.029*edge;
 vel*=min(1.,allowed/max(.00001,speed))*(.115+.885*edge);
 float pixels=length(vel/pitch);
 if(pixels<.8)return c;
 vec3 sum=c*1.6;
 float weight=1.6;
 for(int i=0;i<6;i++){
   vec2 u=uv+vel*((float(i)+noise)/6.-.5);
   float zz=depthAt(u);
   float k=1.-smoothstep(.069,.31,abs(1.-zz/z));
   sum+=colorAt(u)*k;weight+=k;
 }
 return mix(c,sum/weight,smoothstep(.8,3.,pixels));
}
// A short edge filter keeps rail wires and panel seams legible without
// blending across the road at grazing angles.
vec3 polish(vec2 uv,vec3 c){
 vec2 h=vec2(pitch.x,0.),k=vec2(0.,pitch.y);
 vec3 a=colorAt(uv-h),b=colorAt(uv+h),d=colorAt(uv-k),e=colorAt(uv+k);
 vec4 l=vec4(luma(a),luma(b),luma(d),luma(e));
 vec2 slope=l.xz-l.yw;
 float span=dot(abs(slope),vec2(1.));
 vec3 local=.25*(a+b+d+e);
 if(span<.112)return max(vec3(0.),c+(c-local)*.134);
 vec2 dir=vec2(-slope.y,slope.x)*pitch*(.858/span);
 vec3 pair=(colorAt(uv+dir)+colorAt(uv-dir))*.5;
 return mix(c,pair,.57);
}
vec3 hash(vec2 xy){
 vec3 p=fract(xy.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.xxy+p.yzz)*p.zyx);
}
// Two fields of rain beads slide across the glass at different rates.
// They refract world colour, never the map, prompts or speed display.
vec3 bead(vec2 uv,float scale,float speed){
 vec2 cell=uv*scale;
 vec2 id=floor(cell);
 vec3 rnd=hash(id);
 float age=clockLens*speed*(.41+.43*rnd.z)+rnd.x;
 float t=fract(age);
 vec3 r=hash(id+floor(age));
 vec2 p=fract(cell)-.5;
 p.x-=(r.y-.5)*.712+.039*sin(t*7.+r.z*5.);
 p.y-=(r.z-.5)*.451+.133-.361*t*t;
 p.y*=.8-.35*t;
 float radius=.031+.111*r.z*r.z;
 p/=radius;
 float d=dot(p,p);
 float mask=(1.-smoothstep(.45,1.,d))*smoothstep(.0,.16,t)*(1.-smoothstep(.53,1.,t));
 float glint=pow(max(0.,1.-length((p-vec2(-.34,.35))*.971)),4.);
 return vec3(p*.0135,glint*.54-.103*d)*mask;
}
vec3 glare(vec2 uv){
 if(sun.z<.001)return vec3(0.);
 vec2 axis=vec2(aspect,1.);
 vec2 ray=(uv-sun.xy)*axis;
 vec2 home=(uv-.5)*axis;
 vec2 along=(sun.xy-.5)*axis;
 float halo=1./(1.+44.*dot(ray,ray));
 float streak=.5/(1.+abs(ray.y)*485.+abs(ray.x)*2.6);
 vec2 ghost=home+along*.63;
 float echo=.031*(1.-smoothstep(.036,.069,length(ghost)));
 float aperture=1.-smoothstep(.003,.026,abs(length(home+along*.291)-.093));
 vec3 solar=texture2D(wide,sun.xy).rgb;
 float exposed=smoothstep(.19,.79,solar.r+.35*solar.g);
 return sun.z*exposed*(vec3(1.,.472,.139)*(.163*halo+streak*.35)+
               vec3(.27,.51,.639)*echo+vec3(.021,.007,.003)*aperture);
}
// Exposure, a gentle toe and a shared highlight shoulder preserve both
// saturated paint and the colour of hot lamps. Output transfer occurs once.
vec3 printFilm(vec3 c,vec2 uv,float noise){
 float L=luma(c);
 c=mix(vec3(L),c,1.021-night*.044-snow*.058);
 c*=vec3(1.046,1.027,1.015);
 c*=1.+.064*night-.037*snow;
 vec3 shade=mix(vec3(.88,.977,1.116),vec3(.94,.962,1.044),night);
 c*=mix(shade,vec3(1.),smoothstep(.0,.253,L));
 c=max(vec3(.0),c-.0025)/(1.+.056*exp(-29.*L));
 float peak=max(c.r,max(c.g,c.b));
 if(peak>.646){
   float top=1.-.354*.354/(peak-.292);
   c*=top/peak;
   c=mix(c,vec3(top),1.-1./(1.+.164*(peak-top)));
 }
 vec2 frame=(uv-.5)*vec2(1.16,1.);
 c*=1.-.235*smoothstep(.026,.691,dot(frame,frame));
 c+=(noise-.5)*(.002+.006*sqrt(L));
 return c;
}
void main(){
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec2 uv=v;
 float compression=0.;
 if(wave.w>.002){
   vec2 delta=uv-wave.xy;
   float r=length(delta*vec2(aspect,1.));
   float z=(r-wave.z)*24.;
   compression=wave.w*exp(-z*z);
   uv-=delta*(.108*compression*z/max(.142,r));
 }
 float lint=0.;
 if(wet>.04){
   vec2 q=(uv-.5)*vec2(aspect,1.);
   float f=wet*smoothstep(.24,.63,length(q));
   vec3 drops=bead(q+1.72,11.41,.693)+bead(q-1.05,23.5,1.275)*.532;
   uv+=f*drops.xy/vec2(aspect,1.);
   lint=f*drops.z;
 }
 float raw=texture2D(depthMap,uv).r;
 float z=planes.x/(1.-raw*planes.y);
 vec3 rgb=polish(uv,colorAt(uv));
 if(compression>.001){
   vec2 off=(uv-wave.xy)*compression*.026;
   rgb.r=mix(rgb.r,colorAt(uv-off).r,compression);
   rgb.b=mix(rgb.b,colorAt(uv+off).b,compression);
   rgb+=compression*vec3(.052,.117,.156);
 }
 rgb=shutterColor(uv,raw,z,rgb,noise);
 rgb*=contact(uv,z,noise*1.197);
 vec3 tight=tent(glow,uv,pitch*3.3);
 vec3 soft=tent(wide,uv,pitch*9.2);
 vec3 haze=tent(air,uv,pitch*23.);
 vec3 bloom=.091*tight+.084*soft+.106*haze;
 bloom*=1.+.47*night+.19*wet+.28*pulse;
 rgb+=bloom*(1.-.61*smoothstep(.22,.98,luma(rgb)));
 rgb+=glare(uv)+lint*(vec3(.72,.85,1.)*.414+rgb);
 gl_FragColor=vec4(printFilm(max(rgb,vec3(.0)),uv,noise),1.);
 #include <colorspace_fragment>
}`
// Same colour transform in the light path. Rendering to a small linear
// buffer here also keeps all track programs reusable across quality changes.
const develop=`
varying vec2 v;
uniform sampler2D source;
void main(){
  vec3 c=texture2D(source,v).rgb;
  vec2 q=v-.5;
  c*=1.-.319*dot(q,q);
  gl_FragColor=vec4(max(c-.003,vec3(0.)),1.);
  #include <colorspace_fragment>
}`
function pass(geometry,fragmentShader,uniforms,defines={}){
 const mat=new T.ShaderMaterial({uniforms,defines,vertexShader:vertex,fragmentShader,
   toneMapped:false,depthWrite:false,depthTest:false,blending:T.NoBlending})
 const obj=new T.Mesh(geometry,mat)
 obj.frustumCulled=false
 return obj
}

export class Optics{
 constructor(renderer){
   this.renderer=renderer
   const half=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
   this.hdr=half
   this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
   this.frame=new T.WebGLRenderTarget(1,1,{
      type:half?T.HalfFloatType:T.UnsignedByteType,
      depthBuffer:true,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
   })
   this.mips=Array.from({length:3},()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:this.frame.texture.type}))
   this.blur={source:{value:null},pitch:{value:new T.Vector2()}}
   this.lights=pass(geometry,down,this.blur,{BRIGHTS:1})
   this.reduce=pass(geometry,down,this.blur)
   this.settings={source:{value:this.frame.texture},depthMap:{value:this.frame.depthTexture},
     glow:{value:this.mips[0].texture},wide:{value:this.mips[1].texture},air:{value:this.mips[2].texture},
     pitch:{value:new T.Vector2()},planes:{value:new T.Vector2()},sun:{value:new T.Vector3()},wave:{value:new T.Vector4()},
     previous:{value:new T.Matrix4()},shutter:{value:0},aspect:{value:1},wet:{value:0},snow:{value:0},
     night:{value:0},coast:{value:0},clockLens:{value:0},focal:{value:1},pulse:{value:0}}
   this.screen=pass(geometry,finish,this.settings)
   this.quick=pass(geometry,develop,{source:{value:this.frame.texture}})
   const gl=renderer.getContext()
   const samples=fmt=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)||[])
   this.aa=samples(half?gl.RGBA16F:gl.RGBA8).find(v=>v===2&&samples(gl.DEPTH_COMPONENT24).includes(v))||0
   this.forward=new T.Matrix4();this.prev=new T.Matrix4();this.ndc=new T.Matrix4()
   this.waveCenter=new T.Vector3();this.sun=new T.Vector3();this.size=new T.Vector2()
   this.reset()
 }
 reset(){this.valid=false;this.time=0}
 resize(w,h,eco){
   const samples=!eco&&w*h<2000000?this.aa:0
   if(this.frame.samples!==samples){
      this.frame.dispose()
      this.frame.samples=samples
   }else if(this.frame.width===w&&this.frame.height===h)return
   this.frame.setSize(w,h)
   for(let i=0;i<3;i++){
     const k=[3,8,20][i]
     this.mips[i].setSize(Math.max(1,Math.ceil(w/k)),Math.max(1,Math.ceil(h/k)))
   }
   this.settings.pitch.value.set(1/w,1/h)
   this.reset()
 }
 draw(world,g,eco){
   const r=this.renderer,cam=world.camera,scene=world.scene
   if(this.unavailable){this.reset();r.render(scene,cam);return}
   const size=r.getDrawingBufferSize(this.size)
   this.resize(size.x,size.y,eco)
   const u=this.settings,sky=world.sky.uniforms
   const dt=g.time-this.time,night=sky.night.value
   u.planes.value.set(cam.near,1-cam.near/cam.far)
   u.focal.value=.5*cam.projectionMatrix.elements[5]
   u.wet.value=g.weather.wet*(g.reduced?0:1)
   u.snow.value=g.weather.ice
   u.night.value=night;u.coast.value=sky.harborLevel.value
   u.pulse.value=Math.min(1,world.zoom*.61+world.shake*.87)
   u.aspect.value=cam.aspect;u.clockLens.value=g.time
   const wave=u.wave.value
   wave.w=0
   if(!g.reduced&&g.powers[3].active&&(g.model===1||g.model===5)){
     const sonic=g.model===1,age=g.time-g.special.at
     const phase=sonic?age%.81:age<5.07?age%1.69-.59:-1
     if(phase>=0&&phase<.47){
        const c=this.waveCenter.copy(g.road.point(g.p.s,g.p.x,g.p.h+.61)).project(cam)
        const intensity=ease(phase/.058)*ease((.47-phase)/.31)*(1-(g.focus?.weight||0))
        wave.set(.5+.5*c.x,.5+.5*c.y,.115+phase*(sonic?2.04:1.76),intensity*(sonic?.475:.636))
     }
   }
   this.forward.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   u.shutter.value=this.valid&&!g.reduced&&dt>.00001&&dt<.101&&g.p.v>15&&!g.p.rebuild&&!g.p.restore?
       Math.min(.92,.0098/dt)*(.65+.56*world.zoom)*(1-(g.focus?.weight||0)):0
   if(u.shutter.value){
      this.ndc.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)
      u.previous.value.multiplyMatrices(this.prev,this.ndc)
   }else u.previous.value.identity()
   this.prev.copy(this.forward);this.time=g.time;this.valid=true
   const theta=sky.yawSky.value+(.326-.5)/.341,alt=(.544-sky.pitchSky.value)/.712
   const sun=this.sun.set(Math.sin(theta),Math.tan(alt),-Math.cos(theta))
   sun.transformDirection(cam.matrixWorldInverse)
   let show=sun.z<-.1?(1-sky.storm.value)*(1-sky.cold.value)*(1-night)**2*sky.harborLevel.value:0
   sun.applyMatrix4(cam.projectionMatrix)
   show*=ease((1.-Math.max(Math.abs(sun.x),Math.abs(sun.y)))*4.)
   u.sun.value.set(.5+.5*sun.x,.5+.5*sun.y,show)
   const dest=r.getRenderTarget()
   try{
     r.setRenderTarget(this.frame)
     if(!this.tested){
        const gl=r.getContext()
        this.tested=true
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
           this.unavailable=true
           r.setRenderTarget(dest)
           r.render(scene,cam)
           return
        }
     }
     r.render(scene,cam)
     if(eco){
        r.setRenderTarget(dest)
        r.render(this.quick,this.camera)
        this.reset();return
     }
     let source=this.frame
     for(const rt of this.mips){
        this.blur.source.value=source.texture
        this.blur.pitch.value.set(1/source.width,1/source.height)
        r.setRenderTarget(rt)
        r.render(source===this.frame?this.lights:this.reduce,this.camera)
        source=rt
     }
     r.setRenderTarget(dest)
     r.render(this.screen,this.camera)
   }finally{
     if(r.getRenderTarget()!==dest)r.setRenderTarget(dest)
   }
 }
}
