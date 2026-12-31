import test from 'node:test'
import assert from 'node:assert/strict'
import { fragment, giftPage, invitation, outfit } from '../src/pier.js'
import { starters } from '../src/looks.js'
import { makeKeeper } from '../src/keeper.js'
import { keeperMotion } from '../src/keeper-motion.js'
import { arrivalShot, pierShot } from '../src/pier-camera.js'
import { arrivalAt, arrivalDuration } from '../src/arrival.js'
import { sharedMoment } from '../src/together.js'
import { makeMeteors } from '../src/meteors.js'
import { Group, PerspectiveCamera, Vector3 } from 'three'

test('a note and all appearance choices survive a link or portable gift',()=>{
  const note='For you 🌙\n<hello> & "goodnight" # + % </script>'
  const hash=fragment('214321',note)
  assert.deepEqual(invitation(hash),{code:'214321',note})
  assert.deepEqual(outfit('214321'),{
    cut:'Waves',skin:'#e9a574',hair:'#bdb8d6',coat:'#8b74ba',scarf:'#94dcd4',glasses:true
  })
  const html=giftPage('<head></head><!-- bundle -->','const text="$&"','214321',note)
  assert.ok(html.includes('data-gift="'+hash.replaceAll('&','&amp;')+'"'))
  assert.equal(html.match(/<\/script>/g).length,1)
  assert.ok(html.endsWith('<script>const text="$&"</script>'))
})

test('ignore invalid invitations and bound incoming note length',()=>{
  for(const hash of ['','#other','#keeper=000002','#keeper=00000','#keeper=555551','#keeper=abcdef'])
    assert.equal(invitation(hash),null)
  assert.equal(invitation('#keeper=000000&note='+'a'.repeat(500)).note.length,180)
  assert.equal(fragment('000000','  '),'#keeper=000000')
})

test('Together preserves independent designs, names and traits in links and offline gifts',()=>{
  const details={
    name:'Me & <you>',height:'tall',mood:'quiet',
    companion:{code:'212131',name:'لونا 🌙',height:'short',mood:'playful'}
  }
  const hash=fragment('000000','At the pier',details)
  const gift={code:'000000',note:'At the pier',...details}
  assert.deepEqual(invitation(hash),gift)
  const html=giftPage('<head></head><!-- bundle -->','',gift.code,gift.note,details)
  const encoded=html.match(/data-gift="([^"]+)"/)[1].replaceAll('&amp;','&')
  assert.deepEqual(invitation(encoded),gift)
  assert.deepEqual(invitation('#keeper=000000&with=invalid&other-name=Person&height=huge&mood=unknown'),
    {code:'000000',note:''})
})

test('paired rigs have separate materials and survive switching back to solo',()=>{
  const model=makeKeeper({uWind:{value:1},uWindTime:{value:0}})
  const a=outfit('000000'), b=outfit('112130')
  model.dress(a,b)
  model.update(1,false)
  const left=model.pier.getObjectByName('keeper'), right=model.pier.getObjectByName('companion')
  const palette=body=>{
    const colors=new Set()
    body.traverseVisible(o=>{
      const tint=o.material?.uniforms.tint?.value
      if(tint) colors.add('#'+tint.getHexString('srgb-linear'))
    })
    return colors
  }
  assert.ok(palette(left).has(a.coat) && !palette(left).has(b.coat))
  assert.ok(palette(right).has(b.coat) && !palette(right).has(a.coat))
  assert.ok(left.position.x<0 && right.position.x>0)
  model.dress(a)
  assert.equal(left.position.x,0)
  assert.equal(right.visible,false)
  model.dress(b,a)
  assert.equal(model.pier.getObjectByName('companion'),right)
  assert.ok(right.visible && palette(right).has(a.coat))
})

test('either seat can switch between both animated scarves and no scarf',()=>{
  const {model,uniforms}=pairFixture()
  const visible=person=>{
    const names=[]
    model.pier.getObjectByName(person).traverseVisible(node=>{
      if(node.name.endsWith(' scarf')) names.push(node.name)
    })
    return names
  }
  for(const wrap of ['Draped','Flowing','None','Draped']) {
    model.dress({...starters.Sam,wrap},{...starters.Lou,wrap})
    model.update(0,false)
    for(const person of ['keeper','companion']) {
      assert.deepEqual(visible(person),wrap==='None'?[]:[wrap+' scarf'])
      if(wrap==='None') continue
      const end=model.pier.getObjectByName(person).getObjectByName(wrap+' scarf')
      const link=end.children[0].children[0].children.find(node=>node.isGroup)
      const before=link.quaternion.clone()
      uniforms.uWindTime.value+=.5
      model.update(1,false)
      assert.ok(!link.quaternion.equals(before))
    }
  }
})

