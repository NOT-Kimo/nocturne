import { MathUtils, Vector3 } from 'three'

const {smoothstep,lerp}=MathUtils

// Solar elevation uses the same clock as the sunrise sequence. Daylight and
// evening colour interpolate separately so twilight never passes through noon.
const skies={
  midnight:[0,0,0,0],
  dawn:[13,.83,0,-.072],
  sunrise:[42,1,0,-.035],
  sunset:[32,1,1,.066],
  twilight:[8,.58,1,.098]
}
const names=Object.keys(skies)
export const stormPeriod=54
export const frontPeriod=2*stormPeriod

// Distance at the instant of a strike also determines the delay and filtering
// of its thunder. The last part of the cycle is completely clear.
export function proximity(t) {
  t%=frontPeriod
  return smoothstep(t,5,36)*(1-smoothstep(t,62,88))
}

export function frontAt(t) {
  const phase=t%frontPeriod
  const near=proximity(t)
  const cover=smoothstep(phase,0,29)*(1-smoothstep(phase,68,97))
  const rain=smoothstep(phase,17,43)*(1-smoothstep(phase,60,84))
  const gust=.87+.09*Math.sin(t*.71)+.04*Math.sin(t*1.86)
  const label=phase<18?'Approaching':phase<40?'Rain building':phase<61?'Downpour':
    phase<84?'Receding':phase<97?'Clearing':'Calm'
  return {cover,rain:rain*gust,wind:near*gust,label}
}

export function environment(uniforms) {
  const values={uFog:0,uMoonlight:1,uWind:1,uWaves:1,uWindTime:0,uCloudTime:0,uEvening:0}
  for(const [key,value] of Object.entries(values)) uniforms[key]={value}
  let sky=skies.midnight, start=sky, target='midnight', elapsed=0
  let liveTime=0, windTime=0, cloudTime=0, cycleTime=0
  function update(weather,engaged,dt,reduced,openingGift=false) {
    const levels=weather.levels
    if(engaged) {
      // Shows use their own lighting, weather and wind clocks.
      uniforms.uFog.value=uniforms.uEvening.value=0
      uniforms.uMoonlight.value=uniforms.uWind.value=uniforms.uWaves.value=1
      uniforms.uWindTime.value=uniforms.uTime.value
      uniforms.uCloudTime.value=uniforms.uTime.value
      return null
    }
    if(openingGift) {
      target=weather.time
      start=sky=skies[target]
      cycleTime=0
    }
    if(weather.time!==target) {
      start=sky
      target=weather.time
      elapsed=0
      cycleTime=0
    }
    elapsed+=dt
    const progress=smoothstep(elapsed,0,reduced?1.2:5)
    sky=progress===1?skies[target]:start.map((v,i)=>lerp(v,skies[target][i],progress))
    cycleTime=weather.cycle?cycleTime+dt:0
    if(cycleTime>=30) weather.selectTime(names[(names.indexOf(target)+1)%names.length])

    const live=weather.mode==='live'
    liveTime=live?liveTime+dt:0
    const front=live?frontAt(liveTime):null
    weather.report(front?.label)
    const gust=front?.wind??0
    const motion=dt*(reduced ? .1 : 1)
    const wind=levels.wind*2*(1+.85*gust)
    windTime+=motion*wind
    cloudTime+=motion*levels.drift*2*(1+.85*gust)
    uniforms.uWindTime.value=windTime
    uniforms.uCloudTime.value=cloudTime
    uniforms.uWaves.value=levels.waves*2
    uniforms.uWind.value=wind
    uniforms.uMoonlight.value=levels.moonlight
    uniforms.uEvening.value=sky[2]
    uniforms.uFog.value=Math.min(1,levels.fog+.24*gust)
    return {dawn:sky[0],day:sky[1],azimuth:sky[3],front,liveTime}
  }
  return update
}

// Mix the colour once per frame for the sky, the distant ocean and the boat.
export function seaMist(uniforms) {
  const color=new Vector3(), daylight=new Vector3(), steel=new Vector3()
  const evening=new Vector3(222,121,135), flash=new Vector3(81,94,125)
  uniforms.uMist={value:color}
  return ()=>{
    if(!uniforms.uFog.value) return
    const day=uniforms.uDay.value
    daylight.set(250,183,148).lerp(evening,uniforms.uEvening.value)
    steel.set(74,91,118).addScalar(day*33)
    color.set(38,46,62).addScalar(12*uniforms.uMoonlight.value)
      .lerp(daylight,day).lerp(steel,uniforms.uStorm.value)
      .addScaledVector(flash,uniforms.uStrike.value.z)
  }
}
