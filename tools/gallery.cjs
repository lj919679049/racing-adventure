// Rebuild the screenshot gallery using the same offline game as the movie.
// Start the local server first for the unobstructed scenery views.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const sharp=require('sharp')
process.chdir(path.join(__dirname,'..'))
const root=process.env.CAPTURES||fs.mkdtempSync(path.join(os.tmpdir(),'race-shots-'))
if(!process.env.CAPTURES){
   const run=(name,options,args=[])=>execFileSync(process.execPath,['tools/'+name+'.cjs',...args],{
      env:{...process.env,...options},stdio:'inherit'
   })
   run('film',{OUT:root+'/final',CLIP:''})
   run('tour-check',{SCREENSHOTS:root+'/tour',BROWSER:'chromium',PHONE:'',DESKTOP:''})
   run('highlights',{SCREENSHOTS:root+'/features'})
   run('check',{SCREENSHOTS:root+'/chromium',FULL:'1',DETAIL:'1',BROWSER:'chromium',DUEL:'',PHONE:''})
   run('scene-check',{COURSE:'4',OUT:root+'/marina3',WEATHER:'0'},['140','2885','5938','7901'])
   run('scene-check',{COURSE:'4',OUT:root+'/props3',WEATHER:'1'},
       ['402,8,6','507,-3,7','619,-4,2','755,-2,0','7920,-1,0'])
}
const folder=root+'/final/movie60/', check=root+'/chromium/',tour=root+'/tour/',extra=root+'/features/'
const files={
 'intro':'intro','garage':'garage','bergkaiser-box':'bergkaiser-box','diospada-box':'diospada-box','tray':'tray',
 'knockout':'cyclone-burst','approach':'entry-bend','fang':'fang-close','entry':'entry','choice':'choice',
 'exploded':'exploded','assembled':'assembled','courses':'marina-course','start':'armed-grid','race':'drift-right',
 'union':'union-trail','death-dance':'death-dance-wave','destruction':'death-dance-burst',
 'cyclone':'cyclone-wave','snow':'death-dance-intro','rain':'resonator-intro','slow-motion':'fang-burst',
 'armory':'armory','workshop':'workshop','keyboard-weapon':'armed-run','loans':'loans','trial':'trial'
}
const result=name=>'preview/'+name+'.jpg'
const copy=(dir,from,to=from)=>fs.copyFileSync(dir+from+'.jpg',result(to))
fs.mkdirSync('preview',{recursive:true})
for(const [file,screen] of Object.entries(files))copy(folder,screen,file)
for(const name of ['mobile-menu','mobile-racing','mobile-skill','mobile-assembly','mobile-tray','paused',
   'section-03','section-07','section-11','mobile-drift','mobile-hit','mobile-prompt','keyboard-skills'])copy(check,name)
for(const name of ['keyboard-defense','duel','counter','drone','rebuild','revive','night-jet'])copy(extra,name)
copy(check,'music-pc','music')
copy(check,'desktop-gold','gold')
copy(check,'ability-2-run','blaze')
copy(check,'ability-3-run','cobra')
copy(check,'ability-4-run','spider')
copy(tour,'phone-landscape','touch-landscape')
copy(tour,'phone-podium','mobile-podium')
copy(tour,'cup','results')
async function sheet(name,cols,w,h,paths){
   const layers=await Promise.all(paths.map(async(input,i)=>({
      input:await sharp(input).resize(w,h,{fit:'cover',position:'centre'}).png().toBuffer(),
      left:(i%cols)*(w+8)+8,top:Math.floor(i/cols)*(h+8)+8
   })))
   const create={width:cols*(w+8)+8,height:Math.ceil(paths.length/cols)*(h+8)+8,channels:3,background:'#07101f'}
   await sharp({create}).composite(layers).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toFile(result(name))
}
;(async()=>{
 const lineup=['cyclone','death-dance','union','sonic','blaze','cobra','spider','gigant']
 const weapon=['dynamite','resonator','rocket','sweep','pressure','relay','shears','fang']
 const effects=['action','streak','wave','streak','speed','action','jump','close']
 await sheet('drift',2,896,504,['night-blue','night-purple','night-gold','night-jet'].map(k=>extra+k+'.jpg'))
 await sheet('drift-mobile',4,390,844,['prompt','drift','gold','jet'].map(k=>check+'mobile-'+k+'.jpg'))
 await sheet('multikill',2,896,504,['death-dance-burst','cyclone-burst','fang-action','union-trail'].map(k=>folder+k+'.jpg'))
 await sheet('lineup',2,800,450,lineup.map(k=>k==='sonic'?folder+'sonic-action.jpg':k==='gigant'?folder+'gigant-wave.jpg':result(k)))
 await sheet('cut-ins',2,808,303,lineup.map((k,i)=>i>=4&&i<=6?check+'ability-'+(i-2)+'-intro.jpg':folder+k+'-cut.jpg'))
 await sheet('weapons',2,808,318,weapon.map(k=>folder+k+'-cut.jpg'))
 await sheet('weapon-race',2,808,455,weapon.map((k,i)=>folder+k+'-'+effects[i]+'.jpg'))
 await sheet('assembly',2,800,450,['garage','tray','exploded','assembled'].map(result))
 await sheet('weather',3,608,342,['race','rain','snow'].map(result))
 await sheet('marina',2,896,504,[140,2885,5938,7901].map(s=>root+'/marina3/s'+s+'.jpg'))
 await sheet('props',3,608,342,[619,507,402,755,7920].map(s=>root+'/props3/s'+s+'.jpg').concat(result('drone')))
 await sheet('battle',2,896,504,['slow-motion','destruction','duel','rebuild'].map(result))
 await sheet('mobile-duel',4,390,844,['lock','counter','rebuild','revive'].map(k=>check+'mobile-'+k+'.jpg'))
 await sheet('rivals',2,792,446,['ace-4','volley-4','volley-0','volley-1','volley-2','volley-3'].map(k=>extra+k+'.jpg'))
 console.log('Rebuilt gallery in preview/ from '+root)
})().catch(e=>{console.error(e.message);process.exitCode=1})
