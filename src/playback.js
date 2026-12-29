export function timestamp(seconds) {
  const t=Math.floor(seconds)
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}

export function timeline(chapters,seek,pauseResume) {
  const panel=document.querySelector('#timeline')
  const range=document.querySelector('#seek')
  const played=document.querySelector('#played')
  const transport=document.querySelector('#transport')
  const list=document.querySelector('#chapters')
  const expand=document.querySelector('#expand')
  const chapterLabel=document.querySelector('#chapter')
  function setExpanded(show) {
    panel.classList.toggle('compact',!show)
    expand.setAttribute('aria-expanded',String(show))
    expand.ariaLabel=expand.title=show?'Minimize timeline':'Expand timeline'
  }
  setExpanded(false)
  let resize
  expand.addEventListener('click',()=>{
    const before=panel.getBoundingClientRect()
    resize?.cancel()
    setExpanded(panel.classList.contains('compact'))
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const after=panel.getBoundingClientRect()
    resize=panel.animate([before,after].map(({width,height})=>({
      width:width+'px',height:height+'px',overflow:'hidden'
    })),{duration:320,easing:'cubic-bezier(.22,.8,.25,1)'})
  })
  let active, resume=false
  const links=chapters.map(([time,name])=>{
    const button=document.createElement('button')
    button.textContent=name
    button.title='Jump to '+name+' · '+timestamp(time)
    button.addEventListener('click',()=>seek(time))
    list.append(button)
    return button
  })
  function position(time) {
    const elapsed=time-Number(range.min)
    range.value=time
    range.style.setProperty('--level',100*elapsed/(range.max-range.min)+'%')
    const chapter=chapters.findLastIndex(([start])=>time>=start)
    if(chapter!==active) {
      active=chapter
      chapterLabel.textContent=chapters[chapter][1]
      links.forEach((link,i)=>link.setAttribute('aria-current',String(active===i)))
    }
    const label=timestamp(elapsed)
    if(played.textContent!==label || range.dataset.chapter!==String(active)) {
      played.textContent=label
      range.dataset.chapter=active
      range.setAttribute('aria-valuetext',chapters[active][1]+', '+label)
    }
  }
  transport.addEventListener('click',pauseResume)
  range.addEventListener('input',()=>seek(+range.value))
  range.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Enter'].includes(e.key)) e.stopPropagation()
    if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
      e.preventDefault()
      seek(+range.value+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:5))
    }
  })
  range.addEventListener('pointerdown',e=>{
    if(e.button!==0) return
    range.setPointerCapture(e.pointerId)
    resume=transport.getAttribute('aria-pressed')==='true'
    if(resume) pauseResume()
  })
  range.addEventListener('lostpointercapture',()=>{
    if(resume && !panel.hidden) pauseResume()
    resume=false
  })
  return {
    position,
    display(engaged,playing,from,time,end) {
      panel.hidden=!engaged
      if(!engaged) return
      transport.setAttribute('aria-pressed',String(playing))
      transport.title=transport.ariaLabel=playing?'Pause playback':'Resume playback'
      range.min=from
      range.max=end-.1
      document.querySelector('#runtime').textContent=timestamp(end-from)
      links.forEach((link,i)=>link.hidden=chapters[i][0]<from || chapters[i][0]>=end)
      position(time)
    }
  }
}
