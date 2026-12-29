import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, Vector4 } from 'three'
import { oceanGrid, makeSwells } from '../src/fields.js'
import { clipCache } from '../src/clips.js'

test('ocean keeps visible vertices at full density through zoom, rotation and waves',()=>{
  const {geometry,update}=oceanGrid()
  const position=geometry.getAttribute('position')
  assert.equal(position.count,225*512)
  const camera=new PerspectiveCamera(44,1,2.8,15000)
  const swells=makeSwells()
  swells.update(0,2.35)
  const events=Array.from({length:6},()=>new Vector4(0,0,0,5))
  const flow=events.map(()=>new Vector4(0,0,1.95,0))
  const height=swells.values.reduce((sum,w)=>sum+w.z,0)+6*1.95*.32*1.3
  const p=new Vector3()
  for(const [pitch,yaw,fov,aspect] of [
    [.307,0,44,16/9],[-1.43,1.4,84,9/16],[0,Math.PI,2.1,2.4],[-.03,-.32,16,1]
  ]) {
    camera.position.set(-4,8,11)
    camera.rotation.set(pitch,yaw,0,'YXZ')
    camera.aspect=aspect
    camera.fov=fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    update(camera,swells.values,events,flow)
    const used=new Uint8Array(position.count)
    const {count}=geometry.drawRange
    assert.ok(count>0 && count<geometry.index.count)
    for(let i=0;i<count;i++) used[geometry.index.array[i]]=1
    for(let i=0;i<position.count;i++) {
      if(used[i]) continue
      for(const y of [-height,0,height]) {
        p.set(position.getX(i)-4,y,position.getZ(i)+11).project(camera)
        if(Math.abs(p.x)<=1 && Math.abs(p.y)<=1 && Math.abs(p.z)<=1) {
          assert.fail(`Culled visible vertex ${i} at pitch ${pitch}`)
        }
      }
    }
    const version=geometry.index.version
    update(camera,swells.values,events,flow)
    assert.equal(geometry.index.version,version)
  }
})

test('a sky-only view drops the ocean and turning back restores the same triangles',()=>{
  const {geometry,update}=oceanGrid()
  const camera=new PerspectiveCamera(44,16/9,2.8,15000)
  camera.position.y=8
  const swells=makeSwells()
  function look(pitch) {
    camera.rotation.x=pitch
    camera.updateMatrixWorld()
    update(camera,swells.values,[],[])
    return geometry.index.array.slice(0,geometry.drawRange.count)
  }
  const first=look(.307)
  assert.ok(first.length>0 && first.length<geometry.index.count/2)
  assert.equal(look(1.4).length,0)
  assert.deepEqual(look(.307),first)
})

test('audio loads on demand, shares pending decodes and releases past scores',async()=>{
  const calls=[]
  const cache=clipCache(async name=>{calls.push(name);return {name}})
  const tide=cache.load('tide')
  assert.deepEqual(calls,['tide'])
  const first=cache.load('shower')
  assert.equal(first,cache.load('shower'))
  assert.equal(first.buffer,null)
  const next=cache.load('fireworks')
  cache.keepScores('shower','fireworks')
  assert.equal(first,cache.load('shower'))
  cache.keepScores('fireworks')
  await first.ready
  assert.notEqual(first,cache.load('shower'))
  assert.equal(next,cache.load('fireworks'))
  assert.equal(tide,cache.load('tide'))
  assert.deepEqual(calls,['tide','shower','fireworks','shower'])
  assert.equal(await next.ready,next.buffer)
})

test('a broken clip stays silent without repeated decode attempts',async()=>{
  let attempts=0
  const cache=clipCache(async()=>{attempts++;throw new Error('decode failed')})
  assert.equal(await cache.load('rain').ready,null)
  assert.equal(cache.load('rain').buffer,null)
  assert.equal(attempts,1)
})
