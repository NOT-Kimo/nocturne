import * as THREE from 'three'

export function randomSource(seed) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}

function tile(bytes, n) {
  const t = new THREE.DataTexture(bytes, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.minFilter = THREE.LinearMipMapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

export function makeNoise() {
  const rand = randomSource(821)
  const data = new Uint8Array(256 * 256 * 4)
  for (let i=0; i<data.length; ++i) data[i] = rand()*256
  return tile(data, 256)
}

// A periodic, wind-driven wave packet. Store both derivatives and height
// so the vertex displacement and the reflected light use the same surface.
export function makeSea() {
  const n = 256, tau = 2*Math.PI, rand = randomSource(1407)
  const height = new Float32Array(n*n)
  const sx = new Float32Array(n), cx = new Float32Array(n)
  for (let i=0; i<164; ++i) {
    const angle = (rand() + rand() - 1) * 1.72
    const k = 4.7 + rand()**1.88 * 32
    const kx = Math.round(Math.sin(angle)*k), ky = Math.round(Math.cos(angle)*k)
    const amp = (6/k)**1.42, phase = rand()*tau
    for (let x=0; x<n; ++x) {
      sx[x] = amp * Math.sin(kx*x*tau/n + phase)
      cx[x] = amp * Math.cos(kx*x*tau/n + phase)
    }
    for (let y=0; y<n; ++y) {
      const a = Math.cos(ky*y*tau/n), b = Math.sin(ky*y*tau/n)
      for (let x=0; x<n; ++x) height[n*y+x] += a*sx[x]+b*cx[x]
    }
  }
  let sum = 0
  for (let h of height) sum += h*h
  const scale = n / Math.sqrt(sum)
  const packed = new Uint8ClampedArray(n*n*4)
  for (let y=0; y<n; ++y) for (let x=0; x<n; ++x) {
    const i = n*y+x
    const dx = height[n*y+(x+1)%n] - height[n*y+(x+n-1)%n]
    const dy = height[(i+n)%(n*n)] - height[(i+n*n-n)%(n*n)]
    packed[i*4] = 128+dx*scale*n*.25
    packed[i*4+1] = 128+dy*scale*n*.25
    packed[i*4+2] = 128+height[i]*scale*34
    packed[i*4+3] = 255
  }
  const texture = tile(new Uint8Array(packed.buffer), n)
  texture.anisotropy = 4
  return texture
}

export function oceanGrid() {
  // Logarithmic spacing reserves the highest tessellation for nearby crests.
  const sectors = 384, rings = 132
  const coords = [], faces = []
  for (let i=0; i<=rings; i++) {
    const radius = Math.expm1(i/rings * Math.log(2201)) * 3
    for (let j=0; j<sectors; ++j) {
      const phi = j / sectors * Math.PI * 2
      coords.push(Math.sin(phi)*radius, 0, Math.cos(phi)*radius)
      if (i===0) continue
      const a=i*sectors+j, b=i*sectors+(j+1)%sectors
      faces.push(a-sectors,a,b, a-sectors,b,b-sectors)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3))
  geometry.setIndex(faces)
  return geometry
}

// Match the vertex shader's two long waves when picking the surface. The
// source texels are already in memory, so a touch never stalls for a GPU read.
export function surfaceHit(origin, ray, texture, time) {
  const {width:n,data}=texture.image
  const sample=(x,y)=>{
    const u=(x-Math.floor(x))*n-.5, v=(y-Math.floor(y))*n-.5
    const i=Math.floor(u), j=Math.floor(v)
    const texel=(i,j)=>data[((j+n)%n*n+(i+n)%n)*4+2]/255-.5
    const mix=THREE.MathUtils.lerp
    return mix(mix(texel(i,j),texel(i+1,j),u-i),mix(texel(i,j+1),texel(i+1,j+1),u-i),v-j)
  }
  const point=new THREE.Vector3()
  let distance=-origin.y/ray.y
  if(distance<0 || !Number.isFinite(distance)) return origin.clone()
  for(let i=0;i<4;i++){
    const {x,z}=point.copy(origin).addScaledVector(ray,distance)
    const a=sample(x/290+time*.0009,z/290+time*.0039)
    const b=sample((x*.8-z*.6)/107-time*.0012,(x*.6+z*.8)/107+time*.006)
    const fade=1-THREE.MathUtils.smoothstep(Math.hypot(x-origin.x,z-origin.z),170,1050)
    const height=(2.18*a+.81*b)*fade
    distance=THREE.MathUtils.lerp(distance,(height-origin.y)/ray.y,.58)
  }
  return point.copy(origin).addScaledVector(ray,distance)
}
