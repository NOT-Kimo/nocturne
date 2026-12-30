import test from 'node:test'
import assert from 'node:assert/strict'
import { invitation, keeperCollection } from '../src/pier.js'

function browser(initial={}) {
  const data=new Map(Object.entries(initial))
  const writes=[]
  return {
    writes,
    getItem:key=>data.get(key)??null,
    setItem(key,value) {
      writes.push([key,value])
      data.set(key,value)
    }
  }
}

test('My Together remembers both profiles and gestures, including the hidden seat in Solo',()=>{
  const storage=browser()
  const library=keeperCollection(storage)
  assert.equal(library.personal,true)
  assert.equal(storage.writes.length,0)
  Object.assign(library.current,{
    people:[
      {code:'144331',name:'Sky & Sea',height:'tall',mood:'quiet'},
      {code:'212131',name:'نور 🌙',height:'short',mood:'playful'}
    ],
    pose:'shoulder',rain:true,lantern:true
  })
  for(const paired of [true,false,true]) {
    library.current.paired=paired
    library.changed()
    assert.deepEqual(keeperCollection(storage).current,library.current)
  }
})

test('drafts, received gift edits and old Solo links cannot write personal storage or replace each other',()=>{
  const storage=browser()
  const library=keeperCollection(storage)
  const home=library.current
  home.people[0].name='Me'
  home.people[1].name='Private'
  home.pose='hands'
  library.changed()
  const saved=structuredClone(home)
  const draft=library.send()
  assert.deepEqual(draft,saved)
  draft.people[0].name='Sender'
  draft.people[1].code='123431'
  draft.note='Draft note'
  draft.pose='side'
  library.changed()
  assert.deepEqual(library.home(),saved)
  assert.deepEqual(library.send(),draft)
  for(const hash of ['#keeper=111111&with=000000&rain=1&note=Hello','#keeper=111111&name=Guest']) {
    const incoming=library.receive(invitation(hash))
    assert.equal(library.incoming,true)
    assert.equal(incoming.people[1].name,undefined)
    incoming.people[0].name='Someone else'
    incoming.people[1].code='244441'
    incoming.paired=!incoming.paired
    incoming.rain=!incoming.rain
    incoming.note='Received copy'
    library.changed()
    assert.deepEqual(library.home(),saved)
    assert.equal(library.incoming,false)
    assert.equal(library.send().note,'Draft note')
    assert.equal(library.current.people[0].name,'Sender')
  }
  assert.equal(storage.writes.length,1)
  const reloaded=keeperCollection(storage)
  assert.deepEqual(reloaded.current,saved)
  assert.equal(reloaded.send().note,'')
})

test('opening a gift before first use preserves earlier outfits and Solo selection',()=>{
  const storage=browser({
    'nocturne.together':'broken','nocturne.keeper':'104321',
    'nocturne.companion':'244441','nocturne.party':'solo'
  })
  const library=keeperCollection(storage)
  library.receive(invitation('#keeper=000000&with=000000&note=Guest'))
  library.changed()
  assert.equal(storage.writes.length,0)
  const mine=library.home()
  assert.equal(mine.paired,false)
  assert.deepEqual(mine.people,[{code:'104321'},{code:'244441'}])
  assert.equal(mine.note,'')
})

test('storage restrictions leave a usable personal pair and an isolated draft in memory',()=>{
  const denied=()=>{throw Error('Storage disabled')}
  for(const getItem of [denied,()=>null]) {
    const library=keeperCollection({getItem,setItem:denied})
    library.current.people[0].name='Local'
    library.changed()
    assert.equal(library.available,false)
    library.send().people[0].name='Draft'
    library.changed()
    assert.equal(library.home().people[0].name,'Local')
  }
})
