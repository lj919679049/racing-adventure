import * as T from 'three'

// A local environment capture of the road, signs, sky and grandstands.
// A single 128px face is refreshed each frame. The other five retain the
// preceding exposure. Cars are omitted to prevent a reflection feedback loop.
const lacquer=`
uniform samplerCube raceProbe;
uniform float coatGain,dampness;
uniform vec3 trackTint;
`
const lighting=`
 if(coatGain>.001){
    vec3 nWS=normalize(normal*mat3(viewMatrix));
    vec3 viewWS=normalize(vViewPosition*mat3(viewMatrix));
    vec3 reflected=reflect(-viewWS,nWS);
    float angle=1.-clamp(dot(nWS,viewWS),0.,1.);
    float fresnel=angle*angle*angle;
    vec3 base=diffuseColor.rgb;
    vec3 env=textureCube(raceProbe,reflected).rgb;
    vec3 clear=env*(.63+1.41*env);
    float weight=COAT_POWER*(.052+.278*fresnel+.047*dampness);
    vec3 spec=clear*weight*(.872+.329*base);
    // The sky colour wraps around the top surfaces; the undertray gets
    // less indirect light and retains contrast against the ground.
    float up=clamp(nWS.y+.27,0.,1.);
    vec3 local=outgoingLight*mix(vec3(1.),trackTint,.188+.176*up);
    local*=.781+.191*up;
    local+=.064*base*env;
    spec*=.817+.19*up;
    outgoingLight=mix(outgoingLight,local+spec,coatGain);
 }
`
function enamel(mat,uniforms,gain){
 const compile=mat.onBeforeCompile
 const key=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+'-coachwork-'+gain
 mat.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer)
   Object.assign(shader.uniforms,uniforms)
   shader.fragmentShader=lacquer+shader.fragmentShader.replace('#include <opaque_fragment>',
        lighting.replace('COAT_POWER',gain.toFixed(3))+'\n#include <opaque_fragment>')
 }
}
export class RaceReflections{
 constructor(world){
   const {scene,pack,scenery,sky}=world
   this.buffer=new T.WebGLCubeRenderTarget(128,{minFilter:T.LinearFilter,generateMipmaps:false})
   this.cam=new T.CubeCamera(.21,440,this.buffer)
   this.cam.coordinateSystem=T.WebGLCoordinateSystem;this.cam.updateCoordinateSystem()
   this.cam.layers.set(2)
   this.uniforms={raceProbe:{value:this.buffer.texture},coatGain:{value:0},dampness:{value:0},
                  trackTint:{value:new T.Color(0xffffff)}}
   for(const [finish,gain] of Object.entries({paint:1.41,glass:2.51,trim:2.13,stripe:1.19})){
      enamel(pack.mat[finish],this.uniforms,gain)
   }
   const materials=new Set()
   for(const [key,m] of Object.entries(pack.pool.table)){
      if(/^(veil)?(racer|falcon|wing)/.test(key))materials.add(m.material)
   }
   for(const mat of materials)enamel(mat,this.uniforms,.846)
   for(const m of [sky.sky,sky.ambient,sky.sun,sky.rim,sky.sun.target])m.layers.enable(2)
   for(const [key,m] of Object.entries(scenery.pool.table)){
      if(!m.material.transparent&&/^(palm|hotel|condo|city|tower|sky|close|fir|butte|pillar|seat|rock|overpass|seaSpan|light|board|display|neon|lamp|post|gateway|islet|directions|wall|bridge)/.test(key)){
         m.layers.enable(2)
      }
   }
   this.order=[0,1,4,5,2,3]
   this.position=new T.Vector3()
   this.reset()
 }
 reset(){this.ready=false;this.face=0;this.last=-1}
 update(world,g,eco){
   const u=this.uniforms,{renderer:r,scene,sky}=world
   u.coatGain.value=eco?0:1
   if(eco){this.reset();return}
   // Keep a broad, very faint studio fill. Actual reflections are taken
   // from the course and the weather experienced at the car's position.
   scene.environmentIntensity*=.31
   u.dampness.value=g.weather.wet
   u.trackTint.value.copy(sky.scene.fog.color).multiplyScalar(1.2).addScalar(.412)
   const tr=g.road,pt=tr.point(g.p.s,g.p.x,Math.max(1.186,g.p.h+.89))
   const first=!this.ready||this.position.distanceToSquared(pt)>22*22
   if(!first&&this.last===g.time)return
   this.position.copy(pt);this.last=g.time
   const cam=this.cam
   cam.position.copy(pt)
   cam.updateMatrixWorld()
   const autoshadow=r.shadowMap.autoUpdate,dest=r.getRenderTarget()
   const eye=sky.sky.position
   const x=eye.x,y=eye.y,z=eye.z
   try{
      r.shadowMap.autoUpdate=false
      eye.copy(pt)
      const count=first?6:1
      for(let i=0;i<count;i++){
         const face=this.order[this.face]
         r.setRenderTarget(this.buffer,face,0)
         r.render(scene,cam.children[face])
         this.face=(this.face+1)%6
      }
      this.ready=true
   }finally{
      eye.set(x,y,z)
      r.setRenderTarget(dest);r.shadowMap.autoUpdate=autoshadow
   }
 }
}
