import * as THREE from 'three'
import { randomSource } from './fields.js'
import vertexShader from './fireworks.vert.glsl'
import { flightTime, score } from './show.js'
const lifetime=shape=>shape==='pearl'?2:shape==='willow'?5.35:4.15
const reportDelay=y=>.22+Math.min(.26,y*.00055)

// Display-space pairs for the outer stars and the inner, hotter burst.
const palettes={
  honey:[[1,.63,.22],[1,.86,.57]],
  rose:[[1,.19,.39],[1,.65,.32]],
  apricot:[[1,.41,.16],[1,.67,.55]],
  lilac:[[.62,.41,1],[1,.36,.52]],
  jade:[[.16,.9,.76],[1,.72,.34]]
}
const names=Object.keys(palettes)
const smooth=THREE.MathUtils.smoothstep
const additive={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}

// Each line of sparks samples one trajectory at successively earlier times.
// Share the immutable samples between shells, including the rising fuse.
function sparks() {
  const random=randomSource(4081)
  const paths=[], samples=[]
  function strand(x,y,z,kind,count) {
    const seed=random()
    for(let i=0;i<count;i++) {
      paths.push(x,y,z)
      samples.push(kind,seed,i/count,random())
    }
  }
  strand(0,0,0,0,240)
  for(let i=0;i<132;i++) {
    const inner=i>=100
    const z=2*random()-1, a=i*2.39996+random()*.17
    const r=Math.sqrt(1-z*z)
    const speed=(inner ? .34 : .81)+.22*random()
    strand(Math.cos(a)*r*speed,Math.sin(a)*r*speed,z*speed,inner?2:1,72)
  }
  const position=new THREE.Float32BufferAttribute(paths,3)
  const sampleData=new THREE.Float32BufferAttribute(samples,4)
  function range(count) {
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',position)
    geometry.setAttribute('sampleData',sampleData)
    geometry.setDrawRange(0,count)
    return geometry
  }
  return {lift:range(240),pearl:range(240+42*72),shell:range(position.count)}
}

