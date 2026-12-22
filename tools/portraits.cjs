const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const base=path.join(__dirname,'..'),dir=process.env.OUT||path.join(base,'preview')
fs.mkdirSync(dir,{recursive:true})
async function capture(){
 const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME||(fs.existsSync(mac)?mac:undefined),args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1240,height:720}})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,380))})
  p.on('pageerror',e=>console.log(e.message.slice(0,200)))
  await p.goto('http://127.0.0.1:8955/tools/studio.html')
  await p.waitForFunction(()=>!!window.photo,null,{timeout:9000})
  for(let i=0;i<8;i++){
    if(process.env.ONLY&&i!==Number(process.env.ONLY))continue
    const shot=async(...a)=>Buffer.from((await p.evaluate(args=>window.photo(...args),a)).split(',')[1],'base64')
    const running=await shot(i,Math.PI/2+.057,.132,1000,482,1.62)
    await sharp(running).resize(268).webp({quality:90}).toFile(path.join(base,'assets','runner-'+i+'.webp'))
    if(process.env.RUNNERS)continue
    const data=await shot(i,i===6?-.838:-.918,i===6?.53:.439,2130,1278,i===6?1.256:1.294)
    await sharp(data).resize(1320).webp({quality:95,effort:4}).toFile(path.join(base,'assets','car-'+i+'.webp'))
    await sharp(data).resize(750).flatten({background:'#323947'}).jpeg({quality:94}).toFile(path.join(dir,'car-'+i+'.jpg'))
    const second=await shot(i,i===6?-.838:-.946,i===6?.548:.48,1512,908,i===6?1.242:1.287,1)
    await sharp(second).resize(840).webp({quality:93,effort:4}).toFile(path.join(base,'assets','edition-'+i+'.webp'))
    const rear=await shot(i,Math.PI-.15,.419,960,656,1.12)
    await sharp(rear).resize(580).flatten({background:'#39413f'}).jpeg({quality:91}).toFile(path.join(dir,'back-'+i+'.jpg'))
    console.log(i)
  }
 }finally{await b.close()}
}
capture().catch(e=>{console.error(e);process.exitCode=1})
