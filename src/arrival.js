import { MathUtils } from 'three'

const {sin,cos,PI,acos,atan2}=Math
const {lerp,smoothstep,clamp}=MathUtils

// One scene-clock sample drives both bodies, the camera and the handoff
// to the note. There are no timers to catch up after a pause or replay.
export const arrivalDuration=11.8
export function arrivalAt(age) {
  const steps=clamp((age-.7)/.43,0,10)
  const gather=smoothstep(steps,9,10)
  const last=.22*clamp(10-steps,0,1)**2
  const sit=smoothstep(age,5.18,6.12)
  return {
    age,steps,gather,last,sit,
    z:-.08-.44*Math.max(0,9-steps)-last+.08*sit,
    joined:smoothstep(age,6.15,7.12),
    rest:smoothstep(age,8.16,9.42),
    orbit:smoothstep(age,8.42,arrivalDuration)
  }
}

// Solve in body space, before height scaling. A planted boot travels back
// by exactly one step relative to the hip, staying fixed on the planks.
function leg({hip,knee,boot},down,forward,toe,settle) {
  const thigh=.335, shin=.344
  const bend=acos(clamp((down*down+forward*forward-thigh*thigh-shin*shin)/(2*thigh*shin),-1,1))
  const tilt=atan2(forward,down)+atan2(shin*sin(bend),thigh+shin*cos(bend))
  hip.rotation.x=(PI/2-tilt)*(1-settle)
  knee.rotation.x=lerp(bend-PI/2,knee.rotation.x,settle)
  boot.rotation.x=lerp(tilt-bend+toe,boot.rotation.x,settle)
  for(const joint of [knee,boot]) {
    joint.rotation.y*=settle
    joint.rotation.z*=settle
  }
}

export function walkIn(rig,arrival) {
  const {body,torso,head,limbs,seat}=rig
  const {steps,gather,last,age,z,sit}=arrival
  const phase=steps*PI
  const stride=(1-gather)*smoothstep(steps,0,.5)
  const weight=sin(phase)*stride
  const plant=cos(phase)*stride
  const height=lerp(.818-.028*cos(2*phase)*stride,.124,sit)
  const brace=smoothstep(age,4.9,5.6)*(1-smoothstep(age,5.6,6.35))
  const settle=smoothstep(age,5.88,6.38)
  body.position.set(lerp(.69,seat,smoothstep(age,5.5,6.4)),(height-.124)*body.scale.y,z)
  body.rotation.y*=sit
  torso.rotation.x+=.066*(1-sit)+.34*brace
  torso.rotation.y+=.12*plant
  torso.rotation.z+=.068*weight
  head.rotation.x+=.16*(1-sit)-.13*brace
  head.rotation.y-=.08*plant
  head.rotation.z-=.035*weight
  for(let i=0;i<2;i++) {
    const limb=limbs[i], side=2*i-1
    const {shoulder,elbow}=limb
    shoulder.rotation.x=lerp(.13-side*.56*plant-.74*brace,shoulder.rotation.x,settle)
    shoulder.rotation.z=lerp(side*(.29+.29*brace),shoulder.rotation.z,settle)
    elbow.rotation.x=lerp(-.32-.25*brace,elbow.rotation.x,settle)
    elbow.rotation.z=lerp(-side*.22,elbow.rotation.z,settle)

    const cycle=(steps+i)%2
    const swing=cycle>1?sin(PI*(cycle-1))**2:0
    // Stop over the planted inside boot with a shorter final step.
    const foot=steps>=9 ? (i?last:lerp(-.22,0,gather)) :
      cycle<=1 ? .22-.44*cycle : lerp(-.22,.22,smoothstep(cycle,1,2))
    // Ease each boot over the lip before letting the shins swing down.
    const out=smoothstep(age,4.94+i*.14,5.62+i*.14)
    const drop=smoothstep(age,5.65+i*.09,6.15)
    const forward=lerp(foot,.405,out)
    const ankle=lerp(.206+.145*swing+.105*sin(PI*out),-.214,drop)
    leg(limb,height-ankle,forward,.32*swing,settle)
  }
}
