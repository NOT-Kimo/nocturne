import * as THREE from 'three'
import { randomSource } from './fields.js'

const smooth=THREE.MathUtils.smoothstep
// Each streak is a slice through the same distant plane. The normal to its
// trajectory defines a ribbon, with a separate layer of cooling fragments.
export function meteorShower(uniforms) {
  const group=new THREE.Group()
  const random=randomSource(71234)
  const palette=[[.57,.78,1],[1,.78,.54],[.53,1,.83],[.82,.78,1],[.97,.97,1]]
  const paths=[]
  // Parallel entries project onto lines through the radiant. Sample the
  // middle of the visible flight, shortening low and head-on tracks.
  function streak(at,x,y,life,power,hue) {
    const rx=x+.195+.034*(random()-.5), ry=y-.74+.034*(random()-.5)
    const distance=Math.hypot(rx,ry)
    const rate=(.55+.48*random())*(.3+.7*smooth(y,0,.55))/(1+.36*distance)
    const span=Math.min(.83,life*rate)
    const dx=rx*span, dy=ry*span
    paths.push({at,x:x-dx*.5,y:y-dy*.5,dx,dy,life,power,color:palette[hue]})
  }
  // A sustained storm with a few overlapping surges timed to the strings.
  // Jitter the arrival times independently within each one-second interval.
  for(let second=0;second<34;second++) {
    const surge=(at,width)=>Math.exp(-(((second-at)/width)**2))
    const count=Math.round((10+21*smooth(second,0,8)+24*surge(10,3)+
      32*surge(17,2)+67*surge(23,4))*(1-smooth(second,27,34)))
    for(let i=0;i<count;i++) {
      const power=.28+random()**3*.83
      const life=.26+random()*.42+.26*power
      const y=.066+random()*1.06
      const x=(random()-.5)*1.94*(.83+.43*y)
      streak(second+random(),x,y,life,power,Math.floor(random()*palette.length))
    }
  }
  // Scarce fireballs flare late and leave a longer, fragmenting train.
  for(const [at,x,y,hue] of [[.65,.29,.51,0],[3.9,-.43,.27,1],[6.2,.12,.31,2],
    [8.8,.39,.6,0],[10.5,-.49,.42,4],[13.3,.14,.47,3],[15.8,.31,.28,0],
    [17.3,-.51,.39,1],[19.3,-.01,.32,2],[21.1,.44,.6,3],[22.4,-.49,.27,0],
    [23,.09,.41,1],[24.6,.38,.32,2],[26.1,-.4,.43,4],[28,.23,.51,2],
    [30,-.22,.29,0],[32.3,.05,.44,1]]) streak(at,x,y,1.25,1.56,hue)
  const geometry=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1))
  geometry.instanceCount=paths.length
  const dust=new THREE.BufferGeometry()
  const motes=[],tracks=[],timings=[],colors=[]
  for(const p of paths) {
    if(p.power<.96) continue
    for(let i=0;i<(p.power>1.2?64:8);i++) {
      tracks.push(p.x,p.y,p.dx,p.dy)
      timings.push(p.at,p.life,p.power)
      colors.push(...p.color)
      motes.push(random(),random()-.5,random())
    }
  }
  dust.setAttribute('position',new THREE.Float32BufferAttribute(motes,3))
  for(const [name,values,pick] of [
    ['path',tracks,p=>[p.x,p.y,p.dx,p.dy]],
    ['timing',timings,p=>[p.at,p.life,p.power]],
    ['tint',colors,p=>p.color]
  ]) {
    const size=pick(paths[0]).length
    geometry.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(paths.flatMap(pick)),size))
    dust.setAttribute(name,new THREE.Float32BufferAttribute(values,size))
  }
  const clock={value:0}, spread={value:1}
  uniforms.uShower={value:0}
  const common=`
    uniform float seconds, spread, uPixel;
    attribute vec4 path;
    attribute vec3 timing,tint;
    varying vec3 vTint;
    varying float intensity;
    void main() {
      float t=(seconds-timing.x)/timing.y;
      float power=timing.z;
      if(t<=0. || (t-1.)*timing.y>mix(1.32,2.3,step(.96,power))) { gl_Position=vec4(2.,2.,2.,1.); return; }
      vec2 origin=path.xy*vec2(spread,1.);
      vec2 stepDir=path.zw*vec2(spread,1.);
      vTint=tint;
  `
  const project=`
      intensity*=smoothstep(.01,.14,point.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(vec3(point,-1.)*5500.+cameraPosition,1.);
    }`
  function material(vertex,fragment,extra='') {
    return new THREE.ShaderMaterial({
      uniforms:{seconds:clock,spread,uPixel:uniforms.uPixel},
      vertexShader:extra+common+vertex+project,
      fragmentShader:'varying vec3 vTint; varying float intensity;'+extra+fragment,
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false
    })
  }
  const trails=new THREE.Mesh(geometry,material(`
      float big=smoothstep(1.1,1.5,power);
      float head=min(t,1.);
      float size=max(uPixel*1.04,.00102)*(.61+.49*power);
      float lengthPx=length(stepDir)/size;
      float pad=9./max(1.,lengthPx);
      float along=mix(-pad,1.+pad,uv.x);
      vec2 normal=normalize(vec2(-stepDir.y,stepDir.x));
      vec2 point=origin+along*stepDir+normal*position.y*size*20.;
      float age=max(0.,t-head)*timing.y;
      intensity=power*smoothstep(.0,.12,t)*exp(-age*mix(3.4,1.73,big));
      vCoord=vec4(along,position.y*20.,head,lengthPx);
      vFlight=vec2(t,big);
    `,`
    void main(){
      float u=vCoord.x, y=abs(vCoord.y), head=vCoord.z;
      float big=vFlight.y, t=vFlight.x;
      float delta=head-u;
      float radius=length(vec2(delta*vCoord.w,y));
      float burn=smoothstep(0.,.23,u)*(1.-smoothstep(.77,1.,u));
      float trail=burn*step(0.,delta)*exp(-max(0.,delta)*mix(2.16,1.3,big));
      float flash=1.+big*1.3*exp(-pow(abs(t-.78)*13.,2.));
      float core=exp(-y*y*2.3)*1.44+.29*exp(-y*.67);
      vec3 cooled=mix(vTint,vec3(1.,.61,.4),.37*smoothstep(.12,.84,t-u));
      vec3 glow=cooled*trail*(core+.06*exp(-y*.24));
      float flare=(1.-smoothstep(.82,1.,t))*flash;
      glow+=flare*(vTint*(.68*exp(-radius*.52)+big*.24*exp(-radius*.29))+vec3(1.,.99,.91)*2.3*exp(-radius*radius*.83));
      gl_FragColor=vec4(glow,intensity);
    }`,'varying vec4 vCoord; varying vec2 vFlight;'))
  const sparks=new THREE.Points(dust,material(`
      float age=(t-position.x)*timing.y;
      float life=.4+position.z*1.64;
      if(age<=0. || age>life) { gl_Position=vec4(2.,2.,2.,1.);return; }
      vec2 point=origin+stepDir*(position.x+.038*(1.-exp(-age*4.)));
      point+=vec2(position.z*.018,position.y*.035-.008*age)*age*power;
      intensity=.57*power*(1.-smoothstep(0.,life,age))*(.53+.4*sin(age*13.+position.z*57.));
      gl_PointSize=clamp(.005*power/uPixel,2.,8.);
    `,`
    void main(){
      vec2 p=gl_PointCoord-.5;
      gl_FragColor=vec4(vTint,intensity*exp(-22.*dot(p,p)));
    }`))
  for(const obj of [trails,sparks]) {
    obj.frustumCulled=false
    obj.renderOrder=5
    group.add(obj)
  }
  const light=new Uint8Array(256*4)
  const reflection=new THREE.DataTexture(light,256,1)
  reflection.magFilter=reflection.minFilter=THREE.LinearFilter
  reflection.needsUpdate=true
  uniforms.uMeteorLight={value:reflection}
  group.update=(seconds,camera)=>{
    group.visible=seconds!==null
    uniforms.uShower.value=group.visible?smooth(seconds,0,6)*(1-smooth(seconds,30,36)):0
    if(!group.visible) return
    clock.value=seconds
    spread.value=THREE.MathUtils.clamp(camera.aspect/1.35,.34,1)
    light.fill(0)
    for(const p of paths) {
      const t=(seconds-p.at)/p.life
      if(t<=0 || t>1.3 || p.power<.65) continue
      const x=(p.x+p.dx*Math.min(t,1))*spread.value
      const center=128+128*x/Math.hypot(1,x)
      const strength=44*p.power**3*smooth(t,0,.24)*(1-smooth(t,.8,1.21))
      for(let i=Math.max(0,Math.floor(center-16));i<Math.min(256,center+16);i++){
        const f=strength*Math.exp(-(((i-center)/6)**2))
        for(let c=0;c<3;c++) light[4*i+c]=Math.min(255,light[4*i+c]+f*p.color[c])
      }
    }
    reflection.needsUpdate=true
  }
  return group
}
