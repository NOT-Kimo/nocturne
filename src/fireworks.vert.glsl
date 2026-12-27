uniform float age, rise, size, spin, uPixel;
uniform bool willow, ring, pearl;
uniform vec3 origin, centerPoint, outerTint, innerTint;
attribute vec4 sampleData;
varying vec3 light;

void main(){
    float kind=sampleData.x, seed=sampleData.y, lag=sampleData.z, fleck=sampleData.w;
    bool tip=lag==0.;
    float scale=clamp(.00097/uPixel,.73,2.);
    vec3 p;
    if(kind==0.) {
        // Decelerating lift, with a slightly wandering train of gold dust.
        float t=age-lag*(pearl?.62:1.18);
        float u=clamp(1.+t/rise,0.,1.);
        p=mix(origin,centerPoint,u*(1.63-.63*u));
        p.x+=sin(u*13.+spin)*size*.009;
        p.xy+=vec2(fleck-.5,-lag)*lag*size*.14;
        float fade=smoothstep(0.,.06,u)*(1.-smoothstep(-.04,.06,t))*(1.-lag);
        vec3 tailColor=pearl?mix(vec3(1.,.72,.32),outerTint,.48):vec3(1.,.63,.26);
        light=tailColor*fade*(tip?2.9:(.31+fleck)*(.7+.3*cos(fleck*43.+age*9.)));
        gl_PointSize=scale*(tip?17.:3.+fleck*4.);
    } else {
        // A shell of stars with a second, smaller core. Rotate each volley
        // independently. Flatten the outer shell for a slightly tilted ring.
        float turn=spin+kind*.81;
        vec2 cs=vec2(cos(turn),sin(turn));
        vec3 v=position;
        if(ring && kind==1.) {
            v.xy=normalize(v.xy)*(.95+.05*seed);
            v.z=.22*v.y;
            v.y*=.87;
        }
        v.xy=mat2(cs.x,cs.y,-cs.y,cs.x)*v.xy;
        float lifetime=(pearl?1.55:willow?4.95:3.65)*(.62+.38*seed)*(kind==1.?1.:.74);
        float tail=pearl?.49:willow?1.83:1.12;
        float delay=lag*tail;
        float t=max(0.,age-delay);
        float drag=1.-exp(-t*(pearl?2.54:willow?.91:1.26));
        // Face the ring toward the viewer even when launched behind the moonlit bay.
        if(ring) {
            vec2 forward=normalize(centerPoint.xz-cameraPosition.xz);
            v.xz=mat2(-forward.y,forward.x,-forward.x,-forward.y)*v.xz;
        }
        vec3 path=v*drag;
        path.y+=.047*t-(willow?.061:.052)*t*t;
        path.x+=.013*t*t;
        // Shed sparks from the parent trail, dimming and settling in the wind.
        float dust=lag*lag;
        path.xy+=dust*vec2(.08*(fleck-.32),-.065*fleck);
        p=centerPoint+size*path;
        float fade=smoothstep(.0,pearl?.11:.23,t)*(1.-smoothstep(.42,1.,t/lifetime));
        fade*=1.-smoothstep(lifetime,lifetime+.45,age);
        float flicker=.67+.33*sin(age*(5.+fleck*7.)+seed*232.+lag*83.);
        float heat=smoothstep(0.,pearl?.23:.5,t)*(1.-smoothstep(.54,1.,t/lifetime));
        vec3 tint=mix(vec3(1.,.55,.17),kind==1.?outerTint:innerTint,heat);
        if(tip) {
            light=mix(tint,vec3(1.,.88,.57),.24)*fade*(1.11+.83*flicker);
            gl_PointSize=scale*(8.+seed*5.);
        } else {
            float glitter=smoothstep(.90,1.,fleck)*smoothstep(.15,.6,lag);
            float intensity=(.43+.45*fleck)*flicker*(1.-lag)*(1.-lag);
            intensity+=glitter*flicker*flicker*(1.-lag)*1.5;
            tint=mix(tint,vec3(1.,.78,.38),glitter);
            light=tint*fade*intensity*(willow?.97:.84);
            gl_PointSize=scale*(3.3+fleck*3.4);
        }
    }
    gl_Position=p.y<.5 || max(light.r,max(light.g,light.b))<.003
        ? vec4(2.,2.,2.,1.) : projectionMatrix*viewMatrix*vec4(p,1.);
}
