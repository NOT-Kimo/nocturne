import * as THREE from 'three'
import shared from './shared.glsl'
import clouds from './clouds.glsl'
import skyCode from './sky.glsl'

// Scattering varies much more slowly across a frame than the lights and waves.
// Render it at its own resolution and apply film grain after reconstruction.
export function makeAtmosphere(renderer, uniforms, software) {
  const layer=new THREE.Scene()
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const pass=new THREE.WebGLRenderTarget(1,1,{
    type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType, depthBuffer:false
  })
  uniforms.uSkyView={value:pass.texture}
  const sky = new THREE.Mesh(new THREE.SphereGeometry(12500,48,24),
    new THREE.ShaderMaterial({uniforms,side:THREE.BackSide,depthWrite:false,
      vertexShader:`varying vec3 vRay;
        void main(){
          vRay=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:shared+skyCode+'\n'+clouds
    }))
  layer.add(sky)

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2,2),
    new THREE.ShaderMaterial({
      uniforms:{uSky:{value:pass.texture},uView:uniforms.uView,uStrike:uniforms.uStrike,uBolt:uniforms.uBolt,uPixel:uniforms.uPixel,uFreeWeather:uniforms.uFreeWeather},
      vertexShader:`varying vec3 ray;
        void main(){
          vec3 local=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
          ray=local*mat3(viewMatrix);
          gl_Position=vec4(position.xy,1.,1.);
        }`,
      fragmentShader:shared+`
        varying vec3 ray;
        uniform sampler2D uSky;
        void main(){
          vec3 c=texture2D(uSky,gl_FragCoord.xy/uView).rgb*255.;
          if(uStrike.w>0. && ray.y>=0.){
            float filterLevel=max(0.,log2(1220.*uPixel/uStrike.y));
            vec3 arc=bolt(stormBearing(ray),filterLevel);
            c+=arc*vec3(435.,448.,490.)*uStrike.w;
          }
          gl_FragColor=vec4(develop(c,gl_FragCoord.xy),1.);
        }`,
      depthWrite:false
    }))
  screen.frustumCulled=false
  screen.renderOrder=1
  let lastSky = -Infinity
  function draw(camera, dirty) {
    // With the camera fixed on the moon the only change is a slow cloud drift.
    const calm = camera.fov <= 46 && Math.cos(camera.rotation.y)>.995 && camera.aspect < 1.9
    const time = uniforms.uTime.value
    if(!dirty && calm && time-lastSky<.24) return
    lastSky=time
    const {x,y}=uniforms.uView.value
    const ratio=THREE.MathUtils.clamp((software?368:548)/y,.30,.79)
    pass.setSize(Math.round(x*ratio),Math.round(y*ratio))
    sky.position.copy(camera.position)
    renderer.setRenderTarget(pass)
    renderer.render(layer,camera)
    renderer.setRenderTarget(null)
  }
  function compile(camera) {
    renderer.setRenderTarget(pass)
    try { return renderer.compileAsync(layer,camera) }
    finally { renderer.setRenderTarget(null) }
  }
  return {screen,draw,compile}
}
