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
  // The alpha channel is the next z slice for volume sampling.
  for(let y=0;y<256;y++) for(let x=0;x<256;x++)
    data[4*(y*256+x)+3]=data[4*(((y+17)%256)*256+(x+37)%256)]
  return tile(data, 256)
}

// Fine capillary detail. Filter a random height field along and across
// the wind, then differentiate it. Wrap the convolution at both tile edges.
export function makeSea() {
  const n=512, rand=randomSource(1407)
  const noise=Float32Array.from({length:n*n},()=>rand()-.5)
  function filter(input,sigma) {
    const output=new Float32Array(n*n)
    const radius=Math.ceil(3*sigma)
    // Transpose as we go, so the second pass filters the other axis.
    for(let j=-radius;j<=radius;j++) {
      const weight=Math.exp(-.5*(j/sigma)**2)
      for(let y=0;y<n;y++) for(let x=0;x<n;x++)
        output[x*n+y]+=weight*input[y*n+((x+j+n)%n)]
    }
    return output
  }
  const h=filter(filter(noise,5.9),2.8)
  let mean=0, variance=0
  for(const y of h) mean+=y/h.length
  for(const y of h) variance+=(y-mean)**2/h.length
  const scale=1/Math.sqrt(variance)
  const packed=new Uint8ClampedArray(h.length*4)
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const i=y*n+x
    const dx=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n]
    const dz=h[(i+n)%h.length]-h[(i+h.length-n)%h.length]
    packed[i*4]=128+dx*scale*48
    packed[i*4+1]=128+dz*scale*42
    packed[i*4+2]=128+(h[i]-mean)*scale*33
    packed[i*4+3]=255
  }
  const texture=tile(new Uint8Array(packed.buffer),n)
  texture.anisotropy=8
  return texture
}