test('all three shots keep both seats in frame on a phone and desktop',()=>{
  for(const [w,h] of [[390,844],[1280,760],[844,390]]) {
    for(const shot of ['portrait','angle','sea']) {
      const pose=pierShot(shot,true,false,false,w,h)
      const camera=new PerspectiveCamera(pose.fov,w/h,2.8,15000)
      camera.position.set(pose.distance*Math.sin(pose.yaw),pose.elevation,pose.distance*Math.cos(pose.yaw))
      camera.rotation.set(pose.pitch,pose.yaw-pose.shift,0,'YXZ')
      camera.updateMatrixWorld()
      for(const seat of [-1,1]) for(const height of [0,6]) {
        const screen=new Vector3(seat*2.34,height,0).project(camera)
        assert.ok(Math.abs(screen.x)<1 && Math.abs(screen.y)<1)
      }
    }
  }
})

test('the Keeper reuses the rig across changes and respects reduced motion',()=>{
  const model=makeKeeper({uWind:{value:1},uWindTime:{value:12}})
  const pose=(at,reduced)=>{
    model.update(at,reduced)
    model.pier.updateMatrixWorld()
    const values=[]
    model.pier.traverse(o=>values.push(...o.matrixWorld.elements))
    assert.ok(values.every(Number.isFinite))
    return values
  }
  model.dress(outfit('100010'))
  model.wave(1)
  model.look(2)
  assert.notDeepEqual(pose(1,false),pose(2,false))
  model.dress(outfit('244441'))
  assert.deepEqual(pose(1,true),pose(2,true))
})

function animation(index=0) {
  const pair=make=>[make(),make()]
  const rig={
    pier:new Group(),torso:new Group(),head:new Group(),smile:new Group(),
    fringe:new Group(),locks:pair(()=>new Group()),
    eyes:pair(()=>({eye:new Group(),lid:new Group(),brow:new Group()})),
    limbs:pair(()=>({shoulder:new Group(),elbow:new Group(),wrist:new Group(),knee:new Group(),boot:new Group(),
      palm:new Group(),finger:new Group()})),
    tails:pair(()=>[new Group(),new Group()])
  }
  const wind={uWind:{value:1},uWindTime:{value:0}}
  return {...keeperMotion(rig,wind,index),...rig,wind}
}

test('the greeting bends one arm, blinks happily and settles back into the idle pose',()=>{
  const a=animation(), idle=animation()
  a.wave(0)
  a.update(1,false)
  idle.update(1,false)
  assert.ok(a.limbs[0].elbow.rotation.z<-.8)
  assert.equal(a.limbs[1].elbow.rotation.z,idle.limbs[1].elbow.rotation.z)
  assert.ok(a.eyes.every(({eye,lid})=>!eye.visible && lid.visible))
  assert.ok(a.smile.scale.x>1)
  const angle=a.limbs[0].wrist.rotation.z
  a.wave(1)
  a.update(1,false)
  assert.equal(a.limbs[0].wrist.rotation.z,angle)
  a.update(1.25,false)
  assert.notEqual(a.limbs[0].wrist.rotation.z,angle)
  a.update(4,false)
  idle.update(4,false)
  assert.ok(a.limbs[0].wrist.quaternion.equals(idle.limbs[0].wrist.quaternion))
  assert.ok(a.eyes.every(({eye,lid})=>eye.visible && !lid.visible))
})

test('a second meteor turns the gaze smoothly, and wind leaves reduced motion still',()=>{
  const a=animation()
  a.look(0,new Vector3(1,0,0))
  a.update(1,false)
  const turn=a.head.rotation.y
  assert.ok(turn>0 && a.head.rotation.x<-.3)
  a.look(1,new Vector3(-1,0,0))
  a.update(1,false)
  assert.equal(a.head.rotation.y,turn)
  a.update(1.7,false)
  assert.ok(a.head.rotation.y<-.6)
  const tip=a.tails[0][1]
  const before=tip.quaternion.clone()
  a.wind.uWindTime.value=2
  a.update(1.7,false)
  assert.ok(!tip.quaternion.equals(before))
  a.update(1.7,true)
  const still=tip.quaternion.clone()
  a.wind.uWindTime.value=6
  a.wind.uWind.value=2
  a.update(3,true)
  assert.ok(tip.quaternion.equals(still))
})

