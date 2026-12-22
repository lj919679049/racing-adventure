import {CAR_ORDER,CARS,asset,carNumber,clamp} from './data.js'
import {maxClip,sliceAudio,saved} from './voices.js'

const option=i=>'<option value="'+i+'">'+carNumber(i)+'　'+CARS[i].name+' · '+CARS[i].skill+'</option>'
const time=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')
const key=id=>document.getElementById(id)
function wave(ctx,b,from,length){
   const w=ctx.canvas.width,h=ctx.canvas.height
   ctx.clearRect(0,0,w,h)
   const samples=b.getChannelData(0),step=samples.length/w
   for(let k=0;k<w;k++){
      let peak=0
      const stepSize=Math.max(1,Math.floor(step/80))
      for(let j=Math.floor(k*step);j<(k+1)*step;j+=stepSize)peak=Math.max(peak,Math.abs(samples[j]||0))
      const size=Math.max(3,Math.min(1,peak*1.6)*(h-8))
      ctx.fillStyle='#74cddd';ctx.fillRect(k,(h-size)/2,1,size)
   }
   const x=from/b.duration*w,span=length/b.duration*w
   ctx.fillStyle='#00091a9d';ctx.fillRect(0,0,x,h);ctx.fillRect(x+span,0,w-x-span,h)
   ctx.fillStyle='#dcff2840';ctx.fillRect(x,0,span,h)
   ctx.fillStyle='#ddff31';ctx.fillRect(x,0,3,h);ctx.fillRect(x+span-3,0,3,h)
}
export class VoiceEditor{
 constructor(engine){this.engine=engine;this.serial=0}
 close(){
    this.serial++
    if(this.engine.voices?.active?.preview)this.engine.voices.stop()
 }
 open(data,id){
    const audio=this.engine
    const who=()=>+key('dubCar').value
    const status=message=>key('dubNote').textContent=message
    data.innerHTML=`<div class="dub-picker">
      <img alt="" id="dubPhoto"/>
      <div><label for="dubCar">选择车型</label><select id="dubCar">${CAR_ORDER.map(option).join('')}</select>
      <small id="dubSource"></small></div>
    </div>
    <div class="pair">
      <button class="secondary" id="audition">试听当前语音</button>
      <button class="secondary" id="readVoice">导入音频或视频</button>
    </div>
    <input type="file" id="dubFile" accept="audio/*,video/mp4,video/quicktime,video/webm,.m4a,.mov,.mp4" hidden>
    <div id="trimVoice" hidden>
       <div class="clip-time"><b>截取喊招</b><output id="dubSpan"></output></div>
       <canvas id="waveform" width="880" height="112"></canvas>
       <label>起点<input type="range" min="0" step=".01" id="dubFrom"><input type="number" min="0" step=".01" id="fromExact" aria-label="起始秒数">秒</label>
       <label>长度<input type="range" min=".1" max="${maxClip}" step=".01" id="dubLen"><input type="number" min=".1" max="${maxClip}" step=".01" id="lenExact" aria-label="片段秒数">秒</label>
       <div class="pair">
         <button id="testClip" class="secondary">试听选段</button>
         <button id="saveClip" class="primary">使用选段</button>
       </div>
    </div>
    <p id="dubNote" role="status"></p>
    <button id="restoreDub" class="secondary" hidden>移除本车语音</button>
    <button data-action="settings" class="primary">返回设置</button>`
    const from=key('dubFrom'),len=key('dubLen'),file=key('dubFile'),fromExact=key('fromExact'),lenExact=key('lenExact')
    const canvas=key('waveform'),ctx=canvas.getContext('2d')
    let buffer
    const enable=()=>{
       audio.enable()
       if(!audio.settings.sound)status('声音已静音，请先在设置中开启声音。')
       else if(!audio.voices)status('当前浏览器无法播放语音。')
       else return audio.voices
    }
    const show=()=>{
       this.close()
       const i=who(),custom=audio.voices?.custom(i)||!!saved(i)
       key('audition').disabled=!custom
       key('dubPhoto').src=asset('car-'+i+'.webp')
       key('dubSource').textContent=custom?'已导入本地语音':'未导入 · 仅播放技能音效'
       key('restoreDub').hidden=!custom
       key('trimVoice').hidden=true
       key('saveClip').disabled=false
       file.value='';buffer=null
       status('大招切入时播放。可从 MP3、WAV、M4A 或浏览器支持的短视频中截取最多 4 秒。选段仅保存在本机浏览器。')
    }
    key('dubCar').value=String(id)
    key('dubCar').onchange=show
    show()
    const preview=(buffer,from,duration)=>{
       const bank=enable()
       if(bank)bank.play(buffer,who(),true,from,duration)
    }
    key('audition').onclick=async()=>{
       const bank=enable(),i=who(),serial=this.serial
       if(!bank)return
       const clip=await bank.prepare(i)
       if(serial!==this.serial)return
       if(clip)preview(clip,0,clip.duration)
       else status('这条语音加载失败，请重新导入。')
    }
    key('readVoice').onclick=()=>{if(enable())file.click()}
    key('restoreDub').onclick=()=>{
       if(!audio.voices){enable();return}
       audio.voices.clear(who());show()
       status('已移除本车语音。')
    }
    const update=()=>{
       if(!buffer)return
       const start=+from.value
       len.max=String(Math.min(buffer.duration-start,maxClip))
       fromExact.value=start.toFixed(2);lenExact.value=(+len.value).toFixed(2)
       key('dubSpan').textContent=time(start)+' – '+time(start + +len.value)
       wave(ctx,buffer,start,+len.value)
    }
    from.oninput=len.oninput=update
    fromExact.onchange=()=>{from.value=fromExact.value;update()}
    lenExact.onchange=()=>{len.value=lenExact.value;update()}
    const seek=e=>{
       const rect=canvas.getBoundingClientRect()
       from.value=clamp((e.clientX-rect.left)/rect.width)*buffer.duration
       update()
    }
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);seek(e)}
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))seek(e)}
    file.onchange=async()=>{
       const source=file.files?.[0],bank=enable()
       if(!source||!bank)return
       const serial=++this.serial
       bank.stop()
       key('trimVoice').hidden=true
       status('正在本地读取音轨…')
       try{
          const sound=await audio.ctx.decodeAudioData(await source.arrayBuffer())
          if(serial!==this.serial)return
          if(sound.duration<.1)throw Error('short')
          buffer=sound
          from.max=fromExact.max=String(Math.max(0,sound.duration-.1));from.value=0
          len.max=String(Math.min(sound.duration,maxClip));len.value=Math.min(sound.duration,1.53)
          key('trimVoice').hidden=false
          update()
          status('点击波形定位，拖动滑块微调。确认后替换当前车型语音。')
       }catch(err){
          if(serial===this.serial)status(err.message==='short'?'音频短于 0.1 秒，请换一段。':'没读到受支持的音轨。请换用 MP3、WAV 或带 AAC 音轨的短视频。')
       }
    }
    key('testClip').onclick=()=>preview(buffer,+from.value,+len.value)
    key('saveClip').onclick=async()=>{
       const bank=enable(),n=who(),serial=this.serial
       if(!buffer||!bank)return
       key('saveClip').disabled=true
       try{
          const url=await sliceAudio(buffer,+from.value,+len.value)
          if(serial!==this.serial)return
          const saved=await bank.install(n,url)
          if(serial!==this.serial)return
          show()
          status(CARS[n].name+(saved?'已使用本地选段，释放大招时播放。':'已临时替换。浏览器无法保存本次修改，关闭后将失效。'))
       }catch(err){
          if(this.serial===serial){key('saveClip').disabled=false;status(err.message||'截取失败，请换一段。')}
       }
    }
 }
}
