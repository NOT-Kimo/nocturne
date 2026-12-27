// Compose to the instant a shell opens, then work backwards to its launch.
// Positions and radii are fractions of the distance to the launch barges.
export function flightTime(height,shape) {
  return shape==='pearl' ? .64+1.7*height : .94+2.08*height
}

export const score=[]
function burst(at,x,height,radius,color,shape='sphere',origin=x*.82) {
  score.push([at-flightTime(height,shape),x,height,radius,color,shape,origin])
}
function pair(at,x,height,radius,left,right,shape,delay=.12) {
  burst(at,-x,height,radius,left,shape)
  burst(at+delay,x,height,radius,right,shape)
}
// A low fan of quick stars beneath the slower, higher shells.
function fan(at,count,step,colors,reverse=false) {
  for(let i=0;i<count;i++) {
    const x=(2*i/(count-1)-1)*(reverse?-.88:.88)
    const h=.135+.065*(1-Math.abs(x))
    burst(at+i*step,x,h,.06+.014*(i%2),colors[i%colors.length],'pearl',.55*x)
  }
}
const gold=['apricot','honey']
const garden=['rose','apricot','honey','jade','lilac']

// Piano and guitar. Two outward salvos answer the opening gold shell.
burst(1.73,-.28,.365,.19,'honey','willow')
pair(2.35,.68,.235,.117,'apricot','rose')
burst(3.44,.32,.395,.174,'rose')
fan(3.8,7,.21,gold)
pair(5.84,.52,.33,.157,'lilac','jade','ring',.32)
burst(6.84,0,.245,.137,'apricot')
pair(7.65,.79,.26,.12,'rose','honey')
burst(8.47,-.33,.414,.18,'honey','willow')
burst(9.12,.4,.36,.17,'apricot','willow')
fan(9.65,7,.19,garden,true)
pair(11.26,.61,.336,.171,'jade','rose')
burst(12.36,0,.32,.15,'lilac','ring')

// Cello entrance. Let the higher shells climb through a travelling wave.
for(let i=0;i<5;i++) {
  burst(13.28+i*.46,(i-2)*.39,.394-.064*Math.abs(i-2),.139,garden[i])
}
pair(15.86,.51,.408,.186,'honey','apricot','willow',.4)
fan(16.45,7,.16,gold)
burst(18.12,.13,.305,.168,'rose')
pair(18.96,.73,.264,.132,'lilac','jade')
pair(19.88,.36,.407,.168,'apricot','rose','ring',.22)
fan(20.68,7,.16,garden)
pair(22,.69,.32,.154,'rose','honey')
burst(22.93,0,.37,.208,'apricot','willow')

// Strings open up. Crossing fans and a rising succession of paired blooms.
pair(23.95,.49,.26,.127,'jade','lilac','ring')
fan(24.46,9,.13,gold,true)
pair(25.28,.77,.36,.15,'rose','apricot')
pair(26.02,.29,.42,.17,'honey','rose')
burst(26.85,0,.24,.125,'jade','ring')
pair(27.46,.56,.338,.164,'lilac','jade')
fan(27.92,9,.115,garden)
pair(28.94,.81,.303,.136,'apricot','rose')
pair(29.56,.4,.39,.172,'rose','honey')

// The orchestra peaks at 30.5s. Rain down through the last piano chord.
burst(30.48,0,.402,.226,'honey','willow')
pair(30.55,.66,.382,.178,'apricot','honey','willow')
fan(30.92,9,.085,gold,true)
pair(31.94,.86,.218,.11,'jade','lilac')
pair(32.32,.38,.287,.148,'apricot','rose','ring')
pair(33.38,.62,.342,.174,'honey','apricot','willow',.08)
burst(34.56,0,.366,.23,'honey','willow')
score.sort((a,b)=>a[0]-b[0])
