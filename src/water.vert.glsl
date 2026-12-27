varying vec3 vPos;
varying vec2 vShift;
uniform vec4 uRipples[6],uFlow[6];
uniform float uClock;
void main() {
    vec2 p = position.xz + cameraPosition.xz;
    // Long swells and crossing chop advance at different phase velocities.
    vec3 a = textureLod(uSea,p/290.+uTime*vec2(.0009,.0039),0.).rgb-.5;
    vec3 b = textureLod(uSea,turn(p)/107.+uTime*vec2(-.0012,.006),0.).rgb-.5;
    float fade = 1.-smoothstep(170.,1050.,length(position.xz));
    float y = (a.b*2.18+b.b*.81)*fade;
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
    vec2 lean = (a.rg+back(b.rg)*.46)*fade;
    vPos = vec3(p.x,y,p.y);
    vShift = lean;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPos,1.);
}
