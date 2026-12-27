varying vec3 vRay;

float fog(vec2 p) {
    return texture2D(uNoise,p/256.).r;
}
float cloudNoise(vec2 p) {
    float f = .48*fog(p);
    p = turn(p)*2.05 + 7.2;
    f += .26*fog(p);
    p = turn(p)*2.11;
    f += .14*fog(p);
    p = turn(p)*2.07;
    f += .08*fog(p);
    f += .04*fog(turn(p)*2.1);
    return f;
}
vec3 atmosphere(vec3 d, float az, float r) {
    float power = moonPower();
    float h = max(d.y,0.);
    float axis = exp(-az*9.);
    float lower = exp(-h*7.0);
    vec3 c = mix(vec3(6.6,6.6,7.1),vec3(4.8,4.7,5.1),smoothstep(.1,.85,h));
    c += vec3(2.9,3.,3.4) * lower;
    c += vec3(4.3,4.3,4.4) * axis*exp(-2.*h)*power;
    c += vec3(9.,7.,6.)*exp(-az*35.)*lower*power;
    c += vec3(14.,9.,7.)*exp(-az*84.-h*56.)*power;
    c += vec3(7.,7.,7.4)*exp(-r*3.4)*power;
    c += vec3(2.5,2.7,3.5)*gauss((h-.17)/.32)*axis*power;
    return c;
}

vec3 haze(vec3 d, float az) {
    // Two shallow banks of wind-sheared cloud at different altitudes.
    float y = max(0.,d.y);
    vec2 p = d.xz / (y + .104);
    float cover = smoothstep(.018,.076,y)*(1.-smoothstep(.16,.32,y));
    float lit = exp(-az*24.)*moonPower();
    vec2 uv = p*vec2(1.83,2.14)+vec2(32.-uTime*.018,17.);
    float shape = cloudNoise(uv*.39);
    float curl = cloudNoise(uv*vec2(1.,.48)+shape*2.3);
    float v = cloudNoise(vec2(uv.x*1.73,uv.y*2.6)+curl*2.8);
    float band = gauss((y-.087)/.032);
    float density = v*.46+curl*.34+shape*.20+.077*band;
    float edge = smoothstep(.599,.745,density)*cover;
    float shade = smoothstep(.656,.79,density)*cover;
    vec3 clouds = mix(vec3(4.3,5.,7.2),vec3(24.,20.,18.),lit)*edge;
    clouds -= shade * (vec3(9.,10.,12.) + vec3(32.,25.,22.)*lit);

    vec2 uv2 = p*vec2(.84,1.91)+vec2(1.63-uTime*.007,8.6);
    float low = cloudNoise(uv2 + .68*shape);
    float bank = smoothstep(.51,.77,low+.09*v)*gauss((y-.049)/.023)*smoothstep(.003,.04,y);
    clouds -= bank * (vec3(5.,5.,6.) + vec3(8.,7.,6.)*lit);
    float strand = gauss((y-.094+(d.x-.02)*.153)/.0059)*gauss((d.x-.01)/.069);
    clouds += vec3(14.,10.,9.) * strand * lit * (.32+.89*v);
    return clouds;
}

vec3 galaxy(vec3 d) {
    vec3 pole = normalize(vec3(-.59,.8,.11));
    vec3 along = normalize(cross(pole,vec3(0,0,1)));
    vec3 uv = vec3(dot(d,along),dot(d,pole),dot(d,cross(pole,along)));
    vec2 p = vec2(atan(uv.z,uv.x)+1.570796,uv.y);
    float dust = cloudNoise(6.*p);
    float fluff = cloudNoise(18.*p+2.*dust);
    float fine = cloudNoise(69.*p+4.*fluff);
    float lane = uv.y + (dust-.5)*.20 + (fluff-.5)*.08;
    float g = gauss(lane/.21)*(.27+.45*fluff+.4*fine)
            + gauss((lane-.045)/.052)*smoothstep(.3,.7,fluff+.14*(fine-.5));
    g *= .43+.57*smoothstep(.0,.043,abs(lane+.026));
    g *= smoothstep(.05,.44,d.y);
    return vec3(17.,22.,33.)*g + vec3(19.,15.,11.)*g*fluff;
}

