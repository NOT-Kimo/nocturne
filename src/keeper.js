import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { wanderer } from './wanderer.js'
import { pairPose,resetPose } from './gestures.js'
import { umbrella } from './umbrella.js'
import { walkIn } from './arrival.js'

const {sin,PI}=Math
export const pierYaw=PI-.36
export const deckHeight=4.7

// The little stage uses metres relative to the edge of the pier, with +Z
// towards the water. Only create its geometry when someone visits the pier.
export function makeKeeper(uniforms) {
  const pier=new THREE.Group()
  pier.position.set(0,deckHeight,-14)
  pier.scale.setScalar(3.65)
  pier.rotation.y=pierYaw
  const lamp=new THREE.Vector3(.84,.24,.025)
  const flame={value:pier.localToWorld(lamp.clone())}
  const wish={value:new THREE.Vector4()}
  const lantern=new THREE.Vector3()
  const seatOffset={value:0}
  const visitor={value:new THREE.Vector2()}
  const ball=new THREE.SphereGeometry(1,32,22)
  const smoothBall=new THREE.SphereGeometry(1,72,48)
  const smallBall=new THREE.SphereGeometry(1,16,12)
  const materials=new Map()
  // Keep the lamp local to the pier. The boat's lighting and shadow pass
  // stay independent. Like the sky, output directly in display space.
  function paint(color,kind=0,owner='stage') {
    const id=owner+':'+color+':'+kind
    if(!materials.has(id)) materials.set(id,new THREE.ShaderMaterial({
      uniforms:{
        tint:{value:new THREE.Color(color).convertLinearToSRGB()}, kind:{value:kind},
        flame,wish,seatOffset,visitor,uDay:uniforms.uDay,uStrike:uniforms.uStrike,uMoonlight:uniforms.uMoonlight,
        uEclipse:uniforms.uEclipse,uTime:uniforms.uTime,uNoise:uniforms.uNoise
      },
      vertexShader:`
        varying vec3 point, norm, local;
        varying vec2 st;
        void main(){
          st=uv;
          vec4 vertex=vec4(position,1.);
          vec3 direction=normal;
          #ifdef USE_INSTANCING
            vertex=instanceMatrix*vertex;
            direction=mat3(instanceMatrix)*direction;
          #endif
          point=(modelMatrix*vertex).xyz;
          norm=(vec4(normalMatrix*direction,0.)*viewMatrix).xyz;
          local=position;
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
      fragmentShader:`
        varying vec3 point,norm,local;
        varying vec2 st;
        uniform vec3 flame,tint,complexion;
        uniform vec2 visitor;
        uniform float kind,uDay,uMoonlight,uTime,uEclipse,seatOffset;
        uniform vec4 uStrike,wish;
        uniform sampler2D uNoise;
        void main(){
          vec3 n=normalize(norm), v=normalize(cameraPosition-point);
          vec3 delta=flame-point, l=normalize(delta);
          float d=dot(delta,delta);
          float moon=uMoonlight*(1.-uEclipse*.85);
          float flicker=1.+.026*sin(uTime*5.)+.018*sin(uTime*13.);
          float night=mix(moon,1.,uDay);
          float key=max(0.,dot(n,vec3(-.48,.74,-.46)));
          float rim=pow(1.-clamp(dot(n,v),0.,1.),2.6);
          vec3 light=vec3(.34,.38,.52)*(.84+.27*n.y+.16*night);
          light+=vec3(.35,.5,.77)*key*night+uDay*vec3(.41,.34,.24)+uStrike.z*.45;
          vec3 gold=vec3(1.,.625,.30)*flicker*(1.-.53*uDay);
          light+=gold*(.21+max(0.,dot(n,l)*.78+.22))*3.2/(1.+d*.38);
          vec3 dye=tint;
          if(kind==1.){
            // Warped fibres along the planks, varying from board to board.
            vec2 uv=vec2(local.x*.045+point.y,local.z*.72+point.z*.058);
            uv.y+=.075*sin(uv.x*42.)+.025*sin(uv.x*111.);
            dye*=.45+.58*texture2D(uNoise,uv*vec2(.38,.16)).r+.45*texture2D(uNoise,uv).r;
            vec2 offset=point.xz-vec2(0.,-14.);
            vec2 axis=vec2(cos(${pierYaw}),-sin(${pierYaw}));
            vec2 deck=vec2(dot(offset,axis),dot(offset,vec2(-axis.y,axis.x)));
            vec2 a=deck+vec2(seatOffset,0.), b=deck-visitor;
            light*=.69*(1.-.83*exp(-min(dot(a,a),dot(b,b))*.68));
            light*=1.-.56*exp(-dot(delta.xz,delta.xz)*3.);
            float edge=smoothstep(.118,.149,abs(local.z));
            dye*=1.-.21*edge*max(n.y,0.);
            rim*=.12;
          }
          if(kind==2.){
            vec2 cheek=vec2(abs(local.x)-.575,local.y+.266);
            float blush=.67*exp(-dot(cheek,cheek*vec2(13.,38.)))*max(0.,local.z);
            dye=mix(dye,dye*vec3(1.08,.53,.59)+vec3(.09,0.,.02),blush);
            vec2 f=cheek*vec2(1.,.9);
            float freckles=min(length(f-vec2(.005,.063)),min(length(f-vec2(.065,.024)),length(f-vec2(-.064,.03))));
            dye*=1.-.30*blush*(1.-smoothstep(.011,.024,freckles));
            light*=1.-.42*smoothstep(.12,.52,local.y+.068*sin(local.x*7.));
            light+=vec3(.31,.21,.15);
            light/=max(vec3(1.),light*.46+.53);
            light+=vec3(.12,.083,.066)*(1.-smoothstep(.26,.66,dye.g));
          }
          if(kind==9.){
            light+=vec3(.32,.21,.14);
            light=min(light,vec3(1.32));
          }
          if(kind==10.){
            light=vec3(.87,.67,.61)+.16*n.y+vec3(.17,.06,.03)*max(0.,dot(n,l));
            rim*=.05;
          }
          if(kind==5. || kind==8.){
            float grain=texture2D(uNoise,local.xy*.28+local.z*.09).r;
            dye*=.9+grain*.20;
            if(kind==8.){
              float rib=st.x*6.28318*80.;
              dye*=.94+.06*sin(rib+1.6*sin(st.y*35.))*(1.-smoothstep(.003,.009,fwidth(st.x)));
            }
          }
          if(kind==11.){
            dye=mix(complexion,tint,smoothstep(-.09,.22,st.y+max(0.,cos((st.x-.5)*6.283))*.153));
            light+=vec3(.18,.13,.12);
          }
          if(kind==6.){
            // A broad satin highlight follows the shape of each lock.
            float comb=texture2D(uNoise,vec2(st.x*.52,st.y*.019)).r;
            float band=pow(max(0.,dot(n,normalize(v+vec3(-.48,1.1,-.42)))),10.);
            dye*=.88+.20*comb;
            light+=vec3(.13,.115,.14)+(.72+.28*comb)*band*vec3(.31,.29,.4);
          }
          vec3 c=dye*light+rim*(.14+key*.65)*vec3(.53,.72,1.)*night;
          vec3 toWish=wish.xyz-point;
          c+=gold*wish.w*(.15+max(0.,dot(n,normalize(toWish))))/(1.+dot(toWish,toWish)*.7);
          c+=gold*rim*max(0.,dot(n,l))*.55;
          if(kind==3.) c=tint*(1.+.28*flicker);
          if(kind==4.) c+=vec3(.45,.24,.08);
          if(kind==7.){
            float iris=1.-smoothstep(.68,.99,length(local.xy));
            float amber=pow(max(0.,-local.y),1.4)*iris;
            c=vec3(.105,.065,.107)+tint*vec3(1.67,1.66,.94)*amber+.26*tint*iris+vec3(.07,.10,.19)*max(0.,local.y)*iris;
          }
          gl_FragColor=vec4(c,1.);
        }`
    }))
    return materials.get(id)
  }
  function place(parent,item,x,y,z) {
    item.position.set(x,y,z)
    parent.add(item)
    return item
  }
  const joint=(p,x,y,z)=>place(p,new THREE.Group(),x,y,z)
  const mesh=(p,g,m,x,y,z)=>place(p,new THREE.Mesh(g,m),x,y,z)
  function oval(p,m,x,y,z,w,h,b) {
    const radius=Math.max(w,h,b)
    const o=mesh(p,radius>.4?smoothBall:radius<.10?smallBall:ball,m,x,y,z)
    o.scale.set(w,h,b)
    return o
  }
  function tube(p,m,r,points) {
    const path=new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a)))
    return mesh(p,new THREE.TubeGeometry(path,points.length*5,r,8),m,0,0,0)
  }
  function ring(p,m,x,y,z,r,b) {
    return mesh(p,new THREE.TorusGeometry(r,b,8,40),m,x,y,z)
  }
  const brass=paint('#f6b359',4), iron=paint('#493741'), cord=paint('#cb9e71')
  const timber=paint('#80604c',1), nail=paint('#403645')
  // One wide landing, then a narrower boardwalk extending behind the camera.
  // Reuse repeated geometry along the walk, including its hardware.
  const batches=new Map()
  function repeat(g,m,x,y,z,rx=0,rz=0) {
    if(!batches.has(g)) batches.set(g,{m,transforms:[]})
    const transform=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,0,rz))
    batches.get(g).transforms.push(transform.setPosition(x,y,z))
  }
  const landing=new RoundedBoxGeometry(4.14,.128,.294,2,.014)
  const plank=new RoundedBoxGeometry(2.94,.128,.294,2,.014)
  const bolt=new THREE.CylinderGeometry(.019,.019,.009,10)
  const post=new THREE.CylinderGeometry(.104,.136,3,20)
  const coil=new THREE.TorusGeometry(.111,.021,8,24)
  const cap=new THREE.CylinderGeometry(.112,.113,.032,20)
  const brace=new THREE.BoxGeometry(.112,1.45,.13)
  const crossbeam=new THREE.BoxGeometry(3.96,.2,.17)
  const sleeper=new THREE.BoxGeometry(2.86,.2,.17)
  const count=56, step=.304, length=count*step
  for(let i=0;i<count;i++) {
    const z=.092-i*step
    repeat(i<9?landing:plank,timber,.012*sin(i*28),-.064,z,0,.0015*sin(i*4))
    for(const x of [-1.14,1.14]) repeat(bolt,nail,x,.002,z)
  }
  for(const side of [-1,1]) {
    mesh(pier,new THREE.BoxGeometry(.16,.195,length),timber,1.14*side,-.197,.24-length/2)
    for(let i=0;i<8;i++) {
      const x=side*(i<2?1.91:1.344), z=-.13-i*step*7
      repeat(post,timber,x,-.98,z)
      repeat(cap,iron,x,.526,z)
      for(const y of [.297,.34,.383]) repeat(coil,cord,x,y,z,PI/2)
      if(side===1) repeat(i<2?crossbeam:sleeper,timber,0,-.21,z)
      repeat(brace,timber,x-side*.48,-.75,z,0,side*.75)
      if(i<7) {
        const end=i===1?side*1.344:x
        tube(pier,cord,.021,[[x,.34,z],[(x+end)/2,.136,z-step*3.5],[end,.34,z-step*7]])
      }
    }
  }
  for(const [g,{m,transforms}] of batches) {
    const objects=new THREE.InstancedMesh(g,m,transforms.length)
    transforms.forEach((matrix,i)=>objects.setMatrixAt(i,matrix))
    pier.add(objects)
  }
  const light=joint(pier,...lamp.toArray())
  oval(light,paint('#fff389',3),0,0,0,.114,.177,.114)
  for(const sign of [-1,1]) {
    mesh(light,new THREE.CylinderGeometry(.143,.163,.06,32),iron,0,.169*sign,0)
    ring(light,brass,0,.14*sign,0,.13,.009).rotation.x=PI/2
    tube(light,iron,.014,[[.12*sign,-.16,0],[.135*sign,0,0],[.12*sign,.16,0]])
  }
  mesh(light,new THREE.CylinderGeometry(.067,.14,.078,24),iron,0,.23,0)
  mesh(light,new THREE.CylinderGeometry(.149,.155,.05,24),iron,0,-.215,0)
  ring(light,brass,0,.30,0,.054,.01)
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(1.55,1.55),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`varying vec2 p;
      void main(){
        p=uv-.5;
        vec4 pos=modelViewMatrix*vec4(0.,0.,0.,1.);
        pos.xy+=position.xy*3.65;
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`varying vec2 p;
      void main(){gl_FragColor=vec4(1.,.42,.11,exp(-length(p)*10.)*.83);}`
  }))
  light.add(glow)

  function createPerson(index) {
    // The palette is per person. Geometry and fixed hardware can be shared.
    return wanderer(pier,uniforms,{
      paint:(color,kind)=>paint(color,kind,index),joint,mesh,oval,tube,ring,brass,iron,cord
    },index)
  }
  const first=createPerson(0)
  let second, paired=false, pose, cover
  return {
    pier,lantern,
    dress(style,partner,seating='side') {
      first.body.visible=!!style
      if(!style) style={cut:'Shaved',hair:'#000000'}
      paired=!!partner
      pose=paired?seating:'side'
      if(paired && !second) second=createPerson(1)
      if(second) second.body.visible=paired
      const wide=paired && (style.cut==='Buns' || partner.cut==='Buns')
      const spacing=!paired ? 0 : pose==='shoulder' ? .456 : wide ? .64 : .57
      first.dress(style,-spacing,partner)
      if(paired) second.dress(partner,spacing,style)
      seatOffset.value=spacing*pier.scale.x
      light.position.x=spacing+(paired ? .92 : .84)
      pier.localToWorld(flame.value.copy(light.position))
    },
    reset(time) {
      first.reset(time)
      second?.reset(time)
    },
    update(t,reduced,moment,age=null,rain=false,arrival=null) {
      if(!paired || reduced) arrival=null
      const wet=paired && (rain || uniforms.uRain?.value>.025)
      if(wet && !cover) cover=umbrella(pier,{joint,mesh,tube,paint,brass,iron,oval,ring})
      if(cover) {
        cover.visible=wet
        cover.setHeight(arrival?THREE.MathUtils.smoothstep(arrival.age,.7,2.85)*(1-arrival.sit):0)
      }
      if(uniforms.uShelter) uniforms.uShelter.value=wet
      wish.value.w=0
      resetPose(first.rig)
      const attention=first.update(t,reduced,paired?moment:null,arrival)
      visitor.value.set(seatOffset.value,0)
      if(!paired) return
      resetPose(second.rig)
      const reply=second.update(t,reduced,moment,arrival)
      if(arrival) {
        walkIn(second.rig,arrival)
        const {x,z}=second.body.position
        visitor.value.set(x,z).multiplyScalar(pier.scale.x)
      }
      pairPose(first.rig,second.rig,pose,Math.max(attention,reply),age,reduced,lantern,arrival)
      if(age!==null) wish.value.set(lantern.x,lantern.y,lantern.z,reduced?1:THREE.MathUtils.smoothstep(age,.6,1.24))
    },
    wave(t) {
      first.wave(t)
      if(paired) second.wave(t+.46)
    },
    look(t,ray) {
      first.look(t,ray)
      if(paired) second.look(t+.16,ray)
    },
    pick(camera,ray) {
      if(first.body.visible && first.contains(camera,ray)) return first
      if(paired && second.contains(camera,ray)) return second
    }
  }
}