test('the shared moment runs on scene time, yields to a tap and alternates seats on replay',()=>{
  const stars=[]
  let cancelled=0
  const moment=sharedMoment((time,leader)=>{
    stars.push([time,leader])
    return ()=>cancelled++
  })
  assert.equal(moment.update(10,true),undefined)
  assert.equal(moment.update(12,true),undefined)
  assert.deepEqual(moment.update(13,true),{age:0,leader:0,weight:1})
  const frozen=moment.update(14,true)
  assert.deepEqual(moment.update(14,true),frozen)
  assert.deepEqual(stars,[[13,0]])
  moment.interrupt(14)
  assert.deepEqual(moment.update(14,true),frozen)
  assert.ok(moment.update(14.3,true).weight<1)
  assert.equal(moment.update(15,true),undefined)
  assert.equal(cancelled,1)
  moment.replay(16)
  assert.equal(moment.update(16.4,true),undefined)
  assert.equal(moment.update(16.6,true).leader,1)
  assert.equal(moment.update(25,true),undefined)
  assert.equal(moment.update(46,true),undefined)
  assert.equal(moment.update(65,true).leader,0)
  assert.deepEqual(stars,[[13,0],[16.6,1],[65,0]])
})

test('the editor, note and reduced motion clear the star and never catch up on missed cues',()=>{
  let active=0
  const moment=sharedMoment(()=>{ active++; return ()=>active-- })
  moment.update(0,true)
  moment.update(3,true)
  assert.equal(active,1)
  assert.equal(moment.update(4,false),undefined)
  assert.equal(active,0)
  moment.update(100,false)
  assert.equal(moment.update(120,true),undefined)
  assert.equal(active,0)
  assert.equal(moment.update(123,true).age,0)
  moment.reset()
  assert.equal(active,0)
})

test('either Keeper points before the other looks up, then they exchange smiles and settle',()=>{
  for(const leader of [0,1]) {
    const a=animation(leader), b=animation(1-leader)
    a.configure('curious',true)
    b.configure('curious',true)
    function pose(age,reduced=false) {
      for(const person of [a,b]) person.update(10+age,reduced,{age,leader,weight:1})
    }
    pose(.6)
    assert.ok(a.head.rotation.x<-.35 && b.head.rotation.x>-.15)
    assert.ok(a.head.rotation.y<0 && b.head.rotation.y>0)
    pose(1.07)
    assert.ok(a.limbs[0].finger.visible && !a.limbs[1].finger.visible)
    assert.ok(a.limbs[0].shoulder.rotation.z< -1.6)
    assert.ok(b.limbs.every(l=>!l.finger.visible))
    pose(1.9)
    assert.ok(a.head.rotation.y>.6 && b.head.rotation.x<-.35)
    pose(3.4)
    assert.ok(a.head.rotation.y>.6 && b.head.rotation.y>.6)
    assert.ok(a.smile.scale.x>1.4 && b.smile.scale.x===1)
    pose(4.1)
    assert.ok(b.smile.scale.x>1.4 && b.eyes.every(e=>e.lid.visible))
    pose(7)
    assert.ok([a,b].every(p=>!p.limbs[0].finger.visible && p.smile.scale.x===1))
    pose(1,true)
    const still=a.head.quaternion.clone()
    pose(4.1,true)
    assert.ok(a.head.quaternion.equals(still) && !a.limbs[0].finger.visible && b.smile.scale.x===1)
  }
})

test('mood changes reaction time and the mutual glance follows the other seat’s height',()=>{
  const quick=animation(), quiet=animation()
  quick.configure('playful',true,-.17)
  quiet.configure('quiet',true,.17)
  for(const p of [quick,quiet]) p.update(.7,false,{age:.7,leader:0,weight:1})
  assert.ok(quick.limbs[0].shoulder.rotation.z<quiet.limbs[0].shoulder.rotation.z)
  for(const p of [quick,quiet]) p.update(3.7,false,{age:3.7,leader:1,weight:1})
  assert.ok(quick.head.rotation.x<quiet.head.rotation.x)
  assert.ok(quick.smile.scale.x>quiet.smile.scale.x)
})