export function makeFireworks(common,sound) {
  const group=new THREE.Group()
  const geometry=sparks()
  const plane=new THREE.PlaneGeometry(2,2)
  const slots=[]
  // The finale overlaps up to 23 shells. Merge nearby reflections so the
  // ocean shader still needs at most eight lights per fragment.
  const limit=26
  const lights=Array.from({length:8},()=>new THREE.Vector3())
  const bearings=lights.map(()=>new THREE.Vector3())
  const bins=lights.map(()=>({bearing:new THREE.Vector3(),light:new THREE.Vector3(),width:0}))
  const tint=new THREE.Vector3()
  common.uFireLight={value:lights}
  common.uFireBearing={value:bearings}
  common.uFireCount={value:0}

  function create() {
    const data={
      uPixel:common.uPixel, age:{value:0}, rise:{value:0}, size:{value:0},
      origin:{value:new THREE.Vector3()}, centerPoint:{value:new THREE.Vector3()},
      outerTint:{value:new THREE.Vector3()}, innerTint:{value:new THREE.Vector3()},
      willow:{value:false}, ring:{value:false}, pearl:{value:false}, spin:{value:0}
    }
    const points=new THREE.Points(geometry.lift,new THREE.ShaderMaterial({
      ...additive,uniforms:data,vertexShader,
      fragmentShader:`
        varying vec3 light;
        void main(){
          vec2 q=gl_PointCoord-.5;
          float r=dot(q,q);
          gl_FragColor=vec4(light,exp(-68.*r)+.14*exp(-15.*r));
        }`
    }))
    // A soft patch of illuminated haze behind the sparks. A billboard avoids
    // platform-specific size limits on large WebGL point sprites.
    const haze=new THREE.Mesh(plane,new THREE.ShaderMaterial({
      ...additive,uniforms:data,
      vertexShader:`
        uniform vec3 centerPoint;
        uniform float size,age;
        varying vec2 offset;
        void main(){
          offset=position.xy;
          vec4 p=viewMatrix*vec4(centerPoint,1.);
          p.xy+=offset*size*(.85+1.1*smoothstep(0.,1.8,age));
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform vec3 outerTint;
        uniform float age;
        varying vec2 offset;
        void main(){
          float r=dot(offset,offset);
          float hot=exp(-max(age,0.)*4.);
          vec3 lit=mix(outerTint,vec3(1.,.72,.4),hot);
          float halo=(.16+.2*hot)*exp(-4.7*r)+hot*(.64*exp(-64.*r)+1.7*exp(-850.*r));
          gl_FragColor=vec4(lit,halo*smoothstep(-.05,.06,age)*(1.-smoothstep(.4,3.3,age)));
        }`
    }))
    const item=new THREE.Group()
    for(const obj of [points,haze]) {
      obj.frustumCulled=false
      obj.renderOrder=6
      item.add(obj)
    }
    group.add(item)
    const slot={data,item,haze,points}
    slots.push(slot)
    return slot
  }

  // Compile one shell ahead of time. Subsequent slots share its programs.
  create().item.visible=false
  function launch(now,target,radius,palette,shape,originX=target.x,bin=null,age=null) {
    const slot=slots.find(s=>!s.item.visible) ??
      (slots.length<limit?create():slots.reduce((a,b)=>a.start<b.start?a:b))
    const {data}=slot
    slot.start=now
    slot.shape=shape
    slot.bin=bin
    slot.item.visible=true
    data.centerPoint.value.copy(target)
    data.origin.value.set(originX,1,target.z).multiplyScalar(.89)
    data.size.value=radius
    data.rise.value=flightTime(Math.min(.55,target.y/1050),shape)
    data.outerTint.value.fromArray(palettes[palette][0])
    data.innerTint.value.fromArray(palettes[palette][1])
    data.willow.value=shape==='willow'
    data.ring.value=shape==='ring'
    data.pearl.value=shape==='pearl'
    data.spin.value=bin===null ? Math.random()*Math.PI*2 : target.x*.13+target.y*.38
    slot.sounded=age!==null && age>=data.rise.value+reportDelay(target.y)
    if(age===null && shape!=='pearl') sound(data.origin.value,'launch',radius)
  }
  group.cue=(now,camera,x,height,spread,palette,shape,origin,age=null)=>{
    // Compress the stage on narrow screens while keeping the moon in frame.
    const width=Math.min(.82,camera.aspect*.375)
    const radius=spread*Math.min(1.13,camera.aspect*.91)
    launch(now,new THREE.Vector3(x*width,height,-1).multiplyScalar(1050),
      radius*1050,palette,shape,origin*width*1050,Math.floor((x+1)*4),age)
  }
  group.restore=(now,camera,seconds)=>{
    for(const [at,x,height,spread,palette,shape,origin] of score) {
      const age=seconds-at
      if(age<0) break
      if(age<flightTime(height,shape)+lifetime(shape)) {
        group.cue(now-age,camera,x,height,spread,palette,shape,origin,age)
      }
    }
  }
  group.single=(now,camera,ray)=>{
    const target=camera.position.clone().addScaledVector(ray,1050)
    const radius=Math.min(175,target.y*.8,500*Math.tan(camera.fov*Math.PI/360)*Math.min(camera.aspect,1))
    const pick=a=>a[Math.floor(Math.random()*a.length)]
    launch(now,target,Math.max(6,radius),pick(names),pick(['sphere','ring','willow']))
  }
  group.update=now=>{
    for(const bin of bins) {
      bin.light.setScalar(0)
      bin.bearing.setScalar(0)
      bin.width=0
    }
    let manual=0
    for(const slot of slots) {
      if(!slot.item.visible) continue
      const d=slot.data
      const t=now-slot.start-d.rise.value
      const life=lifetime(slot.shape)
      if(t>life) {
        slot.item.visible=false
        continue
      }
      d.age.value=t
      slot.points.geometry=t<0?geometry.lift:d.pearl.value?geometry.pearl:geometry.shell
      slot.haze.visible=t>-.05 && t<3.3
      const target=d.centerPoint.value
      if(!slot.sounded && t>reportDelay(target.y)) {
        sound(target,slot.shape,d.size.value)
        slot.sounded=true
      }
      const bin=bins[slot.bin ?? (manual++%bins.length)]
      const flash=Math.exp(-Math.max(0,t)*2.3)
      tint.copy(d.outerTint.value).lerp(d.innerTint.value,.38*flash)
        .multiplyScalar((.57+.82*flash)*smooth(t,-.05,.1)*(1-smooth(t,.64,life)))
      tint.addScaledVector(d.innerTint.value,.11*smooth(t,-d.rise.value,-.4)*(1-smooth(t,-.1,.2)))
      if(d.pearl.value) tint.multiplyScalar(.56)
      const power=tint.length()
      bin.light.add(tint)
      bin.bearing.x+=target.x*power
      bin.bearing.y+=target.z*power
      bin.width=Math.max(bin.width,.028+Math.min(.14,d.size.value*.00056)*smooth(t,0,1.1)*smooth(power,0,.35))
    }
    let count=0
    for(const bin of bins) {
      if(bin.light.lengthSq()<.00001) continue
      bearings[count].copy(bin.bearing).normalize().z=bin.width
      lights[count++].copy(bin.light).multiplyScalar(1/(1+.24*bin.light.length()))
    }
    common.uFireCount.value=count
  }
  group.reset=()=>{
    slots.forEach(s=>s.item.visible=false)
    common.uFireCount.value=0
  }
  return group
}
