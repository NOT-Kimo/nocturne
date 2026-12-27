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

export function shootingStars() {
  const toggle=document.querySelector('#stars')
  const menu=document.querySelector('#star-modes')
  const choices=Array.from(menu.querySelectorAll('button'))
  const pref=preference('stars',v=>choices.some(c=>c.value===v),'random')
  function showMenu(open) {
    toggle.setAttribute('aria-expanded',String(open))
    menu.hidden=!open
  }
  function select(mode) {
    pref.value=mode
    for(const item of choices) item.setAttribute('aria-pressed',String(item.value===mode))
    const label=choices.find(c=>c.value===mode).textContent.trim()
    toggle.dataset.mode=mode
    toggle.ariaLabel='Shooting stars, '+label
    toggle.title='Shooting stars · '+label+' (1 / 2 / 3)'
    showMenu(false)
  }
  select(pref.value)
  toggle.addEventListener('click',()=>{
    showMenu(menu.hidden)
    if(!menu.hidden) choices.find(c=>c.value===pref.value).focus({preventScroll:true})
  })
  choices.forEach(item=>item.addEventListener('click',()=>{
    select(item.value)
    toggle.focus({preventScroll:true})
  }))
  document.addEventListener('pointerdown',e=>{
    if(!toggle.contains(e.target) && !menu.contains(e.target)) showMenu(false)
  })
  document.addEventListener('focusin',e=>{
    if(e.target!==toggle && !menu.contains(e.target)) showMenu(false)
  })
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if(e.key==='Escape' && !menu.hidden) {
      showMenu(false)
      toggle.focus()
    }
    if(['1','2','3'].includes(e.key)){
      const fromMenu=menu.contains(document.activeElement)
      select(choices[Number(e.key)-1].value)
      if(fromMenu) toggle.focus({preventScroll:true})
    }
  })
  // Decide once at launch. Settings never change an existing star in flight.
  return ()=>pref.value==='water' || (pref.value==='random' && Math.random()<.5)
}

export function soundLevels(button) {
  const panel=document.querySelector('#ocean')
  const starMenu=document.querySelector('#star-modes')
  const levels={}
  for(const input of panel.querySelectorAll('input')) {
    const pref=preference(input.name,v=>Number.isFinite(+v) && +v>=0 && +v<=100,input.defaultValue)
    input.value=pref.value
    function change() {
      pref.value=input.value
      levels[input.name]=+input.value/75
      input.parentElement.querySelector('output').value=input.value+'%'
      input.setAttribute('aria-valuetext',input.value+' percent')
      input.style.setProperty('--level',input.value+'%')
    }
    change()
    input.addEventListener('input',change)
  }
  panel.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End',' '].includes(e.key)) e.stopPropagation()
  })
  button.addEventListener('click',()=>{panel.hidden=false})
  button.addEventListener('pointerenter',e=>{
    if(e.pointerType==='mouse' && starMenu.hidden) panel.hidden=false
  })
  button.addEventListener('focus',()=>{ panel.hidden=false })
  document.addEventListener('pointerdown',e=>{
    if(!button.contains(e.target) && !panel.contains(e.target)) panel.hidden=true
  })
  document.addEventListener('focusin',e=>{
    if(e.target!==button && !panel.contains(e.target)) panel.hidden=true
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !panel.hidden) {
      button.focus()
      panel.hidden=true
    }
  })
  let dismiss
  const wrap=button.parentElement
  wrap.addEventListener('pointerleave',e=>{
    if(e.pointerType!=='mouse') return
    dismiss=setTimeout(()=>{if(!panel.querySelector(':focus-visible')) panel.hidden=true},480)
  })
  wrap.addEventListener('pointerenter',()=>clearTimeout(dismiss))
  return levels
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