test('ending the shared moment cannot cancel a user meteor reusing the same slot',()=>{
  const stars=makeMeteors({uPixel:{value:.001}})
  const camera=new PerspectiveCamera(46,390/844,2.8,15000)
  const stop=stars.pierStar(camera,0,-1)
  stars.update(1)
  const {origin,destination,age}=stars.children[0].children[0].material.uniforms
  for(const p of [origin,destination]) {
    const screen=p.value.clone().project(camera)
    assert.ok(screen.x<0 && screen.x>-1 && screen.y>.4 && screen.y<1)
  }
  assert.equal(age.value,1)
  stars.update(4)
  let hit=0
  stars.summon(camera,new Vector3(0,.2,-1).normalize(),4,()=>hit++,null,1)
  stop()
  stars.update(6)
  assert.equal(hit,1)
})

test('gestures are opt-in and only travel with a valid pair',()=>{
  const companion={code:'212131'}, code='000000'
  const plain='#keeper=000000&with=212131'
  assert.equal(fragment(code,'',{companion,pose:'side',rain:false,lantern:false}),plain)
  assert.deepEqual(invitation(plain+'&pose=unknown&rain=no&lantern=false'),{code,companion,note:''})
  assert.deepEqual(invitation('#keeper=000000&pose=hands&rain=1&lantern=1'),{code,note:''})
  assert.equal(fragment(code,'',{pose:'shoulder',rain:true,lantern:true}),'#keeper=000000')
  for(const pose of ['hands','shoulder']) for(const rain of [false,true]) for(const lantern of [false,true]) {
    const details={companion,pose,rain,lantern}
    const hash=fragment(code,'Stay',details)
    const expected={code,companion,note:'Stay',pose}
    if(rain) expected.rain=true
    if(lantern) expected.lantern=true
    assert.deepEqual(invitation(hash),expected)
    const page=giftPage('<head></head><!-- bundle -->','',code,'Stay',details)
    assert.equal(page.match(/data-gift="([^"]+)"/)[1].replaceAll('&amp;','&'),hash)
  }
})

function pairFixture() {
  const uniforms={uWind:{value:1.8},uWindTime:{value:5},uRain:{value:0},uShelter:{value:false}}
  const model=makeKeeper(uniforms)
  const {pier}=model
  const point=(person,name)=>pier.worldToLocal(pier.getObjectByName(person).getObjectByName(name)
    .getWorldPosition(new Vector3()))
  const palms=()=>['keeper','companion'].map(person=>point(person,'inner palm'))
  return {model,uniforms,point,palms}
}

test('palms stay together across height differences, both leaders, waves and pauses',()=>{
  const {model,palms}=pairFixture()
  for(const height of ['short','medium','tall']) for(const other of ['short','medium','tall']) {
    const a={...outfit('144331'),height,mood:'quiet'}
    const b={...outfit('212131'),height:other,mood:'playful'}
    model.dress(a,b,'hands')
    for(const leader of [0,1]) for(const age of [0,.5,1.25,2.6,4.2,6.1,7.5]) {
      model.update(age,false,{leader,age,weight:1})
      const [left,right]=palms()
      assert.ok(left.x<0 && right.x>0)
      assert.ok(left.distanceTo(right)>.11 && left.distanceTo(right)<.14)
      model.update(age,false,{leader,age,weight:1})
      assert.deepEqual(palms(),[left,right])
    }
    model.wave(9)
    model.update(10,false)
    const [left,right]=palms()
    assert.ok(left.distanceTo(right)<.14)
    model.dress(a,b)
    model.update(11,true)
    assert.ok(palms()[0].distanceTo(palms()[1])>.4)
  }
})

test('the resting cheek follows the higher shoulder and lifts clear for the shared glance',()=>{
  const {model,point}=pairFixture()
  for(const height of ['short','medium','tall']) for(const other of ['short','medium','tall']) {
    model.dress({...outfit('144331'),height},{...outfit('212131'),height:other},'shoulder')
    model.update(0,false)
    const [lean,host]=['keeper','companion'].sort((a,b)=>
      model.pier.getObjectByName(a).scale.y-model.pier.getObjectByName(b).scale.y)
    const distance=()=>point(lean,'face').distanceTo(point(host,'inner shoulder'))
    assert.ok(distance()>.46 && distance()<.53)
    const before=point(lean,'face')
    model.update(4,false,{leader:1,age:4,weight:1})
    assert.ok(distance()>.7)
    assert.ok(point(lean,'face').distanceTo(point(host,'face'))>1)
    model.update(0,false)
    assert.deepEqual(point(lean,'face'),before)
  }
})

