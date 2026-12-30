import { MathUtils } from 'three'
import { pierYaw, deckHeight } from './keeper.js'

const {degToRad,lerp,smoothstep}=MathUtils

// Aim in world space so the sea shot always looks down the moon's reflection.
// The portrait faces the seats, which are set at a slight angle to the moon.
export function pierShot(view,paired,editing,stacked,width,height,sheltered=false) {
  const sea=view==='sea', angle=view==='angle'
  const yaw=sea ? (width>height ? .15 : .085) : pierYaw-(angle ? .79 : .14)
  const fov=stacked?56:editing?39:sea?55:46
  const scale=2*Math.tan(degToRad(fov)/2)/height
  const compact=editing && !stacked && height<=445
  const reserved=editing && !stacked ? Math.min(width*.64,compact?370:416) : width<700?65:42
  const available=Math.max(150,width-reserved)
  const span=sheltered ? 13.4 : paired ? 11.85 : 7.2
  const distance=Math.max(sheltered || stacked ? 19 : compact?16.5:editing?14:sea?19:16,span/(available*scale))
  const shift=Math.atan(reserved*.5*scale)
  const elevation=sea?5.35:sheltered?3.95:angle?3.55:2.56
  const pitch=stacked ? -.226 : editing ? -.012 : sea ? .054 : angle ? -.053 : .008
  return {yaw,pitch,shift,distance,elevation,fov}
}

function blend(a,b,mix) {
  const frame={}
  for(const key in a) frame[key]=lerp(a[key],b[key],mix)
  return frame
}

// Look across the empty seat, turn down the pier, then hold a two-shot
// for the smiles before sweeping round to the usual Sea composition.
export function arrivalShot({age,orbit},w,h,wet) {
  const shot=view=>pierShot(view,true,false,false,w,h,wet)
  const portrait=shot('portrait')
  portrait.yaw=pierYaw
  const narrow=w<h
  const walk={...portrait,yaw:pierYaw+(narrow ? .21 : .56),pitch:-.068,
    distance:portrait.distance*(narrow?1.22:1.18),elevation:wet?5.36:4.6}
  const wait={...portrait,yaw:pierYaw+1.36+.3*smoothstep(w/h,1.8,3),pitch:wet ? -.025 : -.075,elevation:wet?4.7:3.8,
    distance:Math.min(portrait.distance,Math.max(13,14.5*h/w+7))}
  if(age<2.65) return blend(wait,walk,smoothstep(age,.58,2.65))
  if(age<6.45) {
    const frame=blend(walk,portrait,smoothstep(age,2.65,6.45))
    frame.elevation+=.82*smoothstep(age,3.1,5)*(1-smoothstep(age,5.25,6.4))
    return frame
  }
  const frame=blend(portrait,shot('sea'),orbit)
  frame.elevation+=Math.sin(Math.PI*orbit)*1.45
  frame.pitch-=Math.sin(Math.PI*orbit)*.145
  return frame
}

export function pierCamera() {
  const stack=matchMedia('(max-width:740px) and (min-height:446px), (max-aspect-ratio:1/1) and (min-height:446px)')
  let frame, start, goal, revision, duration, elapsed, lastLayout, lastAge
  function reset() {
    frame=start=goal=null
    lastLayout=revision=undefined
  }
  function update(camera,canvas,studio,current,home,dt,reduced,recenter) {
    const w=canvas.clientWidth,h=canvas.clientHeight
    const stacked=studio.editing && stack.matches
    const layout=[w,h,studio.editing,studio.paired,studio.sheltered].join('/')
    const selected=revision!==studio.revision
    const changed=selected || layout!==lastLayout
    const scripted=studio.arrival && studio.camera
    const advancing=scripted && studio.arrival.age!==lastAge
    lastAge=studio.arrival?.age
    if(scripted) {
      frame=goal=arrivalShot(studio.arrival,w,h,studio.sheltered)
      start=null
      revision=studio.revision
      lastLayout=layout
    } else if(changed) {
      const next=studio.camera
      if(!next && selected) {
        // A drag or pinch takes over at the exact current camera angle.
        goal=frame
        start=null
      } else {
        const cut=selected && studio.cut===studio.revision
        if(cut) recenter()
        const previous=cut?null:frame
        goal=pierShot(next,studio.paired,studio.editing,stacked,w,h,studio.sheltered)
        if(!next && previous) goal.yaw=previous.yaw
        if(previous && selected && next) {
          previous.yaw+=current.yaw
          previous.pitch+=current.pitch-home.pitch
          previous.fov+=current.fov-home.fov
          recenter()
        }
        if(previous) {
          const delta=previous.yaw-goal.yaw
          previous.yaw-=2*Math.PI*Math.round(delta/(2*Math.PI))
          duration=.58+.69*Math.abs(previous.yaw-goal.yaw)
          elapsed=0
        }
        start=previous
      }
      revision=studio.revision
      lastLayout=layout
    }
    const moving=!!start
    if(start && !reduced && (elapsed+=dt)<duration) {
      const mix=smoothstep(elapsed,0,duration)
      frame=blend(start,goal,mix)
      // Lift slightly while passing the rope and posts at the side.
      frame.elevation+=Math.sin(Math.PI*mix)*Math.abs(goal.yaw-start.yaw)*.55
    } else {
      frame={...goal}
      start=null
    }
    const yaw=frame.yaw+current.yaw
    camera.position.set(frame.distance*Math.sin(yaw),deckHeight+frame.elevation,frame.distance*Math.cos(yaw)-14)
    camera.rotation.set(frame.pitch+current.pitch-home.pitch,yaw-frame.shift,0,'YXZ')
    camera.fov=frame.fov+current.fov-home.fov
    return changed || moving || !!advancing
  }
  return {update,reset}
}
