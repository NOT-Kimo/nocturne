import test from 'node:test'
import assert from 'node:assert/strict'
import { environment, frontAt, frontPeriod, proximity } from '../src/environment.js'

function scene() {
  const uniforms={uTime:{value:20}}
  const update=environment(uniforms)
  const weather={
    time:'midnight',mode:'clear',cycle:false,
    levels:{fog:0,wind:.5,waves:.5,drift:.5,moonlight:1},
    report(){}, selectTime(time){this.time=time}
  }
  return {weather,uniforms,step:(dt,engaged=false)=>update(weather,engaged,dt,false)}
}

test('time changes blend from the current sky even when interrupted',()=>{
  const {weather,step}=scene()
  weather.time='sunrise'
  const middle=step(2.5)
  assert.equal(middle.day,.5)
  weather.time='twilight'
  assert.deepEqual(step(0),middle)
  assert.equal(step(5).day,.58)
  weather.time='midnight'
  assert.equal(step(5).day,0)
})

test('cycling starts when enabled and pauses during a show',()=>{
  const {weather,step}=scene()
  step(51)
  weather.cycle=true
  step(29)
  step(37,true)
  assert.equal(weather.time,'midnight')
  for(const expected of ['dawn','sunrise','sunset','twilight','midnight']) {
    step(expected==='dawn'?1:30)
    assert.equal(weather.time,expected)
  }
})

test('cloud movement and wind have independent clocks and a show temporarily restores defaults',()=>{
  const {weather,uniforms,step}=scene()
  weather.levels.drift=0
  weather.levels.moonlight=.35
  weather.mode='live'
  const before=step(9)
  assert.equal(uniforms.uCloudTime.value,0)
  assert.ok(uniforms.uWindTime.value>=9)
  assert.equal(step(10,true),null)
  assert.equal(uniforms.uMoonlight.value,1)
  assert.deepEqual(step(0),before)
  assert.equal(uniforms.uMoonlight.value,.35)
  weather.mode='clear'
  assert.equal(step(1).front,null)
  weather.mode='live'
  assert.equal(step(1).liveTime,1)
})

test('distant lightning precedes the downpour, then the sea calms and the sky clears',()=>{
  assert.ok(frontAt(9).cover>0)
  assert.equal(frontAt(9).rain,0)
  assert.ok(proximity(9)<proximity(46))
  assert.ok(frontAt(46).rain>.7)
  assert.equal(frontAt(46).cover,1)
  assert.equal(frontAt(85).rain,0)
  assert.ok(frontAt(85).cover>0)
  assert.equal(frontAt(99).cover,0)
  assert.deepEqual(frontAt(frontPeriod),frontAt(0))
})