test('rain shelters the pair, the wish lifts from both hands, and Solo clears the props',()=>{
  const {model,palms,uniforms}=pairFixture()
  const a=outfit('244441'), b=outfit('112131')
  model.dress(a,b,'shoulder')
  const cover=()=>model.pier.getObjectByName('umbrella')
  const light=()=>model.pier.worldToLocal(model.lantern.clone())
  model.update(0,false)
  assert.equal(cover(),undefined)
  uniforms.uRain.value=.8
  model.update(1,false,null,1)
  assert.ok(cover().visible && uniforms.uShelter.value)
  const stand=cover()
  const start=light()
  for(const palm of palms()) {
    assert.ok(Math.abs(palm.y+.202-start.y)<1e-6)
    assert.ok(Math.abs(palm.z-start.z)<1e-6)
    assert.ok(Math.abs(Math.abs(palm.x)-.112)<1e-6)
  }
  model.update(5,false,null,5)
  assert.ok(light().y>start.y+1 && light().z>1.65)
  model.update(1,true,null,1)
  const still=palms()
  model.update(10,true,null,10)
  assert.deepEqual(light(),start)
  assert.deepEqual(palms(),still)
  uniforms.uRain.value=0
  model.update(12,false)
  assert.ok(!stand.visible && !uniforms.uShelter.value)
  uniforms.uRain.value=.5
  model.update(14,false)
  assert.equal(cover(),stand)
  assert.ok(stand.visible)
  model.dress(a)
  model.update(15,false)
  assert.ok(!stand.visible && !uniforms.uShelter.value)
})

test('each walking boot plants on the deck and swings through at either height',()=>{
  const {model,point,palms}=pairFixture()
  for(const height of ['short','tall']) {
    model.dress(outfit('144441'),{...outfit('212131'),height},'hands')
    const walk=steps=>{
      const time=.7+steps*.43
      model.update(time,false,null,null,false,arrivalAt(time))
      assert.ok(palms()[0].distanceTo(palms()[1])>.5)
      return ['outer boot','inner boot'].map(name=>point('companion',name))
    }
    for(let i=2;i<=9;i++) {
      const from=walk(i+.1), mid=walk(i+.5), to=walk(i+.9)
      const fixed=i%2, free=1-fixed
      assert.ok(from[fixed].distanceTo(to[fixed])<1e-6)
      assert.ok(mid[fixed].distanceTo(to[fixed])<1e-6)
      assert.ok(mid[free].y>mid[fixed].y+.12)
      assert.ok(to[free].z-from[free].z>(i===9?.38:.7))
    }
  }
})

test('arrival waits for the seat, exchanges smiles in order and blends into the selected gesture',()=>{
  const {model,point,palms}=pairFixture()
  for(const height of ['short','tall']) for(const pose of ['side','shoulder','hands']) {
    const other=height==='short'?'tall':'short'
    model.dress({...outfit('144441'),height},{...outfit('212131'),height:other},pose)
    const body=model.pier.getObjectByName('companion')
    const sample=time=>{
      model.update(time,false,null,null,true,arrivalAt(time))
      return [...palms(),point('companion','face'),point('keeper','face')]
    }
    sample(0)
    assert.ok(body.position.z<-4)
    const step=sample(3.24)
    assert.ok(body.position.z< -1 && body.position.y>.5)
    assert.deepEqual(sample(3.24),step)
    sample(5.6)
    assert.ok(body.position.y>.15 && body.position.y<.6)
    const [a,b,left,right]=sample(6.4)
    assert.equal(body.position.y,0)
    assert.ok(a.distanceTo(b)>.2 && left.distanceTo(right)>1)
    const [hand,otherHand]=sample(7.65)
    assert.equal(hand.distanceTo(otherHand)<.14,pose==='hands')
    const end=sample(arrivalDuration)
    model.update(arrivalDuration,false,null,null,true)
    assert.deepEqual([...palms(),point('companion','face'),point('keeper','face')],end)
    assert.deepEqual(sample(3.24),step)
    model.update(3.24,true,null,null,true,arrivalAt(3.24))
    assert.equal(body.position.z,0)
    const still=palms()
    model.update(21,true,null,null,true)
    assert.deepEqual(palms(),still)
  }
  const sender=animation(), guest=animation(1)
  for(const person of [sender,guest]) person.configure('curious',true)
  const pose=t=>{ for(const person of [sender,guest]) person.update(t,false,null,arrivalAt(t)) }
  pose(3.8)
  assert.ok(sender.head.rotation.y>1 && guest.head.rotation.y<.1)
  pose(6.35)
  assert.ok(sender.smile.scale.x>1.4 && guest.smile.scale.x===1)
  pose(7.22)
  assert.ok(guest.smile.scale.x>1.4 && guest.eyes.every(e=>e.lid.visible))
})

