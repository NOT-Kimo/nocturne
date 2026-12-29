import { soundLevels } from './controls.js'
import { musicEditor } from './music.js'
import { clipCache } from './clips.js'
// The ocean and interaction recordings are embedded for offline playback.
import { strikes } from './storm.js'
import { proximity, frontAt, stormPeriod } from './environment.js'
import rain from './audio/rain.mp3'
import thunder from './audio/thunder.mp3'
import tide from './audio/tide.mp3'
import eclipse from './audio/eclipse.mp3'
import horn from './audio/horn.mp3'
import drop from './audio/drop.mp3'
import meteor from './audio/meteor.mp3'
import splash from './audio/splash.mp3'
import shower from './audio/shower.mp3'
import sunrise from './audio/sunrise.mp3'
import ember from './audio/ember.mp3'
import wishes from './audio/wishes.mp3'
import launch from './audio/launch.mp3'
import shell from './audio/shell.mp3'
import sparkle from './audio/sparkle.mp3'
import willow from './audio/willow.mp3'

// A broad, low wind bed and a narrower gust share a stereo noise source.
// Wind speed opens the filters. The mixer only changes their output level.
function breeze(ctx,output) {
  const buffer=ctx.createBuffer(2,ctx.sampleRate*6,ctx.sampleRate)
  for(let channel=0;channel<2;channel++) {
    const data=buffer.getChannelData(channel)
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
  }
  const source=ctx.createBufferSource()
  source.buffer=buffer
  source.loop=true
  const level=ctx.createGain()
  level.gain.value=0
  level.connect(output)
  const filters=[.65,2.3].map(q=>{
    const filter=ctx.createBiquadFilter()
    filter.type='bandpass'
    filter.Q.value=q
    source.connect(filter).connect(level)
    return filter
  })
  source.start()
  return (wind,rain,volume)=>{
    const t=ctx.currentTime
    const air=Math.min(2.4,wind*(1+.52*rain))
    const gust=.74+.17*Math.sin(.59*t)+.09*Math.sin(1.67*t)
    filters[0].frequency.setTargetAtTime(125+air*68,t,.35)
    filters[1].frequency.setTargetAtTime(225+air*gust*245,t,.54)
    level.gain.setTargetAtTime(.27*volume*gust*air,t,.3)
  }
}

