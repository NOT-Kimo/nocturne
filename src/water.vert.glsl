varying vec3 vPos;
varying vec2 vShift;
varying float vCompression;
uniform vec4 uSwells[SWELL_COUNT];
uniform vec4 uRipples[6],uFlow[6];
uniform float uClock;
void main() {
    vec2 p = position.xz + cameraPosition.xz;
    vec2 drift=vec2(0.), tilt=vec2(0.);
    float y=0., compression=0.;
    // Taper each frequency before the grid gets too coarse to resolve it.
    for(int i=0;i<SWELL_COUNT;i++){
        vec4 w=uSwells[i];
        float k=length(w.xy);
        float phase=dot(w.xy,p)+w.w;
        float a=w.z*(1.+.56*uRain)*(1.-smoothstep(16.,44.,length(position.xz)*k));
        float h=a*sin(phase);
        vec2 gradient=w.xy*a*cos(phase);
        y+=h;
        drift+=.88*gradient/k;
        tilt-=gradient;
        compression+=.88*k*h;
    }
    p+=drift;
    vCompression=compression;
    vShift=tilt/max(.58,1.-compression);
    for(int i=0;i<6;i++) {
        vec4 event=uRipples[i];
        if(event.w<=0.) continue;
        float age=max(0.,uClock-event.z);
        vec4 flow=uFlow[i];
        vec2 diff=(p-event.xy)/event.w - flow.xy*flow.z*(1.-exp(-age*1.67))*.48;
        diff-=flow.xy*dot(diff,flow.xy)*flow.w*.32;
        float r=length(diff);
        float off=r-1.14*sqrt(age+.001)-age*.26;
        float dent=-cos(12.*age)*gauss(r/.76)*exp(-age*3.1);
        float crest=sin(6.7*off)*gauss(off/.42)*.3*exp(-.56*age);
        y+=flow.z*min(event.w*.13,.32)*(dent+crest)*smoothstep(.0,.11,age);
    }
    vPos = vec3(p.x,y,p.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(vPos,1.);
}