test('arrival reveals the visitor, keeps both faces in frame and ends at Sea',()=>{
  const {model,point}=pairFixture()
  model.dress({...outfit('112131'),height:'short'},{...outfit('244441'),height:'tall'})
  for(const [w,h] of [[390,844],[844,390],[1280,720],[320,640]]) for(const wet of [false,true]) {
    const camera=new PerspectiveCamera(46,w/h,2.8,15000)
    let previous
    for(let i=0;i<=118;i++) {
      const arrival=arrivalAt(i/10)
      const shot=arrivalShot(arrival,w,h,wet)
      if(previous) assert.ok(Math.abs(previous.yaw-shot.yaw)<.14)
      previous=shot
      camera.fov=shot.fov
      camera.position.set(shot.distance*Math.sin(shot.yaw),shot.elevation,shot.distance*Math.cos(shot.yaw))
      camera.rotation.set(shot.pitch,shot.yaw-shot.shift,0,'YXZ')
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      model.update(arrival.age,false,null,null,wet,arrival)
      for(const name of ['keeper','companion']) {
        const face=point(name,'face').multiplyScalar(model.pier.scale.x).applyQuaternion(model.pier.quaternion)
        const p=face.project(camera)
        if(name==='companion' && i<23) {
          if(!i) assert.ok(p.x>1)
        } else assert.ok(Math.abs(p.x)<.9 && Math.abs(p.y)<.87,[w,h,wet,name,i,p.x,p.y].join(' '))
      }
    }
    const sea=pierShot('sea',true,false,false,w,h,wet)
    for(const key in sea) assert.ok(Math.abs(previous[key]-sea[key])<1e-8)
  }
})

test('coordinated reactions freeze on the scene clock and keep both sleeves fitted',()=>{
  const {model,palms,point}=pairFixture()
  for(const height of ['short','medium','tall']) for(const other of ['short','medium','tall']) {
    const a={...starters.Sam,cut:'Fade',facial:'Beard',top:'Varsity',frames:'Square',height}
    const b={...starters.Ember,height:other}
    model.dress(a,b,'hands')
    for(const kind of ['swing','laugh','glance']) for(const age of [0,.8,2.65,5.7,7.8]) {
      const cue={kind,age,leader:1,weight:1}
      model.update(age,false,cue)
      const [left,right]=palms()
      assert.ok(left.distanceTo(right)<.14)
      model.update(age,false,cue)
      assert.deepEqual(palms(),[left,right])
    }
    model.dress(a,b,'shoulder')
    const [lean,host]=['keeper','companion'].sort((a,b)=>
      model.pier.getObjectByName(a).scale.y-model.pier.getObjectByName(b).scale.y)
    for(const kind of ['swing','laugh','glance']) {
      model.update(3,false,{kind,age:3,weight:1,leader:0})
      const distance=point(lean,'face').distanceTo(point(host,'inner shoulder'))
      assert.ok(kind==='swing'?distance<.53:distance>.7)
    }
  }
})

test('feet find the same rhythm despite different moods and reduced motion suppresses every exchange',()=>{
  const first=animation(0), second=animation(1)
  first.configure('quiet',true)
  second.configure('playful',true)
  const cue={kind:'swing',age:3,weight:1,leader:0}
  for(const rig of [first,second]) rig.update(27,false,cue)
  for(const i of [0,1]) {
    assert.equal(first.limbs[i].knee.rotation.x,second.limbs[i].knee.rotation.x)
    assert.equal(first.limbs[i].boot.rotation.x,second.limbs[i].boot.rotation.x)
  }
  const pose=()=>[first.head.rotation.y,first.smile.scale.x,first.torso.scale.y,first.limbs[0].knee.rotation.x]
  first.update(0,true)
  const still=pose()
  for(const kind of ['swing','laugh','glance']) {
    first.update(30,true,{...cue,kind})
    assert.deepEqual(pose(),still)
  }
})
