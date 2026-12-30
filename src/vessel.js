import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The boat's coordinate system is in metres, +x forward and +y up.
// Merge fittings by finish, keeping the silhouette intact at long focal lengths.
export function trawler(uniforms, renderer, makeLamps) {
  const boat=new THREE.Group()
  const materials=new Map()
  const coat=(color,roughness,metalness=.1)=>new THREE.MeshStandardMaterial({
    color,roughness,metalness,side:THREE.DoubleSide
  })
  const navy=coat(0x274051,.32,.3), stripe=coat(0x984531,.53)
  const rim=coat(0x8a938a,.34,.52), enamel=coat(0xb4aa94,.56)
  const iron=coat(0x34373b,.57,.54), rope=coat(0x686053,.76)
  // Emit light from inset panes. The glass has its own opening in the wall,
  // so turning the boat cannot swap the depth order of two coplanar faces.
  const glass=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{uFog:uniforms.uFog,uMist:uniforms.uMist},
    vertexShader:`
      varying vec3 local;
      void main() {
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float uFog;
      uniform vec3 uMist;
      varying vec3 local;
      void main() {
        float altitude=clamp((local.y-3.04)/.66,0.,1.);
        float hot=exp(-.82*pow(abs(local.x-2.53),2.0));
        float brightness=.78+.16*hot+.07*altitude;
        brightness*=1.-.13*smoothstep(.81,1.,altitude);
        brightness*=1.-.17*(1.-smoothstep(0.,.20,altitude));
        vec3 glazing=mix(vec3(1.,.61,.31),vec3(1.,.81,.51),hot);
        gl_FragColor=vec4(mix(glazing*brightness,uMist/255.,uFog),1.);
      }`
  })
  const rubber=coat(0x17171b,.84)
  function put(geom,mat) {
    if(!materials.has(mat)) materials.set(mat,[])
    const g=geom.index ? geom.toNonIndexed() : geom
    g.deleteAttribute('uv')
    materials.get(mat).push(g)
  }
  const part=(x,y,z,w,h,d,mat)=>put(new THREE.BoxGeometry(w,h,d).translate(x,y,z),mat)
  function rail(a,b,r,mat=iron) {
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b)
    const axis=end.clone().sub(start), middle=start.lerp(end,.5)
    const geom=new THREE.CylinderGeometry(r,r,axis.length(),7)
    geom.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize()))
    put(geom.translate(...middle.toArray()),mat)
  }
  // Stations define the sheer, flare and taper of a displacement hull.
  const stations=[[-6.7,1.21,1.34],[-5.9,1.24,1.76],[-4,1.17,1.96],[-1,1.19,2.04],
    [2,1.26,2.02],[4.2,1.42,1.8],[5.8,1.7,1.22],[7.35,2.06,.056]]
  for(const side of [-1,1]) {
    const at=([x,y,z],v)=>[x*(.87+.13*v),-1.13+(y+1.13)*v,z*side*(.71+.29*v)]
    for(let i=1;i<stations.length;i++) {
      const a=stations[i-1], b=stations[i]
      for(const [lo,hi,mat] of [[0,.43,stripe],[.43,.86,navy],[.86,.90,enamel],[.90,1,navy]]) {
        const g=new THREE.BufferGeometry()
        const verts=[at(a,lo),at(a,hi),at(b,lo),at(b,lo),at(a,hi),at(b,hi)]
        g.setAttribute('position',new THREE.Float32BufferAttribute(verts.flat(),3))
        g.computeVertexNormals()
        put(g,mat)
      }
      rail(at(a,1),at(b,1),.056,rim)
      const cap=([x,y,z])=>[x,y+.54,z*side]
      rail(cap(a),cap(b),.025,rim)
      rail(at(a,1),cap(a),.025,rim)
    }
  }
  part(-6.32,.64,0,.42,1.16,2.68,navy)
  part(-.85,1.13,0,11.45,.16,3.32,iron)
  // Pilot house, chart room, window mullions and rain gutters.
  // Build each row from alternating glazed bays and solid uprights.
  function bays(side, y, z, height, width, panes, pitch, center, bar, wall, panel) {
    const depth=.16
    const edge=(width-pitch*panes+bar)*.5
    for(let i=0;i<panes;i++){
      const x=center+(i-(panes-1)*.5)*pitch
      part(x,y,side*(z-.09),pitch-bar,height,.045,panel)
      if(i) part(x-pitch*.5,y,side*(z-depth*.5),bar,height,depth,wall)
    }
    for(const sign of [-1,1]) part(center+sign*(width-edge)*.5,y,side*(z-depth*.5),edge,height,depth,wall)
  }
  part(1.82,1.57,0,5.25,.76,2.93,enamel)
  part(1.82,2.45,0,5.25,.24,2.93,enamel)
  part(1.82,2.62,0,5.65,.12,3.29,navy)
  part(2.34,2.86,0,3.62,.36,2.66,enamel)
  part(2.34,3.76,0,3.62,.12,2.66,enamel)
  part(2.34,3.015,0,3.72,.055,2.78,iron)
  for(const side of [-1,1]) {
    bays(side,3.37,1.33,.66,3.62,4,.847,2.34,.13,iron,glass)
    bays(side,2.14,1.465,.38,5.25,3,1.31,1.82,.57,enamel,navy)
    part(-.30,1.90,1.56*side,.56,1.25,.082,navy)
    part(.06,2.14,1.552*side,.07,1.25,.09,rim)
    part(1.82,2.14,side*.23,.16,.38,2.1,iron)
    part(1.82+side*2.55,2.14,0,.15,.38,2.61,enamel)
    for(const x of [-5.6,-3.6,-1.2,2.8,4.4]) {
      put(new THREE.TorusGeometry(.221,.094,7,18).translate(x,.76,side*(Math.abs(x)>4?1.80:2.02)),rubber)
    }
  }
  part(.62,3.37,0,.14,.66,2.34,iron)
  for(const side of [-1,1]) part(4.06,3.37,.61*side,.044,.66,1.12,glass)
  part(4.08,3.37,0,.14,.66,.10,iron)
  part(2.3,3.91,0,4.2,.18,3.1,navy)
  part(2.3,4.03,0,4.22,.064,3.11,rim)
  part(1.1,4.44,-.82,.62,.83,.55,stripe)
  part(1.1,4.88,-.82,.68,.17,.58,iron)
  rail([.15,2.6,0],[.15,7.36,0],.087,rim)
  rail([-.82,6.18,0],[1.12,6.18,0],.049,rim)
  rail([3.16,3.95,.42],[2.92,5.79,.42],.031,iron)
  rail([2.36,5.16,.42],[3.44,5.16,.42],.075,enamel)
  rail([-2.5,1.2,0],[-3.61,4.32,0],.111,rim)
  rail([-3.6,4.3,0],[-5.84,3.12,0],.067,rim)
  for (const end of [[-3.61,4.32,0],[6.51,2.24,0],[-2,1.22,1.71]]) {
    rail([.15,7.25,0],end,.023,rope)
  }
  rail([-5.8,3.12,0],[-5.8,1.64,0],.025,rope)
  for(let i=0;i<3;i++) part(-3.35-i*.83,1.51,1.1,.77,.57,.72,navy)
  for(const [mat,parts] of materials) {
    // All of our composite passes use display-referred values, including
    // the reflected camera. Convert the PBR output just once in either path.
    if(mat.isMeshStandardMaterial) mat.onBeforeCompile=shader=>{
      shader.uniforms.uFog=uniforms.uFog
      shader.uniforms.uMist=uniforms.uMist
      shader.fragmentShader='uniform float uFog; uniform vec3 uMist;\n'+
        shader.fragmentShader.replace('#include <colorspace_fragment>',
          'gl_FragColor=sRGBTransferOETF(gl_FragColor); gl_FragColor.rgb=mix(gl_FragColor.rgb,uMist/255.,uFog);')
    }
    const mesh=new THREE.Mesh(mergeGeometries(parts),mat)
    mesh.castShadow=mesh.receiveShadow=true
    boat.add(mesh)
  }

  const key=new THREE.DirectionalLight(0xffddc2,1.42)
  key.position.set(-9,13,-16)
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:3,far:43})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.0002
  key.shadow.normalBias=.014
  key.shadow.radius=2
  key.shadow.autoUpdate=false
  key.castShadow=true
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=THREE.PCFShadowMap
  const deck=new THREE.PointLight(0xffb266,3,6)
  deck.position.set(-1.24,2.81,1.63)
  const lantern=new THREE.PointLight(0xffc67d,1,4)
  lantern.position.set(2.5,3.19,1.96)
  lantern.intensity=.64
  const fill=new THREE.HemisphereLight(0x9eb6dd,0x635853,.57)
  const lamp=makeLamps(uniforms)
  boat.add(key,key.target,fill,lantern,deck,lamp)

  // A reflected camera covers just the boat, independent of the viewing angle.
  const mirror=new THREE.PerspectiveCamera(1.44,2,750,1050)
  const map=new THREE.WebGLRenderTarget(512,256,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter})
  uniforms.uMirror={value:map.texture}
  uniforms.uMirrorVP={value:new THREE.Matrix4()}
  uniforms.uDetail={value:0}
  const ndc=new THREE.Vector3()
  function prepare(camera,nearbyPier) {
    lamp.material.depthTest=nearbyPier
    const t=uniforms.uTime.value, signal=uniforms.uSignal.value
    deck.intensity=2.3+.16*Math.cos(t*.76)+signal*8.
    key.intensity=1.42*(1-.95*uniforms.uEclipse.value)*THREE.MathUtils.lerp(uniforms.uMoonlight.value,1.6,uniforms.uDay.value)
    boat.updateMatrixWorld()
    ndc.copy(boat.position).project(camera)
    const inView=ndc.z<1 && Math.abs(ndc.x)<2.3 && Math.abs(ndc.y)<2
    const detail=inView ? 1-THREE.MathUtils.smoothstep(camera.fov,7,22) : 0
    uniforms.uDetail.value=detail
    if(!inView) return
    // Light and occluders are rigidly mounted to the same frame. Reuse
    // their shadow map but follow the boat with the projection every frame.
    key.shadow.camera.up.set(0,1,0).applyQuaternion(boat.quaternion)
    key.shadow.needsUpdate=!key.shadow.map
    if(key.shadow.map) key.shadow.updateMatrices(key)
    if(!detail) return
    mirror.position.copy(camera.position)
    mirror.position.y*=-1
    mirror.lookAt(boat.position)
    mirror.updateMatrixWorld()
    uniforms.uMirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    renderer.setRenderTarget(map)
    renderer.setClearAlpha(0)
    renderer.render(boat,mirror)
    renderer.setRenderTarget(null)
    renderer.setClearAlpha(1)
  }
  return {boat,prepare}
}
