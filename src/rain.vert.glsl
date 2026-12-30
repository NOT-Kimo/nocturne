attribute vec4 seed;
uniform vec4 uSwells[SWELL_COUNT],uStrike;
uniform float uWeatherTime,uRain,uPixel,uWind;
uniform bool uFreeWeather,uShelter;
varying vec2 vLocal;
varying vec4 vLife;

void main() {
    vec2 base=seed.xy;
    float angle=6.2831853*base.x/(-base.y*2.6+19.);
    if(uFreeWeather) base=-seed.y*vec2(sin(angle),-cos(angle));
    float range=length(base-cameraPosition.xz);
    float size=fract(seed.z*231.7);
    float period=2.31+.91*seed.w;
    float cycle=uWeatherTime/period+seed.z;
    float age=fract(cycle)*period;
    float activeRain=smoothstep(seed.w*.94,seed.w*.94+.06,uRain);
    vLife=vec4(0.);
    vLocal=position.xy;
    if(activeRain==0. || (IMPACT==1 && (age>.66 || range>55.))) {
        gl_Position=vec4(2.,2.,2.,1.);
        return;
    }
    // New impact positions on successive passes prevent repeated patterns.
    // Falling drops aim for the next impact. The crown uses the last one.
    float landing=floor(cycle)+(IMPACT==1 ? 0. : 1.);
    base+=fract(landing*seed.zw*34.613)*3.-1.5;
    float y=0.;
    vec2 shift=vec2(0.);
    for(int i=0;i<SWELL_COUNT;i++) {
        vec4 w=uSwells[i];
        float k=length(w.xy);
        float phase=dot(w.xy,base)+w.w;
        float a=w.z*(1.-smoothstep(16.,44.,range*k));
        y+=a*sin(phase);
        shift+=.88*w.xy*a*cos(phase)/k;
    }
    vec3 hit=vec3(base.x+shift.x,y,base.y+shift.y);
    vec4 projected=projectionMatrix*viewMatrix*vec4(hit,1.);
    float pixel=max(.001,projected.w*uPixel);
    float offset=uFreeWeather ? 2.*sin(.5*(angle-uStrike.x)) : base.x/(-base.y)-uStrike.x;
    float lit=exp(-3.*abs(offset));
    float brightness=(.37+.63*size)*activeRain*(1.+uStrike.z*(1.+1.6*lit));
#if IMPACT
    // Orient the ripple's minor axis to the grazing angle at this drop.
    float radius=.113+.143*size;
    float grazing=clamp((cameraPosition.y-y)/range,.065,.92);
    vLocal=vec2(position.x,position.y*1.28+.26);
    projected.xy+=vec2(projectionMatrix[0][0],projectionMatrix[1][1])*vLocal*radius*2.;
    // Bias toward the eye by the depth of the forward half of the ring.
    projected.z-=min(.055,6.*radius/max(1.,projected.w));
    vLife=vec4(age,grazing,pixel/radius,brightness*(1.-smoothstep(17.,52.,range)));
#else
    float speed=7.6+2.4*size;
    float gust=.26+.095*sin(uWeatherTime*.94)+.046*sin(base.y*.17+uWeatherTime*1.7);
    vec3 velocity=vec3((gust+.085*seed.z)*uWind,-1.,.18*uWind)*speed;
    float flight=period-age;
    vec3 head=hit-flight*velocity;
    // Stop drops at the canopy instead of letting them fall through it.
    if(uShelter && head.y<12.4 && length(head.xz-vec2(-.45,-12.8))<5.45) brightness=0.;
    float exposure=.016+.017*size;
    projected=projectionMatrix*viewMatrix*vec4(head-velocity*exposure*(position.y+.5),1.);
    float blur=1.+2.6*(1.-smoothstep(4.,13.,projected.w));
    projected.x+=position.x*blur*2.15*max(.001,projected.w)*uPixel*projectionMatrix[0][0];
    float density=(1.-smoothstep(28.,88.,range))*smoothstep(3.,7.,projected.w);
    vLife=vec4(flight,blur,0.,brightness*density/blur);
#endif
    gl_Position=projected;
}
