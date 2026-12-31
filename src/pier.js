import { makeKeeper } from './keeper.js'
import { sharedMoment } from './together.js'
import { arrivalAt, arrivalDuration } from './arrival.js'

import { valid, outfit } from './looks.js'
import { wardrobe, traits } from './wardrobe.js'
import { preference, practice } from './controls.js'

export { outfit }
function profile(data,prefix='') {
  const result={}
  const name=data.get(prefix+'name')?.trim().slice(0,24)
  if(name) result.name=name
  for(const [key,options] of Object.entries(traits)) {
    const choice=data.get(prefix+key)
    if(options.some(label=>label.toLowerCase()===choice)) result[key]=choice
  }
  return result
}
const poses=['hands','shoulder']
export function invitation(hash) {
  const data=new URLSearchParams(hash.slice(1))
  const code=data.get('keeper')
  if(!valid(code)) return null
  const gift={code,note:(data.get('note')||'').slice(0,180),...profile(data)}
  const other=data.get('with')
  if(valid(other)) {
    gift.companion={code:other,...profile(data,'other-')}
    if(poses.includes(data.get('pose'))) gift.pose=data.get('pose')
    for(const option of ['rain','lantern']) if(data.get(option)==='1') gift[option]=true
  }
  return gift
}
export function fragment(code,note,details={}) {
  const data=new URLSearchParams({keeper:code})
  function write(person,prefix='') {
    if(person.name?.trim()) data.set(prefix+'name',person.name.trim().slice(0,24))
    for(const key of Object.keys(traits)) if(person[key]) data.set(prefix+key,person[key])
  }
  write(details)
  if(details.companion) {
    data.set('with',details.companion.code)
    write(details.companion,'other-')
    if(poses.includes(details.pose)) data.set('pose',details.pose)
    for(const option of ['rain','lantern']) if(details[option]) data.set(option,'1')
  }
  if(note.trim()) data.set('note',note.trim())
  return '#'+data
}

export function giftPage(template,script,code,note,details) {
  const gift=fragment(code,note,details).replaceAll('&','&amp;')
  return template.replace('<head>',()=>`<head data-gift="${gift}">`)
    .replace('<!-- bundle -->',()=>`<script>${script}</script>`)
}

function design(gift) {
  const {companion,note,pose,rain,lantern,...sender}=gift
  return {
    people:[sender,companion||{}],paired:!!companion,note,
    pose:pose||'side',rain:!!rain,lantern:!!lantern
  }
}

// Personal storage keeps any completed second seat, even in Solo. Reuse the
// invitation validators, but never save a dedication or an incoming design.
export function keeperCollection(storage) {
  const key='nocturne.together'
  let personal, draft, current, received, available=true
  try {
    storage??=window.localStorage
    const saved=storage.getItem(key)
    const gift=invitation(saved||'')
    if(gift) {
      personal=design(gift)
      personal.note=''
      personal.paired=!!gift.companion && new URLSearchParams(saved.slice(1)).get('party')!=='solo'
    } else {
      const code=storage.getItem('nocturne.keeper'), other=storage.getItem('nocturne.companion')
      if(valid(code) || valid(other)) {
        personal=design({code:valid(code)?code:'000000',companion:valid(other)?{code:other}:null,note:''})
        personal.paired=!!personal.people[1].code && storage.getItem('nocturne.party')!=='solo'
      }
    }
  } catch { available=false }
  personal??=design({note:''})
  current=personal
  return {
    get personal(){return current===personal},
    get incoming(){return current===received},
    get available(){return available},
    get current(){return current},
    home(){
      received=null
      current=personal
      return current
    },
    send(){
      // Edits to either Keeper must stay independent of their originals.
      current=draft??{...personal,people:personal.people.map(p=>({...p})),note:''}
      return current
    },
    receive(gift){
      current=received=design(gift)
      return current
    },
    changed(){
      if(current===received) return
      if(current!==personal) {
        draft=current
        return
      }
      const {people:[sender,companion],paired,pose,rain,lantern}=personal
      if(!valid(sender.code)) return
      const value=fragment(sender.code,'',{...sender,companion:valid(companion.code)?companion:null,pose,rain,lantern})
      try {
        storage.setItem(key,value+(paired?'':'&party=solo'))
        available=true
      } catch { available=false }
    }
  }
}

