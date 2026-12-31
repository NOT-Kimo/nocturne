import { MathUtils, Vector3 } from 'three'

const {sin,cos}=Math
const {smoothstep,clamp,lerp}=MathUtils

// Sample every pose from the scene clock. Pauses, slow frames and a
// reduced-motion preference change never accumulate joint offsets.
function envelope(age,inTime,hold,end) {
  return smoothstep(age,0,inTime)*(1-smoothstep(age,hold,end))
}

export function keeperMotion(rig,uniforms,index=0) {
  const {pier,torso,head,smile,eyes,limbs,fringe,locks}=rig
  let greeting=-10, looking=-10, bearing=0, startHeight=0, startTurn=0
  const right=new Vector3(index?-1:1,0,0).applyQuaternion(pier.quaternion)
  const shoulderX=limbs[0].shoulder.position.x
  let rate=1, energy=1, paired=false, eyeLevel=0, origin=0
  function configure(mood,together,pitch=0) {
    if(paired!==together) greeting=looking=-10
    paired=together
    eyeLevel=pitch
    head.rotation.order=paired?'YXZ':'XYZ'
    rate=mood==='playful' ? 1.16 : mood==='quiet' ? .8 : 1
    energy=mood==='playful' ? 1.26 : mood==='quiet' ? .62 : 1
  }
  function wave(time) {
    if(time-greeting>=3.04) greeting=time
  }
  function gazeAt(time) {
    const age=time-looking-.09
    const rise=smoothstep(age,0,.45), fade=1-smoothstep(age,1.26,2.35)
    return [lerp(startHeight,1,rise)*fade,lerp(startTurn,bearing,rise)*fade]
  }
  function look(time,ray) {
    // A new meteor can arrive before the Keeper has looked away.
    const [height,turn]=gazeAt(time)
    startHeight=height
    startTurn=turn
    bearing=ray?clamp(ray.dot(right)*1.55,-1,1):0
    looking=time
  }
  function update(time,reduced,moment,arrival) {
    const t=reduced?0:(time-origin)*rate+index*3.74
    const age=reduced?-10:time-greeting
    let [star,turn]=reduced?[0,0]:gazeAt(time)
    let point=0, meet=0, grin=0, squint=0, dip=0, eyesAcross=0, attention=0
    let swing=0, bounce=0
    if(arrival) {
      const {age,sit,rest}=arrival
      const notice=index?smoothstep(age,4.8,5.84):smoothstep(age,1.42,3.65)
      const reply=age-(index ? .54 : 0)
      attention=1-rest
      meet=notice*attention
      eyesAcross=smoothstep(age,index?4.6:1.26,index?5.12:1.94)*attention
      grin=envelope(reply-5.86,.52,1.74,2.65)
      squint=envelope(reply-6.38,.18,.48,.72)
      dip=envelope(reply-6.21,.42,.64,1.04)
      // Look back up the boardwalk, then follow the visitor down to the seat.
      turn=(index?-.48:1.23)*meet*(1-sit)
      star=(index?-.4:.74)*meet*(1-sit)
    } else if(moment?.kind && !reduced) {
      const {age,weight,kind,leader}=moment
      const beat=age-(leader===index?0:.52/rate)
      if(kind==='swing') {
        swing=weight*envelope(beat,1.25,4.56,6.18)
        dip=.68*swing
        grin=.53*swing
      } else {
        attention=weight*envelope(age,.68,4.8,6.4)
        meet=weight*envelope(beat-.43,.86,3.58,4.92)
        eyesAcross=weight*envelope(beat-.23,.32,3.42,4.72)
        grin=weight*envelope(beat-1.04,.54,3.61,4.81)
        if(kind==='laugh') {
          squint=weight*envelope(beat-1.53,.2,2.92,3.37)
          bounce=squint*energy*sin(beat*11)
          dip=.74*bounce-.38*squint
        } else dip=.66*weight*envelope(beat-2.03,.42,.64,1.13)
      }
    } else if(moment && !reduced) {
      // Both bodies face local +Z, with local +X toward the other
      // person thanks to the mirrored seat. The eyes move first.
      const lead=moment.leader===index
      // Let mood affect the reaction, then cap the offset so even the
      // quickest reply waits for the quietest first smile.
      const beat=moment.age+(rate-1)*Math.min(1.25,moment.age)
      const cue=(start,rise,hold,end)=>moment.weight*envelope(beat-start,rise,hold-start,end-start)
      attention=cue(0,.28,5.7,6.65)
      const sky=lead?cue(.08,.46,1.15,1.82):cue(.75,.58,2.48,3.14)
      const check=lead?0:cue(.32,.37,.76,1.32)
      point=lead?cue(.26,.63,1.54,2.34):0
      meet=lead?cue(1.12,.76,4.75,5.72):cue(2.52,.73,5.12,6.16)
      eyesAcross=lead?cue(1,.25,4.64,5.52):cue(2.37,.28,5,5.96)
      grin=lead?cue(2.63,.64,4.88,6.05):cue(3.56,.54,5.2,6.42)
      squint=lead?cue(4.22,.14,4.5,4.74):cue(3.84,.14,4.25,4.54)
      dip=lead?cue(4.24,.32,4.58,4.99):cue(3.77,.37,4.19,4.63)
      star=star*(1-attention)+sky
      turn=turn*(1-attention)+sky*(lead?-1.3:1.04)+check*1.3
    }
    const lift=envelope(age,.57,2.01,2.75)*(1-attention)
    const hello=envelope(age,.37,2.22,3.04)*(1-attention)
    const flutter=envelope(age-.36,.23,1.45,1.87)*sin((age-.55)*10.6)*(1-attention)
    const calm=(1-hello)*(1-star)*(1-attention)
    const lamp=envelope(t%18.6-5,.78,2.1,3.34)*calm
    const glance=envelope(t%13.4-9,.42,1.32,2.31)*calm*energy
    const breath=sin(t*1.61+.17*sin(.72*t))
    const nod=sin(age*6.3)*envelope(age,.3,.64,1.52)*energy*(1-attention)
    const wind=reduced?0:uniforms.uWindTime.value
    const breeze=reduced ? .6 : clamp(uniforms.uWind.value,0,2)

    torso.scale.y=1+.013*breath+.032*bounce
    torso.rotation.set(.045+.063*lamp-.077*star+.041*nod+.045*dip,
      .034*sin(t*.72)-.076*lift+.24*meet-.13*point,
      .018*sin(t*.84)+.061*lift-.042*lamp-.065*point)
    head.rotation.set(-.091-.34*star+.263*lamp+.022*breath+.066*nod+(.07+eyeLevel)*meet+.12*dip,
      (paired ? .012 : -.315)-.117*hello+(index?-.62:.58)*lamp-.26*glance+.42*turn+.087*sin(.64*t)*calm+.64*meet,
      .039-.147*hello-.068*lamp+.048*sin(.94*t)+.08*grin)
    smile.scale.set(1+.28*hello+.5*grin,1+.7*hello+.28*lamp+1.15*grin,1)
    // Irregular long and short blinks, with a quick second blink occasionally.
    const clock=t%16.4
    const blink=reduced?1:smoothstep(Math.min(Math.abs(clock-2.91),Math.abs(clock-6.8),
      Math.abs(clock-10.9),Math.abs(clock-11.24),Math.abs(clock-15.8)),.025,.123)
    const joy=envelope(age-.76,.18,.47,.68)*(1-attention)
    const openness=blink*(1-joy)*(1-squint)*(1-.23*grin)
    for(let i=0;i<2;i++) {
      const s=i*2-1
      const {eye,lid,brow}=eyes[i]
      const gaze=(index?-.011:.011)*lamp-.009*glance+.009*turn+.017*eyesAcross
      eye.position.set(gaze,.009*star-.012*lamp,.001-.008*eyesAcross)
      eye.visible=openness>.34
      eye.scale.y=Math.max(.055,openness*(1-.12*hello+.06*star))
      lid.visible=!eye.visible
      brow.position.y=.372+.014*hello+.013*star-.009*lamp+.01*grin
      brow.rotation.set(0,s*.36,s*(-.08+.16*hello)-.075*glance)

      const {shoulder,elbow,wrist,knee,boot,palm,finger}=limbs[i]
      const greet=i===0?lift:0
      const roll=i===0?flutter:0
      shoulder.rotation.set(lerp(-.34+.023*breath,.57,greet),s*.055,s*(.32+1.55*greet))
      elbow.rotation.set(lerp(-.69,.09,greet),0,-s*.47-1.56*greet+.165*roll)
      wrist.rotation.set(-.09+.22*greet,.26*s*(1-greet),.07*s-.04*greet+.39*roll)
      const reach=i===0?point:0
      // Open the shoulder outward before extending the index finger.
      // Keep the hand clear of long hair even from behind.
      if(i===0) shoulder.position.x=shoulderX-.055*reach
      if(reach) {
        shoulder.rotation.set(lerp(shoulder.rotation.x,-.24,reach),lerp(shoulder.rotation.y,index?-.26:.04,reach),
          lerp(shoulder.rotation.z,-1.69,reach))
        elbow.rotation.set(lerp(elbow.rotation.x,-.11,reach),0,lerp(elbow.rotation.z,-.61,reach))
        wrist.rotation.set(-.09,-.26+.37*reach,-.07-.51*reach)
      }
      palm.scale.y=.102-.034*reach
      finger.visible=reach>.1
      finger.scale.y=.029+.064*reach

      // The feet coast between kicks, with the toes trailing the shins.
      const phase=t*2.36+.43*sin(.91*t)+i*3.02
      const kick=(.13+.096*sin(t*.92)+.076*lift)*energy
      const shared=(moment?.age??0)*3.55+i*3.02
      const arc=lag=>lerp(kick*sin(phase-lag),.38*sin(shared-lag)-.14,swing)
      knee.rotation.set(-.22+arc(0)+s*.036,.025*s,.043*s)
      boot.rotation.set(.02+.42*arc(.84),s*.093,s*.024)

      if(!rig.tails) continue
      const chain=rig.tails[i]
      for(let j=0;j<chain.length;j++) {
        const ripple=wind*2.67-j*.61-i*.87+index*.8
        if(rig.draped) {
          // Short tails hang down the front of the coat.
          chain[j].rotation.set(-.012,.006,j===0?1.47+i*.15:.024*breeze*sin(ripple))
        } else {
          // The lamp is beside the right seat. Lift the trailing end clear of its cap.
          const bend=j===0 ? .63-.19*breeze+i*.16-index*.31 : .083*sin(ripple)*breeze-.041
          chain[j].rotation.set(.08*sin(ripple*.74),-.085+.051*breeze*cos(ripple),bend)
        }
      }
    }
    fringe.rotation.z=.019*breeze*sin(wind*2.54)+.026*nod
    for(let j=0;j<locks.length;j++) {
      const w=wind*2.05-j*.49
      locks[j].rotation.set(.031*breeze*cos(w)-.075*star,0,-.053*breeze*(1+.5*sin(w))+.053*nod)
    }
    const sitUp=moment && moment.kind!=='swing' && !reduced ? moment.weight*envelope(moment.age,.73,5.82,7.12) : 0
    return Math.max(sitUp,hello,star*(1-attention))
  }
  function reset(time) {
    origin=time
    greeting=looking=-10
  }
  return {wave,look,update,configure,reset}
}