vec3 radiance(vec3 d, float r) {
    float power = moonPower();
    float q = r/uRadius;
    float feather = 1.-smoothstep(.43,1.52,q);
    vec3 c = vec3(115.,107.,95.)*feather;
    c += vec3(130.,100.,86.)*exp(-1.52*max(q-.86,0.));
    c += vec3(87.,68.,56.)*exp(-.42*max(q-.94,0.));
    c += vec3(23.,19.,17.)*gauss(q/6.3);
    c += vec3(8.,8.,10.)*gauss((q-4.6)/4.9);
    c += vec3(10.,10.,11.)*gauss(q/15.);
    // A trace of iridescence in the outer aureole.
    c += vec3(5.,1.,3.)*gauss((q-6.3)/1.5);
    c += vec3(2.,3.,5.)*gauss((q-8.6)/1.8);
    vec2 p = vec2(d.x-uMoon.x,d.y-uMoon.y);
    float veil = cloudNoise(p*vec2(19.,24.)+vec2(-uTime*.022,4.));
    c *= 1.+0.78*(veil-.5)*smoothstep(1.,5.,q);
    c *= power * (1.-.55*uZoom);
    c += vec3(130.,56.,27.)*exp(-4.*max(0.,q-1.))*uEclipse;
    return c;
}

vec3 aurora(vec3 d, float strength) {
    float phi = atan(d.x,d.z);
    float y = d.y;
    float t = uTime;
    vec3 glow = vec3(3.,10.,19.)*gauss((y-.2)/.36);
    for (int i=0;i<3;i++) {
        float layer = float(i);
        float p = phi+.16*y*sin(2.*phi+layer)+layer*.39;
        float base = curtain(p,t+.7*layer)+.045*layer;
        float fold = p + .083*sin(p*8.+.18*t+layer)+.042*sin(p*17.+.09*t);
        float x = fold+layer*7.+.012*t;
        float roll = fog(vec2(x*13.,7.31));
        float silk = fog(vec2(x*48.,2.9));
        float shaft = fog(vec2(x*173.,16.14));
        float haze = fog(vec2(x*6.,t*.057));
        float v = y-base-.067*(roll-.5)-.018*(silk-.5);
        float rise = .1+.19*roll+.19*haze;
        float veil = smoothstep(-.04-.018*layer,.026,v)*exp(-max(0.,v)*4.2/rise);
        float curtains = (.3+.36*roll+.51*silk+.36*shaft)*veil;
        curtains += .36*gauss((v-.026)/.125);
        float pulse = (.35+.65*sq(.5+.5*sin(5.*phi+t*.16+2.*layer)))*(.58+.73*haze);
        vec3 hue = mix(vec3(20.,106.,84.),vec3(43.,27.,80.),smoothstep(.015,.21,v+layer*.055));
        glow += hue*curtains*pulse*(1.-.32*layer);
    }
    return glow*strength*smoothstep(.0,.1,y)*(1.-smoothstep(.55,.85,y));
}

uniform float uFestivalHaze;
void main() {
    vec3 d = normalize(vRay);
    float az = 1.-angleLight(d);
    float r = length(d-uMoon);
    vec3 c = atmosphere(d,az,r);
    if (d.y < .38) c += haze(d,az);
    if (r < .6) c += radiance(d,r);
    float stars = max(uEclipse,.26*smoothstep(.15,.7,az));
    if (stars>.005) c += galaxy(d)*stars;
    float polar = smoothstep(.22,1.12,az);
    if(polar>0. && d.y<.85) c += aurora(d,polar*.84);
    c+=vec3(25.,9.,2.)*uFestivalHaze*gauss(d.y/.18)*exp(-az*2.);
    gl_FragColor = vec4(c/255.,1.);
}

