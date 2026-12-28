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
vec3 squall(vec3 d);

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
    vec2 uv = p*vec2(1.83,2.14)+vec2(32.-uCloudTime*.018,17.);
    float shape = cloudNoise(uv*.39);
    float curl = cloudNoise(uv*vec2(1.,.48)+shape*2.3);
    float v = cloudNoise(vec2(uv.x*1.73,uv.y*2.6)+curl*2.8);
    float band = gauss((y-.087)/.032);
    float density = v*.46+curl*.34+shape*.20+.077*band;
    float edge = smoothstep(.599,.745,density)*cover;
    float shade = smoothstep(.656,.79,density)*cover;
    vec3 clouds = mix(vec3(4.3,5.,7.2),vec3(24.,20.,18.),lit)*edge;
    clouds -= shade * (vec3(9.,10.,12.) + vec3(32.,25.,22.)*lit);

    vec2 uv2 = p*vec2(.84,1.91)+vec2(1.63-uCloudTime*.007,8.6);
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
    float veil = cloudNoise(p*vec2(19.,24.)+vec2(-uCloudTime*.022,4.));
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

// Project cloud layers onto the dome, with a warm underside as the sun
// clears the sea. The same solar elevation drives the water highlights.
vec3 morning(vec3 d) {
    float h=max(0.,d.y);
    float r=length(d-uSun);
    float x=length(normalize(d.xz)-normalize(uSun.xz));
    float rise=smoothstep(9.,41.,uDawn);
    float gold=smoothstep(14.,30.,uDawn);
    float halo=exp(-3.6*r);
    float warm=exp(-2.6*x);
    vec3 high=mix(vec3(24.,29.,67.),vec3(72.,139.,192.),rise);
    vec3 middle=mix(vec3(114.,80.,136.),vec3(252.,169.,156.),rise);
    vec3 low=mix(vec3(248.,102.,97.),vec3(255.,192.,120.),gold);
    float early=uFreeWeather?(1.-smoothstep(14.,32.,uDawn))*(1.-uEvening):0.;
    high=mix(high,vec3(37.,66.,108.),early);
    low=mix(low,vec3(255.,161.,99.),early);
    high=mix(high,mix(vec3(19.,14.,58.),vec3(78.,62.,128.),rise),uEvening);
    middle=mix(middle,mix(vec3(107.,62.,144.),vec3(244.,98.,101.),rise),uEvening);
    low=mix(low,mix(vec3(244.,93.,138.),vec3(255.,137.,52.),gold),uEvening);
    vec3 c=mix(high,middle,exp(-h*4.3));
    c=mix(c,low,exp(-h*13.)*(.46+.54*warm));
    c+=vec3(61.,38.,9.)*halo+vec3(33.,47.,26.)*exp(-h*36.)*warm;
    // Wind-sheared cirrus over a deck of broken, lower clouds.
    vec2 p=d.xz/(h+.087);
    float cloudTime=uFreeWeather?uCloudTime:uDawn;
    vec2 wind=vec2(cloudTime*.013,0.);
    vec2 uv=p*vec2(1.18,1.84)+vec2(8.3,3.8)-wind;
    float field=cloudNoise(.59*uv);
    float billow=cloudNoise(uv*2.45+field*2.6);
    float detail=cloudNoise(uv*7.1+billow*2.);
    float bank=.56*field+.29*billow+.15*detail;
    float cover=smoothstep(.50,.67,bank)*smoothstep(.004,.044,h)*(1.-smoothstep(.21,.46,h));
    float rim=smoothstep(.41,.58,bank)*(1.-smoothstep(.56,.65,bank));
    vec3 shadow=mix(vec3(53.,35.,88.),vec3(145.,114.,157.),rise);
    vec3 lit=mix(vec3(236.,102.,121.),vec3(255.,201.,135.),gold);
    shadow=mix(shadow,vec3(59.,31.,85.),uEvening);
    lit=mix(lit,vec3(255.,115.,68.),uEvening);
    vec3 clouds=mix(shadow,lit,sat(.14+.82*halo+.57*rim+.42*(detail-.5)));
    c=mix(c,clouds,.93*cover);
    c+=lit*.17*rim*gauss((h-.13)/.14)*(.3+warm);
    vec2 strands=p*vec2(1.8,4.7)+wind+field;
    float silk=cloudNoise(strands+cloudNoise(strands*.41)*2.6);
    c+=vec3(64.,51.,44.)*smoothstep(.49,.73,silk)*smoothstep(.06,.26,h);
    // Long paths through the haze break up the fan of light above the disk.
    float angle=atan(d.x-uSun.x,d.y-uSun.y);
    float beam=cloudNoise(vec2(angle*15.+cloudTime*.055,3.8));
    c+=vec3(68.,44.,21.)*halo*gold*(beam-.4)*smoothstep(.03,.19,r);
    c+=vec3(108.,69.,29.)*exp(-r*10.)*(.48+.52*gold);
    float radius=.019;
    float disk=1.-smoothstep(radius-uPixel,radius+uPixel,r);
    float visible=smoothstep(-.003,.002,d.y);
    float bloom=exp(-max(0.,r-radius)*57.);
    c+=vec3(54.,61.,48.)*bloom*visible;
    // Keep chroma in the halo and reserve pure white for the solar disk.
    vec3 excess=max(vec3(0.),c-vec3(232.,184.,148.));
    c-=excess*excess/(excess+vec3(66.,75.,95.));
    c=mix(c,vec3(296.,257.,176.)+vec3(0.,0.,78.)*gold,disk*visible);
    return c;
}

uniform float uFestivalHaze;
void main() {
    vec3 d = normalize(vRay);
    float az = 1.-angleLight(d);
    float r = length(d-uMoon);
    vec3 c = atmosphere(d,az,r);
    if (d.y < .38) c += haze(d,az);
    if (r < .6) c += radiance(d,r);
    float stars = max(max(uEclipse,uShower*1.3),.26*smoothstep(.15,.7,az));
    if (stars>.005) c += galaxy(d)*stars;
    float polar = smoothstep(.22,1.12,az);
    if(polar>0. && d.y<.85) c += aurora(d,polar*.84);
    c+=vec3(25.,9.,2.)*uFestivalHaze*gauss(d.y/.18)*exp(-az*2.);
    if(uShower>0.) {
        float cloud=cloudNoise(d.xy*4.+vec2(8.,3.));
        c+=uShower*(vec3(13.,28.,53.)*gauss((d.y-.23)/.39)
          +vec3(45.,16.,42.)*gauss((d.y-.52-.44*d.x-.3*(cloud-.5))/.24))*(.37+cloud);
    }
    if(uDay>0.) c=mix(c,morning(d),uDay);
    if(uStorm>0.) {
        float front=frontCover(d.y,uFront?cloudNoise(d.xz*5.+uCloudTime*.015):.5);
        c=mix(c,squall(d),front);
    }
    if(uFog>0.) {
        float vapor=cloudNoise(d.xz*3.+vec2(uCloudTime*.012,d.y*11.));
        float veil=exp(-max(0.,d.y)*(11.-7.*uFog))*(.79+.33*vapor);
        c=mix(c,uMist,sat(uFog*veil));
    }
    gl_FragColor = vec4(c/255.,1.);
}

