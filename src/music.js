import { timestamp } from './playback.js'

// The same decoded samples feed preview and playback. No file paths or audio
// are persisted, and cancelling leaves the current soundtrack untouched.
export function musicEditor(guide,apply) {
  const byId=id=>document.getElementById(id)
  const button=byId('music'), dialog=byId('music-editor')
  const picker=byId('song-file'), choose=byId('choose-song')
  const settings=byId('song-settings'), info=byId('song-info'), warning=byId('song-warning')
  const start=byId('song-start'), slider=byId('song-offset'), position=byId('song-position')
  const play=byId('preview'), scope=byId('music-scope'), loop=byId('repeat-song')
  const save=byId('apply-song'), restore=byId('restore-score')
  let current=null, draft, resume, generation=0, preview, timer, context
  let previewGain, sleepLevel=1
  button.hidden=!window.AudioContext
  function readStart() {
    const parts=start.value.trim().match(/^(?:(\d+):([0-5]?\d)|(\d+))$/)
    if(!parts) return NaN
    return parts[3]!==undefined ? Number(parts[3]) : 60*Number(parts[1])+Number(parts[2])
  }
  function showTime(t) {
    position.textContent=timestamp(t)+' / '+timestamp(draft.buffer.duration)
  }
  function validate() {
    const offset=readStart()
    const valid=Number.isFinite(offset) && offset<draft.buffer.duration
    if(valid) {
      slider.value=offset
      slider.setAttribute('aria-valuetext',timestamp(offset))
      showTime(offset)
    }
    start.setAttribute('aria-invalid',String(!valid))
    warning.textContent=valid ? '' : 'Enter a time within the song, such as 1:20 or 80 seconds.'
    play.disabled=save.disabled=!valid
    return valid
  }
  function stopPreview() {
    if(!preview) return
    clearInterval(timer)
    preview.onended=null
    preview.stop()
    preview=null
    play.textContent='Preview'
    showTime(+slider.value)
  }
  play.addEventListener('click',()=>{
    if(preview) return stopPreview()
    if(!validate()) return
    context??=new AudioContext()
    context.resume().catch(()=>{})
    preview=context.createBufferSource()
    preview.buffer=draft.buffer
    previewGain=context.createGain()
    previewGain.gain.value=.65*sleepLevel
    preview.connect(previewGain).connect(context.destination)
    const offset=readStart(), now=context.currentTime
    preview.onended=stopPreview
    preview.start(now,offset)
    play.textContent='Stop preview'
    timer=setInterval(()=>showTime(Math.min(draft.buffer.duration,offset+context.currentTime-now)),150)
  })
  start.addEventListener('input',()=>{stopPreview();validate()})
  start.addEventListener('change',()=>{if(validate()) start.value=timestamp(readStart())})
  slider.addEventListener('input',()=>{
    stopPreview()
    start.value=timestamp(+slider.value)
    validate()
  })
  function show(song) {
    draft=song
    settings.hidden=!draft
    warning.textContent=''
    choose.textContent=draft?'Choose another file':'Choose audio file'
    info.textContent=draft?.name ?? 'Play your song for the whole tour or just the scenes you choose.'
    save.disabled=!draft
    byId('song-actions').hidden=!draft
    restore.hidden=!current
    if(!draft) return
    start.value=timestamp(draft.offset)
    slider.max=Math.ceil(draft.buffer.duration)-1
    loop.checked=draft.loop
    scope.value=draft.scope
    validate()
  }
  choose.addEventListener('click',()=>{
    stopPreview()
    picker.click()
  })
  picker.addEventListener('change',async()=>{
    const file=picker.files[0]
    if(!file) return
    picker.value=''
    const request=++generation
    info.textContent='Opening '+file.name+'…'
    warning.textContent=''
    settings.hidden=save.disabled=true
    try {
      const decoder=new OfflineAudioContext(2,1,44100)
      const buffer=await decoder.decodeAudioData(await file.arrayBuffer())
      if(request===generation) show({buffer,name:file.name,offset:0,scope:'tour',loop:true})
    } catch {
      if(request!==generation) return
      show(current)
      warning.textContent='Could not open that file. Try a playable MP3 or WAV.'
    }
  })
  function select(song) {
    current=song
    apply(song)
    button.toggleAttribute('data-active',!!song)
    button.title=song?'Custom music · '+song.name:'Custom music'
    dialog.close()
  }
  save.addEventListener('click',()=>{
    if(draft && validate()) select({...draft,offset:readStart(),scope:scope.value,loop:loop.checked})
  })
  restore.addEventListener('click',()=>select(null))
  button.addEventListener('click',()=>{
    resume=guide.playing
    if(resume) guide.pauseResume()
    show(current)
    dialog.showModal()
  })
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  byId('music-close').addEventListener('click',()=>dialog.close())
  dialog.addEventListener('close',()=>{
    generation++
    stopPreview()
    context?.close()
    context=null
    draft=null
    if(resume && guide.engaged && !guide.playing) guide.pauseResume()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stopPreview()})
  return level=>{
    sleepLevel=level
    if(!level) stopPreview()
    else if(preview) previewGain.gain.setTargetAtTime(.65*level,context.currentTime,.12)
  }
}

