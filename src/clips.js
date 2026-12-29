// Share a single decode between overlapping requests. A late decode only
// fills its own entry, even if a seek has already evicted that score.
export function clipCache(decode) {
  const entries=new Map()
  const scores=['shower','fireworks','lanterns','sunrise']
  function load(name) {
    if(!entries.has(name)) {
      const entry={buffer:null}
      entry.ready=decode(name).then(buffer=>entry.buffer=buffer).catch(()=>null)
      entries.set(name,entry)
    }
    return entries.get(name)
  }
  function keepScores(current,next) {
    for(const name of scores) {
      if(name!==current && name!==next) entries.delete(name)
    }
  }
  return {load,keepScores}
}
