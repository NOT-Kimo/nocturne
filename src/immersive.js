import { preference } from './controls.js'
import { timestamp } from './playback.js'

export function fadeAt(remaining) {
  const fraction=Math.max(0,Math.min(1,remaining/60000))
  return fraction*fraction*(3-2*fraction)
}

export function immersive(sounds) {
  const body=document.body
  const shade=document.getElementById('shade')
  const settings=document.getElementById('settings')
  const cancel=document.getElementById('cancel-sleep')
  const output=document.getElementById('countdown')
  const durations=document.querySelectorAll('#durations button')
  let idle, deadline=0, timer, sleeping=false, level=1
  function toggle(id) {
    const button=document.getElementById(id)
    const pref=preference(id,v=>v==='true'||v==='false','false')
    button.setAttribute('aria-checked',pref.value)
    button.addEventListener('click',()=>{
      pref.value=String(pref.value!=='true')
      button.setAttribute('aria-checked',pref.value)
      indicator()
    })
    return pref
  }
  const hide=toggle('auto-hide'), drift=toggle('drift-camera')
  function indicator() {
    settings.toggleAttribute('data-active',!!deadline||hide.value==='true'||drift.value==='true')
  }
  function activity() {
    clearTimeout(idle)
    body.classList.remove('immersed')
    if(hide.value==='true') idle=setTimeout(()=>{
      if(document.querySelector('dialog[open],.panel:not([hidden]),nav :focus-visible,#timeline :focus-visible,input:active')) return
      body.classList.add('immersed')
    },4000)
  }
  function wake(e) {
    if(sleeping) {
      if(e.type!=='keydown' && e.type!=='pointerdown') return
      e.preventDefault()
      e.stopImmediatePropagation()
      start(0)
    } else if(body.classList.contains('immersed') && e.type==='pointerdown') {
      // The first tap brings back the dock without cancelling a tour.
      e.stopImmediatePropagation()
      e.preventDefault()
    }
    activity()
  }
  for(const event of ['pointermove','pointerdown','keydown','wheel','focusin']) {
    document.addEventListener(event,wake,true)
  }
  document.addEventListener('click',activity)
  for(const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close',activity)
  indicator()
  activity()

  function fade(next) {
    if(next===level) return
    level=next
    sounds.fade(level)
    shade.hidden=level===1
    shade.style.opacity=1-level
    body.style.setProperty('--sleep-light',level)
  }
  function tick() {
    if(!deadline) return
    const remaining=Math.max(0,deadline-Date.now())
    output.value=timestamp(Math.ceil(remaining/1000))
    fade(fadeAt(remaining))
    if(remaining===0) {
      clearInterval(timer)
      sleeping=true
      body.classList.add('sleeping')
    }
  }
  function start(minutes) {
    clearInterval(timer)
    deadline=minutes?Date.now()+minutes*60000:0
    sleeping=false
    body.classList.remove('sleeping')
    fade(1)
    output.value='Off'
    cancel.hidden=!minutes
    for(const b of durations) b.setAttribute('aria-pressed',String(+b.value===minutes))
    indicator()
    if(minutes) {
      tick()
      timer=setInterval(tick,250)
    }
  }
  for(const button of durations) button.addEventListener('click',()=>start(+button.value))
  cancel.addEventListener('click',()=>start(0))
  document.addEventListener('visibilitychange',tick)
  return {
    get sleeping(){return sleeping},
    get drift(){return drift.value==='true'}
  }
}
