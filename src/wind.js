import * as THREE from 'three'
import { randomSource } from './fields.js'

// Each band uses a separate set of wind directions, phases and wavelengths.
// Complex pairs hold the east and north components of the surface normal.
// A travelling cosine contributes two counter-rotating coefficients at ±k.
const size=256
function spectrum() {
  const rand=randomSource(4159)
  const data=new Float32Array(size*size*4)
  function band(channel,spread,tilt,rms) {
    let energy=0
    for(let z=0;z<96;z++) for(let x=-95;x<=95;x++) {
      const r=Math.hypot(x,z)
      if(r<2 || r>=96 || (z===0 && x<0)) continue
      const along=(z*Math.cos(tilt)+x*Math.sin(tilt))/r
      const directional=Math.pow(Math.abs(along),spread)
      const cutoff=Math.exp(-.5*((5/r)**4+(r/56)**4))
      const amplitude=Math.sqrt(-Math.log(1-rand())*(.044+directional))*cutoff/r
      const phase=rand()*2*Math.PI
      const bearing=Math.atan2(z,x)
      for(const sign of [1,-1]) {
        const i=4*(((sign*z+size)%size)*size+(sign*x+size)%size)+channel
        data[i]=amplitude
        data[i+1]=bearing+sign*phase
        energy+=amplitude*amplitude
      }
    }
    const scale=rms/Math.sqrt(energy)
    for(let i=channel;i<data.length;i+=4) data[i]*=scale
  }
  band(0,4.8,.19,.081)
  band(2,2.6,-.09,.057)
  const seed=new THREE.DataTexture(data,size,size,THREE.RGBAFormat,THREE.FloatType)
  seed.needsUpdate=true
  return seed
}

// Transform both bands together with a separable Stockham inverse FFT.
// The texture stays in world space. Only the last pass needs filtering.
export function windWaves(renderer,uniforms) {
  if(!renderer.extensions.has('EXT_color_buffer_float')) {
    uniforms.uChop={value:uniforms.uSea.value}
    uniforms.uSpectral={value:false}
    return {draw(){},compile(){}}
  }
  const scratch=()=>new THREE.WebGLRenderTarget(size,size,{
    type:THREE.HalfFloatType,depthBuffer:false,
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter
  })
  const a=scratch(), b=scratch()
  const result=new THREE.WebGLRenderTarget(size,size,{
    type:THREE.HalfFloatType,depthBuffer:false,
    wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,
    minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8
  })
  uniforms.uChop={value:result.texture}
  uniforms.uSpectral={value:true}
  const params={seed:{value:spectrum()},seconds:uniforms.uWindTime,
    source:{value:null},stride:{value:0},vertical:{value:false}}
  const makePass=fragmentShader=>{
    const pass=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
      uniforms:params,depthTest:false,depthWrite:false,
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader
    }))
    pass.frustumCulled=false
    return pass
  }
  const evolve=makePass(`
    uniform sampler2D seed;
    uniform float seconds;
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      vec4 s=texelFetch(seed,p,0);
      vec2 k=vec2(p);
      k-=step(vec2(${size/2}.),k)*${size}.;
      float direction=k.y==0.?sign(k.x):sign(k.y);
      vec2 omega=sqrt(9.81*6.2831853*length(k)/vec2(78.,12.7));
      vec2 angle=s.yw-direction*omega*seconds;
      gl_FragColor=s.xxzz*vec4(cos(angle.x),sin(angle.x),cos(angle.y),sin(angle.y));
    }`)
  const fft=makePass(`
    uniform sampler2D source;
    uniform int stride;
    uniform bool vertical;
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      int i=vertical?p.y:p.x;
      int j=(i/(2*stride))*stride+(i%stride);
      ivec2 q=vertical?ivec2(p.x,j):ivec2(j,p.y);
      vec4 lo=texelFetch(source,q,0);
      vec4 hi=texelFetch(source,q+(vertical?ivec2(0,${size/2}):ivec2(${size/2},0)),0);
      float phase=3.14159265*float(i%(2*stride))/float(stride);
      gl_FragColor=lo+cos(phase)*hi+sin(phase)*hi.yxwz*vec4(-1.,1.,-1.,1.);
    }`)
  let last
  function draw(camera) {
    if(last===uniforms.uWindTime.value) return
    last=uniforms.uWindTime.value
    const previous=renderer.getRenderTarget()
    let current=a
    renderer.setRenderTarget(current)
    renderer.render(evolve,camera)
    for(const vertical of [false,true]) {
      params.vertical.value=vertical
      for(let stride=1;stride<size;stride*=2) {
        params.stride.value=stride
        params.source.value=current.texture
        current=vertical && stride===size/2?result:current===a?b:a
        renderer.setRenderTarget(current)
        renderer.render(fft,camera)
      }
    }
    renderer.setRenderTarget(previous)
  }
  function compile(camera) {
    renderer.setRenderTarget(a)
    try { return Promise.all([renderer.compileAsync(evolve,camera),renderer.compileAsync(fft,camera)]) }
    finally { renderer.setRenderTarget(null) }
  }
  return {draw,compile}
}
