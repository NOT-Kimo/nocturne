import * as THREE from 'three'
import { randomSource } from './fields.js'
import { wishControl } from './controls.js'
import paper from './paper.glsl'

const smooth=THREE.MathUtils.smoothstep
const tau=2*Math.PI
const duration=64

// A narrow bamboo mouth, curved paper shoulders, and a closed crown.
// The recessed lower face is visible when the lantern passes overhead.
function envelope() {
  const profile=[
    [0,-.43],[.218,-.51],[.233,-.49],[.29,-.24],[.351,.26],
    [.337,.43],[.284,.49],[0,.515]
  ]
  return new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),16)
}

function procession() {
  const random=randomSource(7714)
  const crowd=[]
  // One light, a reply, then waves released from progressively farther away.
  function add(start,x,distance,height,lift) {
    crowd.push({start,x,distance,height,lift,phase:random()*tau,
      breeze:(random()-.5)*.019, warmth:random(), depth:.023+random()*.037})
  }
  add(1.2,-.078,39,4.25,2.07)
  add(6.4,.185,66,3.5,2.8)
  add(7.7,-.32,83,3.6,3)
  for(let i=0;i<985;i++) {
    const far=i>=78
    const distance=far ? 175+random()**1.5*540 : 62+random()*115
    const start=8.3+Math.pow(random(),far ? .68 : 1)*37
    const x=(random()*2-1)*.94
    add(start,x,distance,far ? 1.5+random()*1.65 : 2.15+random()*1.7,
      distance*(.014+random()*.027)+1.1)
  }
  // A few large lanterns cross close to the camera during the string swell.
  for(let i=0;i<12;i++) {
    const x=(i%2?1:-1)*(.125+random()*.43)
    add(12.3+3.32*i,x,32+random()*25,3.15+random()*.9,2.1+random())
  }
  return crowd.sort((a,b)=>b.distance-a.distance)
}

