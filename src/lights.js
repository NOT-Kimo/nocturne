import * as THREE from 'three'
import { randomSource } from './fields.js'

function pointCloud(positions, sizes, colors, uniforms, shader, fragment) {
  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions,3))
  geom.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes,2))
  geom.setAttribute('aTint', new THREE.Float32BufferAttribute(colors,3))
  const vary = 'varying vec3 vTint; varying float vStrength;'
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vary+'attribute vec2 aSize; attribute vec3 aTint;'+shader,
    fragmentShader: vary+fragment, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending
  })
  const points = new THREE.Points(geom,material)
  points.frustumCulled = false
  return points
}

export function makeStars(uniforms, initialRay) {
  const rand = randomSource(8008), points = [], sizes = [], colors = []
  function star(dir, size, brightness) {
    const warm = rand()
    points.push(...dir.multiplyScalar(10300).toArray())
    sizes.push(size,brightness)
    colors.push(.7+.3*warm, .81+.12*warm, 1.-.24*warm)
  }
  // The brightest hand-placed stars mark the bearings of the opening view.
  const anchors = [
    [.1596,.183,.93,1.1],[.1898,.364,.82,.87],[.38,.52,.83,1.04],
    [.46,.18,.76,.95],[.6815,.0776,1.14,1.25],[.628,.161,.6,.49],
    [.044,.348,.67,.65],[.848,.427,.71,.6],[.541,.276,.72,.77],
    [.768,.608,.58,.56],[.359,.179,.74,.5],[.665,.157,.67,.68]
  ]
  for(const [x,y,s,v] of anchors) star(initialRay(x,y),s,v)
  for(let i=0;i<8200;i++){
    const angle = rand()*Math.PI*2, h=rand()
    const dir = new THREE.Vector3(Math.cos(angle)*Math.sqrt(1-h*h),h, Math.sin(angle)*Math.sqrt(1-h*h))
    const life = rand()**5
    star(dir,.43+rand()*.33+life*.29, .044+life*.8)
  }
  const stars = pointCloud(points, sizes, colors, uniforms, `
    uniform float uTime,uOpen,uEclipse,uPixel,uShower,uDay,uStorm;
    uniform vec3 uMoon;
    void main() {
      vec3 d=normalize(position);
      float seed = position.x;
      float twinkle=.84+.12*sin(uTime*1.8+seed)+.1*cos(uTime*2.3+.21*seed);
      float scale=clamp(.00076/uPixel,.87,1.86);
      float night = max(max(uEclipse,uShower*.86),.42*smoothstep(.5,1.6,length(d-uMoon)));
      vStrength = smoothstep(.09,.42,d.y)*mix(.18,1.,uOpen)*twinkle;
      vStrength *= mix(smoothstep(.14,.79,length(d-uMoon)),1.,night)*.53+.47;
      vStrength *= mix(pow(aSize.y,2.)*.44,aSize.y*1.25+.12,night);
      if(aSize.y>.865) vStrength*=1.84;
      vStrength *= (1.-uDay)*(1.-uStorm);
      vTint = aTint;
      gl_PointSize = max(6.,(aSize.x*13.+night*2.)*scale);
      gl_Position = projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
    }`, `
    void main() {
      vec2 p = (gl_PointCoord-.5)*12.;
      float r=length(p);
      float a=exp(-dot(p,p)*1.08)*1.45+.16*exp(-r*.78);
      a+=.092*exp(-min(abs(p.x),abs(p.y))*3.-.5*r)*vStrength;
      gl_FragColor=vec4(vTint,a*vStrength);
    }`)
  stars.renderOrder = 2
  return stars
}

export function boatLamps(uniforms) {
  const windows = pointCloud([
    1.0695,3.37,1.39, 1.9165,3.37,1.39, 2.7635,3.37,1.39, 3.6105,3.37,1.39,
    -2.72,1.8,1.72, -5.39,1.52,1.72, .36,7.4,.2, 5.68,1.86,1.7
  ],[1.16,.75, 1.38,.98, 1.38,1.12, 1.16,.79, .68,.94, .6,.87, .46,.86, .54,.76], [
    1,.76,.47, 1,.84,.61, 1,.87,.7, 1,.74,.47, 1,.86,.71, 1,.59,.31, 1,.27,.1, .67,.92,1
  ],uniforms,`
    uniform float uPixel,uTime,uSignal,uZoom,uDay,uFog;
    varying float vCabin;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      float size=clamp(.86/(-v.z*uPixel),.85,5.);
      gl_PointSize = max(11.,aSize.x*15.*size);
      gl_Position=projectionMatrix*v;
      // The panes themselves provide the sharp light. Only the wide
      // luminous haze survives once the camera resolves the cabin.
      vCabin=step(3.3,position.y)*step(position.y,3.4);
      vTint=aTint;
      vStrength=(1.-uZoom*.65)*(.86+uSignal)*aSize.y;
      if(vCabin>.5) {
        vStrength=aSize.y*.94;
        vCabin=smoothstep(1.65,4.5,size);
      }
      vStrength*=(1.-.94*uDay)*(1.-.9*uFog);
      if(position.y>7.) vStrength*=.17+.83*pow(.5+.5*sin(uTime*3.),5.);
    }`,`
    varying float vCabin;
    void main(){
      float r=length(gl_PointCoord-.5)*15.;
      float point=exp(-r*r*1.08)+.39*exp(-r*.69)+.105*exp(-r*r*.061);
      float halo=.121*exp(-r*r*.116);
      gl_FragColor=vec4(vTint,vStrength*mix(point,halo,vCabin));
    }`)
  // These are lens halos on the visible side, not hard-edged light discs.
  // Depth-testing a point sprite against the window clipped it at random.
  windows.material.depthTest=false
  windows.renderOrder = 4
  return windows
}

export function makeGhost(uniforms) {
  // One faint, blue-green internal lens reflection opposite the lunar disk.
  const ghost = pointCloud([0,0,0],[1,1],[.32,.74,1.],uniforms,`
    uniform vec3 uMoon;
    uniform vec2 uView;
    uniform float uEclipse,uOpen,uDay,uStorm,uMoonlight;
    void main(){
      vec4 v=projectionMatrix*viewMatrix*vec4(uMoon,0.);
      vec2 p=v.xy/max(.01,v.w);
      vTint=aTint;
      vStrength=(1.-smoothstep(.55,1.,length(p)))*.31*(1.-uEclipse)*uOpen*(1.-uDay)*(1.-uStorm)*uMoonlight;
      gl_Position=vec4(-p*vec2(.63,1.04)-vec2(.038,0.),.1,1.);
      gl_PointSize=uView.y*.058;
    }`,`
    void main(){
      vec2 p=(gl_PointCoord-.5)*vec2(10.,12.);
      p.y-=p.x*.4;
      float r=length(p);
      gl_FragColor=vec4(vTint,vStrength*(.55*(1.-smoothstep(.45,1.17,r))+.21*exp(-r*r*.31)));
    }`)
  ghost.material.depthTest=false
  ghost.renderOrder = 6
  return ghost
}
