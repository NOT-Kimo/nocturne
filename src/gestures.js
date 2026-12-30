import { MathUtils, Quaternion, Vector3 } from 'three'

const {lerp,smoothstep}=MathUtils
const down=new Vector3(0,-1,0)

// Work in the mirrored torso's coordinates so +X is always the inside arm.
// Aim the palm first, then bend the elbow below the shoulder-wrist line.
function reach(rig,target,axis,weight) {
  const {shoulder,elbow,wrist,sleeve}=rig.limbs[1]
  const palm=rig.torso.worldToLocal(rig.pier.localToWorld(target))
  const end=palm.addScaledVector(axis,-.071).sub(shoulder.position)
  const length=end.length()
  const along=end.normalize()
  const bend=new Vector3(.28,-1,-.5)
  bend.addScaledVector(along,-bend.dot(along)).normalize()
  const upper=Math.max(.195,length-.174)
  const across=(upper*upper+length*length-.179**2)/(2*length)
  const joint=bend.multiplyScalar(Math.sqrt(Math.max(0,upper*upper-across*across)))
    .addScaledVector(along,across)
  const arm=new Quaternion().setFromUnitVectors(down,joint.clone().normalize())
  const forearm=new Quaternion().setFromUnitVectors(down,along.multiplyScalar(length).sub(joint).normalize())
  const hand=new Quaternion().setFromUnitVectors(down,axis)
  hand.multiply(new Quaternion().setFromAxisAngle(down,-2.13))
  shoulder.quaternion.slerp(arm,weight)
  elbow.quaternion.slerp(arm.invert().multiply(forearm),weight)
  wrist.quaternion.slerp(forearm.invert().multiply(hand),weight)
  const extension=weight*(upper-.195)
  elbow.position.y=-.195-extension
  sleeve.position.y=-.087-extension/2
  sleeve.scale.y=.196+extension/2
}

// These joints are layered on top of the idle performance. Reset even when
// a new invitation reuses the same bodies, including a return to Solo.
export function resetPose({body,seat,head,limbs,buns}) {
  body.position.set(seat,0,0)
  body.rotation.y=-Math.sign(seat)*.09
  for(const {hip} of limbs) hip.rotation.x=0
  head.position.set(0,.626,.017)
  const {shoulder,elbow,sleeve}=limbs[1]
  shoulder.position.set(.237,.407,.029)
  elbow.position.y=-.195
  sleeve.position.y=-.087
  sleeve.scale.y=.196
  buns.children[1].position.set(.387,.695,-.128)
}

function rest(a,b,weight) {
  // Let the shorter Keeper lean. Their cheek follows the *other* animated
  // shoulder, including its breathing and the seated height of both rigs.
  const [lean,host]=a.body.scale.y<=b.body.scale.y?[a,b]:[b,a]
  const shoulder=host.limbs[1].shoulder
  shoulder.position.lerp(new Vector3(.316,.46,.075),weight)
  for(const rig of [lean,host]) {
    const resting=rig===lean
    const {torso,head,buns,locks}=rig
    torso.rotation.x=lerp(torso.rotation.x,resting ? .22 : -.07,weight)
    torso.rotation.y*=1-weight
    torso.rotation.z=lerp(torso.rotation.z,resting ? -.19 : .24,weight)
    head.rotation.x=lerp(head.rotation.x,resting ? -.14 : .07,weight)
    head.rotation.y=lerp(head.rotation.y,resting ? -.15 : .12,weight)
    head.rotation.z=lerp(head.rotation.z,resting ? -.46 : .18,weight)
    // Sweep long locks behind the collar and tuck the inside bun up.
    buns.children[1].position.lerp(new Vector3(.29,.765,-.268),weight)
    for(let j=0;j<locks.length;j++) {
      if(j>=4 && j<8) locks[j].rotation.x+=weight*.49
      if(resting) locks[j].rotation.z+=weight*.13
    }
    if(resting && weight>.76) for(const {eye,lid} of rig.eyes) {
      eye.visible=false
      lid.visible=true
    }
  }
  const cheek=host.pier.worldToLocal(shoulder.getWorldPosition(new Vector3()))
  cheek.x+=Math.sign(lean.body.position.x)*.412
  cheek.y+=.29-.34*(host.body.scale.y-lean.body.scale.y)
  cheek.z+=.116
  const center=lean.torso.worldToLocal(lean.pier.localToWorld(cheek))
  const offset=new Vector3(0,.308*lean.head.scale.y,0).applyQuaternion(lean.head.quaternion)
  lean.head.position.lerp(center.sub(offset),weight)
  const lap=new Vector3(Math.sign(host.body.position.x)*.188,.213*host.body.scale.y,.278)
  reach(host,lap,new Vector3(-.24,-.72,.65).normalize(),weight)
}

export function pairPose(a,b,pose,attention,age,reduced,lantern,arrival=null) {
  // At the narrow seats they make room for each other before leaning in.
  if(pose==='shoulder') {
    const upright=.156*(arrival?smoothstep(arrival.age,4.86,6.15):1)
    a.torso.rotation.z+=upright
    b.torso.rotation.z+=upright
  }
  if(arrival && !arrival.joined) return
  const wish=age!==null
  const ready=wish ? (reduced?1:smoothstep(age,0,.9)*(1-smoothstep(age,5,6.2))) : 0
  const cup=wish ? (reduced?1:ready*(1-smoothstep(age,2.25,3.26))) : 0
  const lift=wish && !reduced?smoothstep(age,1.2,2.4):0
  const lap=.26*(a.body.scale.y+b.body.scale.y)/2
  const y=lap+.11*lift
  const z=.362+.088*lift
  if(wish) {
    const flight=reduced?0:Math.max(0,age-2.1)
    const travel=flight-.7*(1-Math.exp(-flight/.7))
    // Clear the brim before the breeze carries the lantern toward the
    // moon's bearing, away from the dock in the narrow Sea shot.
    const drift=lerp(-.12,.29,smoothstep(travel,1.4,4.5))
    lantern.set((drift+.04*Math.sin(flight))*travel,y+.202+.48*travel,z+.68*travel)
    a.pier.localToWorld(lantern)
  }
  if(pose==='shoulder') rest(a,b,(arrival?.rest??1)*(1-attention)*(1-ready))
  for(const rig of [a,b]) {
    const side=Math.sign(rig.body.position.x)
    if(ready) {
      const glance=smoothstep(age,2,4.3)
      rig.head.rotation.x=lerp(rig.head.rotation.x,reduced ? .2 : .27-.72*glance,ready)
      rig.head.rotation.y=lerp(rig.head.rotation.y,.32,ready)
      rig.torso.rotation.y=lerp(rig.torso.rotation.y,.18,ready)
      rig.limbs[1].shoulder.position.z+=.085*cup
    }
    if(pose==='hands' || cup) {
      const palm=new Vector3(side*.049,lap+side*.02,.323+side*.038)
      palm.lerp(new Vector3(side*.112,y,z),cup)
      const axis=new Vector3(.9,-.07,.38).lerp(new Vector3(.35,.08,.93),cup).normalize()
      reach(rig,palm,axis,pose==='hands'?(arrival?.joined??1):cup)
    }
  }
}
