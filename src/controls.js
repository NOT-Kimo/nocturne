// Scene preferences survive a reload where the browser allows local storage.
function preference(name, valid, fallback) {
  const key='nocturne.'+name
  let value=fallback
  try {
    const saved=localStorage.getItem(key)
    if(saved!==null && valid(saved)) value=saved
  } catch { /* Private windows may refuse storage. */ }
  return {
    get value(){ return value },
    set value(v) {
      value=v
      try { localStorage.setItem(key,v) } catch { /* The session still works. */ }
    }
  }
}

export function cinematicBars() {
  const button=document.querySelector('#cinema')
  const pref=preference('cinema',v=>v==='true'||v==='false','false')
  function display() {
    button.setAttribute('aria-pressed',pref.value)
    document.body.classList.toggle('cinematic',pref.value==='true')
  }
  function toggle() {
    pref.value=String(pref.value!=='true')
    display()
  }
  display()
  button.addEventListener('click',toggle)
  return toggle
}

export function dock(wake) {
  const nav=document.querySelector('nav')
  const hide=document.querySelector('#hide-ui')
  const restore=document.querySelector('#restore-ui')
  let open
  function close(focus=false) {
    if(!open) return
    const trigger=open.previousElementSibling
    trigger.setAttribute('aria-expanded','false')
    open.hidden=true
    open=null
    if(focus) trigger.focus({preventScroll:true})
  }
  for(const panel of nav.querySelectorAll('.panel')) {
    const trigger=panel.previousElementSibling
    trigger.addEventListener('click',()=>{
      const show=panel.hidden
      close()
      if(!show) return
      open=panel
      trigger.setAttribute('aria-expanded','true')
      panel.hidden=false
      panel.scrollTop=0
    })
    panel.querySelector('header button').addEventListener('click',()=>close(true))
  }
  nav.addEventListener('click',e=>{
    if(e.target.closest('#scenes-panel .row-button,#home')) close(true)
    if(e.target.closest('#tour,#sound')) close()
    wake()
  })
  document.addEventListener('pointerdown',e=>{
    if(!nav.contains(e.target)) close()
  })
  document.addEventListener('focusin',e=>{
    if(!nav.contains(e.target) && !e.target.closest('dialog')) close()
  })
  function visible(show) {
    close()
    document.body.classList.toggle('ui-hidden',!show)
    if(show) hide.focus({preventScroll:true})
    else document.querySelector('canvas').focus({preventScroll:true})
    wake()
  }
  hide.addEventListener('click',()=>visible(false))
  restore.addEventListener('click',()=>visible(true))
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    const hidden=document.body.classList.contains('ui-hidden')
    if(e.key.toLowerCase()==='h' || (hidden && e.key==='Escape')) visible(hidden)
    else if(e.key==='Escape') close(true)
  })
  nav.addEventListener('keydown',e=>{
    if(e.target.matches('input') &&
      ['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End',' ','Enter'].includes(e.key)) e.stopPropagation()
  })
}

export function shootingStars() {
  const choices=Array.from(document.querySelectorAll('#star-modes button'))
  const pref=preference('stars',v=>choices.some(c=>c.value===v),'random')
  function select(mode) {
    pref.value=mode
    for(const item of choices) item.setAttribute('aria-pressed',String(item.value===mode))
  }
  select(pref.value)
  choices.forEach(item=>item.addEventListener('click',()=>select(item.value)))
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if(['1','2','3'].includes(e.key)) select(choices[Number(e.key)-1].value)
  })
  // Decide once at launch. Settings never change an existing star in flight.
  return ()=>pref.value==='water' || (pref.value==='random' && Math.random()<.5)
}

function sliders(panel,scale) {
  const levels={}
  for(const input of panel.querySelectorAll('input[type=range]')) {
    const pref=preference(input.name,v=>+v>=+input.min && +v<=+input.max,input.defaultValue)
    input.value=pref.value
    function change() {
      pref.value=input.value
      levels[input.name]=+input.value/scale
      input.parentElement.querySelector('output').value=input.value+'%'
      input.setAttribute('aria-valuetext',input.value+' percent')
      input.style.setProperty('--level',input.value+'%')
    }
    change()
    input.addEventListener('input',change)
  }
  return levels
}

export function soundLevels() {
  const panel=document.querySelector('#ocean')
  panel.hidden=!window.AudioContext
  return sliders(panel,75)
}

