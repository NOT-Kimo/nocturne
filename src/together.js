import { MathUtils } from 'three'

// The meteor and both performances start on the same rendered frame.
// Keep scheduling on the scene clock, including the gaps between visits.
export function sharedMoment(launch,random=Math.random) {
  let next, current, nextLeader=0, idle, lastKind
  function clear() {
    current?.extinguish?.()
    current=undefined
  }
  function reset() {
    clear()
    next=idle=undefined
    nextLeader=0
  }
  function interrupt(time,delay=12) {
    if(current) current.release??=time
    idle=undefined
    next=time+delay
  }
  function replay(time) {
    // Leave just enough time to lower a raised arm before the new star.
    interrupt(time,.55)
  }
  function update(time,enabled) {
    if(!enabled) return reset()
    next??=time+2.8
    if(time>=next) {
      clear()
      current={start:time,leader:nextLeader,extinguish:launch(time,nextLeader)}
      nextLeader=1-nextLeader
      next=time+32+random()*16
      idle=time+14+random()*7
    } else if(time>=idle && time-idle<2 && time<next-8) {
      // One quiet exchange in the long gap between shooting stars.
      const kinds=['glance','swing','laugh'].filter(kind=>kind!==lastKind)
      lastKind=kinds[Math.floor(random()*kinds.length)]
      clear()
      current={kind:lastKind,start:time,leader:random()<.5?0:1}
      idle=undefined
    }
    if(!current) return
    const {start,release,leader}=current
    const age=(release??time)-start
    const weight=release===undefined?1:1-MathUtils.smoothstep(time-release,0,.45)
    if(age>=8 || !weight) return clear()
    return current.kind?{age,leader,weight,kind:current.kind}:{age,leader,weight}
  }
  return {update,reset,interrupt,replay}
}
