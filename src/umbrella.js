import { BufferGeometry, Float32BufferAttribute, DoubleSide, CylinderGeometry } from 'three'

// An offset stand keeps the shaft behind both seats and the front open
// above their hands. Each fabric panel bows between two sprung ribs.
export function umbrella(pier,{joint,mesh,tube,paint,brass,iron,oval,ring}) {
  const stand=joint(pier,0,0,-.71)
  stand.name='umbrella'
  const top=2.41, radius=1.64
  const shaft=mesh(stand,new CylinderGeometry(.019,.027,top,16),iron,0,top/2,0)
  mesh(stand,new CylinderGeometry(.067,.104,.115,20),brass,0,.057,0)
  oval(stand,brass,0,.16,0,.038,.065,.038)
  const slider=joint(stand,0,0,0)
  for(const y of [1.84,2.24]) oval(slider,brass,0,y,0,.038,.065,.038)
  const canopy=joint(slider,0,top,.36)
  tube(slider,iron,.023,[[0,1.84,0],[0,2.01,.01],[0,2.18,.31],[0,top,.36]])
  stand.setHeight=standing=>{
    const rise=standing*.94
    slider.position.y=rise
    shaft.position.y=(top+rise)/2
    shaft.scale.y=1+rise/top
  }
  oval(canopy,brass,0,.028,0,.045,.087,.045)
  ring(canopy,brass,0,.128,0,.045,.009)
  const silk=['#286584','#284670'].map(color=>paint(color,5))
  for(const cloth of silk) cloth.side=DoubleSide
  const hem=paint('#ffbb66',4), stars=paint('#ffca80',3)
  const count=12, span=2*Math.PI/count
  function point(t,u) {
    const arch=Math.sin(Math.PI*u)
    const r=radius*t*(1-.055*arch*t)
    const angle=(u-.5)*span
    return [r*Math.sin(angle),-.25*t-.47*t*t+.096*t*arch,r*Math.cos(angle)]
  }
  const vertices=[],uv=[],faces=[]
  for(let j=0;j<=16;j++) for(let i=0;i<=12;i++) {
    vertices.push(...point(j/16,i/12))
    uv.push(i/12,j/16)
    const k=j*13+i
    if(j<16 && i<12) faces.push(k,k+13,k+1,k+1,k+13,k+14)
  }
  const panel=new BufferGeometry()
  panel.setAttribute('position',new Float32BufferAttribute(vertices,3))
  panel.setAttribute('uv',new Float32BufferAttribute(uv,2))
  panel.setIndex(faces)
  panel.computeVertexNormals()
  const line=f=>Array.from({length:9},(_,i)=>f(i/8))
  for(let i=0;i<count;i++) {
    const wedge=joint(canopy,0,0,0)
    wedge.rotation.y=span*i
    mesh(wedge,panel,silk[i%2],0,0,0)
    tube(wedge,brass,.007,line(t=>point(t,0)))
    tube(wedge,hem,.009,line(u=>point(1,u)))
    tube(wedge,hem,.003,line(u=>point(.947,u)))
    tube(wedge,iron,.008,[[0,-.24,0],point(.54,0)])
    oval(wedge,hem,...point(1,0),.021,.027,.021)
    for(const u of [.23,.5,.77]) {
      const size=u===.5?.047:.022
      const p=point(u===.5?.824:.873,u)
      oval(wedge,stars,...p,.008,size,.01).rotation.x=-.99
      oval(wedge,stars,...p,size*.67,.009,.009)
    }
  }
  return stand
}
