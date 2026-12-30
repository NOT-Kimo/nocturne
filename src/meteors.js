import * as THREE from 'three'
import { randomSource } from './fields.js'

// A streak lives in world space. Its head and fading motes share a trajectory,
// with a separate ballistic burst of spray at the point of contact.
const trajectory = `
  uniform vec3 origin, destination;
  uniform float age, duration, uPixel;
  uniform bool burns;
  // Feather the leading point and the tail with the same ablation envelope.
  float luminosity(float t) {
    float u=clamp(t/duration,0.,1.);
    float flare=exp(-pow(abs(u-.769)/.075,2.));
    return smoothstep(0.,.07,u)*(.83+.83*flare)*(1.-smoothstep(.78,1.,u));
  }
  varying float vLight;
  varying vec3 vColor;
  vec3 pointAlongPath(float t) {
    float k = clamp(t/duration,0.,1.);
    return mix(origin,destination,burns?k*(1.13-.13*k):k*(.63+.37*k));
  }
`
const materialOptions = { transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }
function trace(uniforms) {
  const mat = new THREE.ShaderMaterial({
    ...materialOptions, uniforms,
    vertexShader:trajectory+`
      varying float vEdge;
      void main(){
        float delay=position.x*(burns ? .43 : .67), t=age-delay;
        vec4 p=viewMatrix*vec4(pointAlongPath(t),1.);
        vec3 v=mat3(viewMatrix)*(destination-origin);
        vec2 tangent=normalize(v.xy*p.z-p.xy*v.z);
        vEdge=position.y;
        float width=mix(3.4,1.,position.x)*max(.84,.00086/uPixel);
        p.xy+=vec2(-tangent.y,tangent.x)*vEdge*width*(-p.z*uPixel);
        vColor=mix(vec3(1.,.62,.31),vec3(.4,.63,1.),position.x);
        float power=burns ? luminosity(t) : smoothstep(0.,.06,t)*(1.-smoothstep(duration-.06,duration,t));
        vLight=pow(1.-position.x,2.)*power;
        if(burns) vColor=mix(vec3(.88,.94,1.),vec3(1.,.52,.22),smoothstep(.59,.97,t/duration));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float vLight,vEdge;
      varying vec3 vColor;
      void main(){
        float core=exp(-vEdge*vEdge*29.);
        gl_FragColor=vec4(mix(vColor,vec3(1.),core*.77),vLight*(1.3*core+.31*exp(-vEdge*vEdge*3.8)));
      }`
  })
  const geometry = new THREE.PlaneGeometry(1,2,100,1)
  geometry.translate(.5,0,0)
  mat.side=THREE.DoubleSide
  const streak = new THREE.Mesh(geometry,mat)
  streak.frustumCulled=false
  streak.renderOrder=5
  return streak
}
function embers(uniforms) {
  const rand = randomSource(7995)
  const samples=[0,0,0]
  for(let i=0;i<315;i++) samples.push(rand(),rand(),i<230?1:-1)
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(samples,3))
  const material=new THREE.ShaderMaterial({
    ...materialOptions,uniforms,
    vertexShader:trajectory+`
      varying float head;
      void main(){
        float scale=clamp(.00085/uPixel,.8,3.);
        float seed=position.y;
        float phi=seed*3641.3;
        float k=position.x;
        float passed=age-duration;
        vec3 p;
        head=0.;
        if(position.z==0.){
          head=1.;
          p=pointAlongPath(age);
          p.y=max(p.y,.82);
          vColor=mix(vec3(1.,.77,.56),vec3(.47,.91,1.),smoothstep(-.03,.05,passed));
          vLight=(1.-smoothstep(.04,.38,passed))*smoothstep(.0,.067,age);
          gl_PointSize=(49.+29.*exp(-abs(passed)*12.))*scale;
          if(burns) {
            vLight=luminosity(age);
            vColor=mix(vec3(.87,.95,1.),vec3(1.,.54,.28),smoothstep(.57,.99,age/duration));
            gl_PointSize=(31.+22.*vLight)*scale;
          }
        } else if(position.z>0.){
          float t=age-k*duration;
          p=pointAlongPath(k*duration);
          p+=vec3(cos(phi),sin(phi)-t,sin(phi*4.))*t*(.24+1.85*seed);
          vColor=mix(vec3(1.,.74,.48),vec3(.52,.71,1.),t);
          vLight=seed*smoothstep(0.,.07,t)*(1.-smoothstep(.025,1.28,t));
          gl_PointSize=(3.+5.*seed)*scale;
          if(burns) {
            // Flecks lose speed and trail away along the flight path.
            p+=max(t,0.)*(vec3(2.8*cos(phi),-1.8*sin(phi),0.)-normalize(destination-origin)*(4.+8.*seed));
            vLight*=luminosity(k*duration)*(.27+.7*smoothstep(.5,.9,k))*(1.-smoothstep(.07,.67,t));
            vColor=mix(vec3(1.,.88,.67),vec3(1.,.36,.12),smoothstep(.04,.5,t));
          }
        } else if(burns) {
          float birth=.69+.21*k;
          float t=age-duration*birth;
          p=pointAlongPath(duration*birth)+max(t,0.)*vec3(12.*cos(phi),11.*sin(phi),5.*sin(2.*phi));
          vColor=vec3(1.,.59,.26);
          vLight=.91*seed*smoothstep(.0,.04,t)*(1.-smoothstep(.04,.43,t));
          gl_PointSize=(3.+5.*seed)*scale;
        } else {
          float t=max(passed,0.);
          p=destination+vec3(cos(phi)*t,t*(1.4-1.7*t),sin(phi)*t)*(4.+k*11.);
          p.y-=9.*t*t;
          vColor=vec3(.52,.87,1.);
          vLight=seed*smoothstep(0.,.055,t)*(1.-smoothstep(.15,.74,t));
          gl_PointSize=(4.+7.*k)*scale;
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float vLight,head;
      varying vec3 vColor;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p);
        float flicker=exp(-64.*r*r);
        if(head>.5) {
          flicker=2.1*exp(-r*r*1760.)+.78*exp(-22.*r)+.22*exp(-30.*r*r);
          flicker+=.23*exp(-min(abs(p.x),abs(p.y))*115.-r*9.);
        }
        gl_FragColor=vec4(vColor,flicker*vLight);
      }`
  })
  const cloud=new THREE.Points(geometry,material)
  cloud.frustumCulled=false
  cloud.renderOrder=5
  return cloud
}

