// Two random channels interpolate neighbouring slices of a 3D noise field.
// Adjacent z slices share the same lattice, including at the tile seam.
float vapour(vec3 p) {
    vec3 cell=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 uv=cell.xy+vec2(37.,17.)*cell.z+f.xy+.5;
    vec2 layers=textureLod(uNoise,uv/256.,0.).ra;
    return mix(layers.x,layers.y,f.z);
}
float cloudMass(vec3 p) {
    float n=.51*vapour(p);
    p.xy=turn(p.xy);
    n+=.265*vapour(2.13*p);
    p.yz=turn(p.yz);
    n+=.14*vapour(4.39*p);
    n+=.065*vapour(9.2*p)+.03*vapour(p*19.1);
    return n;
}
vec3 squall(vec3 d) {
    float t=uFreeWeather?uCloudTime:uWeatherTime;
    vec2 bearing=stormBearing(d);
    vec2 uv=bearing;
    // Keep the cloud field fixed as each new strike chooses a bearing.
    if(uFreeWeather) uv.x=d.x/max(.05,length(d.xz));
    float h=max(0.,uv.y);
    vec2 wind=vec2(t*.013,0.);
    vec2 p=uv*vec2(3.2,5.4)-wind;
    float warp=cloudNoise(p*1.35);
    float bank=cloudNoise(p*2.3+warp*1.64);
    float scud=cloudNoise(p*6.9+bank*2.);
    float thick=.52*warp+.31*bank+.17*scud;
    float glow=exp(-length((uv-vec2(-.16,.13))*vec2(1.6,4.)));
    float light=uStrike.z;
    vec2 origin=vec2(uStrike.x,max(.24,uStrike.y*.69));
    vec2 toFlash=bearing-origin;
    float radial=exp(-length(toFlash)*4.6);
    float distant=gauss((h-.064)/.145);
    vec3 blue=vec3(77.,114.,162.);
    vec3 flash=vec3(175.,190.,255.)*light;
    vec3 sky=vec3(13.,22.,39.)+blue*(.1+.52*glow+.27*distant);
    sky+=flash*(.11+1.95*radial+.3*gauss(toFlash.x/.19));
    // Curtains of precipitation underneath the cell.
    vec2 veil=vec2(uv.x+h*.31-.016*t,uv.y);
    float shafts=cloudNoise(veil*vec2(7.,1.3))+.41*cloudNoise(veil*vec2(50.,2.1));
    float rain=clamp((shafts-.34)*1.46,.0,1.);
    sky*=.56+.56*rain;
    sky+=blue*(thick-.5)*.76+flash*radial*(bank-.4);

    // Integrate the underside of a sloping shelf front to back. Occlusion
    // of the light behind the front leaves a bright edge on thinner lobes.
    float transmission=1.;
    vec3 cloud=vec3(0.);
    float jitter=.5+.52*(thick-.5);
    vec3 direction=normalize(vec3(uv.x,h,-1.));
    float base=1.35-.16*uRain;
    for(int i=0;i<16;i++) {
        float dist=1.34+.36*(float(i)+jitter);
        vec3 pos=direction*dist;
        float lift=pos.y+.105*dist+.27*(thick-.5);
        if(lift<base-.71) continue;
        vec3 v=pos*vec3(1.04,2.14,1.05)+vec3(12.3-t*.043,2.4,6.3-t*.018);
        float density=cloudMass(v);
        float depth=(lift-base)+1.52*(density-.52)+.17*(scud-.5);
        float mass=smoothstep(-.21,.44,depth);
        if(mass<.003) continue;
        float edge=1.-smoothstep(-.16,.47,depth);
        float detail=smoothstep(.32,.74,density);
        float backlight=.12+.88*edge*edge;
        float scatter=.23+.62*(1.-detail)+.42*edge;
        vec3 lit=vec3(5.,9.,17.)+blue*scatter*(.23+.78*glow)*backlight;
        lit+=flash*(.055+radial*1.56)*scatter*(.23+backlight);
        float opacity=1.-exp(-mass*1.9);
        cloud+=transmission*opacity*lit;
        transmission*=1.-opacity;
        if(transmission<.018)break;
    }
    sky=cloud+sky*transmission;
    float under=gauss((h-.091-(warp-.5)*.19)/.049);
    float ragged=smoothstep(.44,.66,bank+.3*(scud-.5))*under;
    sky*=1.-.46*ragged;
    sky+=flash*radial*(.12+.73*thick)*(.35+.65*transmission);
    sky+=flash*gauss(toFlash.x/.048)*exp(-h*5.)*.58;
    vec3 fogLight=vec3(37.,54.,73.)+blue*.26*glow+flash*(.14+.71*gauss((uv.x-uStrike.x)/.26));
    sky=mix(sky,fogLight,exp(-h*27.)*.82);
    vec3 hot=max(vec3(0.),sky-150.);
    sky-=hot*hot/(hot+vec3(77.,86.,113.));
    // Low sunlight reaches the mist under a daylit storm front.
    vec3 tint=mix(vec3(121.,80.,54.),vec3(147.,53.,68.),uEvening);
    float sunward=exp(-2.5*length(normalize(d.xz)-normalize(uSun.xz)));
    return sky+uDay*(vec3(24.,26.,30.)+tint*sunward*exp(-h*5.)*(1.-.66*uRain));
}
