import { score } from './show.js'
import { MathUtils } from 'three'
import { timeline } from './playback.js'

const tau = 2*Math.PI
const ease = x => x*x*(3-2*x)

const shower=88, finale=shower+36, lanterns=finale+42, storm=lanterns+64, sunrise=storm+60, length=sunrise+52
const scenes=[
  {from:shower, until:finale, id:'shower', name:'meteor shower', key:'S'},
  {from:finale, until:storm, id:'fireworks', name:'fireworks show', key:'W'},
  {from:lanterns, until:storm, id:'lanterns', name:'floating lanterns', key:'L'},
  {from:storm, until:sunrise, id:'storm', name:'thunderstorm', key:'B'},
  {from:sunrise, until:length, id:'sunrise', name:'sunrise', key:'D'}
]

// Monotone Hermite interpolation carries angular velocity through the turn
// without overshooting either a tracking shot or the horizon.
function heading(keys,i,u) {
  const slope=k=>(keys[k][1]-keys[k-1][1])/(keys[k][0]-keys[k-1][0])
  const tangent=k=>{
    if(k<=0 || k>=keys.length-1) return 0
    const a=slope(k), b=slope(k+1)
    return a*b>0 ? 2*a*b/(a+b) : 0
  }
  const dt=keys[i][0]-keys[i-1][0]
  return MathUtils.lerp(keys[i-1][1],keys[i][1],ease(u))+
    dt*u*(1-u)*((1-u)*tangent(i-1)-u*tangent(i))
}

