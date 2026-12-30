import { shootingStars, weatherControl } from './controls.js'
import { environment, seaMist } from './environment.js'
import { immersive } from './immersive.js'
import { presets } from './presets.js'
import { lens } from './lens.js'
import { trawler } from './vessel.js'
import { soundscape } from './sound.js'
import { tour } from './tour.js'
import * as THREE from 'three'
import { makeNoise, makeSea, oceanGrid, makeSwells } from './fields.js'
import { windWaves } from './wind.js'
import { makeStars, boatLamps, makeGhost } from './lights.js'
import shared from './shared.glsl'
import { makeAtmosphere } from './atmosphere.js'
import moonCode from './moon.glsl'
import waterVertex from './water.vert.glsl'
import waterCode from './water.glsl'
import { navigation } from './navigation.js'
import { meteorShower } from './shower.js'
import { thunderstorm } from './storm.js'
import { daybreak } from './dawn.js'
import { makeMeteors } from './meteors.js'
import { makeFireworks } from './fireworks.js'
import { makeLanterns } from './lanterns.js'
import { pierStudio } from './pier.js'

const canvas = document.querySelector('canvas')
// On software WebGL, reserve multisampling for the close-up lens pass.
// Resolve the broad, low-frequency sky once and keep the native still frame.
function softwareRasterizer() {
  const probe=document.createElement('canvas').getContext('webgl2')
  if(!probe) return false
  const info=probe.getExtension('WEBGL_debug_renderer_info')
  const cpu=info && /SwiftShader|llvmpipe|Software Rasterizer/i.test(probe.getParameter(info.UNMASKED_RENDERER_WEBGL))
  probe.getExtension('WEBGL_lose_context')?.loseContext()
  return cpu
}
const software=softwareRasterizer()
const gl = canvas.getContext('webgl2',{alpha:false,antialias:!software,powerPreference:'high-performance'})
if(!gl) {
  canvas.hidden = true
  document.querySelector("nav").hidden=true
  document.querySelector('p').hidden = false
} else {
  createScene()
}

