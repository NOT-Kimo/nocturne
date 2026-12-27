import * as THREE from 'three'
import {randomSource} from './fields.js'
import rainVertex from './rain.vert.glsl'
import rainFragment from './rain.glsl'

const smooth=THREE.MathUtils.smoothstep
// Seconds, bearing, apparent height, power. A zero height is a sheet flash.
export const strikes=[
  [5.7,.24,0,.44], [9.4,-.26,.3,.72], [13.5,-.05,0,.48],
  [17.8,.235,.4,1], [21.1,-.19,.29,.72], [24.8,.045,.33,.94],
  [28.3,-.08,0,.68], [31.2,.15,0,.86], [33.8,.3,0,.36],
  [36.6,-.19,.47,1.12], [40.1,.21,.39,.98], [43.6,-.14,0,.54],
  [46.2,.06,.32,.87], [50.8,-.23,.24,.55]
]

// Subdivide each discharge along its local normal. Forks inherit the
// direction of the parent channel and lose energy toward their tips.
function discharge(canvas,index) {
  const rand=randomSource(5761+index*341)
  const ctx=canvas.getContext('2d')
  const n=canvas.width
  ctx.fillStyle='black'
  ctx.fillRect(0,0,n,n)
  ctx.lineJoin=ctx.lineCap='round'
  const paths=[]
  function branch(x,y,endX,endY,depth,energy) {
    let pts=[[x,y],[endX,endY]]
    for(let i=0;i<8-depth*2;i++){
      const next=[pts[0]]
      for(let j=1;j<pts.length;j++){
        const [ax,ay]=pts[j-1], [bx,by]=pts[j]
        const shift=(rand()+rand()-1)*(.34-i*.014)
        next.push([(ax+bx)*.5+(by-ay)*shift,(ay+by)*.5-(bx-ax)*shift],pts[j])
      }
      pts=next
    }
    paths.push({pts,depth,energy})
    if(depth>=2) return
    for(let i=0;i<(depth?4:17);i++){
      const start=1+Math.floor(rand()*(pts.length-2))
      const [a,b]=pts[start]
      const side=rand()<.5?-1:1
      const len=(.047+rand()**2*.36)*Math.hypot(endX-x,endY-y)
      const heading=Math.atan2(endX-x,endY-y)+side*(.35+rand()*.94)
      branch(a,b,a+len*Math.sin(heading),b+len*Math.cos(heading),depth+1,energy*(.25+rand()*.46))
    }
  }
  branch(.5+(rand()-.5)*.31,.03,.5,1,0,1)
  // A diffuse violet sheath surrounds the narrow blue-white return stroke.
  for(const [width,color,opacity] of [[37,'#544cff',.105],[15,'#776aff',.23],[6,'#9eafff',.72],[2.9,'#ffffff',1]]){
    ctx.strokeStyle=color
    for(const {pts,depth,energy} of paths) {
      ctx.lineWidth=width*1.25*[1,.52,.24][depth]
      ctx.globalAlpha=opacity*energy
      ctx.beginPath()
      for(const [x,y] of pts)ctx.lineTo(x*n,y*n)
      ctx.stroke()
    }
  }
  ctx.globalAlpha=1
}

// Each instance has a fixed impact point on a moving swell. The streak,
// crown and spreading waves all share its position and arrival time.
function rainfall(uniforms) {
  const geometry=new THREE.InstancedBufferGeometry()
  const plane=new THREE.PlaneGeometry(1,1)
  geometry.index=plane.index
  geometry.setAttribute('position',plane.attributes.position)
  const rand=randomSource(904)
  const seeds=[]
  for(let i=0;i<19500;i++){
    const z=5+Math.pow(rand(),1.54)*84
    seeds.push((rand()-.5)*(z*2.6+19),-z,rand(),rand())
  }
  geometry.setAttribute('seed',new THREE.InstancedBufferAttribute(new Float32Array(seeds),4))
  const group=new THREE.Group()
  for(const impact of [false,true]){
    const material=new THREE.ShaderMaterial({
      defines:{SWELL_COUNT:uniforms.uSwells.value.length,IMPACT:impact?1:0},
      uniforms,vertexShader:rainVertex,fragmentShader:rainFragment,
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending
    })
    material.forceSinglePass=true
    const mesh=new THREE.Mesh(geometry,material)
    mesh.frustumCulled=false
    mesh.renderOrder=7
    group.add(mesh)
  }
  return group
}

export function thunderstorm(uniforms,reduced) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1536
  const channels=new THREE.CanvasTexture(canvas)
  let last=-1
  Object.assign(uniforms,{
    uBolt:{value:channels}, uStrike:{value:new THREE.Vector4()},
    uStorm:{value:0}, uRain:{value:0}, uWeatherTime:{value:0}
  })
  const group=rainfall(uniforms)
  group.update=(seconds,camera)=>{
    const t=seconds??0
    const rain=smooth(t,9,26)*(1-smooth(t,43,56))
    uniforms.uStorm.value=smooth(t,0,10)*(1-smooth(t,48,60))
    uniforms.uRain.value=rain
    uniforms.uWeatherTime.value=t
    group.visible=rain>0
    const strike=uniforms.uStrike.value
    strike.set(0,0,0,0)
    if(!t) return
    const i=strikes.findLastIndex(s=>t>=s[0]-.36)
    if(i<0) return
    const [at,x,h,power]=strikes[i], age=t-at+1e-6
    if(age>1.65) return
    if(h && i!==last) {
      discharge(canvas,i)
      channels.needsUpdate=true
      last=i
    }
    const pulse=(a,tail)=>a<0?0:Math.exp(-a/tail)
    const stroke=pulse(age,.153)+.64*pulse(age-.178,.19)
    const sheet=.21*Math.exp(-((age+.11)**2)/.012)+.79*pulse(age,.37)+.44*pulse(age-.18,.31)
    const soft=.28*Math.exp(-((age-.22)**2)/.18)
    const narrow=Math.min(1,camera.aspect/1.1)
    const center=-Math.tan(camera.rotation.y)
    strike.set(THREE.MathUtils.lerp(center,x,narrow),h,
      power*(reduced.matches ? soft : sheet), h ? power*(reduced.matches ? soft : stroke) : 0)
  }
  return group
}
