import {library} from './soundtrack.js'
import {clamp} from './data.js'

export const volumes={musicVolume:100,fxVolume:85,motorVolume:68}
export function savedLevels(source){
   const values={}
   for(const [key,level] of Object.entries(volumes)){
      values[key]=Number.isFinite(source?.[key])?clamp(Math.round(source[key]),0,100):level
   }
   // A 4.1 save wrote its 22% factory setting even when the control
   // had never been touched. Apply the new factory setting only once.
   if(source?.musicVolume===22&&!source.mixVersion)values.musicVolume=volumes.musicVolume
   return values
}
const time=s=>Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0')
const lengths=library.map(song=>song.parts.reduce((s,b,i)=>s+b.duration-(i?.08:0),0))
const channelNames={musicVolume:'背景音乐',fxVolume:'碰撞与技能',motorVolume:'引擎与路噪'}
export function mixPanel(parent,settings,save,adjust){
   const tracks=library.map((song,i)=>'<button class="song-row" data-action="song" data-id="'+i+'">'+
      '<span class="song-mark">0'+(i+1)+'</span><span class="song-title"><b></b><small></small></span>'+
      '<span class="song-clock">'+time(lengths[i])+'</span></button>').join('')
   const rows=Object.keys(volumes).map(k=>'<label class="fader"><span>'+channelNames[k]+'</span>'+
      '<input type="range" min="0" max="100" value="'+settings[k]+'" data-level="'+k+'">'+
      '<output>'+settings[k]+'%</output></label>').join('')
   parent.innerHTML='<div class="music-list">'+tracks+'</div>'+
      '<p id="mixState" role="status"></p><div class="mix-rows">'+rows+'</div>'+
      '<div class="pair sound-examples"><button class="secondary" data-action="audition" data-id="0">试听碰撞</button>'+
      '<button class="secondary" data-action="audition" data-id="1">试听击毁</button></div>'+
      '<button class="primary" data-action="close">完成</button>'
   parent.querySelector('.music-list').hidden=!tracks
   const buttons=Array.from(parent.querySelectorAll('.song-row'))
   buttons.forEach((btn,i)=>{
       btn.querySelector('b').textContent=library[i].name
       btn.querySelector('small').textContent=library[i].artist
       btn.setAttribute('aria-label','播放 '+library[i].name)
   })
   for(const slider of parent.querySelectorAll('.fader input')){
      const channel=slider.dataset.level
      const draw=()=>{slider.style.setProperty('--pos',slider.value+'%')}
      draw()
      slider.oninput=()=>{
         settings[channel]=slider.valueAsNumber
         if(channel==='musicVolume')settings.music=slider.valueAsNumber>0
         slider.nextElementSibling.value=slider.value+'%'
         draw();adjust()
      }
      slider.onchange=save
   }
   const status=parent.querySelector('#mixState')
   let last
   return deck=>{
      const enabled=settings.sound&&settings.music&&settings.musicVolume>0
      const index=enabled&&deck?.available?deck.song:-1
      const code=[enabled,index,deck?.failed,settings.sound].join('-')
      if(code===last)return
      last=code
      buttons.forEach((b,i)=>{
         b.setAttribute('aria-pressed',String(i===index))
         b.disabled=!!deck?.failed
      })
      status.textContent=!settings.sound?'已静音，按 M 或在设置中开启声音。':
        !enabled?(tracks?'背景音乐已关闭，点选曲目即可播放。':'背景音乐已关闭。'):
        deck?.failed?'曲目读取失败，比赛将使用电子配乐。':
        tracks?'两首歌自动轮播，点选曲目可从头播放。':'比赛时随赛道播放电子配乐。'
   }
}