function createScene() {
  const renderer = new THREE.WebGLRenderer({ canvas, context:gl })
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(44,1,2.8,15000)
  const home = { fov:44, pitch:Math.atan(.785*Math.tan(Math.PI*44/360)), yaw:0 }
  function initialRay(x,y) {
    const t=Math.tan(home.fov*Math.PI/360)
    return new THREE.Vector3((x-.5)*32/9*t,(.5-y)*2*t,-1).normalize()
      .applyAxisAngle(new THREE.Vector3(1,0,0),home.pitch)
  }
  const dir = initialRay(.483,.352)
  const radius = .00897
  const events = Array.from({length:6},()=>new THREE.Vector4(0,0,0,0))
  const flow=events.map(()=>new THREE.Vector4())
  const uniforms = {
    uFlow:{value:flow}, uSignal:{value:0},
    uTime:{value:0}, uClock:{value:0}, uZoom:{value:0}, uView:{value:new THREE.Vector2()}, uPixel:{value:0},
    uMoon:{value:dir.clone()}, uRadius:{value:radius}, uBoat:{value:new THREE.Vector3()},
    uOpen:{value:1}, uEclipse:{value:0}, uShadow:{value:-3.},
    uNoise:{value:makeNoise()}, uSea:{value:makeSea()}, uRipples:{value:events}
  }
  const optics=lens(renderer,uniforms)
  const moon = new THREE.Mesh(new THREE.SphereGeometry(9300*radius,96,64),new THREE.ShaderMaterial({
    uniforms, vertexShader:`varying vec3 vNormal;
      void main(){
        vNormal=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    transparent:true,fragmentShader:shared+moonCode
  }))
  const swells=makeSwells()
  uniforms.uSwells={value:swells.values}
  const updateEnvironment=environment(uniforms)
  const updateMist=seaMist(uniforms)
  const wind=windWaves(renderer,uniforms)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const storm=thunderstorm(uniforms,motion)
  const sky = makeAtmosphere(renderer,uniforms,software)
  const grid=oceanGrid()
  const ocean = new THREE.Mesh(grid.geometry, new THREE.ShaderMaterial({
    defines:{SWELL_COUNT:swells.values.length},
    uniforms,vertexShader:shared+waterVertex,fragmentShader:shared+waterCode
  }))
  ocean.frustumCulled = false
  const {boat,prepare} = trawler(uniforms,renderer,boatLamps)
  const meteors = makeMeteors(uniforms)
  const fireworks=makeFireworks(uniforms,(target,kind,size)=>{
    sounds.firework(pan(target.clone().sub(camera.position).normalize()),kind,size)
  })
  const reachesWater=shootingStars()
  const base=new THREE.Group()
  base.add(sky.screen,moon,ocean,boat,makeStars(uniforms,initialRay),makeGhost(uniforms))

  let time=0, intro=motion.matches ? 5:0, paused=false, oceanTime=0
  let eclipse=Infinity, eclipseSpeed=1, nextEvent=0
  const smooth = THREE.MathUtils.smoothstep
  const sounds=soundscape()
  const focus=immersive(sounds)
  let signal=-100, lastStroke=-1
  function pan(ray) {
    const local=ray.clone().applyQuaternion(camera.quaternion.clone().invert())
    const scale=Math.max(.07,Math.tan(camera.fov*Math.PI/360)*camera.aspect)
    return THREE.MathUtils.clamp(local.x/scale,-.88,.88)
  }
  function ripple(p,power=1,previous=null,stroke=false) {
    const slot=nextEvent++%events.length
    const distance=p.distanceTo(camera.position)
    const size=Math.max(.46,distance*.054*Math.min(1.25,Math.tan(camera.fov*Math.PI/360)/.4))
    events[slot].set(p.x,p.z,time,size*(stroke ? .58 : 1)*Math.sqrt(power))
    const direction=previous ? p.clone().sub(previous).setY(0).normalize() : new THREE.Vector3()
    flow[slot].set(direction.x,direction.z,power,stroke?1:0)
    if(!stroke || time-lastStroke>.38) {
      const heavy=power>1.19
      sounds.play(heavy?'splash':'drop',pan(p.clone().sub(camera.position).normalize()),
        (stroke ? .15 : heavy ? .88 : .33)*Math.sqrt(power),1.13-.16*power+Math.random()*.07)
      lastStroke=time
    }
  }
  const boatRay=()=>boat.position.clone().add(new THREE.Vector3(0,2.9,0)).sub(camera.position).normalize()
  const isBoat=ray=>ray.angleTo(boatRay())<Math.max(.010,17*2*Math.tan(camera.fov*Math.PI/360)/canvas.clientHeight)
  function horn() {
    if(time-signal<3.8) return
    signal=time
    sounds.play('horn',pan(boatRay()),.79)
  }
  function darken() {
    if(eclipse>=13) {
      eclipse=0
      eclipseSpeed=1
      sounds.play('eclipse',pan(dir)*.26,.88,.91)
    } else eclipseSpeed*=-1
  }
  function touch(ray,power=1,other=null,gesture='tap') {
    paused=false
    sounds.update(ray.y,uniforms.uEclipse.value,false)
    if(gesture==='tap' && !other && studio.greet(camera,ray,time)) return
    if(gesture==='firework') return fireworks.single(time,camera,ray)
    const stroke=gesture==='wake'
    if (!stroke && dir.angleTo(ray) < Math.max(radius*1.45, 23*camera.getFilmHeight()/camera.getFocalLength()/canvas.clientHeight)) {
      darken()
    } else if(!stroke && isBoat(ray)) {
      horn()
    } else if(ray.y<-.002) {
      const atSurface=v=>swells.hit(camera.position,v)
      ripple(atSurface(ray),power,other&&atSurface(other),stroke)
    } else {
      studio.look(time,ray)
      sounds.play('meteor',pan(ray),.78,.98-.09*power)
      const from=camera.position.clone().addScaledVector(ray,210)
      const impact=reachesWater() ? p=>ripple(p,Math.min(1.95,1.03+.54*power),from) : null
      meteors.summon(camera,ray,time,impact,other,power)
    }
  }
  function reset(frozen=false){
    eclipse=Infinity
    for(const event of events) event.w=0
    meteors.reset()
    fireworks.reset()
    paused=frozen
    signal=-100
  }
  let last=performance.now(), prepareUntil=0, resuming=false
  const guide=tour(camera,home,dir,{
    playback(engaged) { weather.display(engaged) },
    pause(state) {
      paused=state
      resuming=!state
      sounds.update(0,0,state)
    },
    begin() {
      studio.leave()
      reset()
      sounds.restart()
      sounds.unlock()
    },
    stopShow:fireworks.reset,
    seek(at,showTime) {
      reset(!guide.playing)
      sounds.clearPlayback()
      if(at>=33 && at<46) {
        eclipse=at-33
        eclipseSpeed=1
      }
      if(at>=22.3 && at<31) signal=time-(at-22.3)
      if(showTime!==null) fireworks.restore(time,camera,showTime)
    },
    boatBearing() {
      const d=boatRay()
      return [Math.atan2(-d.x,-d.z), Math.asin(d.y)]
    },
    cue(event,late,...args) {
      if(event==='firework') return fireworks.cue(time-late,camera,...args)
      if(event==='eclipse') return darken()
      if(event==='horn') return horn()
      const [x,y]=args
      const ray=new THREE.Vector3(x*2-1,1-y*2,.5).unproject(camera).sub(camera.position).normalize()
      touch(ray,event==='pool'?1.12:1)
    }
  })
  const view=navigation(camera,canvas,home,touch,()=>{paused=!paused},()=>{
    studio.leave()
    reset()
  },dir,guide,sounds.unlock,isBoat)
  const weather=weatherControl(guide,mode=>{
    paused=false
    if(mode==='rain'||mode==='storm'||mode==='live') sounds.unlock()
  })
  const lanterns=makeLanterns(uniforms,guide,canvas,()=>{paused=false})
  presets(weather,sounds.unlock)
  sounds.setupMusic(guide)
  const shower=meteorShower(uniforms)
  const dawn=daybreak(uniforms,dir,canvas)
  const effects=new THREE.Group()
  effects.add(meteors,fireworks,lanterns,shower,dawn,storm)
  scene.add(base,effects)
  let forceFrame=true, moving=false, settled=0, reduced=motion.matches
  let openingGift=false
  const studio=pierStudio(scene,uniforms,weather,lanterns.wish,action=>{
    guide.cancel()
    if(action!=='edit') view.recenter()
    if(action==='preview') {
      reset()
      openingGift=true
    }
    paused=false
  },()=>{forceFrame=true},(time,leader,pier)=>{
    const across=new THREE.Vector3(1,0,0).applyQuaternion(pier.quaternion)
    const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0)
    const side=(leader?1:-1)*(right.dot(across)<0?-1:1)
    return meteors.pierStar(camera,time,side,canvas.clientHeight<=445)
  })
  function resize() {
    const w=canvas.clientWidth, h=canvas.clientHeight
    if(!w || !h) return
    forceFrame=true
    const budget=software ? (moving ? 540000 : 3500000) : 3840*2160
    const scale=Math.min(window.devicePixelRatio,2,Math.sqrt(budget/(w*h)))
    renderer.setSize(Math.round(w*scale), Math.round(h*scale),false)
    renderer.getDrawingBufferSize(uniforms.uView.value)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
  }
  resize()
  // Pointer picking can run while the first set of shaders is linking.
  view.update(0,false,false,studio)
  new ResizeObserver(resize).observe(canvas)
  canvas.addEventListener('webglcontextrestored',()=>{ forceFrame=true })
  document.addEventListener('visibilitychange',()=>{ last=performance.now() })
  function render() {
    requestAnimationFrame(render)
    // Frame timestamps can predate a file decode or a dialog closing. Start
    // from the actual playback instant, the same one used by Web Audio.
    const now=performance.now()
    if(focus.sleeping) {
      last=now
      return
    }
    const position=guide.sceneTime
    if(resuming || guide.seeking) {
      last=now
      resuming=false
      // Show the requested frame immediately. During a cold start or seek,
      // hold the clock briefly so the score starts at the requested sample.
      const scored=(position!==null && guide.scene!=='storm') || sounds.fullTourMusic
      prepareUntil=guide.playing && scored ? now+600 : 0
    }
    if(prepareUntil) {
      last=now
      if(!guide.playing || sounds.musicReady(guide) || now>=prepareUntil) prepareUntil=0
    }
    const timed=position!==null || (guide.engaged ? sounds.fullTourMusic : weather.mode!=='clear')
    const elapsed=Math.min(1,Math.max(0,(now-last)/1000))
    const dt=timed?elapsed:Math.min(.18,elapsed)
    last=now
    if(!paused) {
      time+=dt
      intro+=dt
      oceanTime+=motion.matches ? dt*.1 : dt
      eclipse+=dt*eclipseSpeed
      if (eclipse<0) {
        eclipse=Infinity
        eclipseSpeed=1
      }
    }
    const t=oceanTime
    boat.position.set(98+Math.sin(t*.006)*16,.09*Math.cos(t*1.11)+.048*Math.sin(.79*t),-856)
    boat.rotation.set(.034*Math.sin(t*1.42)+.024*Math.sin(t*.52),-.19+.06*Math.sin(.21*t),.019*Math.cos(t*1.46)+.012*Math.sin(t*.86))
    studio.advance(time,motion.matches)
    const changed=view.update(dt,focus.drift,paused,studio)
    if(software) {
      settled=changed ? 0 : settled+dt
      if(changed && !moving || moving && settled>.32) {
        moving=changed
        resize()
      }
    }
    sounds.update(Math.sin(camera.rotation.x),uniforms.uEclipse.value,paused)
    if(!prepareUntil) sounds.syncShow(guide)
    if(paused && !changed && !forceFrame && reduced===motion.matches) return
    reduced=motion.matches
    uniforms.uTime.value=t
    uniforms.uClock.value=time
    uniforms.uOpen.value=smooth(intro,0,1.95)
    const open=uniforms.uOpen.value
    const shadow=2.42*(smooth(eclipse,0,5.3)+smooth(eclipse,7.7,13)-1)
    uniforms.uShadow.value=shadow
    uniforms.uEclipse.value=1.-smooth(Math.abs(shadow),.04,2.28)
    uniforms.uZoom.value=1.-smooth(camera.fov,6,34)
    uniforms.uPixel.value=2*Math.tan(camera.fov*Math.PI/360)/uniforms.uView.value.y
    uniforms.uRadius.value=radius*(.66+.34*open)
    moon.scale.setScalar(uniforms.uRadius.value/radius)
    const skyChanged=uniforms.uStorm.value>0 || uniforms.uDay.value>0 || uniforms.uShower.value>0
    const step=paused?0:elapsed
    const local=updateEnvironment(weather,guide.engaged,step,motion.matches,openingGift)
    dawn.update(guide.sunriseTime,local)
    shower.update(guide.showerTime,camera)
    const weatherClock=storm.update(guide,camera,weather,step,local,openingGift)
    openingGift=false
    updateMist()
    const amplitude=uniforms.uWaves.value*(1+.56*uniforms.uRain.value)
    swells.update(t,Math.min(2.35,amplitude))
    sounds.syncWeather(weatherClock,uniforms.uRain.value,uniforms.uWind.value)
    moon.visible=uniforms.uDay.value<1 && uniforms.uStorm.value<1
    moon.position.copy(camera.position).addScaledVector(uniforms.uMoon.value,9300)
    uniforms.uSignal.value=Math.exp(-Math.max(0,time-signal)*.88)*(.56+.44*Math.sin((time-signal)*8))
    uniforms.uBoat.value.copy(boat.position)
    for (const event of events) if(time-event.z>7.6) event.w=0
    const pierWish=studio.update(time,reduced)
    meteors.update(time)
    fireworks.update(time)
    lanterns.update(guide.lanternTime,camera,pierWish)
    grid.update(camera,swells.values,events,flow)
    ocean.visible=grid.geometry.drawRange.count>0
    if(ocean.visible) wind.draw(camera)
    prepare(camera,studio.active)
    sky.draw(camera, forceFrame || skyChanged || uniforms.uStorm.value>0 || changed || open<1 || eclipse<13)
    optics.expose(scene,camera)
    forceFrame=false
  }
  // Queue the independent opening passes together. Leave controls responsive
  // while the driver links the programs, and start the clock at first paint.
  async function start() {
    const parallel=renderer.extensions.has('KHR_parallel_shader_compile')
    if(parallel) {
      try {
        await Promise.all([renderer.compileAsync(base,camera),sky.compile(camera),wind.compile(camera)])
      } catch(error) { console.warn('Shader warmup skipped',error) }
    }
    requestAnimationFrame(()=>{
      last=performance.now()
      render()
      if(parallel) {
        optics.compile(base,camera)
        renderer.compile(effects,camera,scene)
      }
    })
  }
  start()
}

