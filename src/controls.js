// A disposable first visit for local reviews. Never load or persist the personal pier.
export function practice() {
  return typeof location!=='undefined' && new URLSearchParams(location.search).get('fresh')==='1'
}

// Scene preferences survive a reload where the browser allows local storage.
export function preference(name, valid, fallback) {
  const key='nocturne.'+name
  let value=fallback
  if(name.startsWith('pier.') && practice()) return {value}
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
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  for(const views of nav.querySelectorAll('.views')) {
    const tabs=Array.from(views.children)
    views.style.setProperty('--count',tabs.length)
    tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{
      views.style.setProperty('--tab',i)
      for(const button of tabs) {
        button.setAttribute('aria-pressed',String(button===tab))
        const page=document.getElementById(button.getAttribute('aria-controls'))
        page.hidden=button!==tab
        if(!page.hidden && !reduced.matches) page.animate([
          {opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}
        ],{duration:300,easing:'ease-out'})
      }
    }))
  }
  // Measure before the click changes a tab or reveals extra controls.
  let previousHeight
  nav.addEventListener('click',e=>{
    previousHeight=open?.contains(e.target)?open.offsetHeight:0
  },true)
  function close(focus=false) {
    if(!open) return
    const trigger=open.previousElementSibling
    trigger.setAttribute('aria-expanded','false')
    open.hidden=true
    open.dispatchEvent(new Event('panelclose'))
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
      const offset=trigger.offsetTop+trigger.offsetHeight/2-nav.offsetHeight/2
      panel.style.setProperty('--from',offset+'px')
    })
    panel.querySelector('header button').addEventListener('click',()=>close(true))
  }
  nav.addEventListener('click',e=>{
    if(e.target.closest('#scenes-panel .row-button,#home')) close(true)
    if(e.target.closest('#tour')) close()
    if(open && previousHeight && !reduced.matches) {
      const height=open.offsetHeight
      if(height!==previousHeight) open.animate([
        {height:previousHeight+'px',overflow:'hidden'},{height:height+'px',overflow:'hidden'}
      ],{duration:280,easing:'cubic-bezier(.22,.8,.25,1)'})
    }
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

function sliders(panel,scale,global=()=>true) {
  const levels={}
  for(const input of panel.querySelectorAll('input[type=range]')) {
    const pref=preference(input.name,v=>+v>=+input.min && +v<=+input.max,input.defaultValue)
    input.value=pref.value
    function change() {
      if(global()) pref.value=input.value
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
  const root=document.querySelector('#weather-panel')
  const choices=document.querySelectorAll('#conditions button, #living')
  const panel=document.querySelector('#weather-levels')
  const note=document.querySelector('#weather-note')
  const views=document.querySelectorAll('#weather-panel .views button')
  const skies=document.querySelectorAll('#skies button')
  const cycle=document.querySelector('#cycle input')
  const air=document.querySelector('#air-view .levels')
  const status=document.querySelector('#living [role=status]')
  let context=null, ocean, personal
  const temporary=new WeakMap()
  const levels=sliders(root,100,()=>!context)
  const inputs=Array.from(root.querySelectorAll('input[type=range]'))
  const saved=preference('pier.sky',()=>true,'')
  try { personal=JSON.parse(saved.value) } catch { /* First visit. */ }
  // Start clear on each visit. Lightning is always an explicit choice.
  let mode='clear', time='midnight', view='weather-view'
  // Preview borrows the recipient's opening sky. Restore the editor's
  // weather and clock independently unless the viewer changes them.
  let previous, previousTime
  function snapshot() {
    return {mode:previous??mode,time:previousTime?.time??time,cycle:previousTime?.cycle??cycle.checked,values:Object.fromEntries(inputs.map(s=>[s.name,+s.value]))}
  }
  function rememberSky() {
    if(context!=='home') return
    personal=snapshot()
    saved.value=JSON.stringify(personal)
  }
  function pierContext(next) {
    if(next===context) return
    if(!context) ocean=snapshot()
    if(context && context!=='home') temporary.set(context,snapshot())
    const sky=next==='home'?personal:next?temporary.get(next):ocean
    previous=previousTime=undefined
    mode=Array.from(choices).some(b=>b.value===sky?.mode)?sky.mode:ocean.mode
    time=Array.from(skies).some(b=>b.value===sky?.time)?sky.time:ocean.time
    cycle.checked=typeof sky?.cycle==='boolean'?sky.cycle:ocean.cycle
    // Keep personal levels out of global storage even during restoration.
    context='restoring'
    for(const input of inputs) {
      const value=sky?.values?.[input.name]
      input.value=Number.isFinite(value)?value:ocean.values[input.name]
      input.dispatchEvent(new Event('input'))
    }
    context=next
    display(guide.engaged)
  }
  function pierWeather(rain,preview=false) {
    if(preview || rain) {
      previous??=mode
      mode=rain?'rain':'clear'
    } else if(previous!==undefined) {
      mode=previous
      previous=undefined
    }
    if(preview) {
      previousTime??={time,cycle:cycle.checked}
      time='midnight'
      cycle.checked=false
    } else if(previousTime) {
      time=previousTime.time
      cycle.checked=previousTime.cycle
      previousTime=undefined
    }
    display(guide.engaged)
  }
  function setMode(value) {
    previous=undefined
    mode=value
    root.dispatchEvent(new Event('modechange'))
  }
  function display(engaged) {
    const storm=mode==='storm'||mode==='live'
    button.toggleAttribute('data-active',!engaged && (mode!=='clear'||time!=='midnight'||cycle.checked))
    button.dataset.mode=engaged?'clear':mode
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
    rememberSky()
    root.dispatchEvent(new Event('environmentchange'))
  }
  function selectTime(value) {
    time=value
    display(false)
  }
  for(const item of views) item.addEventListener('click',()=>{
    view=item.getAttribute('aria-controls')
    display(guide.engaged)
  })
  for(const choice of choices) choice.addEventListener('click',()=>{
    setMode(choice.value)
    apply()
  })
  for(const sky of skies) sky.addEventListener('click',()=>{
    previousTime=undefined
    time=sky.value
    apply()
  })
  cycle.addEventListener('change',()=>{ previousTime=undefined; apply() })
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
  function restore(item) {
    previousTime=undefined
    setMode(item.mode)
    time=item.time
    cycle.checked=item.cycle
    apply()
  }
  return {levels,display,report,selectTime,restore,pierWeather,pierContext,rememberSky,get mode(){return mode},get time(){return time},get cycle(){return cycle.checked}}
}

// Keep a wish in memory only while it is crossing the sky.
export function wishControl(guide,onPierRelease) {
  const button=document.querySelector('#wish')
  const dialog=document.querySelector('#wish-form').closest('dialog')
  const form=document.querySelector('#wish-form')
  const input=document.querySelector('#message')
  const release=document.querySelector('#release')
  const caption=document.querySelector('#wish-text')
  let resume=false, released=null, pierTime=null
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
    released=pierTime??guide.lanternTime
    if(pierTime!==null) onPierRelease()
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
    if(pierTime!==null) document.querySelector('canvas').focus()
  })
  return {
    get released(){return released},
    get open(){return dialog.open},
    resetPier() {
      if(pierTime===null) return
      if(dialog.open) dialog.close()
      pierTime=released=null
      caption.textContent=''
      button.hidden=true
    },
    pierAge(time){return pierTime===null || released===null || time-released>=12 ? null : time-released},
    update(seconds,time=null) {
      const changed=(time===null)!==(pierTime===null)
      pierTime=time
      const now=time??seconds
      if(released!==null && (changed || now===null || now-released>=12 || now<released)) {
        released=null
        caption.textContent=''
      }
      button.hidden=released!==null || time===null && (seconds===null || seconds<2 || seconds>52)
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