export function soundscape() {
  const clips={tide,rain,thunder,eclipse,horn,drop,meteor,splash,shower,sunrise,fireworks:ember,lanterns:wishes,launch,shell,sparkle,willow}
  const btn=document.querySelector('#sound')
  const levels=soundLevels()
  let ctx, master, sea, tideTimer, nextWave=0, muted=false, paused=false
  let wind, sleepGain, fadePreview, sleepLevel=1
  const mixer=document.querySelector('#mixer')
  const voices=new Set()
  const cache=clipCache(async name=>{
    const encoded=clips[name]
    let bytes
    if(Uint8Array.fromBase64) bytes=Uint8Array.fromBase64(encoded)
    else {
      const binary=atob(encoded)
      bytes=new Uint8Array(binary.length)
      for(let i=0;i<bytes.length;i++) bytes[i]=binary.charCodeAt(i)
    }
    return ctx.decodeAudioData(bytes.buffer)
  })
  let generation=0
  const weather=new Map()
  let track, custom, appliedAt=0

  function state() {
    const enabled=!!ctx && !muted
    btn.setAttribute('aria-pressed',String(enabled))
    btn.title=btn.ariaLabel=enabled?'Mute all sound (M)':'Enable sound (M)'
    btn.querySelector('span').textContent=enabled?'Mute all':'Enable sound'
    mixer.toggleAttribute('data-active',enabled && !paused)
    if (!ctx) return
    if(paused || document.hidden) {
      stopMusic()
      stopWeather()
    }
    const quiet=muted || paused || document.hidden
    master.gain.setTargetAtTime(quiet?0:.78,ctx.currentTime,.07)
    if(!quiet && ctx.state!=='running') ctx.resume().catch(()=>{})
  }

  // Overlap alternate pieces of the field recording, including the encoder
  // padding, with equal-power fades. Schedule against the audio clock.
  const fadeIn = Float32Array.from({length:64},(_,i)=>Math.sin(i*Math.PI/126))
  const fadeOut = fadeIn.slice().reverse()
  function schedule(buffer) {
    const start=Math.max(nextWave,ctx.currentTime+.025)
    const source=ctx.createBufferSource(), level=ctx.createGain()
    source.buffer=buffer
    const end = start+buffer.duration
    source.connect(level).connect(sea)
    level.gain.setValueCurveAtTime(fadeIn,start,nextWave?3:1.3)
    level.gain.setValueCurveAtTime(fadeOut,end-3,3)
    source.start(start)
    nextWave=end-3
    clearTimeout(tideTimer)
    tideTimer=setTimeout(()=>schedule(buffer),Math.max(500,(nextWave-ctx.currentTime-6)*1000))
  }

  function unlock() {
    if(muted || !window.AudioContext) return
    if(!ctx) {
      ctx=new AudioContext()
      master=ctx.createGain()
      master.gain.value=0
      sea=ctx.createGain()
      sea.gain.value=.54*levels.ocean
      sea.connect(master)
      const limit=ctx.createDynamicsCompressor()
      limit.threshold.value=-9
      limit.ratio.value=5
      sleepGain=ctx.createGain()
      sleepGain.gain.value=sleepLevel
      master.connect(limit).connect(sleepGain).connect(ctx.destination)
      wind=breeze(ctx,master)
      cache.load('tide').ready.then(buffer=>{if(buffer) schedule(buffer)})
    }
    state()
  }
  function toggle() {
    muted=!!ctx && !muted
    if(!muted) unlock()
    state()
  }
  btn.addEventListener('click',toggle)
  document.querySelector('#ocean').addEventListener('input',()=>{if(!ctx) unlock()})
  document.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()==='m' && !e.repeat && !e.metaKey && !e.ctrlKey) toggle()
  })
  document.addEventListener('visibilitychange',state)
  mixer.hidden=!window.AudioContext
  state()

  async function play(name,pan=0,gain=1,rate=1) {
    if(!ctx || muted || paused || document.hidden || voices.size>=24) return
    const request=generation
    const buffer=await cache.load(name).ready
    if(!buffer || request!==generation || muted || paused || document.hidden || voices.size>=24) return
    const source=ctx.createBufferSource(), level=ctx.createGain(), stereo=ctx.createStereoPanner()
    source.buffer=buffer
    source.playbackRate.value=rate
    const now=ctx.currentTime, end=now+buffer.duration/rate
    const trim={splash:.46,meteor:.64,horn:.82,eclipse:.94}
    level.gain.setValueAtTime(gain*(trim[name]??1),now)
    level.gain.setValueAtTime(gain*(trim[name]??1),end-(name==='eclipse'?2.2:.23))
    level.gain.linearRampToValueAtTime(0,end)
    stereo.pan.value=Math.max(-1,Math.min(1,pan))
    source.connect(level).connect(stereo).connect(master)
    voices.add(source)
    source.onended=()=>voices.delete(source)
    source.start()
  }

  // Vary the pitch and weight of each report. Low fans have a lighter
  // pop, leaving room for the music and the rolling echoes of high shells.
  function firework(pan,kind,size) {
    const variation=.9+Math.random()*.21
    if(kind==='launch') return play('launch',pan,.19,variation*1.08)
    const small=kind==='pearl'
    const heavy=kind==='willow'
    const pop=Math.random()<.5?'sparkle':'shell'
    const weight=Math.min(1,size/190)
    play(pop,pan,small ? .20 : .32+.13*weight,variation*(small ? 1.24 : 1.02-.21*weight))
    if(heavy || (!small && weight>.72)) {
      play('willow',pan*.68,heavy ? .20 : .12,.96*variation)
    }
  }

  function stopMusic() {
    if(!track) return
    const now=ctx.currentTime
    track.level.gain.setTargetAtTime(0,now,.07)
    track.source.stop(now+.4)
    track=null
  }

  function stopWeather(keepRain=false) {
    for(const [id,{source,level}] of weather) {
      if(keepRain && id==='rain') continue
      level.gain.setTargetAtTime(0,ctx.currentTime,keepRain ? .24 : .06)
      source.stop(ctx.currentTime+(keepRain?1.3:.34))
      weather.delete(id)
    }
  }

  // The chapter clock also positions thunder tails when seeking or resuming.
  // Each bolt has an acoustic delay, a bearing and a distance-dependent rolloff.
  function syncWeather(clock,intensity,speed) {
    if(ctx && !paused && !document.hidden) wind(speed,intensity,levels.windVolume)
    if(!ctx || paused || document.hidden || !clock) {
      if(weather.size) stopWeather()
      return
    }
    const {time,flashes,free,live}=clock
    const now=ctx.currentTime
    function layer(id,buffer,age,rate,gain,pan,cutoff) {
      const loop=id==='rain'
      if(!buffer || age<0 || (!loop && age*rate>=buffer.duration)) return
      let voice=weather.get(id)
      if(voice && Math.abs(now-voice.start-age)>.42) {
        voice.level.gain.setTargetAtTime(0,now,.04)
        voice.source.stop(now+.2)
        voice=null
      }
      if(!voice) {
        const source=ctx.createBufferSource(), level=ctx.createGain()
        const filter=ctx.createBiquadFilter(), stereo=ctx.createStereoPanner()
        filter.frequency.value=cutoff
        stereo.pan.value=pan
        level.gain.value=0
        source.buffer=buffer
        source.loop=loop
        source.playbackRate.value=rate
        source.connect(filter).connect(stereo).connect(level).connect(master)
        source.start(now,(age*rate)%buffer.duration)
        voice={source,level,start:now-age}
        weather.set(id,voice)
        source.onended=()=>{if(weather.get(id)===voice)weather.delete(id)}
      }
      voice.level.gain.setTargetAtTime(gain,now,loop ? .22 : .065)
    }
    const rain=cache.load('rain').buffer
    if(intensity>0 || weather.has('rain')) layer('rain',rain,time,1,intensity*levels.rainVolume*1.35,.03,16300)
    if(flashes===null) return stopWeather(true)
    const thunder=cache.load('thunder').buffer
    strikes.forEach(([at,x,height,power],i)=>{
      const since=flashes-at
      if(since<0) return
      const age=free?since%stormPeriod:since
      const when=flashes-age
      const near=live?proximity(when):1
      const delay=(height?1.42+(1.12-power)*4.5:4.3)+4*(1-near)
      const rate=.72+.21*Math.sin(i*1.75)+.09*power
      const strength=(height ? .76 : .36)*power*(free?1:Math.min(1,(60-time)/2))
      const gain=live?(.25+.75*near)*Math.min(1,frontAt(when).cover*4):1
      if(gain>0) layer(i,thunder,age-delay,rate,strength*gain*levels.thunderVolume,x*2.1,height?470+near*(430+power**4*5100):360)
    })
  }

  function clearPlayback() {
    generation++
    stopWeather()
    stopMusic()
    for(const source of voices) source.stop()
    voices.clear()
  }
  function setupMusic(guide) {
    fadePreview=musicEditor(guide,song=>{
      stopMusic()
      custom=song
      appliedAt=guide.elapsed??0
    })
  }
  function customTime(guide) {
    if(!custom || !guide.engaged) return null
    const {scope}=custom
    let first=0
    if(scope==='finale') {
      if(guide.showTime===null && guide.lanternTime===null) return null
      first=guide.finale
    } else if(scope!=='tour') {
      if(scope!==guide.scene) return null
      first=guide.elapsed-guide.sceneTime
    }
    if(guide.elapsed<appliedAt) appliedAt=0
    return guide.elapsed-Math.max(guide.from,first,appliedAt)
  }

  function original(name) {
    if(!name || name==='storm' || custom?.scope==='tour' || custom?.scope===name) return
    if(custom?.scope==='finale' && (name==='fireworks'||name==='lanterns')) return
    return name
  }
  // Keep just the current score and a short lookahead across chapter cuts.
  // Starting a show directly also requests its score during the startup wait.
  function musicReady(guide) {
    if(!ctx || muted || !levels.music) return true
    const name=original(guide.scene)
    const ready=!name || cache.load(name).buffer
    return ctx.currentTime>0 && !!ready
  }
  // Follow the camera's clock. Seeking on resume also covers a late decode,
  // returning from a background tab, or enabling sound partway through.
  function syncShow(guide) {
    // Scrubbing pauses playback. Only decode the destination on release.
    if(!ctx || paused || document.hidden) return
    const songTime=customTime(guide)
    const song=songTime===null ? null : custom
    const seconds=songTime ?? guide.sceneTime
    const current=original(guide.scene), next=original(guide.upcoming)
    cache.keepScores(current,next)
    if(!muted && next) cache.load(next)
    const score=song?.buffer ?? (current && !muted && cache.load(current).buffer)
    const start=song?.offset??0
    if(!score || seconds===null || (!song?.loop && start+seconds>=score.duration)) {
      stopMusic()
      return
    }
    const now=ctx.currentTime
    if(track && (track.source.buffer!==score || Math.abs(now-track.start-seconds)>.32)) stopMusic()
    if(!track) {
      const source=ctx.createBufferSource(), level=ctx.createGain()
      source.buffer=score
      level.gain.value=0
      source.connect(level).connect(master)
      const elapsed=seconds<.12 ? 0 : seconds
      source.loop=!!song?.loop
      source.loopStart=start
      source.loopEnd=score.duration
      source.start(now,start+elapsed%(score.duration-start))
      track={source,level,start:now-elapsed,volume:-1}
    }
    if(track.volume!==levels.music) {
      track.volume=levels.music
      track.level.gain.setTargetAtTime(track.volume,now,.06)
    }
  }

  function update(viewY,shade,freeze) {
    if(paused!==freeze) { paused=freeze; state() }
    if(ctx && !paused) {
      const target=(.64-.31*viewY-.21*shade)*levels.ocean*(track && levels.music>0 ? .5 : 1)
      if(Math.abs(target-sea.gain.value)>.002) sea.gain.setTargetAtTime(target,ctx.currentTime,.12)
    }
  }
  return {unlock,play,firework,syncWeather,syncShow,update,clearPlayback,setupMusic,
    fade(level) {
      sleepLevel=level
      fadePreview?.(level)
      if(sleepGain) sleepGain.gain.setTargetAtTime(level,ctx.currentTime,.12)
    },
    get fullTourMusic(){return custom?.scope==='tour'},
    restart() { appliedAt=0; clearPlayback() },
    musicReady
  }
}
