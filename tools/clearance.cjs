// Cast rays from all three driving cameras to the centre and rear of the
// player vehicle. Check every static trackside mesh on the whole circuit
// as well as the alternate scenery placement on individual stages.
const {chromium}=require('playwright')
const fs=require('node:fs')
const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync(mac)?mac:undefined),headless:true,args:['--enable-unsafe-swiftshader']})
 try{
   const page=await browser.newPage({viewport:{width:1280,height:720}})
   page.on('pageerror',e=>console.error(String(e)))
   await page.goto('http://127.0.0.1:8955/tools/roadview.html')
   await page.waitForFunction(()=>!!window.test)
   const result=await page.evaluate(async()=>{
      const T=await import('/lib/three.module.js')
      const {Circuit}=await import('/src/track.js')
      const {GrandPrix}=await import('/src/race.js')
      const {world}=window.test
      const caster=new T.Raycaster(),dir=new T.Vector3()
      const counts={},examples={}
      let cases=0,hit=0
      for(const weather of [1,3])for(let course=0;course<5;course++){
         const tr=new Circuit(course)
         const g=new GrandPrix({course,circuit:tr,weather})
         g.time=2;g.p.v=68
         world.setup(g)
         const p=world.scenery.pool
         const tmp=new T.Matrix4()
         for(let section=-12;section<tr.length;section+=48){
            const centre=section+24
            world.scenery.update(centre,2,false,g.weather)
            const ref=tr.frame(centre)
            const nearby=[]
            for(const [name,m] of Object.entries(p.table)){
               const geo=m.geometry
               if(!geo.boundingBox)geo.computeBoundingBox()
               for(let i=0;i<m.count;i++){
                  m.getMatrixAt(i,tmp)
                  const b=geo.boundingBox.clone().applyMatrix4(tmp)
                  if(b.min.y>ref.y+22||b.max.y<ref.y-21||b.min.x>ref.x+60||b.max.x<ref.x-60||b.min.z>ref.z+60||b.max.z<ref.z-60)continue
                  const mesh=new T.Mesh(geo,m.material)
                  mesh.matrixWorld.copy(tmp)
                  nearby.push({name,b,mesh})
               }
            }
            for(let s=section;s<section+48;s+=2){
               const f=tr.frame(s)
               for(const side of [-1,0,1])for(const mode of [0,1,2])for(const height of [0,4.6,5.6])for(const phone of [false,true]){
                   const x=side*(f.w-1.5)
                   Object.assign(g.p,{s,x,h:height})
                   world.mode=mode;world.camX=x;world.camHeight=height
                   world.follow(g,phone?390:1280,phone?844:720,.25,0,0)
                   const from=world.camera.position
                   for(const rear of [0,1.35]){
                      const target=tr.point(s-rear,x,height+.82)
                      dir.copy(target).sub(from)
                      caster.near=.12;caster.far=dir.length()-.07
                      caster.set(from,dir.normalize())
                      cases++
                      for(const item of nearby){
                        if(!caster.ray.intersectsBox(item.b))continue
                        if(!caster.intersectObject(item.mesh,false).length)continue
                        counts[item.name]=(counts[item.name]||0)+1
                        hit++
                        if(counts[item.name]<=3){
                           const pose=[weather,course,s,side,mode,height,phone,item.b.min.toArray().map(Math.round),item.b.max.toArray().map(Math.round)]
                           ;(examples[item.name]??=[]).push(pose)
                        }
                        break
                      }
                   }
               }
            }
         }
      }
      return {cases,hit,counts,examples}
   })
   console.log(JSON.stringify(result))
   if(result.hit)process.exitCode=1
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
