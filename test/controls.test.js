import test from 'node:test'
import assert from 'node:assert/strict'
import { fadeAt } from '../src/immersive.js'
import { collection, validPreset } from '../src/presets.js'

test('sleep leaves the scene unchanged until the final minute and settles at black',()=>{
  assert.equal(fadeAt(300000),1)
  assert.equal(fadeAt(60000),1)
  assert.equal(fadeAt(30000),.5)
  assert.equal(fadeAt(-500),0)
  let previous=1
  for(let remaining=60000;remaining>=0;remaining-=250) {
    const level=fadeAt(remaining)
    assert.ok(level<=previous && level>=0)
    previous=level
  }
})

test('all four bundled presets can round-trip through local storage',()=>{
  assert.equal(collection.length,4)
  assert.ok(JSON.parse(JSON.stringify(collection)).every(validPreset))
  const silent=collection.find(p=>p.name==='Golden Silence')
  for(const channel of ['ocean','windVolume','music','rainVolume','thunderVolume']) {
    assert.equal(silent.values[channel],0)
  }
})

test('ignore broken presets before restoring any controls',()=>{
  const item=collection[0]
  for(const invalid of [null,{}, {...item,mode:'invalid'}, {...item,time:'invalid'},
    {...item,name:''}, {...item,values:{}}, {...item,values:{...item.values,windVolume:101}}]) {
    assert.equal(validPreset(invalid),false)
  }
})