export function pierStudio(scene,uniforms,weather,wish,enter,invalidate,launch) {
  const byId=id=>document.getElementById(id)
  const trigger=byId('keeper'), panel=byId('keeper-panel'), note=byId('dedication')
  const status=byId('pier-status'), field=byId('pier-url')
  const letter=byId('letter'), read=byId('read-note')
  const trial=practice()
  const collection=keeperCollection(trial?{getItem:()=>null,setItem:()=>{}}:undefined)
  trigger.querySelector('span').hidden=!!collection.current.people[0].code
  const preferred=preference('pier.view',v=>['portrait','angle','sea'].includes(v),'')
  const mine=byId('my-together'), send=byId('send-gift')
  const play=byId('see-pier'), copy=byId('copy-pier')
  const modes=byId('party').children, tabs=byId('edit-seat').children
  const name=byId('keeper-name'), views=byId('pier-views')
  const local=location.protocol==='file:'
  const script=document.currentScript
  if(local) copy.textContent='Save gift'
  const warning=local?'Anyone with the file can see the names and note.':
    'Anyone with the link can see the names and note.'
  let model, building, active=false, tab=0, state=collection.current
  const seats=byId('gestures').querySelectorAll('button[value]')
  const shower=byId('pier-rain'), light=byId('pier-lantern')
  for(const seat of seats) seat.addEventListener('click',()=>{ state.pose=seat.value; commit() })
  shower.addEventListener('click',()=>{ state.rain=!state.rain; commit() })
  light.addEventListener('click',()=>{ state.lantern=!state.lantern; commit() })
  byId('weather-panel').addEventListener('modechange',()=>{
    if(active && state.paired && state.rain) { state.rain=false; commit() }
  })
  const moment=sharedMoment((time,leader)=>launch(time,leader,model.pier))
  const replay=byId('replay-moment')
  const again=byId('replay-arrival'), skip=byId('skip-arrival')
  const canvas=document.querySelector('canvas')
  const shots=views.querySelectorAll('button[value]')
  replay.addEventListener('click',()=>{
    moment.replay(uniforms.uClock.value)
    canvas.focus()
    invalidate()
  })
  let camera='portrait', revision=0, cut
  let arrival=null, start
  function chooseView(value) {
    camera=value
    revision++
    for(const button of shots) button.setAttribute('aria-pressed',String(value===button.value))
    invalidate()
  }
  for(const button of shots) button.addEventListener('click',e=>{
    if(collection.personal && !building) preferred.value=button.value
    chooseView(button.value)
    if(e.detail) canvas.focus()
  })
  function showControls() {
    const {paired,people}=state
    skip.hidden=!arrival
    for(const button of shots) button.hidden=!!arrival
    read.hidden=!!building || !active || !!arrival || collection.personal || !(state.note.trim() || people[0].name?.trim() || paired && people[1].name?.trim())
    if(arrival || !paired) again.hidden=replay.hidden=true
  }
  function changed() {
    const {paired,people}=state
    showControls()
    if(building) {
      status.textContent=building.seat?'Your first Keeper is ready. Finish this one to sit together.':''
    } else if(collection.personal) {
      status.textContent=trial?'Practice mode. Reload to start fresh.':collection.available?'Saved in this browser.':'Storage unavailable. Changes last only in this tab.'
    } else {
      status.textContent=(collection.incoming?'Editing a temporary copy. ':'Draft edits stay in this tab. ')+warning
    }
    field.hidden=true
    field.value=''
    tabs[0].textContent=people[0].name?.trim() || (paired?'Me':'Keeper')
    tabs[1].textContent=people[1].name?.trim() || 'You'
    trigger.querySelector('span').hidden=active || !!state.people[0].code
  }
  function commit() {
    if(!building) collection.changed()
    refresh()
  }
  const creative=byId('creating'), startLook=byId('start-look'), finishLook=byId('finish-look')
  const solo=byId('save-solo'), add=byId('add-keeper')
  const projects=new WeakMap()
  const updateLook=wardrobe(code=>{
    building.person={code}
    edit(building.seat)
  },commit)
  function refresh(reset=false) {
    const {people,paired,pose,rain,lantern}=state
    const person=building?building.person:people[tab]
    if(person) updateLook(person,reset,tab)
    const dress=p=>p?.code?{...outfit(p.code),height:p.height,mood:p.mood}:null
    for(const seat of seats) seat.setAttribute('aria-pressed',String(seat.value===pose))
    shower.setAttribute('aria-checked',String(rain))
    light.setAttribute('aria-checked',String(lantern))
    weather.pierWeather(active && paired && rain)
    model?.dress(dress(building?person:people[0]),paired?dress(people[1]):null,pose)
    changed()
    invalidate()
  }
  function edit(index) {
    const {paired,people}=state
    if(!people[0].code && !projects.has(state)) projects.set(state,{seat:0})
    building=projects.get(state)
    tab=building?.seat??index
    weather.pierContext(collection.personal?'home':state)
    mine.setAttribute('aria-pressed',String(collection.personal))
    send.setAttribute('aria-pressed',String(!collection.personal))
    send.querySelector('span').textContent=collection.incoming?'Gift copy':'Send a gift'
    play.textContent=collection.personal?(paired?'Sit together':'Visit pier'):'Preview'
    play.parentElement.hidden=!!building
    copy.hidden=tabs[3].hidden=collection.personal
    tabs[1].hidden=tabs[2].hidden=!paired
    byId('edit-seat').hidden=!!building || (!paired && collection.personal)
    byId('party').hidden=!!building
    startLook.hidden=!building || !!building.person
    finishLook.hidden=!building || (!tab && !building.person)
    creative.hidden=!building?.person
    startLook.querySelector('h3').textContent=tab?'Create your second Keeper':'Create your Keeper'
    creative.querySelector('strong').textContent=tab?'Second Keeper':'First Keeper'
    solo.textContent=tab?'Keep solo':collection.personal?'Save solo':'Use solo'
    add.hidden=!building?.person
    add.textContent=tab?'Finish pair':'Add a Keeper'
    Array.from(tabs).forEach((t,i)=>t.setAttribute('aria-pressed',String(i===tab)))
    Array.from(modes).forEach((m,i)=>m.setAttribute('aria-pressed',String(i===Number(paired))))
    byId('appearance').hidden=tab>=2 || !startLook.hidden
    byId('gestures').hidden=tab!==2
    byId('compose-note').hidden=tab!==3
    name.value=(building?building.person:people[tab])?.name||''
    name.placeholder=tab===1?'Their name (optional)':'Your name (optional)'
    name.ariaLabel=name.placeholder
    panel.scrollTop=0
    refresh(true)
  }
  function finishKeeper(pair) {
    const {seat,person}=building
    if(!seat || pair) state.people[seat]=person
    projects.delete(state)
    state.paired=pair && seat===1
    collection.changed()
    if(pair && !seat) projects.set(state,{seat:1})
    edit(state.paired?1:0)
  }
  add.onclick=()=>finishKeeper(true)
  solo.onclick=()=>finishKeeper(false)
  byId('back-look').onclick=()=>{
    building.person=null
    edit(tab)
  }
  Array.from(tabs).forEach((t,i)=>t.addEventListener('click',()=>edit(i)))
  Array.from(modes).forEach((m,i)=>m.addEventListener('click',()=>{
    if(i && !state.people[1].code) {
      if(!collection.personal) collection.changed()
      projects.set(state,{seat:1})
      return edit(1)
    }
    state.paired=i===1
    collection.changed()
    edit(state.paired?1:0)
  }))
  name.addEventListener('input',()=>{
    const person=building?building.person:state.people[tab]
    person.name=name.value
    if(!building) collection.changed()
    changed()
  })
  function personal() {
    if(collection.incoming && invitation(location.hash)) {
      const url=new URL(location.href)
      url.hash=''
      history.replaceState(history.state,'',url)
    }
    state=collection.home()
    note.value=''
  }
  mine.addEventListener('click',()=>{
    if(collection.personal) return
    personal()
    edit(0)
  })
  send.addEventListener('click',()=>{
    if(!collection.personal) return
    state=collection.send()
    if(!state.people[0].code) collection.changed()
    note.value=state.note
    edit(0)
  })
  function open() {
    arrival=null
    moment.reset()
    wish.resetPier()
    if(!model) {
      model=makeKeeper(uniforms)
      scene.add(model.pier)
    }
    enter(active?'edit':'open')
    model.pier.visible=active=true
    views.hidden=false
    trigger.setAttribute('data-active','')
    chooseView('portrait')
    edit(0)
  }
  // Preview, incoming invitations and replays all enter through this path.
  function begin() {
    const {paired,rain}=state
    if(!collection.personal) weather.pierWeather(paired && rain,true)
    enter('preview')
    moment.reset()
    wish.resetPier()
    const time=uniforms.uClock.value
    model.reset(time)
    start=undefined
    arrival=paired?arrivalAt(0):null
    chooseView(paired?'sea':'portrait')
    cut=revision
    if(!paired) model.wave(time+.46)
    showControls()
    canvas.focus()
  }
  function finish(forceSea=false) {
    arrival=null
    if(camera || forceSea) {
      chooseView('sea')
      cut=revision
    }
    showControls()
  }
  again.addEventListener('click',begin)
  skip.addEventListener('click',()=>{
    finish(true)
    canvas.focus()
  })
  function leave() {
    if(!active) return
    arrival=null
    moment.reset()
    wish.resetPier()
    active=model.pier.visible=false
    uniforms.uShelter.value=false
    weather.pierWeather(false)
    weather.pierContext(null)
    trigger.removeAttribute('data-active')
    read.hidden=views.hidden=true
    if(!panel.hidden) trigger.click()
    if(letter.open) letter.close()
    personal()
    trigger.querySelector('span').hidden=!!state.people[0].code
    invalidate()
  }
  for(const input of [field,note,name]) input.addEventListener('keydown',e=>{
    if(e.key!=='Escape') e.stopPropagation()
  })
  note.addEventListener('input',()=>{
    state.note=note.value
    collection.changed()
    changed()
  })
  trigger.addEventListener('click',()=>{ if(!panel.hidden) open() })
  panel.addEventListener('panelclose',()=>{
    if(active && collection.personal && !building && preferred.value) chooseView(preferred.value)
    if(active && building && !building.person) queueMicrotask(()=>{
      if(panel.hidden && building && !building.person) leave()
    })
  })
  byId('leave-pier').addEventListener('click',leave)
  play.addEventListener('click',()=>{
    panel.querySelector('header button').click()
    if(!collection.personal) return begin()
    weather.rememberSky()
    chooseView(preferred.value || (state.paired?'sea':'portrait'))
    canvas.focus()
  })
  copy.addEventListener('click',async()=>{
    if(collection.personal) return
    const {people,paired,pose,rain,lantern}=state
    const details={...people[0],companion:paired?people[1]:null,pose,rain,lantern}
    const code=details.code
    if(local) {
      const html=giftPage(__NOCTURNE_PAGE__,script.textContent,code,state.note,details)
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
      link.download='Nocturne.html'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      status.textContent='Open Nocturne.html in a WebGL 2 browser. Anyone with the file can read the note.'
      return
    }
    const url=new URL(location.href)
    url.searchParams.delete('fresh')
    url.hash=fragment(code,state.note,details)
    const source=state
    try {
      await navigator.clipboard.writeText(url.href)
      if(state!==source) return
      status.textContent=['localhost','127.0.0.1','[::1]'].includes(url.hostname)?
          'Local link copied. It works on this computer only.':
          'Link copied. Anyone with it can read the note.'
    } catch {
      if(state!==source) return
      field.hidden=false
      field.value=url.href
      field.select()
      status.textContent='Copy the selected link. '+warning
    }
  })
  read.addEventListener('click',()=>{
    if(read.hidden) return
    const {people,paired}=state
    moment.reset()
    const from=people[0].name?.trim(), to=paired && people[1].name?.trim()
    byId('letter-to').textContent=to?'For '+to:''
    byId('letter-from').textContent=from?'From '+from:''
    letter.querySelector('div').textContent=state.note.trim()
    letter.showModal()
    invalidate()
  })
  letter.addEventListener('keydown',e=>e.stopPropagation())
  letter.addEventListener('close',()=>{
    if(!active) return
    canvas.focus()
    if(!state.paired) model.wave(uniforms.uClock.value)
    invalidate()
  })
  function receive() {
    const gift=invitation(location.hash || document.head.dataset.gift || '')
    if(!gift) return leave()
    state=collection.receive(gift)
    note.value=state.note
    if(letter.open) letter.close()
    if(!panel.hidden) panel.querySelector('header button').click()
    open()
    begin()
  }
  window.addEventListener('hashchange',receive)
  receive()
  return {
    get active(){return active},
    get paired(){return state.paired},
    get sheltered(){return state.paired && (state.rain || uniforms.uRain.value>.025)},
    get camera(){return camera},
    get revision(){return revision},
    get cut(){return cut},
    get arrival(){return arrival},
    advance(t,reduced) {
      if(!arrival) return
      start??=t
      if(reduced || t-start>=arrivalDuration) finish()
      else arrival=arrivalAt(t-start)
    },
    manual(){ if(camera) chooseView('') },
    get editing(){return active && !panel.hidden},
    leave,
    update(t,reduced){
      if(!active) return
      const {paired,rain,lantern}=state
      const preview=paired && panel.hidden && !letter.open && !arrival
      const age=preview && lantern ? wish.pierAge(t) : null
      const together=preview && !reduced && age===null && !wish.open
      if(replay.hidden===together) replay.hidden=!together
      const canReplay=preview && !reduced && !wish.open
      if(again.hidden===canReplay) again.hidden=!canReplay
      model.update(t,reduced,moment.update(t,together),age,rain,arrival)
      if(preview && lantern) return {time:t,position:model.lantern,reduced}
    },
    look(t,ray){
      if(!active || arrival) return
      moment.interrupt(t)
      model.look(t,ray)
    },
    greet(camera,ray,t) {
      const person=active && model.pick(camera,ray)
      if(!person) return false
      if(arrival) return true
      if(!read.hidden) read.click()
      else {
        moment.interrupt(t)
        person.wave(t)
      }
      return true
    }
  }
}