// A short oblique stroke in the visible sky. At the horizon flatten the
// path and leave room for the last sparks. Both endpoints stay in 3D.
function skyPath(camera, ray, aim, force, data) {
  const start=ray.clone().applyQuaternion(camera.quaternion.clone().invert())
  const tan=Math.tan(camera.fov*Math.PI/360)
  const x=start.x/-start.z
  const y=start.y/-start.z
  const side=x>0 ? -1 : 1
  const travel=tan*(.48+.34*Math.random())
  const dx=side*Math.min(travel,tan*camera.aspect*.84)
  const dy=Math.min(travel*.71,tan*(.21+.32*Math.random()))
  let end=new THREE.Vector3(x+dx,Math.max(-.91*tan,y-dy),-1)
    .normalize().applyQuaternion(camera.quaternion)
  if(aim && aim.angleTo(ray)>.012) end=ray.clone().lerp(aim,Math.min(1,1.6*travel/ray.angleTo(aim))).normalize()
  const clearance=Math.min(.069,Math.max(.009,ray.y*.42))
  end.y=Math.max(end.y,clearance)
  end.normalize()
  const source=ray.clone()
  source.y=Math.max(source.y,Math.min(.09,clearance+tan*.092))
  source.normalize()
  // A downward aim very close to the horizon still needs lateral travel.
  if(end.angleTo(source)<.15*travel) {
    end.applyAxisAngle(new THREE.Vector3(0,1,0),-dx*.64)
  }
  data.origin.value.copy(camera.position).addScaledVector(source,1120)
  data.destination.value.copy(camera.position).addScaledVector(end,1010)
  data.duration.value=(.74+.28*Math.random())/Math.sqrt(force)
}

