import * as THREE from 'three'

// Telephoto focus. Sample the resolved depth and integrate the circle of
// confusion on a fixed disk. Near samples are kept out of focused silhouettes.
export function lens(renderer, uniforms) {
  const out=new THREE.WebGLRenderTarget(1,1,{
    samples:Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)
  })
  const optical={
    colorBuffer:{value:out.texture},depthBuffer:{value:out.depthTexture},
    viewSize:uniforms.uView,focus:{value:0}, aperture:{value:0}, clipping:{value:new THREE.Vector2()}
  }
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:optical, depthWrite:false,depthTest:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D colorBuffer,depthBuffer;
      uniform vec2 viewSize,clipping;
      uniform float focus,aperture;
      float invDistance(vec2 uv){
        return mix(1./clipping.x,1./clipping.y,texture2D(depthBuffer,uv).r);
      }
      void main(){
        vec2 uv=gl_FragCoord.xy/viewSize;
        float z=invDistance(uv);
        float radius=min(3.1,abs(z-focus)*aperture);
        vec3 center=texture2D(colorBuffer,uv).rgb;
        if(radius<.19){gl_FragColor=vec4(center,1.);return;}
        vec2 axis=vec2(1.,0.);
        vec3 sum=center*center;
        float weight=1.;
        for(int i=0;i<12;i++){
          axis=mat2(-.737369,.67549,-.67549,-.737369)*axis;
          vec2 tap=uv+axis*(sqrt((float(i)+.5)/12.)*radius)/viewSize;
          float nearEdge=abs(z-invDistance(tap))*aperture;
          float w=1.-smoothstep(.28,1.28,nearEdge);
          vec3 c=texture2D(colorBuffer,tap).rgb;
          sum+=c*c*w;
          weight+=w;
        }
        gl_FragColor=vec4(mix(center,sqrt(sum/weight),smoothstep(.19,.72,radius)),1.);
      }`
  }))
  quad.frustumCulled=false
  function expose(scene,camera) {
    const pull=1.-THREE.MathUtils.smoothstep(camera.fov,2.7,14)
    if (pull<.001) {
      renderer.render(scene,camera)
      return
    }
    const {x,y}=uniforms.uView.value
    out.setSize(x,y)
    const subject=uniforms.uBoat.value.distanceTo(camera.position)
    const oceanFocus=Math.max(1./9300,-Math.sin(camera.rotation.x)/camera.position.y)
    optical.focus.value=THREE.MathUtils.lerp(oceanFocus,1/subject,uniforms.uDetail.value)
    optical.aperture.value=pull*450*Math.min(1.55,y/700)
    optical.clipping.value.set(camera.near,camera.far)
    renderer.setRenderTarget(out)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(quad,camera)
  }
  // Three.js caches different programs for the display and linear targets.
  // Queue the latter while the wide shot is playing, before the first zoom.
  function compile(scene,camera) {
    renderer.compile(quad,camera)
    renderer.setRenderTarget(out)
    try { renderer.compile(scene,camera) }
    finally { renderer.setRenderTarget(null) }
  }
  return {expose,compile}
}
