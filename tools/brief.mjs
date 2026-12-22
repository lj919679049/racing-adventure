// Offline driver guide with all eight car portraits and a link back to the garage.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=new URL('../',import.meta.url)
const read=name=>fs.readFileSync(new URL(name,root),'utf8')
const uri=(name,type)=>'data:'+type+';base64,'+fs.readFileSync(new URL('assets/'+name,root)).toString('base64')
const art=Array.from({length:8},(_,n)=>uri('car-'+n+'.webp','image/webp'))
const game=process.argv.includes('--music')?'四驱大冒险-双曲版.html':'四驱大冒险.html'
if(!fs.existsSync(new URL(game,root)))throw Error('Build '+game+' first')
const targetFile='./'+encodeURIComponent(path.basename(fileURLToPath(root)))+'/'+game
const result=read('docs/next-race.html')
    .replace('href="../四驱大冒险.html"',()=> 'href="'+targetFile+'"')
    .replace('../assets/barlow.woff2',()=>uri('barlow.woff2','font/woff2'))
    .replace("catalogue.map(c=>'../assets/car-'+c.id+'.webp')",()=>JSON.stringify(art)+'.map((_,i,images)=>images[catalogue[i].id])')
    .replace('</head>',()=>'<!--\n'+read('lib/OFL-barlow.txt')+'\n-->\n</head>')
if(result.includes('../assets/'))throw Error('Missing reference sheet assets')
const target=new URL('../四驱大冒险-八车复玩设计.html',root)
fs.writeFileSync(target,result)
console.log(fileURLToPath(target),result.length)
