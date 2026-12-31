import test from 'node:test'
import assert from 'node:assert/strict'
import { baseLook, starters, shapes, dyes, completeLook, encode, outfit, valid } from '../src/looks.js'
import { fragment, invitation, giftPage, keeperCollection } from '../src/pier.js'
import { sharedMoment } from '../src/together.js'

test('every cut, garment, beard and frame can be combined with independent RGB colors',()=>{
  const colors=Object.fromEntries(Object.keys(dyes).map((key,i)=>[key,'#'+(i*1234567).toString(16).padStart(6,'0')]))
  for(const cut of shapes.cut) for(const top of shapes.top)
    for(const facial of shapes.facial) for(const frames of shapes.frames) {
      const style={...baseLook,...colors,cut,top,facial,frames,pin:true,hoops:true}
      const code=encode(style)
      assert.ok(valid(code))
      assert.deepEqual(outfit(code),style)
    }
  for(const look of Object.values(starters)) assert.deepEqual(outfit(encode(look)),look)
})

test('legacy looks retain their scarf, pin, coat and glasses after the first edit',()=>{
  const look=completeLook(outfit('214321'))
  assert.equal(look.frames,'Round')
  assert.equal(look.top,'Coat')
  assert.equal(look.wrap,'Flowing')
  assert.ok(look.pin)
  assert.deepEqual(outfit(encode(look)),look)
  assert.equal(completeLook(outfit('000000')).frames,'None')
})

test('the original two presets keep their own scarf even when the seats are reversed',()=>{
  assert.deepEqual(starters.Sam,completeLook(outfit('000000'),0))
  assert.deepEqual(starters.Lou,completeLook(outfit('212130'),1))
  assert.equal(completeLook(outfit(encode(starters.Lou)),0).wrap,'Draped')
  assert.equal(completeLook(outfit(encode(starters.Sam)),1).wrap,'Flowing')
  assert.equal(starters.Harbor,undefined)
})

test('older v2 links still select scarf styles by seat until edited',()=>{
  const code=encode(starters.Luna)
  const old=code.slice(0,8)+'1'+code.slice(9)
  for(const [seat,wrap] of ['Flowing','Draped'].entries()) {
    const look=completeLook(outfit(old),seat)
    assert.deepEqual(look,{...starters.Luna,wrap})
    assert.equal(outfit(encode(look)).wrap,wrap)
  }
})

test('reject unknown options, invalid flags, and incomplete or unsafe color data',()=>{
  const code=encode(baseLook)
  for(const bad of [code.slice(1),code.slice(0,-1),code+'0',code+'<',code.replace('v2','v3'),
    ...Array.from({length:7},(_,i)=>code.slice(0,i+3)+'9'+code.slice(i+4)),code.slice(0,-1)+'g']) {
    assert.equal(invitation('#keeper='+bad),null)
    assert.equal(invitation('#keeper=000000&with='+bad).companion,undefined)
  }
})

test('personal saves, links and portable gifts preserve mixed and fully custom pairs',()=>{
  for(const code of ['144331',encode({...starters.Lou,frames:'Square',rim:'#04ff92',metal:'#000000'})]) {
    const details={name:'A',companion:{code:encode({...starters.Ember,eyes:'#137acf'}),name:'B'},
      rain:true,lantern:true,pose:'hands'}
    const hash=fragment(code,'Hi',details)
    const page=giftPage('<head></head><!-- bundle -->','',code,'Hi',details)
    assert.equal(page.match(/data-gift="([^"]+)"/)[1].replaceAll('&amp;','&'),hash)
    assert.deepEqual(invitation(hash),{code,note:'Hi',...details})
    const data=new Map([['nocturne.together',hash]])
    const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
    const library=keeperCollection(storage)
    library.changed()
    const saved=keeperCollection(storage).current
    assert.deepEqual(saved.people,[{code,name:'A'},details.companion])
    assert.equal(saved.note,'')
    assert.equal(saved.pose,'hands')
    assert.ok(saved.rain && saved.lantern)
  }
})

test('a quiet exchange fits between stars, freezes, yields, and never launches an extra star',()=>{
  for(const [random,kind] of [[0,'glance'],[.5,'swing'],[.99,'laugh']]) {
    const stars=[]
    const moment=sharedMoment((t,leader)=>{stars.push(leader)},()=>random)
    moment.update(0,true)
    moment.update(3,true)
    const t=17+7*random
    assert.equal(moment.update(t-.1,true),undefined)
    assert.equal(moment.update(t,true).kind,kind)
    const pose=moment.update(t+2,true)
    assert.deepEqual(moment.update(t+2,true),pose)
    assert.deepEqual(stars,[0])
    moment.interrupt(t+2)
    assert.ok(moment.update(t+2.2,true).weight<1)
    assert.equal(moment.update(t+2.6,true),undefined)
    moment.replay(t+3)
    assert.equal(moment.update(t+4,true).kind,undefined)
    assert.deepEqual(stars,[0,1])
    assert.equal(moment.update(t+5,false),undefined)
    assert.equal(moment.update(100,true),undefined)
  }
})
