import { makeKeeper } from './keeper.js'
import { sharedMoment } from './together.js'
import { arrivalAt, arrivalDuration } from './arrival.js'

// Indices are part of the shared URL. Append new options to preserve old links.
const wardrobe={
  cut:['Crop','Buns','Waves'],
  skin:['#ffcca3','#e9a574','#c47d55','#925338','#623831'],
  hair:['#582f2b','#272335','#ad5435','#ebba72','#bdb8d6'],
  coat:['#448f96','#b84b4c','#e8a242','#8b74ba','#e9d8ba'],
  scarf:['#ff6740','#ffc363','#94dcd4','#f3aac9','#b6a6ee']
}
const colors={
  skin:['Peach','Honey','Caramel','Chestnut','Umber'],
  hair:['Brown','Black','Copper','Blond','Silver'],
  coat:['Teal','Red','Ochre','Violet','Cream'],
  scarf:['Coral','Gold','Mint','Pink','Lavender']
}
const defaults='000000'
const traits={height:['Short','Medium','Tall'],mood:['Quiet','Curious','Playful']}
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
function valid(code) {
  return typeof code==='string' && /^[0-2][0-4]{4}[01]$/.test(code)
}
const poses=['hands','shoulder']
export function outfit(code) {
  if(!valid(code)) code=defaults
  const style={glasses:code[5]==='1'}
  Object.keys(wardrobe).forEach((key,i)=>{ style[key]=wardrobe[key][code[i]] })
  return style
}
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
    people:[sender,companion||{code:'212130'}],paired:!!companion,note,
    pose:pose||'side',rain:!!rain,lantern:!!lantern
  }
}