export function makeLanterns(common,guide,canvas,onPierRelease) {
  const group=new THREE.Group()
  const crowd=procession()
  const capacity=crowd.length+1
  const glow=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3)
  glow.setUsage(THREE.DynamicDrawUsage)
  const body=new THREE.InstancedMesh(envelope(),new THREE.ShaderMaterial({
    uniforms:{uNoise:common.uNoise}, transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 glow;
      varying vec3 vGlow;
      varying vec2 vPaper;
      varying vec2 vBase;
      void main(){
        vGlow=glow;
        vPaper=vec2(uv.x,position.y+.51);
        vBase=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:paper
  }),capacity)
  const haze=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 glow;
      varying vec3 vGlow;
      varying vec2 vUV;
      void main(){
        vGlow=glow;
        vUV=uv-.5;
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,-.16,0.,1.);
        p.xy+=position.xy*length(instanceMatrix[1].xyz)*4.8;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 vGlow;
      varying vec2 vUV;
      void main(){
        float r=dot(vUV,vUV);
        vec3 gold=mix(vec3(1.,.31,.06),vec3(1.,.62,.2),vGlow.y);
        float bloom=.23*exp(-19.*r)+.34*exp(-90.*r)+.48*exp(-510.*r);
        gl_FragColor=vec4(gold,bloom*vGlow.x*vGlow.z);
      }`
  }),capacity)
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  haze.instanceMatrix=body.instanceMatrix
  for(const obj of [body,haze]) {
    obj.geometry.setAttribute('glow',glow)
    obj.frustumCulled=false
    group.add(obj)
  }
  haze.renderOrder=7
  body.renderOrder=8
  // Accumulate light by bearing once per frame, instead of looping over
  // a thousand individual reflections for every pixel of the sea.
  const strip=new Uint8Array(512)
  const texture=new THREE.DataTexture(strip,strip.length,1,THREE.RedFormat)
  texture.magFilter=texture.minFilter=THREE.LinearFilter
  texture.needsUpdate=true
  common.uLanterns={value:texture}
  common.uFestival={value:0}
  common.uFestivalHaze={value:0}
  const pose=new THREE.Object3D()
  const projected=new THREE.Vector3()
  const wish=wishControl(guide,onPierRelease)
  group.wish=wish
  let count=0
  function place(x,y,distance,size,age,phase,tint,opacity,reflect=true) {
    if(opacity<.003) return
    const flicker=1+.06*Math.sin(age*5.8+phase)+.038*Math.cos(age*9.7+phase*3)
    pose.position.set(x,y,-distance)
    pose.rotation.set(.064*Math.sin(age*.71+phase),phase+age*.097,.11*Math.cos(age*.83+phase))
    pose.scale.setScalar(size)
    pose.updateMatrix()
    body.setMatrixAt(count,pose.matrix)
    glow.setXYZ(count++,opacity,tint,flicker)
    if(!reflect) return
    const azimuth=x/Math.hypot(x,distance)
    const center=(.5+.5*azimuth)*strip.length
    const width=1.4+Math.min(15,260*size/distance)
    const power=opacity*flicker*(8+Math.min(166,2600*size/distance))/(1+1.7*y/distance)
    for(let i=Math.max(0,Math.floor(center-width));i<Math.min(strip.length,center+width);i++) {
      const weight=1-Math.abs(i+.5-center)/width
      if(weight>0) strip[i]=Math.min(255,strip[i]+power*weight*weight)
    }
  }
  group.visible=false
  group.update=(seconds,camera,pier)=>{
    group.visible=seconds!==null
    wish.update(seconds,pier?.time)
    count=0
    if(!group.visible) {
      common.uFestival.value=common.uFestivalHaze.value=0
      // The same paper, flame and halo as the show, anchored in pier space.
      if(pier && wish.released!==null) {
        const age=wish.pierAge(pier.time)
        const {x,y,z}=pier.position
        const alpha=pier.reduced?1:smooth(age,.6,1.24)*(1-smooth(age,9,12))
        place(x,y,-z,1.43,pier.reduced?0:age,1.1,1,alpha,false)
        group.visible=count>0
        upload()
        projected.set(0,.72,0)
        wish.follow(canvas,projected,alpha*(pier.reduced?1:1-smooth(age,5,8)))
      }
      return
    }
    strip.fill(0)
    const fade=1-smooth(seconds,duration-10,duration-.3)
    const narrow=Math.min(1,Math.sqrt(camera.aspect/1.25))
    const wind=Math.sin(seconds*.18)
    const wishAge=wish.released===null ? -1 : seconds-wish.released
    const focus=smooth(wishAge,0,.9)*(1-smooth(wishAge,5,8))
    for(const p of crowd) {
      const t=seconds-p.start
      if(t<0) continue
      // The envelope fills before reaching terminal speed. Distant lights
      // converge on the moon as the breeze carries them out across the sea.
      const travel=t-1.25*(1-Math.exp(-t*.8))
      const d=p.distance*(1+p.depth*t*.36)
      const wave=Math.sin(t*.47+p.phase)-Math.sin(p.phase)
      const y=p.height*.53+.28+p.lift*travel+.17*wave
      const x=p.distance*(p.x*narrow+p.breeze*t*.53+.009*wave+.013*wind)
      const shade=1-.79*focus*(1-smooth(Math.abs(x/d),.13,.38))
      const alpha=fade*shade*smooth(t,0,1.25)*(1-smooth(y/d,.68,1.12))
      const size=Math.max(p.height,2.65*common.uPixel.value*d)
      place(x,y,d,size,t,p.phase,p.warmth,alpha*(.65+.35*smooth(size/d,.004,.025)))
    }
    if(wish.released!==null) {
      const age=wishAge
      const distance=28+age*1.95
      const x=distance*(.024*Math.sin(age*.43)+.003*age)
      const y=camera.position.y+distance*(Math.tan(camera.rotation.x)-.105)+age*2.08
      const a=smooth(age,0,.74)*(1-smooth(age,9,12))
      place(x,y,distance,4.4,age,1.1,1,a)
      projected.set(x,y-3,-distance).project(camera)
      wish.follow(canvas,projected,a*(1-smooth(age,4,8)))
    }
    upload()
    texture.needsUpdate=true
    common.uFestival.value=fade*smooth(seconds,1,2.4)
    common.uFestivalHaze.value=fade*smooth(seconds,6,31)
  }
  function upload() {
    body.count=haze.count=count
    body.instanceMatrix.needsUpdate=glow.needsUpdate=true
  }
  return group
}