export function makeMeteors(common) {
  const group=new THREE.Group()
  const slots=[]
  function create() {
    const data={ origin:{value:new THREE.Vector3()},destination:{value:new THREE.Vector3()},
      burns:{value:false},age:{value:0},duration:{value:0},uPixel:common.uPixel }
    const item=new THREE.Group()
    item.add(trace(data),embers(data))
    group.add(item)
    return { data, item, hit:null, start:0 }
  }
  // Keep a reusable first slot available for shader compilation.
  slots.push(create())
  slots[0].item.visible=false
  function launch(now,onHit) {
    // Recycle completed streaks first. A quick succession of taps must
    // never cancel the landing of a star already in flight.
    let slot=slots.find(s=>!s.item.visible)
    if(!slot && slots.length>=6) {
      slot=slots.find(s=>now-s.start>s.data.duration.value && !s.hit)
    }
    if(!slot) {
      slot=create()
      slots.push(slot)
    }
    slot.item.visible=true
    slot.start=now
    slot.hit=onHit
    return slot
  }
  // The automatic star crosses the open strip above the heads. Reverse
  // screen direction when looking over the Keepers' shoulders.
  group.pierStar = (camera,now,side,compact=false)=>{
    const slot=launch(now,null)
    const {data}=slot
    function sky(x,y) {
      const ray=new THREE.Vector3(x*side,y,.5).unproject(camera).sub(camera.position).normalize()
      ray.y=Math.max(.04,ray.y)
      return ray.normalize()
    }
    // In short landscape windows the dock sits across the top.
    data.origin.value.copy(camera.position).addScaledVector(sky(.04,compact ? .61 : .91),1120)
    data.destination.value.copy(camera.position).addScaledVector(sky(.82,compact ? .46 : .57),1010)
    data.burns.value=true
    data.duration.value=1.92
    return ()=>{ if(slot.start===now) slot.item.visible=false }
  }
  group.summon = (camera,ray,now,onHit,aim,force)=>{
    const {data}=launch(now,onHit)
    data.burns.value=!onHit
    if(data.burns.value) {
      skyPath(camera,ray,aim,force,data)
    } else {
      const heading=new THREE.Vector3(ray.x,0,ray.z).normalize()
      const bearing=heading.clone().applyQuaternion(camera.quaternion.clone().invert())
      const spread=Math.min(.44, .38*camera.aspect*Math.tan(camera.fov*Math.PI/360))
      const angle=(bearing.x>=0?1:-1)*spread*(.72+Math.random()*.58)
      heading.applyAxisAngle(new THREE.Vector3(0,1,0),angle)
      if(aim) heading.set(aim.x,0,aim.z).normalize()
      const distance=aim && aim.y<-.008 ? Math.min(600,-camera.position.y*Math.hypot(aim.x,aim.z)/aim.y) : 116+Math.random()*52
      data.origin.value.copy(camera.position).addScaledVector(ray,distance*1.45)
      data.destination.value.copy(camera.position).addScaledVector(heading,distance)
      data.destination.value.y=.15
      data.duration.value=(.81+ray.y*1.07)/Math.sqrt(force)
    }
  }
  group.update=now=>{
    for(const slot of slots) {
      if(!slot.item.visible) continue
      const {data}=slot
      data.age.value=now-slot.start
      const age=data.age.value-data.duration.value
      if(age>=0 && slot.hit){
        slot.hit(data.destination.value)
        slot.hit=null
      }
      if(age>1.35) slot.item.visible=false
    }
  }
  group.reset=()=>slots.forEach(slot=>slot.item.visible=false)
  return group
}
