import * as THREE from 'three'
import { cinematicBars, dock } from './controls.js'
import { pierCamera } from './pier-camera.js'

const { clamp, degToRad, radToDeg } = THREE.MathUtils
const turn = 2 * Math.PI

export function navigation(camera, canvas, home, touch, toggle, reset, moon, guide, unlock, isBoat) {
  const to = {...home}, current = {...home}
  const pointers = new Map()
  const returnButton = document.querySelector('#home')
  const fullButton = document.querySelector('#full')
  const toggleCinema = cinematicBars()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let idle, moved = false, goingHome = false
  let driftX=0, driftY=0
  let lastTap = {x:0, y:0, time:-1000}
  const rayFromScreen = (x,y) => new THREE.Vector3(
    x/canvas.clientWidth*2-1, 1-y/canvas.clientHeight*2, .45
  ).unproject(camera).sub(camera.position).normalize()

  function wake() {
    clearTimeout(idle)
    document.body.classList.add('awake')
    idle=setTimeout(()=>document.body.classList.remove('awake'),2600)
  }
  dock(wake)
  function applyLimits() {
    to.pitch = onPier?clamp(to.pitch,home.pitch-.48,home.pitch+.62):clamp(to.pitch,-1.43,1.42)
    to.fov = onPier?clamp(to.fov,21,72):clamp(to.fov,2.1,84)
  }
  function rotate(dx,dy) {
    guide.cancel()
    if(onPier) onPier.manual()
    goingHome=false
    const a = 2*Math.tan(degToRad(to.fov)*.5)/canvas.clientHeight
    to.yaw += dx*a*clamp(1/camera.aspect,1,1.85)
    to.pitch += dy*a
    applyLimits()
  }
  function zoom(factor,x=canvas.clientWidth/2,y=canvas.clientHeight/2) {
    guide.cancel()
    if(onPier) onPier.manual()
    goingHome=false
    // Keep the point under the cursor in place while the focal length changes.
    const oldTan = Math.tan(degToRad(to.fov)*.5)
    to.fov=radToDeg(2*Math.atan(oldTan*factor))
    applyLimits()
    if(onPier) return
    const nextTan = Math.tan(degToRad(to.fov)*.5)
    const sx = (2*x-canvas.clientWidth)/canvas.clientHeight
    const sy = 1-2*y/canvas.clientHeight
    const prev = new THREE.Vector3(sx*oldTan,sy*oldTan,-1).normalize()
      .applyAxisAngle(new THREE.Vector3(1,0,0),to.pitch)
    const ny = sy*nextTan, nx=sx*nextTan
    const newPitch=Math.asin(clamp(prev.y*Math.sqrt(1+nx*nx/(1+ny*ny)),-1,1))-Math.atan(ny)
    if (Math.abs(newPitch)<1.45 && prev.z<0) {
      to.pitch=newPitch
      to.yaw+=Math.atan2(nx,Math.cos(newPitch)-ny*Math.sin(newPitch))-Math.atan2(prev.x,-prev.z)
    }
    applyLimits()
  }
  function goHome() {
    guide.cancel()
    driftX=driftY=0
    goingHome=true
    Object.assign(to,home)
    current.yaw -= turn*Math.round(current.yaw/turn)
    reset()
    wake()
  }
  const avg = (a,b,k) => (a[k]+b[k])*.5
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
  const localY=e=>e.clientY-canvas.getBoundingClientRect().top

  canvas.addEventListener('contextmenu',e=>{if(e.pointerType==='touch') e.preventDefault()})
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0) return
    guide.cancel()
    driftX=driftY=0
    unlock()
    canvas.setPointerCapture(e.pointerId)
    const x=e.clientX, y=localY(e)
    pointers.set(e.pointerId,{x,y,x0:x,y0:y,started:e.timeStamp,last:e.timeStamp,
      force:e.pressure||.5, vx:0, vy:0, stamp:-Infinity, mode:'', ray:rayFromScreen(x,y)})
    moved=pointers.size>1
    wake()
  })
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId)
    wake()
    if(!p) {
      const ray=rayFromScreen(e.clientX,localY(e))
      canvas.style.cursor=ray.angleTo(moon)<.029 || isBoat(ray)?'pointer':''
      return
    }
    const next={x:e.clientX,y:localY(e)}
    if(!moved && Math.hypot(next.x-p.x0,next.y-p.y0)<5) return
    moved=true
    const dx=next.x-p.x, dy=next.y-p.y
    const ms=clamp(e.timeStamp-p.last,6,100)
    const weight=1-Math.exp(-ms/45)
    p.vx+=weight*(dx/ms-p.vx)
    p.vy+=weight*(dy/ms-p.vy)
    p.force=Math.max(p.force,e.pressure)
    if(pointers.size===1) {
      if(!p.mode) {
        const paint=e.shiftKey || e.timeStamp-p.started>580
        p.mode=paint ? p.ray.y<-.006?'water':'sky' : 'rotate'
      }
      if(p.mode==='rotate') rotate(dx,dy)
      if(p.mode==='water' && e.timeStamp-p.stamp>110) {
        const ray=rayFromScreen(next.x,next.y)
        if(ray.y<-.006) {
          touch(ray,clamp(.24+p.force*.4+Math.hypot(p.vx,p.vy)*.56,.3,1.55),p.ray,'wake')
          p.ray=ray
          p.stamp=e.timeStamp
        }
      }
    }
    if(pointers.size===2) {
      const q=[...pointers.values()].find(item=>item!==p)
      p.mode=q.mode='rotate'
      rotate(dx*.5,dy*.5)
      zoom(Math.max(8,distance(p,q))/Math.max(8,distance(next,q)),avg(next,q,'x'),avg(next,q,'y'))
    }
    p.last=e.timeStamp
    Object.assign(p,next)
  })
  canvas.addEventListener('pointerup',e=>{
    const p=pointers.get(e.pointerId)
    if(!pointers.delete(e.pointerId)) return
    const x=e.clientX,y=localY(e),time=performance.now()
    const strength=clamp(.48+.62*p.force+(e.timeStamp-p.started)/740,.6,1.9)
    if(moved) {
      if(p.mode==='sky') touch(p.ray,strength,rayFromScreen(x,y))
      if(p.mode==='rotate' && !pointers.size && !reduced.matches) {
        const decay=Math.exp(-(e.timeStamp-p.last)/65)
        driftX=clamp(p.vx,-1.6,1.6)*decay
        driftY=clamp(p.vy,-1.6,1.6)*decay
      }
      return
    }
    if(p.ray.y>0 && (e.shiftKey || e.timeStamp-p.started>580)) {
      touch(p.ray,strength,null,'firework')
    } else if(time-lastTap.time<310 && distance({x,y},lastTap)<30) {
      goHome()
      lastTap.time=-1000
    } else {
      touch(rayFromScreen(x,y),strength)
      lastTap={x,y,time}
    }
  })
  canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId))
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    driftX=driftY=0
    const amt = e.deltaY*(e.deltaMode===1?19:e.deltaMode===2?400:1)
    zoom(Math.exp(clamp(amt,-300,300)*(e.ctrlKey ? .008 : .00135)),e.clientX,localY(e))
    wake()
  },{passive:false})
  returnButton.addEventListener('click',goHome)

  async function fullscreen() {
    if(!document.fullscreenEnabled) return
    try {
      if(!document.fullscreenElement) await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch { fullButton.hidden=true }
  }
  fullButton.hidden=!document.fullscreenEnabled
  fullButton.addEventListener('click',fullscreen)
  document.addEventListener('fullscreenchange',()=>{
    fullButton.ariaLabel=document.fullscreenElement?'Exit fullscreen':'Fullscreen'
    fullButton.querySelector('span').textContent=fullButton.ariaLabel
    fullButton.title=fullButton.ariaLabel+' (F)'
  })
  document.addEventListener('keydown',e=>{
    if(e.metaKey || e.ctrlKey || e.altKey) return
    switch(e.key) {
      case 't': if(!e.repeat) guide.toggle(); break
      case 'c': if(!e.repeat) toggleCinema(); break
      case 'Home': case 'r': goHome(); break
      case 'f': if(!e.repeat) fullscreen(); break
      case ' ': if(e.target.tagName==='BUTTON' && !(guide.engaged && e.target.matches('#scenes[aria-expanded=false],#chapters button'))) return
        if(!e.repeat) guide.engaged?guide.pauseResume():toggle()
        break
      case 'ArrowUp': rotate(0,37); break
      case 'ArrowDown': rotate(0,-37); break
      case 'ArrowLeft': rotate(37,0); break
      case 'ArrowRight': rotate(-37,0); break
      case '=': case '+': zoom(.87); break
      case '-': zoom(1.15); break
      case 'Enter': if(e.target.tagName==='BUTTON') return
        guide.cancel()
        unlock()
        touch(rayFromScreen(canvas.clientWidth/2,canvas.clientHeight/2))
        break
      default: if(e.repeat || !guide.shortcut(e.key)) return
    }
    e.preventDefault()
    wake()
  })

  let phase=0, sway=0
  function recenter() {
    driftX=driftY=phase=sway=0
    Object.assign(current,home)
    Object.assign(to,home)
  }
  const pier=pierCamera()
  let onPier=null
  function update(dt,drifting,paused,studio) {
    const reframed=!!onPier!==studio.active
    if(onPier && !studio.active) {
      recenter()
      pier.reset()
    }
    onPier=studio.active?studio:null
    const a = reduced.matches ? 1 : 1-Math.exp(-dt*(goingHome?5:pointers.size?22:11))
    let changed=guide.update(dt,current)
    if(guide.engaged || changed) {
      driftX=driftY=0
      Object.assign(to,current)
    } else if(Math.hypot(driftX,driftY)>.003) {
      const decay=Math.exp(-dt*9.2)
      rotate(driftX*93*(1-decay),driftY*93*(1-decay))
      driftX*=decay
      driftY*=decay
    }
    for(const key in to) {
      const diff=to[key]-current[key]
      if(diff===0) continue
      changed=true
      current[key]=Math.abs(diff)<.000002 ? to[key] : current[key]+a*diff
    }
    let {pitch,yaw,fov} = current
    // Drift around the user's framing without accumulating input or moving
    // the tour camera. Scale angular travel down with telephoto zoom.
    if(guide.engaged || reduced.matches || studio.arrival) sway=phase=0
    else if(!paused) {
      const target=drifting && !pointers.size && !goingHome ? 1 : 0
      sway+=(target-sway)*(1-Math.exp(-dt*.9))
      if(sway<.001 && !target) sway=phase=0
      if(sway) {
        phase+=dt*.093
        changed=true
      }
    }
    if(sway) {
      const amount=sway*Math.tan(degToRad(fov)/2)
      yaw+=amount*.29*Math.min(1,camera.aspect)*Math.sin(phase)
      pitch+=amount*(.065*Math.cos(1.8*phase)-.065)
    }
    if(onPier) {
      const driftPitch=pitch-current.pitch,driftYaw=yaw-current.yaw
      changed=pier.update(camera,canvas,studio,current,home,dt,reduced.matches,recenter)||changed
      camera.rotation.x+=driftPitch
      camera.rotation.y+=driftYaw
    } else {
      camera.rotation.set(pitch,yaw,0,'YXZ')
      // Small orbital parallax, with an inward dolly as the field narrows.
      const dolly = 13*(1-fov/home.fov)
      camera.position.set((dolly-9)*-Math.sin(yaw),8-.21*dolly+1.2*(Math.sin(home.pitch)-Math.sin(pitch)),(9-dolly)*Math.cos(yaw)-9)
      camera.fov=fov
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    guide.trigger()
    const atHome = !onPier && !guide.engaged && Math.abs(current.pitch-home.pitch)<.001 && Math.abs(current.yaw)<.001 && Math.abs(fov-home.fov)<.05
    if(atHome) goingHome=false
    if (returnButton.hidden!==atHome) returnButton.hidden=atHome
    return changed || reframed
  }
  return { update, recenter }
}
