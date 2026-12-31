import * as THREE from 'three'
import { completeLook } from './looks.js'
import { keeperMotion } from './keeper-motion.js'

const {PI,sin,cos}=Math
const heightScale=height=>height==='short' ? .86 : height==='tall' ? 1.14 : 1

// Sweep an elliptical section along a lock of hair or a strip of cloth.
// Each control point supplies x, y, z, width and depth. The section stays
// facing forward even when the centreline curls back on itself.
function sweep(points,rings=24,sides=16) {
  const path=new THREE.CatmullRomCurve3(points.map(([x,y,z])=>new THREE.Vector3(x,y,z)))
  const profile=new THREE.CatmullRomCurve3(points.map((p,i)=>new THREE.Vector3(p[3],p[4],i)))
  const geometry=new THREE.BufferGeometry()
  const position=new THREE.BufferAttribute(new Float32Array((sides+1)*(rings+1)*3),3)
  const uv=new THREE.BufferAttribute(new Float32Array(position.count*2),2)
  const index=[]
  const z=new THREE.Vector3(0,0,1)
  for(let j=0;j<=rings;j++) {
    const t=j/rings, center=path.getPoint(t), size=profile.getPoint(t)
    const along=path.getTangent(t)
    const across=new THREE.Vector3().crossVectors(z,along).normalize()
    const depth=new THREE.Vector3().crossVectors(along,across)
    for(let i=0;i<=sides;i++) {
      const u=i/sides, a=u*2*PI, k=j*(sides+1)+i
      const p=center.clone().addScaledVector(across,cos(a)*size.x).addScaledVector(depth,sin(a)*size.y)
      position.setXYZ(k,p.x,p.y,p.z)
      uv.setXY(k,u,t)
      if(i<sides && j<rings) index.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1)
    }
  }
  geometry.setAttribute('position',position)
  geometry.setAttribute('uv',uv)
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export function wanderer(pier,uniforms,parts,index) {
  const {paint,joint,mesh,oval,tube,ring,brass,iron,cord}=parts
  const body=joint(pier,0,0,0)
  body.name=index?'companion':'keeper'
  const coat=paint('#427b80',5), skin=paint('#ffca98',2), hair=paint('#673937',6)
  const hands=paint('#ffca98',9), nose=paint('#ffca98',10), scarf=paint('#ff6944',8), stripe=paint('#ffd490')
  const ink=paint('#211627'), jeans=paint('#3e465f',5), leather=paint('#813e32',5)
  const iris=paint('#381e39',7), cream=paint('#f9dfad'), glint=paint('#fff3da',3)
  function turned(parent,mat,profile,depth=1) {
    const lathe=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),36)
    return mesh(parent,lathe.scale(1,1,depth),mat,0,0,0)
  }
  const torso=joint(body,0,.1,0)
  const metal=paint('#f6b359',4), rim=paint('#493741'), beard=paint('#31242a',6)
  const coatBody=joint(torso,0,0,0), crew=joint(torso,0,0,0)
  const hoodie=joint(torso,0,0,0), varsity=joint(torso,0,0,0)
  const knit=joint(torso,0,0,0)
  turned(torso,hands,[[.135,.46],[.125,.69]])
  // A flared hem, a small fold at the waist and rounded shoulders.
  turned(coatBody,coat,[[0,-.07],[.25,-.06],[.304,-.027],[.315,.02],[.31,.064],
    [.301,.08],[.31,.105],[.301,.17],[.283,.32],[.284,.40],[.26,.465],[.148,.53],[0,.54]],.81)
  tube(coatBody,ink,.007,[[0,.02,.254],[0,.18,.244],[0,.31,.23],[0,.48,.198]])
  for(const y of [.15,.27,.385]) {
    const z=.272-y*.122
    oval(coatBody,iron,0,y,z,.025,.025,.009)
    oval(coatBody,brass,0,y,z+.008,.019,.019,.011)
  }
  // A fitted knit, a loose sweatshirt with a lined hood, and a bomber
  // with contrast sleeves. All share the original shoulder and elbow pivots.
  turned(crew,coat,[[0,0],[.26,.008],[.275,.065],[.266,.25],[.28,.41],[.233,.475],[.134,.52],[0,.52]],.8)
  turned(crew,scarf,[[.166,.505],[.17,.526],[.145,.544],[.122,.54]],.85)
  turned(hoodie,coat,[[0,-.04],[.27,-.02],[.279,.05],[.327,.084],[.314,.32],[.29,.449],[.212,.515],[0,.53]],.83)
  oval(hoodie,coat,0,.403,-.175,.332,.229,.2)
  oval(hoodie,scarf,0,.508,-.19,.295,.13,.182)
  oval(hoodie,coat,0,.164,.237,.191,.097,.046)
  turned(varsity,coat,[[0,-.025],[.275,0],[.277,.06],[.312,.093],[.301,.323],[.287,.437],[.162,.527],[0,.54]],.82)
  turned(varsity,scarf,[[.278,.021],[.282,.045]],.83)
  turned(varsity,scarf,[[.204,.498],[.164,.54],[.143,.543]],.88)
  tube(varsity,scarf,.009,[[0,.06,.235],[0,.153,.257],[0,.338,.249],[0,.49,.161]])
  for(const y of [.12,.21,.3,.39]) oval(varsity,cream,0,y,.266-.06*(y-.12),.015,.015,.012)
  for(const s of [-1,1]) {
    tube(hoodie,scarf,.012,[[s*.051,.534,.139],[s*.091,.44,.229],[s*.073,.31,.263]])
    oval(hoodie,brass,s*.073,.305,.265,.015,.029,.015)
    tube(varsity,scarf,.013,[[s*.136,.126,.233],[s*.186,.196,.202],[s*.213,.228,.178]])
  }
  tube(varsity,cream,.012,[[-.176,.383,.202],[-.139,.314,.223],[-.092,.393,.233]])
  const limbs=[]
  for(const s of [-1,1]) {
    tube(coatBody,coat,.017,[[s*.131,.143,.223],[s*.165,.175,.20],[s*.205,.214,.168]])
    const hip=joint(body,s*.137,.124,0)
    oval(hip,jeans,0,-.002,.21,.133,.119,.232)
    const knee=joint(hip,0,0,.335)
    oval(knee,jeans,0,-.119,0,.113,.229,.111)
    turned(knee,jeans,[[.089,-.273],[.11,-.268],[.112,-.228],[.1,-.217]])
    turned(knee,cream,[[.091,-.345],[.093,-.25]])
    const boot=joint(knee,0,-.344,0)
    boot.name=s<0?'outer boot':'inner boot'
    turned(boot,leather,[[.107,-.129],[.109,-.033],[.121,.01],[.113,.036],[.087,.034]])
    oval(boot,leather,0,-.111,.065,.124,.086,.181)
    oval(boot,ink,0,-.162,.059,.133,.043,.193)
    const trim=ring(boot,cord,0,-.139,.06,.122,.007)
    trim.rotation.x=PI/2
    trim.scale.y=1.46
    for(const side of [-1,1]) {
      tube(boot,cream,.007,[[side*.061,-.006,.101],[side*.04,-.013,.124],
        [0,-.022,.143],[-side*.036,-.032,.161],[-side*.066,-.054,.174]])
      oval(boot,brass,side*.061,-.006,.103,.012,.013,.01)
      oval(boot,brass,side*.066,-.054,.174,.01,.01,.01)
    }
    const shoulder=joint(torso,s*.237,.407,.029)
    const sleeve=oval(shoulder,coat,0,-.087,0,.113,.196,.12)
    const elbow=joint(shoulder,0,-.195,0)
    const lower=oval(elbow,coat,0,-.062,0,.112,.165,.115)
    const cuff=turned(elbow,coat,[[.075,-.199],[.106,-.192],[.107,-.142],[.101,-.134],[.088,-.135]])
    oval(elbow,brass,s*.096,-.166,.035,.015,.015,.012)
    const wrist=joint(elbow,0,-.179,0)
    const palm=oval(wrist,hands,0,-.071,0,.077,.102,.062)
    if(s===1) {
      shoulder.name='inner shoulder'
      palm.name='inner palm'
    }
    oval(wrist,hands,-s*.057,-.047,.036,.037,.054,.037).rotation.z=-s*.44
    const finger=oval(wrist,hands,-s*.033,-.127,.015,.031,.093,.033)
    limbs.push({shoulder,elbow,wrist,hip,knee,boot,palm,finger,sleeve,lower,cuff})
  }

  for(let i=0;i<2;i++) {
    const fold=ring(knit,scarf,0,.493+.076*i,0,.25,.085)
    fold.rotation.set(1.56,.145*(1-2*i),0)
    fold.scale.y=.88
  }
  function scarfEnds(draped) {
    const ends=joint(knit,0,0,0)
    ends.name=draped?'Draped scarf':'Flowing scarf'
    const tails=[]
    for(let i=0;i<2;i++) {
      // A chain of cloth joints carries the knit bands and fringe with the tip.
      const root=draped?joint(ends,-.147+i*.055,.493,.215+i*.042):joint(ends,-.208,.523,-.126-i*.069)
      const chain=[]
      const step=(i ? .083 : .12)*(draped ? .47 : 1)
      let parent=root
      for(let j=0;j<6;j++) {
        const segment=joint(parent,j?-step:0,0,0)
        const cloth=turned(segment,scarf,[[.041,-.014],[.065,0],[.069,step*.5],[.064,step],[.041,step+.014]],.44)
        cloth.rotation.z=PI/2
        chain.push(segment)
        parent=segment
      }
      for(const x of [.16,.39]) oval(parent,stripe,-step*x,0,0,.009,.071,.032)
      for(let f=-3;f<=3;f++) oval(parent,scarf,-step-.017,f*.016,0,.042,.007,.01).rotation.z=-f*.06
      tails.push(chain)
    }
    return {ends,tails}
  }
  let flowing, draped

  const head=joint(torso,0,.626,.017)
  oval(head,skin,0,.308,0,.439,.402,.411).name='face'
  oval(head,nose,0,.211,.397,.021,.016,.014)
  const long=joint(head,0,0,0), hoops=joint(head,0,0,0)
  oval(long,hair,0,.401,-.07,.477,.439,.454)
  const eyes=[], specs=joint(head,0,0,0), buns=joint(head,0,0,0), waves=joint(head,0,0,0)
  const round=joint(specs,0,0,0), square=joint(specs,0,0,0)
  const crop=joint(head,0,0,0), ears=joint(head,0,0,0), locks=[]
  for(const s of [-1,1]) {
    oval(ears,hands,s*.425,.237,0,.066,.091,.067)
    oval(ears,paint('#bf6954'),s*.451,.235,.05,.029,.05,.014)
    ring(hoops,metal,s*.446,.15,.065,.049,.01).rotation.y=s*.48
    const socket=joint(head,.161*s,.264,.382)
    socket.rotation.y=.36*s
    const eye=joint(socket,0,0,0)
    oval(eye,iris,0,0,.003,.047,.072,.024)
    oval(eye,glint,-.012,.023,.026,.014,.017,.006)
    oval(eye,glint,.015,-.026,.025,.006,.006,.003)
    const lid=tube(socket,ink,.007,[[-.044,-.005,.012],[0,.01,.016],[.044,-.005,.012]])
    const brow=joint(head,s*.167,.376,.38)
    tube(brow,hair,.009,[[-.058,0,0],[-.034,.01,.008],[-.009,.014,.01],[.024,.011,.009],[.057,0,0]])
    eyes.push({eye,lid,brow})
    ring(round,rim,s*.163,.265,.411,.122,.011).rotation.y=.26*s
    const frame=joint(square,s*.163,.265,.411)
    frame.rotation.y=.26*s
    tube(frame,rim,.014,[[-.12,.048,0],[-.108,.088,0],[0,.096,.003],[.108,.088,0],
      [.12,.048,0],[.107,-.065,0],[.082,-.088,0],[0,-.093,.003],[-.082,-.088,0],
      [-.107,-.065,0],[-.12,.048,0]])
    oval(specs,brass,s*.283,.28,.383,.015,.013,.014)
    tube(specs,rim,.009,[[s*.28,.275,.381],[s*.386,.278,.258],[s*.44,.279,.022]])

    // The hairline hugs the temple. Loose ends rotate from their roots.
    mesh(long,sweep([[s*.285,.657,.176,.036,.048],[s*.374,.53,.183,.093,.122],
      [s*.407,.36,.16,.069,.096],[s*.391,.22,.164,.001,.001]]),hair,0,0,0)
    const bun=joint(buns,s*.387,.695,-.128)
    bun.rotation.z=-s*.73
    oval(bun,hair,0,0,0,.201,.185,.193)
    for(let i=-1;i<=1;i++) oval(bun,hair,0,i*.07,.013,.207-.024*i*i,.098,.19-.023*i*i).rotation.z=-.24*s
    ring(bun,scarf,0,-.133,0,.155,.021).rotation.x=PI/2
    for(let i=0;i<4;i++) {
      const lock=joint(waves,s*(.355-.044*i),.5,.03-i*.133)
      mesh(lock,sweep([[0,0,0,.074,.091],[s*.044,-.20,.022,.1,.131],
        [s*.014,-.421,.014,.115,.133],[s*.105,-.633-i*.024,-.017,.087,.087],
        [s*.09,-.718-i*.024,-.006,.052,.054],[s*.02,-.796-i*.024,.006,.001,.001]]),hair,0,0,0)
      locks.push(lock)
    }
    mesh(crop,sweep([[s*.28,.52,-.05,.121,.131],[s*.364,.335,-.083,.101,.132],
      [s*.448,.22,-.113,.043,.078],[s*.502,.239,-.118,.001,.001]]),hair,0,0,0)
  }
  // Layer the back over the nape. Keep the ends behind the scarf as the
  // head turns, and stagger their lengths like the waves at the temples.
  for(let i=-2;i<=2;i++) {
    const lock=joint(waves,i*.089,.558,-.397+.012*i*i)
    const end=-.954+.016*i*i
    mesh(lock,sweep([[0,0,0,.065,.061],[.019,-.182,-.054,.11,.086],
      [-.026,-.4,-.014,.11,.098],[.042,-.623,-.049,.105,.099],
      [-.012,end+.114,-.084,.081,.071],[-.058,end,-.048,.001,.001]]),hair,0,0,0)
    locks.push(lock)
  }
  tube(specs,rim,.011,[[-.049,.27,.441],[0,.287,.455],[.049,.27,.441]])
  const smile=joint(head,0,.146,.376)
  tube(smile,ink,.007,[[-.052,.009,.003],[-.03,-.003,.002],[0,-.009,0],[.03,-.003,.002],[.052,.009,.003]])
  const fringe=joint(head,0,.768,.113)
  for(const points of [
    [[.072,0,0,.064,.076],[-.089,-.026,.094,.103,.13],[-.246,-.141,.17,.126,.124],[-.336,-.302,.179,.063,.064],[-.39,-.34,.153,.001,.001]],
    [[.14,-.015,0,.051,.06],[.037,-.051,.156,.11,.135],[-.077,-.171,.227,.091,.098],[-.21,-.275,.241,.001,.001]],
    [[.127,-.008,.018,.046,.061],[.142,-.103,.177,.097,.124],[.077,-.221,.253,.061,.072],[-.026,-.284,.272,.001,.001]],
    [[.111,-.009,.037,.054,.073],[.254,-.083,.145,.098,.121],[.303,-.212,.186,.084,.094],[.369,-.313,.162,.001,.001]]
  ]) mesh(fringe,sweep(points),hair,0,0,0)
  mesh(crop,sweep([[-.073,.771,.06,.066,.048],[-.034,.858,.017,.044,.036],[.076,.884,.048,.001,.001]]),hair,0,0,0)
  const shape=new THREE.Shape()
  for(let i=0;i<10;i++) {
    const r=i%2?.036:.077, a=i*PI/5
    shape[i?'lineTo':'moveTo'](r*sin(a),r*cos(a))
  }
  shape.closePath()
  const pin=mesh(head,new THREE.ExtrudeGeometry(shape,{depth:.012,bevelThickness:.006,bevelSize:.005,bevelSegments:3}),metal,-.298,.565,.389)
  pin.rotation.set(-.32,-.55,-.17)
  oval(pin,glint,0,0,.022,.014,.014,.006)

  // Shape a close-fitting shell around the face. The edge curves from
  // the hairline down behind the ears, or around the jaw below the smile.
  function shell(parent,mat,sample) {
    const g=new THREE.PlaneGeometry(1,1,64,24)
    const {position,uv}=g.attributes
    for(let i=0;i<position.count;i++) {
      const [a,p,r]=sample(uv.getX(i),uv.getY(i))
      position.setXYZ(i,.439*r*sin(a)*sin(p),.308+.402*r*cos(p),.411*r*cos(a)*sin(p))
    }
    g.computeVertexNormals()
    return mesh(parent,g,mat,0,0,0)
  }
  const fade=paint('#342535',11)
  fade.uniforms.complexion=skin.uniforms.tint
  const short=shell(head,hair,(u,v)=>{
    const a=(u-.5)*2*PI
    const edge=1.52-.55*cos(a)+.089*cos(4*a)*Math.max(0,cos(a))
    return [a,.001+edge*(1-v),1.02+.066*v]
  })
  const curls=joint(head,0,0,0), quiff=joint(head,0,0,0), part=joint(head,0,0,0)
  for(let row=0;row<3;row++) {
    const count=[15,10,4][row]
    for(let i=0;i<count;i++) {
      const a=i*2*PI/count+.37*row, r=[.374,.266,.103][row]
      const size=.113+.018*sin(i*31+row)
      oval(curls,hair,r*sin(a),.583+row*.096+.026*sin(5*a),r*cos(a)-.036,size,.129,size)
    }
  }
  for(let i=-2;i<=2;i++) {
    const x=i*.096, y=.773-i*i*.024
    mesh(quiff,sweep([[x,.56,.19,.06,.07],[x-.038,.658,.261,.109,.113],
      [x+.065,y,.183,.112,.13],[x+.132,y-.015,.046,.068,.092],[x+.126,y-.15,-.071,.002,.002]]),hair,0,0,0)
  }
  for(const s of [-1,1]) for(let i=0;i<3;i++) {
    const d=i*.107
    mesh(part,sweep([[-.115,.713,.151-d,.04,.048],[-.1+s*.128,.707,.244-d,.094,.107],
      [s*.306,.6,.235-d,.09,.103],[s*.405,.464,.118-d,.06,.07],[s*.41,.37,-d,.001,.001]]),hair,0,0,0)
  }
  const moustache=joint(head,0,0,0)
  for(const s of [-1,1]) mesh(moustache,sweep([[0,.184,.397,.012,.01],
    [s*.042,.181,.399,.018,.015],[s*.086,.173,.391,.017,.014],[s*.125,.177,.382,.001,.001]]),beard,0,0,0)
  const goatee=shell(head,beard,(u,v)=>{
    const a=(u-.5)*(.57+.38*(1-v))
    return [a,2.13+.52*(1-v)+.07*(2*u-1)**2,1+.095*sin(PI*v)]
  })
  const jaw=shell(head,beard,(u,v)=>{
    const a=(u-.5)*3.08
    const edge=2.025+.21*Math.exp(-a*a*6)-.57*Math.pow(Math.abs(a)/1.54,3)
    return [a,edge*v+(PI-.001)*(1-v),1+.035*sin(v*PI)+.09*(1-v)]
  })
  const hit=new THREE.Raycaster()
  const rig={pier,body,torso,head,smile,eyes,limbs,fringe,locks,buns}
  const motion=keeperMotion(rig,uniforms,index)
  return {
    body,rig,
    dress(style,seat,partner) {
      style=completeLook(style,index)
      const size=heightScale(style.height)
      rig.seat=seat
      body.position.x=seat||0
      // Mirror the waving arm so the inner hands stay free.
      body.scale.set(index?-1:1,size,1)
      // Height comes from the seated body and legs. Keep faces and glasses round.
      head.scale.y=1/size
      body.rotation.y=seat ? -Math.sign(seat)*.09 : 0
      const pitch=partner?Math.atan2(.726*(size-heightScale(partner.height)),2*Math.abs(seat)):0
      motion.configure(style.mood,seat!==0,pitch)
      for(const [material,key] of [[jeans,'jeans'],[leather,'boots'],[metal,'metal'],[rim,'rim'],[beard,'beard'],
        [iris,'eyes'],[fade,'hair'],[coat,'coat'],[skin,'skin'],[hands,'skin'],[nose,'skin'],[hair,'hair'],[scarf,'scarf']])
        material.uniforms.tint.value.set(style[key]).convertLinearToSRGB()
      buns.visible=style.cut==='Buns'
      waves.visible=style.cut==='Waves'
      ears.visible=!waves.visible
      crop.visible=style.cut==='Crop'
      long.visible=fringe.visible=buns.visible || waves.visible || crop.visible
      short.visible=!long.visible && style.cut!=='Shaved'
      short.material=['Fade','Quiff','Curls'].includes(style.cut)?fade:hair
      quiff.visible=style.cut==='Quiff'
      curls.visible=style.cut==='Curls'
      part.visible=style.cut==='Part'
      pin.visible=style.pin
      pin.position.set(long.visible ? -.298 : -.26,.565,
        curls.visible ? .392 : long.visible ? .389 : part.visible ? .352 : quiff.visible ? .329 : .221)
      pin.rotation.x=curls.visible ? 0 : part.visible ? -.1 : -.32
      jaw.visible=style.facial==='Beard'
      goatee.visible=style.facial==='Goatee'
      moustache.visible=style.facial!=='Clean'
      specs.visible=style.frames!=='None'
      round.visible=style.frames==='Round'
      square.visible=style.frames==='Square'
      hoops.visible=style.hoops
      knit.visible=style.wrap!=='None'
      rig.draped=style.wrap==='Draped'
      if(knit.visible) {
        const scarf=rig.draped?(draped??=scarfEnds(true)):(flowing??=scarfEnds(false))
        rig.tails=scarf.tails
        if(draped) draped.ends.visible=rig.draped
        if(flowing) flowing.ends.visible=!rig.draped
      } else rig.tails=null
      crew.visible=style.top==='Crewneck'
      hoodie.visible=style.top==='Hoodie'
      varsity.visible=style.top==='Varsity'
      coatBody.visible=style.top==='Coat'
      for(const {sleeve,lower,cuff} of limbs) {
        sleeve.material=lower.material=varsity.visible?scarf:coat
        cuff.material=crew.visible?scarf:coat
        sleeve.scale.x=hoodie.visible ? .133 : crew.visible ? .098 : .113
        lower.scale.x=hoodie.visible ? .129 : crew.visible ? .096 : .112
      }
    },
    contains(camera,ray) {
      hit.set(camera.position,ray)
      return hit.intersectObject(body,true).some(({object})=>{
        for(let node=object;node!==body;node=node.parent) if(!node.visible) return false
        return true
      })
    },
    ...motion
  }
}