// Ease the pitch and interpolate the
// logarithm of the focal scale so the telephoto approaches feel even.
export function tour(camera, home, moon, actions) {
  const button = document.querySelector('#tour')
  const controls=scenes.map(({id})=>document.getElementById(id))
  const ring = button.querySelector('.progress')
  const azimuth=Math.atan2(-moon.x,-moon.z), altitude=Math.asin(moon.y)
  const events = [
    [3.9, 'meteor',.27,.29],
    [9.7, 'pool',.36,.71],
    [11.4,'pool',.68,.60],
    [22.3,'horn'],
    [33,'eclipse'],
    [51,'meteor',.65,.42],
    [62.2,'meteor',.23,.32],
    [67.8,'pool',.53,.81],
    [78.7,'meteor',.69,.27],
    ...score.map(([time,...cue])=>[finale+time,'firework',...cue])
  ]
  let start, elapsed=0, index=0, playing=false, engaged=false
  let end=length, solo=false, seeking=false
  const bar=timeline([[0,'Sea'],[16,'Boat'],[31,'Eclipse'],[48,'Aurora'],
    [shower,'Meteors'],[finale,'Fireworks'],[lanterns,'Lanterns'],[storm,'Storm'],[sunrise,'Sunrise']],seek,pauseResume)
  const active=()=>engaged?scenes.findLast(part=>elapsed>=part.from):undefined
  const sceneTime=id=>{const part=active();return part?.id===id?elapsed-part.from:null}
  function display() {
    bar.display(engaged,playing,start?.[0]??0,elapsed,end)
    actions.playback(engaged)
    document.querySelector('#scenes').toggleAttribute('data-active',solo)
    button.setAttribute('aria-pressed',String(playing && !solo))
    const label=solo||!engaged?'Play guided tour':playing?'Pause guided tour':'Resume guided tour'
    button.title=label+' (T)'
    button.ariaLabel=label
    document.body.classList.toggle('touring',playing)
    document.body.classList.toggle('daybreak',active()?.id==='sunrise')
    if(!engaged || solo) ring.setAttribute('stroke-dashoffset',1)
    controls.forEach((control,i)=>{
      const {id,name,key}=scenes[i], on=active()===scenes[i]
      control.setAttribute('aria-pressed',String(on))
      control.ariaLabel=(on?'Stop ':'Play ')+name
      control.title=control.ariaLabel+' ('+key+')'+(id==='fireworks'?' · Shift-click the sky for one firework':'')
    })
  }
  function cancel() {
    if(!engaged) return
    playing=engaged=solo=seeking=false
    actions.pause(false)
    display()
  }
  function pauseResume() {
    playing=!playing
    actions.pause(!playing)
    display()
  }
  function begin(from,until=length) {
    seeking=false
    solo=from!==0
    end=until
    elapsed=from
    index=events.findIndex(([at])=>at>=from)
    if(index<0) index=events.length
    const yaw=MathUtils.euclideanModulo(camera.rotation.y+Math.PI,tau)-Math.PI
    start=[elapsed,solo?tau+yaw:yaw,camera.rotation.x,camera.fov]
    engaged=playing=true
    actions.begin()
    actions.pause(false)
    display()
  }
  const toggle=()=>engaged && !solo ? pauseResume() : begin(0)
  function select(part) {
    if(active()!==part) return begin(part.from,part.until)
    cancel()
    actions.stopShow()
  }
  button.addEventListener('click',toggle)
  document.querySelector('#stop').addEventListener('click',()=>{
    cancel()
    actions.stopShow()
    button.focus({preventScroll:true})
  })
  controls.forEach((control,i)=>control.addEventListener('click',()=>select(scenes[i])))
  function seek(to) {
    if(!engaged) return
    elapsed=MathUtils.clamp(to,start[0],end-.1)
    seeking=true
    display()
  }
  function update(dt, current) {
    if(!playing && !seeking) return false
    const previous=active()
    if(!seeking) elapsed+=dt
    if(elapsed>=end) {
      if(solo) {
        Object.assign(current,home)
        cancel()
        return true
      }
      elapsed-=length
      index=0
      start=[0,0,home.pitch,home.fov]
    }
    if(previous!==active()) display()
    // Track the moving boat during the approach, even in portrait orientation.
    const [bx,by]=actions.boatBearing()
    const narrow=Math.max(1,1/Math.max(camera.aspect*1.55,.54))
    const shots=[start,...(solo?[]:[
      [3,.018,.29,41], [5.1,.014,.24,45],
      [11,.012,-.16,35], [14,-.014,-.175,39],
      [17,-.077,.009,24], [22,bx+.001,by,3.35*narrow],
      [25,bx-.002,by,2.75*narrow], [31.8,.005,.314,41],
      [38.9,azimuth,altitude,4.1*narrow], [40.5,azimuth,altitude,4.4*narrow],
      [45.5,.017,.333,44], [51,.83,.40,55], [58,2.14,.194,51],
      [65,3.05,.135,53], [69,3.25,.016,45],
      [76,4.74,.255,57], [82,tau-.32,.277,51], [shower,tau,home.pitch,44]
    ]),...(start[0]>shower ? [] : [
      [shower+5,tau-.042,.323,50], [shower+14,tau-.109,.391,58],
      [shower+22,tau+.018,.321,55], [shower+29,tau+.104,.295,49],
      [finale,tau,home.pitch,44]
    ]),...(start[0]>finale ? [] : [
      [finale+2.6,tau,.213,47], [finale+13,tau,.195,49],
      [finale+19,tau,.235,46], [finale+31,tau,.21,50],
      [finale+38,tau,.22,49], [lanterns,tau,.155,44]
    ]),...(start[0]>lanterns ? [] : [
      [lanterns+3,tau,.121,41], [lanterns+10,tau,.148,42],
      [lanterns+22,tau,.193,46], [lanterns+36,tau,.257,49],
      [lanterns+48,tau,.30,47], [lanterns+57,tau,.338,42],
      [storm,tau,home.pitch,home.fov]
    ]),
    // Follow the front in, tilt down to the rain, then lift for the last strike.
    ...(start[0]>storm ? [] : [
      [storm+6,tau+.035,.16,50], [storm+12,tau+.062,.115,49],
      [storm+19,tau-.081,.074,42], [storm+24,tau-.044,.027,46],
      [storm+29.6,tau+.022,-.37,47], [storm+31.3,tau+.033,-.4,45],
      [storm+35.8,tau+.057,.098,52], [storm+41,tau-.051,.117,51],
      [storm+46,tau-.103,.081,40], [storm+53,tau+.035,.132,47],
      [sunrise,tau,home.pitch,home.fov]
    ]),
      [sunrise+8,tau+.03,.179,39], [sunrise+16,tau+.048,.077,27],
      [sunrise+25,tau+.038,.036,16*narrow], [sunrise+30,tau+.023,.045,17*narrow],
      [sunrise+42,tau-.012,.111,36], [sunrise+49,tau,.15,42],
      [length,tau,home.pitch,home.fov]
    ]
    let i=1
    while(i<shots.length-1 && elapsed>shots[i][0]) i++
    const [t0,x0,y0,z0]=shots[i-1], [t1,x1,y1,z1]=shots[i]
    const u=MathUtils.clamp((elapsed-t0)/(t1-t0),0,1)
    const f=ease(u)
    current.yaw=t1===38.9 ? MathUtils.lerp(x0,x1,1-Math.pow(1-f,2.1)) : heading(shots,i,u)
    // Keep the subject inside the frame as the image magnifies.
    const aiming=t1===38.9 ? 1-Math.pow(1-f,2.1) : f
    current.pitch=MathUtils.lerp(y0,y1,aiming)
    current.fov=z0*Math.pow(z1/z0,f)
    if(!solo) ring.setAttribute('stroke-dashoffset',1-elapsed/length)
    bar.position(elapsed)
    return true
  }
  function trigger() {
    if(seeking) {
      // Only rebuild effects still visible here. Skipped cues must stay silent.
      index=events.findIndex(([at])=>at>elapsed)
      if(index<0) index=events.length
      actions.seek(elapsed,sceneTime('fireworks'))
      seeking=false
      return
    }
    while(playing && index<events.length && elapsed>=events[index][0]) {
      const [at,cue,...args]=events[index++]
      actions.cue(cue,elapsed-at,...args)
    }
  }
  return {
    toggle, pauseResume, cancel, update, trigger,
    shortcut(key) {
      const part=scenes.find(scene=>scene.key===key.toUpperCase())
      if(!part) return false
      select(part)
      return true
    },
    get engaged(){return engaged},
    get playing(){return playing},
    get seeking(){return seeking},
    get elapsed(){return engaged?elapsed:null},
    get from(){return engaged?start[0]:0},
    get finale(){return finale},
    get scene(){return active()?.id},
    get upcoming(){
      if(engaged) return scenes.find(p=>p.from>elapsed && p.from<end && p.from<=elapsed+3)?.id
    },
    get sceneTime(){const part=active();return part?elapsed-part.from:null},
    get showerTime(){return sceneTime('shower')},
    get stormTime(){return sceneTime('storm')},
    get sunriseTime(){return sceneTime('sunrise')},
    get showTime(){return sceneTime('fireworks')},
    get lanternTime(){return sceneTime('lanterns')}
  }
}

