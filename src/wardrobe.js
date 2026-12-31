import { dyes, extras, shapes, scarves, outfit, completeLook, starters, encode } from './looks.js'

export const traits={height:['Short','Medium','Tall'],mood:['Quiet','Curious','Playful']}
function element(parent,tag,text='') {
  const node=document.createElement(tag)
  node.textContent=text
  parent.append(node)
  return node
}
function group(parent,title) {
  const row=element(parent,'div')
  row.setAttribute('role','group')
  row.ariaLabel=title
  return row
}
function press(button,value) {
  button.setAttribute('aria-pressed',String(value))
}
export function wardrobe(begin,change) {
  const root=document.getElementById('wardrobe'), tabs=document.getElementById('look-tabs')
  const appearance=document.getElementById('appearance')
  const actions=[]
  let person, style
  for(const [title,look] of Object.entries(starters)) {
    const scratch=title==='Start from scratch'
    const button=scratch?document.getElementById('scratch'):element(document.getElementById('looks'),'button',title)
    if(!scratch) {
      button.style.setProperty('--top-dye',look.coat)
      button.style.setProperty('--trim',look.scarf)
      button.title=[look.cut,look.top,look.facial].join(' · ')
    }
    button.onclick=()=>begin(encode(look))
  }
  function page(title) {
    const button=element(tabs,'button',title)
    const section=element(root,'section')
    button.onclick=()=>{
      for(const b of tabs.children) press(b,b===button)
      for(const node of root.children) node.hidden=node!==section
      appearance.scrollTop=0
    }
    return section
  }
  function pick(key,value) {
    if(traits[key]) person[key]=value.toLowerCase()
    else {
      style[key]=value
      person.code=encode(style)
    }
    change()
  }
  function choices(parent,title,key,values=shapes[key]||traits[key]) {
    const row=group(parent,title)
    element(row,'h4',title)
    for(const value of values) {
      const b=element(row,'button',value)
      b.onclick=()=>pick(key,value)
      actions.push(()=>press(b,traits[key]?(person[key]||traits[key][1].toLowerCase())===value.toLowerCase():style[key]===value))
    }
  }
  const hair=page('Hair'), clothes=page('Outfit'), colors=page('Colors'), details=page('Details')
  choices(hair,'Haircut','cut')
  choices(hair,'Facial hair','facial')
  choices(clothes,'Clothing','top')
  choices(clothes,'Scarf','wrap',scarves)
  choices(clothes,'Glasses','frames')
  for(const [key,title] of Object.entries(extras)) {
    const b=element(clothes,'button',title)
    b.id=key
    b.className='switch'
    b.setAttribute('role','switch')
    b.onclick=()=>pick(key,!style[key])
    actions.push(()=>b.setAttribute('aria-checked',String(style[key])))
  }
  choices(details,'Height','height')
  choices(details,'Mood','mood')
  element(details,'small','Mood changes the pace of gestures and reactions.')
  const targets=group(colors,'Keeper colors')
  targets.id='dyes'
  for(const [key,title] of Object.entries(dyes)) {
    const label=element(targets,'label')
    const picker=element(label,'input')
    picker.type='color'
    picker.name=key
    picker.oninput=()=>pick(key,picker.value)
    const caption=element(label,'span',title)
    actions.push(()=>{
      if(picker.value!==style[key]) picker.value=style[key]
      if(key==='beard') label.hidden=style.facial==='Clean'
      if(key==='rim') label.hidden=style.frames==='None'
      if(key==='metal') label.hidden=!style.pin && !style.hoops
      if(key==='scarf') {
        label.hidden=style.wrap==='None' && style.top==='Coat' && style.cut!=='Buns'
        caption.textContent=style.wrap==='None'?title:'Scarf'
      }
    })
  }
  tabs.firstChild.click()
  return (target,reset=false,seat=0)=>{
    if(reset) tabs.firstChild.click()
    person=target
    style=completeLook(outfit(person.code),seat)
    for(const apply of actions) apply()
  }
}