export function oceanGrid() {
  // Logarithmic spacing reserves the highest tessellation for nearby crests.
  const sectors = 512, rings = 224
  const coords = new Float32Array((rings+1)*sectors*3)
  const faces = new Uint32Array(rings*sectors*6)
  let offset=0
  for (let i=0; i<=rings; i++) {
    const radius = Math.expm1(i/rings * Math.log(2201)) * 3
    for (let j=0; j<sectors; ++j) {
      const phi = j / sectors * Math.PI * 2
      const a=i*sectors+j, b=i*sectors+(j+1)%sectors
      coords[3*a]=Math.sin(phi)*radius
      coords[3*a+2]=Math.cos(phi)*radius
      if (i===0) continue
      faces[offset++]=a-sectors
      faces[offset++]=a
      faces[offset++]=b
      faces[offset++]=a-sectors
      faces[offset++]=b
      faces[offset++]=b-sectors
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.BufferAttribute(coords,3))
  const index=new THREE.BufferAttribute(new Uint32Array(faces.length),1)
  geometry.setIndex(index.setUsage(THREE.DynamicDrawUsage))

  // Test blocks in the grid's local coordinates. The vertex shader moves the
  // grid with the camera horizontally, but the sea stays at world height zero.
  const block=16, columns=sectors/block
  const boxes=[], point=new THREE.Vector3()
  for(let i=0;i<rings;i+=block) for(let j=0;j<sectors;j+=block) {
    const box=new THREE.Box3()
    // Each radial line is straight. Include both endpoints and the seam.
    for(let x=j;x<=j+block;x++) {
      const start=3*(i*sectors+x%sectors)
      box.expandByPoint(point.fromArray(coords,start))
      box.expandByPoint(point.fromArray(coords,start+3*block*sectors))
    }
    boxes.push(box)
  }
  const frustum=new THREE.Frustum(), projection=new THREE.Matrix4()
  const bounds=new THREE.Box3(), margin=new THREE.Vector3()
  const visible=new Uint8Array(boxes.length)
  function update(camera,swells,ripples,flow) {
    projection.makeTranslation(camera.position.x,0,camera.position.z)
      .premultiply(camera.matrixWorldInverse).premultiply(camera.projectionMatrix)
    frustum.setFromProjectionMatrix(projection)
    // Bound water.vert.glsl before clipping. The taper only decreases swell
    // amplitude. A ripple can add both a dent and a crest, even at full power.
    let swell=.05 // allowance for float rounding at the outermost ring
    for(const wave of swells) swell+=Math.abs(wave.z)
    margin.setScalar(swell)
    for(let i=0;i<ripples.length;i++) {
      margin.y+=1.3*Math.abs(flow[i].z)*Math.min(.32,.13*ripples[i].w)
    }
    let changed=geometry.drawRange.count===Infinity
    for(let i=0;i<boxes.length;i++) {
      const next=Number(frustum.intersectsBox(bounds.copy(boxes[i]).expandByVector(margin)))
      if(visible[i]!==next) changed=true
      visible[i]=next
    }
    if(!changed) return

    // Retain the original triangle order and submit one draw. Only upload a
    // new index range when a block crosses the expanded frustum.
    let count=0
    for(let row=0;row<rings;row++) {
      const base=Math.floor(row/block)*columns
      for(let col=0;col<columns;) {
        if(!visible[base+col]) { col++; continue }
        const first=col
        while(col<columns && visible[base+col]) col++
        const start=(row*sectors+first*block)*6
        const length=(col-first)*block*6
        index.array.set(faces.subarray(start,start+length),count)
        count+=length
      }
    }
    geometry.setDrawRange(0,count)
    index.clearUpdateRanges()
    if(count) {
      index.addUpdateRange(0,count)
      index.needsUpdate=true
    }
  }
  return {geometry,update}
}

// Gerstner swells. Pack wave vector, amplitude and phase for the vertex
// shader. Deep water dispersion makes the long swells outrun the short chop.
export function makeSwells() {
  const rand=randomSource(2917)
  const waves=Array.from({length:20},(_,i)=>{
    const wavelength=73*Math.pow(.874,i)
    const k=2*Math.PI/wavelength
    const heading=(rand()-.5)*1.05+(i%3===2?-.72:.5)
    const amplitude=(.017+.017*rand())/k
    const wave=new THREE.Vector4(k*Math.sin(heading),k*Math.cos(heading),amplitude,0)
    return {wave,k,amplitude,phase:rand()*Math.PI*2,omega:Math.sqrt(9.81*k)}
  })
  function update(time,scale=1) {
    for(const w of waves) {
      w.wave.z=w.amplitude*scale
      w.wave.w=w.phase-w.omega*time
    }
  }
  // Invert the horizontal displacement before intersecting a touch ray
  // with the water. No readback from the GPU is required.
  function heightAt(x,z,range) {
    let u=x,v=z,y
    for(let j=0;j<3;j++) {
      let dx=0,dz=0
      y=0
      for(const {wave:w,k} of waves) {
        const angle=w.x*u+w.y*v+w.w
        const a=w.z*(1-THREE.MathUtils.smoothstep(range*k,16,44))
        const offset=.88*a*Math.cos(angle)/k
        dx+=w.x*offset
        dz+=w.y*offset
        y+=a*Math.sin(angle)
      }
      u=x-dx
      v=z-dz
    }
    return y
  }
  function hit(origin,ray) {
    const point=new THREE.Vector3()
    let distance=-origin.y/ray.y
    if(distance<0 || !Number.isFinite(distance)) return origin.clone()
    for(let i=0;i<5;i++) {
      const {x,z}=point.copy(origin).addScaledVector(ray,distance)
      const height=heightAt(x,z,Math.hypot(x-origin.x,z-origin.z))
      distance=THREE.MathUtils.lerp(distance,(height-origin.y)/ray.y,.69)
    }
    return point.copy(origin).addScaledVector(ray,distance)
  }
  update(0)
  return {values:waves.map(w=>w.wave),update,hit}
}
