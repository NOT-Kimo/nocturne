varying vec2 vLocal;
varying vec4 vLife;
void main() {
#if IMPACT
    float age=vLife.x;
    float tilt=vLife.y;
    float px=vLife.z;
    vec2 q=vLocal*2.;
    float r=length(vec2(q.x,q.y/tilt));
    float width=.023+min(.21,px*.56/tilt);
    float front=.045+1.48*age;
    float crest=(r-front)/width;
    float echo=(r-front+.17)/width;
    float ring=exp(-crest*crest)+.46*exp(-echo*echo)*smoothstep(.12,.26,age);
    ring*=max(0.,1.-age/.66)*smoothstep(.0,.06,age)*(.15+.85*abs(q.y)/(tilt*r+.001));
    float f=clamp(age/.21,0.,1.);
    float arc=f*(1.-f);
    float sparkle=0.;
    for(int i=0;i<4;i++){
        float b=float(i);
        vec2 particle=vec2((b-1.5)*(.054+.23*f),arc*(1.14+.76*sin(8.1*b+27.*tilt)));
        vec2 delta=(q-particle)/vec2(.019+.6*px,.049+.6*px);
        sparkle+=exp(-dot(delta,delta));
    }
    float splash=(sparkle+exp(-dot(q,q)*91.))*(1.-f);
    float light=(.32*ring+.54*splash)/(1.+4.*px);
#else
    float light=exp(-vLocal.x*vLocal.x*21.)*(.1+.9*(1.-smoothstep(.06,.5,abs(vLocal.y))))*.143;
#endif
    gl_FragColor=vec4(.66,.82,1.,min(1.,vLife.w*light));
}
