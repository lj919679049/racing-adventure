import fs from 'node:fs'
import {resolve} from 'node:path'

// Only the loopback server and a deliberately requested personal build load
// the user's songs. Neither the tracked game nor the project archive embeds them.
export function soundtrack(root,inline=false){
 const base=resolve(root,'audio-local')
 const path=resolve(base,'library.json')
 if(!fs.existsSync(path))return ''
 const list=JSON.parse(fs.readFileSync(path,'utf8'))
 for(const song of list)for(const part of song.parts){
    if(!/^music-[0-9]+-[0-9]+\.mp3$/.test(part.file))throw Error('Unexpected track name')
    const f=resolve(base,part.file)
    if(!fs.statSync(f).isFile())throw Error('Missing music segment')
    part.src=inline?'data:audio/mpeg;base64,'+fs.readFileSync(f).toString('base64'):'audio-local/'+part.file
    delete part.file
 }
 return '<script>globalThis.__RACE_SCORE__='+JSON.stringify(list).replaceAll('<','\\u003c')+'</script>'
}
