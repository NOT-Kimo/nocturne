import * as THREE from 'three'
import { randomSource } from './fields.js'

const smooth=THREE.MathUtils.smoothstep

// Gulls glide across the light in two loose groups. Each wing has a moving
// elbow and a trailing tip, with a longer glide between bursts of flapping.
function gull() {
  const bird=new THREE.Group()
  const dark=new THREE.MeshBasicMaterial({color:0x493345,side:THREE.DoubleSide})
  const body=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),dark)
  body.scale.set(.34,.078,.094)
  bird.add(body)
  // Mirror one tapered airfoil across the body. Triangular cross sections
  // keep the wings visible even when a glide turns them edge-on.
  const geometry=new THREE.BufferGeometry()
  const vertices=new THREE.BufferAttribute(new Float32Array(11*9),3)
  geometry.setAttribute('position',vertices)
  const indices=[]
  for(let j=0;j<30;j+=3) {
    for(let k=0;k<3;k++) {
      const a=j+k, b=j+(k+1)%3
      indices.push(a,b,a+3,a+3,b,b+3)
    }
  }
  geometry.setIndex(indices)
  for(const side of [-1,1]) {
    const wing=new THREE.Mesh(geometry,dark)
    wing.scale.z=side
    wing.frustumCulled=false
    bird.add(wing)
  }
  bird.fly=(time,phase)=>{
    const cycle=time*9.8+phase
    const beat=smooth(Math.sin(time*1.37+phase),-.18,.69)
    let y=0,z=0
    for(let i=0;i<=10;i++) {
      const u=i/10
      const twist=.61-1.08*u+beat*.85*Math.sin(cycle-1.56*u)
      if(i) {
        y+=.105*Math.sin(twist)
        z+=.105*Math.cos(twist)
      }
      const x=.18*Math.sin(3.5*u)-.21*u*u
      const chord=.17*(1-u**3)
      vertices.setXYZ(3*i,x+chord,y,z)
      vertices.setXYZ(3*i+1,x-chord,y-.71*chord,z)
      vertices.setXYZ(3*i+2,x,y-.86*chord,z)
    }
    vertices.needsUpdate=true
    bird.rotation.x=.18*Math.sin(.95*time+phase)
  }
  return bird
}

export function daybreak(uniforms,moon,canvas) {
  const random=randomSource(506)
  const flock=new THREE.Group()
  flock.visible=false
  const birds=Array.from({length:12},(_,i)=>{
    const bird=gull()
    flock.add(bird)
    return {bird,phase:random()*6,depth:i<5?93+random()*41:56+random()*59,
      start:i<5?25+i*1.15:37+(i-5)*1.36, height:.046+random()*.087}
  })
  uniforms.uSun={value:new THREE.Vector3(0,0,-1)}
  uniforms.uDay={value:0}
  uniforms.uDawn={value:0}
  flock.update=(seconds,local)=>{
    if(local) {
      if(canvas.style.opacity) canvas.style.opacity=''
      uniforms.uDay.value=local.day
      uniforms.uDawn.value=local.dawn
      uniforms.uSun.value.set(local.azimuth,(local.dawn-23.8)*.00365,-1).normalize()
      uniforms.uMoon.value.copy(moon)
      flock.visible=false
      return
    }
    if(seconds===null && uniforms.uDawn.value===0) return
    const t=seconds??0
    // Fade through black back into the opening moonlight for the loop.
    const fade=smooth(t,47,50)
    const night=t>=50
    canvas.style.opacity=night?String(smooth(t,50,52)):fade?String(1-fade):''
    uniforms.uDay.value=night?0:smooth(t,0,14)
    uniforms.uDawn.value=t
    uniforms.uSun.value.set(-.067+.0016*t,(t-23.8)*.00365,-1).normalize()
    const set=night?0:smooth(t,0,13)
    uniforms.uMoon.value.copy(moon)
    if(set) uniforms.uMoon.value.addScaledVector(setting,set).normalize()
    flock.visible=t>0 && !night
    if(!flock.visible) return
    for(const {bird,phase,depth,start,height} of birds) {
      const age=t-start
      const bearing=age*4.3/depth
      bird.visible=Math.abs(bearing)<2
      if(!bird.visible) continue
      bird.scale.setScalar(smooth(t,7,15))
      bird.position.set(bearing*depth,8+height*depth+1.3*Math.sin(t*.65+phase),-depth)
      bird.rotation.y=-.98+.19*Math.sin(.47*t+phase)
      bird.rotation.z=.14*Math.sin(phase+t*.76)
      bird.fly(t,phase)
    }
  }
  const setting=new THREE.Vector3(-.115,-moon.y-.015,0)
  return flock
}