// Personal storage always carries both seats, even in Solo. Reuse the
// invitation validators, but never save a dedication or an incoming design.
export function keeperCollection(storage) {
  const key='nocturne.together'
  let personal, draft, current, received, available=true
  try {
    storage??=window.localStorage
    const saved=storage.getItem(key)
    const gift=invitation(saved||'')
    if(gift?.companion) {
      personal=design(gift)
      personal.note=''
      personal.paired=new URLSearchParams(saved.slice(1)).get('party')!=='solo'
    } else {
      const legacy=(name,fallback)=>{
        const code=storage.getItem('nocturne.'+name)
        return valid(code)?code:fallback
      }
      personal=design({code:legacy('keeper',defaults),companion:{code:legacy('companion','212130')},note:''})
      personal.paired=storage.getItem('nocturne.party')!=='solo'
    }
  } catch { available=false }
  personal??=design({code:defaults,companion:{code:'212130'},note:''})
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
      const value=fragment(sender.code,'',{...sender,companion,pose,rain,lantern})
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
  const collection=keeperCollection()
  const mine=byId('my-together'), send=byId('send-gift')
  const play=byId('see-pier'), copy=byId('copy-pier')
  const modes=byId('party').children, tabs=byId('edit-seat').children
  const name=byId('keeper-name'), views=byId('pier-views')
  const options=[]
  const local=location.protocol==='file:'
  const script=document.currentScript
  if(local) copy.textContent='Save gift'
  const warning=local?'Anyone with the file can see the names and note.':
    'Anyone with the link can see the names and note.'
  let model, active=false, tab=0, state=collection.current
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
    chooseView(button.value)
    if(e.detail) canvas.focus()
  })
  function showControls() {
    const {paired,people}=state
    skip.hidden=!arrival
    for(const button of shots) button.hidden=!!arrival
    read.hidden=!active || !!arrival || collection.personal || !(state.note.trim() || people[0].name?.trim() || paired && people[1].name?.trim())
    if(arrival || !paired) again.hidden=replay.hidden=true
  }
  function changed() {
    const {paired,people}=state
    showControls()
    if(collection.personal) {
      status.textContent=collection.available?'Changes save automatically in this browser.':'Storage unavailable. Changes last only in this tab.'
    } else {
      status.textContent=(collection.incoming?'Editing a temporary copy. ':'Draft edits stay in this tab. ')+warning
    }
    field.hidden=true
    field.value=''
    tabs[0].textContent=people[0].name?.trim() || (paired?'Me':'Keeper')
    tabs[1].textContent=people[1].name?.trim() || 'You'
  }
  function commit() {
    collection.changed()
    refresh()
  }
  function refresh() {
    const {people,paired,pose,rain,lantern}=state
    const person=people[tab===1?1:0]
    for(const [button,index,value] of options) {
      const chosen=typeof index==='number'?person.code[index]:person[index]||traits[index][1].toLowerCase()
      button.setAttribute(index===5?'aria-checked':'aria-pressed',String(chosen===value))
    }
    const dress=p=>({...outfit(p.code),height:p.height,mood:p.mood})
    for(const seat of seats) seat.setAttribute('aria-pressed',String(seat.value===pose))
    shower.setAttribute('aria-checked',String(rain))
    light.setAttribute('aria-checked',String(lantern))
    weather.pierWeather(active && paired && rain)
    model?.dress(dress(people[0]),paired?dress(people[1]):null,pose)
    changed()
    invalidate()
  }
  function edit(index) {
    const {paired,people}=state
    tab=index
    mine.setAttribute('aria-pressed',String(collection.personal))
    send.setAttribute('aria-pressed',String(!collection.personal))
    send.querySelector('span').textContent=collection.incoming?'Gift copy':'Send a gift'
    play.textContent=collection.personal?(paired?'Sit together':'Visit pier'):'Preview'
    copy.hidden=tabs[3].hidden=collection.personal
    tabs[1].hidden=tabs[2].hidden=!paired
    Array.from(tabs).forEach((t,i)=>t.setAttribute('aria-pressed',String(i===tab)))
    Array.from(modes).forEach((m,i)=>m.setAttribute('aria-pressed',String(i===Number(paired))))
    byId('appearance').hidden=index>=2
    byId('gestures').hidden=index!==2
    byId('compose-note').hidden=index!==3
    name.value=people[index]?.name||''
    name.placeholder=index===1?'Their name (optional)':'Your name (optional)'
    name.ariaLabel=name.placeholder
    refresh()
  }
  Array.from(tabs).forEach((t,i)=>t.addEventListener('click',()=>edit(i)))
  Array.from(modes).forEach((m,i)=>m.addEventListener('click',()=>{
    state.paired=i===1
    collection.changed()
    edit(state.paired?1:0)
  }))
  name.addEventListener('input',()=>{
    state.people[tab].name=name.value
    collection.changed()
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
    weather.pierWeather(paired && rain,true)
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
    trigger.removeAttribute('data-active')
    read.hidden=views.hidden=true
    if(!panel.hidden) trigger.click()
    if(letter.open) letter.close()
    personal()
    invalidate()
  }
  function pick(index,value) {
    const person=state.people[tab]
    if(typeof index==='number') {
      person.code=person.code.slice(0,index)+value+person.code.slice(index+1)
    } else person[index]=value
    commit()
  }
  Object.entries({...wardrobe,...traits}).forEach(([key,choices],i)=>{
    const row=document.createElement('div'), label=document.createElement('span')
    label.textContent=key==='cut'?'Style':key[0].toUpperCase()+key.slice(1)
    row.setAttribute('role','group')
    row.ariaLabel=label.textContent
    row.append(label)
    choices.forEach((value,j)=>{
      const button=document.createElement('button')
      if(!colors[key]) button.textContent=value
      else {
        button.style.setProperty('--dye',value)
        button.title=button.ariaLabel=colors[key][j]
      }
      const index=traits[key]?key:i, choice=traits[key]?value.toLowerCase():String(j)
      options.push([button,index,choice])
      button.addEventListener('click',()=>pick(index,choice))
      row.append(button)
    })
    byId('wardrobe').append(row)
  })
  const glasses=byId('glasses')
  options.push([glasses,5,'1'])
  glasses.addEventListener('click',()=>pick(5,state.people[tab].code[5]==='1'?'0':'1'))
  for(const input of [field,note,name]) input.addEventListener('keydown',e=>{
    if(e.key!=='Escape') e.stopPropagation()
  })
  note.addEventListener('input',()=>{
    state.note=note.value
    collection.changed()
    changed()
  })
  trigger.addEventListener('click',()=>{ if(!panel.hidden) open() })
  byId('leave-pier').addEventListener('click',leave)
  play.addEventListener('click',()=>{
    panel.querySelector('header button').click()
    if(!collection.personal) return begin()
    chooseView(state.paired?'sea':'portrait')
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
