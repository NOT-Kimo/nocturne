const night={clouds:55,rain:75,lightning:85,fog:0,wind:50,waves:50,drift:50,moonlight:100,
  ocean:55,rainVolume:55,thunderVolume:75,windVolume:35,music:75}

function preset(name,time,mode,settings) {
  return {name,time,mode,cycle:false,values:{...night,...settings}}
}
export const collection=[
  preset('Midnight Storm','midnight','storm',{wind:71,waves:76,drift:74,rain:95,lightning:87,ocean:50,rainVolume:78,windVolume:52}),
  preset('Misty Dawn','dawn','clear',{fog:53,wind:19,waves:23,drift:24,ocean:39,windVolume:20,music:48}),
  preset('Golden Silence','sunset','clear',{fog:6,wind:12,waves:18,drift:25,ocean:0,rainVolume:0,thunderVolume:0,windVolume:0,music:0}),
  preset('Distant Thunder','twilight','live',{fog:15,wind:40,waves:42,drift:65,rain:45,lightning:37,thunderVolume:42,rainVolume:28})
]

export function validPreset(item) {
  return typeof item?.name==='string' && item.name.trim().length>0 && item.name.length<=32 &&
    ['clear','cloudy','rain','storm','live'].includes(item.mode) &&
    ['midnight','dawn','sunrise','sunset','twilight'].includes(item.time) &&
    typeof item.cycle==='boolean' && Object.keys(night).every(key=>{
      const n=item.values?.[key]
      return Number.isInteger(n) && n>=(key==='clouds'?10:0) && n<=100
    })
}

// Small horizon studies. Only the four local palettes supply SVG markup.
function horizon(index) {
  const [high,low,sea,x]=[
    ['#0a1434','#91bdf8','#192e50',93],
    ['#555a89','#f2bda9','#755e79',54],
    ['#933b54','#ffb346','#a75345',96],
    ['#241849','#c780b7','#423057',57]
  ][index]
  const id='h'+index
  const storm=index===0||index===3
  const glints=Array.from({length:22},(_,i)=>{
    const y=58+i*1.9, dx=Math.sin(i*2.7)*(2+i*.7), length=1+Math.abs(Math.cos(i*5))*(6+i)
    return '<path d="M'+(x+dx-length/2)+' '+y+'h'+length+'" opacity="'+(.82-i*.03)+'"/>'
  }).join('')
  const light=storm?
    '<g fill="none" stroke="#e9f4ff" stroke-width="1.2" transform="translate('+x+' 0)"><path d="M5 13 -2 24 1 26 -7 36 -4 35 0 43 -3 48 1 56M-5 34 -13 35 -16 41 -21 43M0 43 7 47 9 52"/></g>':
    '<circle cx="'+x+'" cy="'+(index===1?49:43)+'" r="8" fill="#fff7d6"/>'
  return `<svg viewBox="0 0 150 100" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${high}"/><stop offset=".57" stop-color="${low}"/><stop offset=".58" stop-color="${sea}"/><stop offset="1" stop-color="${high}"/></linearGradient>
      <radialGradient id="${id}light"><stop stop-color="#fff" stop-opacity=".63"/><stop offset="1" stop-color="${low}" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="150" height="100" fill="url(#${id})"/>
    <ellipse cx="${x}" cy="${storm?28:44}" rx="55" ry="37" fill="url(#${id}light)"/>
    <path fill="${high}" opacity="${storm?.63:.19}" d="M0 0H150V17Q138 13 125 19T93 21Q83 30 63 25Q49 31 37 26Q20 35 0 29Z"/>
    <path d="M0 38Q26 40 51 37T112 36L150 33M0 50L90 47L150 49" fill="none" stroke="${low}" stroke-width="3" opacity=".45"/>
    ${light}
    <path d="M0 48L20 43 43 51 69 57H0ZM150 40L136 45 114 52 102 57H150Z" fill="${high}" opacity=".53"/>
    <g fill="none" stroke="#fff1d4" stroke-width="1">${glints}</g>
  </svg>`
}

export function presets(weather,unlock) {
  const key='nocturne.presets.v1'
  const root=document.querySelector('#presets-panel')
  const saved=root.querySelector('#saved')
  const status=root.querySelector('#preset-status')
  const save=root.querySelector('#save-preset')
  const form=root.querySelector('form')
  const input=form.querySelector('input')
  const sliders=[...document.querySelectorAll('#weather-panel input[type=range], #ocean input')]
  let items=[], selected
  try {
    const data=JSON.parse(localStorage.getItem(key))
    if(Array.isArray(data)) items=data.filter(validPreset)
  } catch { /* Storage may be unavailable. */ }

  function persist(message) {
    try {
      localStorage.setItem(key,JSON.stringify(items))
      status.textContent=message
    } catch { status.textContent='Storage unavailable. Changes only last in this tab.' }
  }
  function mark(button) {
    selected?.setAttribute('aria-pressed','false')
    selected=button
    selected?.setAttribute('aria-pressed','true')
  }
  function choice(item,index) {
    const b=document.createElement('button')
    b.setAttribute('aria-pressed','false')
    if(index!==undefined) b.innerHTML=horizon(index)
    b.append(item.name)
    b.addEventListener('click',()=>{
      for(const slider of sliders) {
        slider.value=item.values[slider.name]
        // Refresh the bound level without triggering a dozen scene changes.
        slider.dispatchEvent(new Event('input'))
      }
      weather.restore(item)
      unlock()
      mark(b)
      status.textContent=item.name+' applied.'
    })
    return b
  }
  function append(item) {
    const row=document.createElement('div')
    const remove=document.createElement('button')
    const load=choice(item)
    remove.setAttribute('aria-label','Delete '+item.name)
    remove.textContent='Delete'
    function disarm() {
      remove.classList.remove('confirm')
      remove.textContent='Delete'
    }
    remove.addEventListener('blur',disarm)
    remove.addEventListener('click',()=>{
      if(!remove.classList.contains('confirm')) {
        remove.classList.add('confirm')
        remove.textContent='Confirm'
        return
      }
      items=items.filter(p=>p!==item)
      if(selected===load) mark(null)
      row.remove()
      persist('Preset deleted.')
      save.focus()
    })
    row.append(load,remove)
    saved.append(row)
    return load
  }
  collection.forEach((item,i)=>root.querySelector('#collection').append(choice(item,i)))
  items.forEach(append)
  function editing(show) {
    form.hidden=!show
    save.hidden=show
    input.value=''
    if(show) input.focus()
    else save.focus({preventScroll:true})
  }
  save.addEventListener('click',()=>editing(true))
  root.querySelector('#cancel-save').addEventListener('click',()=>editing(false))
  form.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Escape') editing(false)
  })
  form.addEventListener('submit',e=>{
    e.preventDefault()
    const name=input.value.trim()
    if(!name || [...collection,...items].some(p=>p.name.toLowerCase()===name.toLowerCase())) {
      status.textContent=name?'Choose a different name.':'Enter a name.'
      input.focus()
      return
    }
    const values=Object.fromEntries(sliders.map(s=>[s.name,+s.value]))
    const item={name,mode:weather.mode,time:weather.time,cycle:weather.cycle,values}
    items.push(item)
    mark(append(item))
    editing(false)
    persist('Preset saved on this device.')
    root.scrollTop=root.scrollHeight
  })
  function changed() {
    if(!selected) return
    mark(null)
    status.textContent='Mix adjusted. Save it as a new preset.'
  }
  document.querySelector('#mixer-panel').addEventListener('input',changed)
  document.querySelector('#weather-panel').addEventListener('environmentchange',changed)
}