export function weatherControl(guide,activate) {
  const button=document.querySelector('#weather')
  const choices=document.querySelectorAll('#conditions button, #living')
  const panel=document.querySelector('#weather-levels')
  const note=document.querySelector('#weather-note')
  const views=document.querySelectorAll('#weather-panel .views button')
  const skies=document.querySelectorAll('#skies button')
  const cycle=document.querySelector('#cycle input')
  const air=document.querySelector('#air-view .levels')
  const status=document.querySelector('#living [role=status]')
  const levels=sliders(document.querySelector('#weather-panel'),100)
  // Start clear on each visit. Lightning is always an explicit choice.
  let mode='clear', time='midnight', view='weather-view'
  function display(engaged) {
    const storm=mode==='storm'||mode==='live'
    button.toggleAttribute('data-active',!engaged && (mode!=='clear'||time!=='midnight'||cycle.checked))
    for(const choice of choices) choice.setAttribute('aria-pressed',String(!engaged && choice.value===mode))
    for(const sky of skies) sky.setAttribute('aria-pressed',String(!engaged && sky.value===time))
    panel.hidden=engaged || mode==='clear'
    const visible={clouds:mode==='cloudy',rain:mode==='rain'||storm,lightning:storm}
    for(const input of panel.querySelectorAll('input')) input.parentElement.hidden=!visible[input.name]
    if(engaged || mode!=='live') report('')
    note.textContent=engaged?'Changing the environment ends playback.':
      view==='time-view'?'The sky and sea change together. Weather stays on.':
      view==='air-view'?'Moon brightness is visible at night.':
      mode==='live'?'Lightning starts in the distance. Rain builds, then clears. The cycle repeats.':
      storm?'Thunder and lightning continue until you change the weather.':
      'Weather stays on while you explore. Shows use their own skies.'
  }
  function report(label='') {
    if(status.textContent!==label) status.textContent=label
  }
  function apply() {
    guide.cancel()
    activate(mode)
    display(false)
  }
  function selectTime(value) {
    time=value
    display(false)
  }
  for(const item of views) item.addEventListener('click',()=>{
    view=item.getAttribute('aria-controls')
    for(const tab of views) {
      tab.setAttribute('aria-pressed',String(tab===item))
      document.getElementById(tab.getAttribute('aria-controls')).hidden=tab!==item
    }
    display(guide.engaged)
  })
  for(const choice of choices) choice.addEventListener('click',()=>{
    mode=choice.value
    apply()
  })
  for(const sky of skies) sky.addEventListener('click',()=>{
    time=sky.value
    apply()
  })
  cycle.addEventListener('change',apply)
  panel.addEventListener('input',apply)
  air.addEventListener('input',apply)
  document.querySelector('#reset-air').addEventListener('click',()=>{
    for(const input of air.querySelectorAll('input')) {
      input.value=input.defaultValue
      input.dispatchEvent(new Event('input'))
    }
    apply()
  })
  display(false)
  return {levels,display,report,selectTime,get mode(){return mode},get time(){return time},get cycle(){return cycle.checked}}
}

// Keep a wish in memory only while it is crossing the sky.
export function wishControl(guide) {
  const button=document.querySelector('#wish')
  const dialog=document.querySelector('#wish-form').closest('dialog')
  const form=document.querySelector('#wish-form')
  const input=document.querySelector('#message')
  const release=document.querySelector('#release')
  const caption=document.querySelector('#wish-text')
  let resume=false, released=null
  button.addEventListener('click',()=>{
    resume=guide.playing
    if(resume) guide.pauseResume()
    dialog.showModal()
  })
  // Text entry must never trigger navigation, sound, or star shortcuts.
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.target===input && e.key==='Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      if(!release.disabled) form.requestSubmit()
    }
  })
  input.addEventListener('input',()=>{ release.disabled=!input.value.trim() })
  form.addEventListener('submit',e=>{
    e.preventDefault()
    if(!input.value.trim()) return
    released=guide.lanternTime
    caption.textContent=input.value.trim()
    caption.style.opacity=0
    resume=true
    button.hidden=true
    dialog.close()
  })
  document.querySelector('#dismiss').addEventListener('click',()=>dialog.close())
  dialog.addEventListener('close',()=>{
    input.value=''
    release.disabled=true
    if(resume && guide.engaged && !guide.playing) guide.pauseResume()
  })
  return {
    get released(){return released},
    update(seconds) {
      if(released!==null && (seconds===null || seconds-released>=12 || seconds<released)) {
        released=null
        caption.textContent=''
      }
      button.hidden=seconds===null || seconds<2 || seconds>52 || released!==null
    },
    follow(canvas,position,opacity) {
      const bounds=canvas.getBoundingClientRect()
      caption.style.left=(.5+.5*position.x)*bounds.width+'px'
      caption.style.top=Math.min(bounds.top+(.5-.5*position.y)*bounds.height,
        bounds.bottom-caption.offsetHeight-14)+'px'
      caption.style.opacity=opacity
    }
  }
}
