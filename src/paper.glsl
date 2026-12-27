uniform sampler2D uNoise;
varying vec3 vGlow;
varying vec2 vPaper, vBase;

void main() {
    float h=vPaper.y;
    float around=vPaper.x*8.;
    float rib=abs(fract(around+.5)-.5);
    float detail=1.-smoothstep(.15,.95,fwidth(around));
    float crease=detail*(1.-smoothstep(.005,.034,rib));
    float fibre=texture2D(uNoise,vPaper*vec2(1.2,.65)).r-.5;
    float panel=.965-.055*cos(around*6.283);
    vec3 amber=mix(vec3(1.,.30,.045),vec3(1.,.67,.205),vGlow.y);
    vec3 c=mix(vec3(1.,.88,.47),amber,smoothstep(.05,.56,h));
    c=mix(c,vec3(.79,.16,.032),smoothstep(.25,1.06,h)*.8);
    c*=panel*(1.-.31*crease)+.20*fibre;
    // Thin paper bands and a darker seam at the shoulder.
    float wrap=abs(fract(h*6.+.16)-.5);
    c*=1.-.105*detail*(1.-smoothstep(.012,.05,wrap));
    c*=1.-.38*detail*(1.-smoothstep(.004,.014,abs(h-.93)));
    c+=vec3(.41,.32,.19)*exp(-h*4.)*vGlow.z;
    // Recessed flame, brass support and the bamboo hoop seen from below.
    float radius=length(vBase);
    if(h<.084 && radius<.219) {
        float support=min(abs(vBase.x),abs(vBase.y));
        c=mix(vec3(1.,.54,.11),vec3(1.3,1.18,.73),1.-smoothstep(.04,.21,radius));
        c*=1.-.75*(1.-smoothstep(.002,.009,support));
        c+=vec3(1.,.85,.36)*(1.-smoothstep(.018,.072,radius));
    } else if(h<.019) c*=.31;
    c=mix(vec3(1.,.60,.18),c,.56+.44*detail);
    gl_FragColor=vec4(c*vGlow.z,vGlow.x);
}
