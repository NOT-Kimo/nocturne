varying vec3 vPos;
varying vec2 vShift;
uniform vec4 uRipples[6];
uniform vec4 uFlow[6];
uniform float uClock,uDetail,uSignal;
uniform mat4 uMirrorVP;
uniform sampler2D uMirror;
uniform int uFireCount;
uniform vec3 uFireLight[8], uFireBearing[8];
uniform sampler2D uLanterns;
uniform float uFestival;

vec3 wave(vec2 p) {
    return texture2D(uSea,p,-.66).rgb - (128./255.);
}
void main() {
    vec3 ray = vPos-cameraPosition;
    vec3 d = normalize(ray);
    float range = length(ray);
    float footprint = range * uPixel;
    float near = smoothstep(.0,.075,-d.y);
    vec2 p = vPos.xz+vShift*.58;
    float t = uTime;
    vec3 a = wave(p/47.+t*vec2(.003,.012));
    vec3 b = wave(back(p)/20.+t*vec2(-.004,.018)+a.rg*.027);
    vec3 c = wave(turn(p)/8.3+t*vec2(.012,.032)+b.rg*.029);
    vec3 f = wave(p/3.9+t*vec2(.013,.044)+c.rg*.036);
    vec3 m = wave(back(p)/1.65+t*vec2(-.019,.075));
    // At grazing angles a single pixel spans several metres along the ray.
    // Represent the sub-pixel wavelets with a second, compressed spectrum.
    vec2 farUV = normalize(vPos.xz+vec2(.001)) * (7.6+380./(length(vPos.xz)+17.));
    vec3 grainA = textureLod(uSea,farUV+t*vec2(-.016,.071),.6).rgb-.5;
    vec3 grainB = textureLod(uSea,turn(farUV)*2.72+t*vec2(.008,-.039),1.).rgb-.5;
    float fine = (.46*grainA.y+.71*grainB.y+.41*grainB.b)*smoothstep(.035,.14,footprint);
    vec2 slope = -.134*vShift - .25*a.rg - .36*turn(b.rg) - .46*back(c.rg) - .49*f.rg - .48*turn(m.rg);
    float height = a.b + .5*b.b + .27*c.b;
    float plankton = 0.;
    float foam = 0.;
    for(int i=0;i<6;i++) {
        vec4 event = uRipples[i];
        if (event.w<=0.) continue;
        float age = max(0.,uClock-event.z);
        vec4 flow = uFlow[i];
        vec2 diff = (vPos.xz-event.xy)/event.w;
        // The impulse travels with the stroke before damping out.
        diff -= flow.xy*flow.z*(1.-exp(-age*1.67))*.48;
        float along=dot(diff,flow.xy);
        diff-=flow.xy*along*flow.w*.32;
        float r = length(diff);
        float front = 1.14*sqrt(age+.001)+age*.26;
        float life = (1.-smoothstep(.0,mix(7.6,4.9,flow.w),age))*smoothstep(0.,.11,age);
        float offset = r-front+.10*height;
        float ring = gauss(offset/.15) + .53*gauss((offset+.46)/.105);
        float inside = smoothstep(-.22,.31,front-r)*exp(-age*.52);
        float light = (ring*.79 + inside)*life*flow.z*(1.+.23*along/(r+.01));
        float echo = sin(13.*age-5.*r)*life*exp(-age*3.)*gauss(r/.76);
        slope -= diff/(r+.005)*(sin(15.*offset)*life*ring*.24+.41*echo)*flow.z;
        float sparkle = sat(.06+1.5*c.b+.58*b.b+.83*f.b+.9*m.r);
        plankton += light*(.22+1.6*sparkle)+.19*gauss(offset/.52)*life;
        foam += light*(.14*ring+pow(sparkle,6.)*3.3)+.56*abs(echo);
    }
    vec2 look = normalize(d.xz);
    vec2 moon = normalize(uMoon.xz);
    vec2 halfSlope = (uMoon.xz-d.xz)/max(.06,uMoon.y-d.y);
    float az = dot(look,moon);
    float axis = exp(-10.*(1.-az));
    float power = moonPower();
    float broad = gauss(length(look-moon)/.185);
    float distant = 1.-smoothstep(.002,.022,-d.y);
    float scatter = sat(.82*footprint + .24*distant);
    vec2 error = slope - halfSlope;
    float spec = dot(error,error);
    float lobe = exp(-spec/mix(.040,.082,scatter));
    float silk = exp(-spec/mix(.012,.061,scatter));
    // Broaden specular energy when the projected pixel covers many wavelets.
    float width2=.003+.006*smoothstep(.04,.31,footprint);
    float glitter = exp(-spec/width2)*(.003/width2);
    float glade = lobe*(.46+.15*scatter)+silk*.74+glitter*.94;
    glade *= max(.18,1.+.85*height+.65*vPos.y+1.3*c.r+1.65*f.r);
    glade = mix(glade,.45*gauss(length(look-moon)/.121),distant*.84);
    float chop = smoothstep(.0009,.024,-d.y);
    glade *= max(.03,1.+fine*(.57+1.98*chop));
    glade += pow(sat(fine*1.52+.43),5.)*broad*chop*.56;
    glade *= 1.-.38*smoothstep(.1,.37,-d.y);
    glade = glade/(1.+.33*glade);
    vec3 charcoal = vec3(3.5,4.,5.3)+vec3(4.,4.,5.)*exp(d.y*23.);
    // A trough sees less of the bright horizon than a crest.
    float shelter = smoothstep(-.48,.33,vPos.y+height*.4-.42*vShift.y);
    float fresnel = pow(1.-sat(-d.y),5.);
    glade *= mix(.72,1.16,shelter)*(.86+.15*fresnel);
    float soft = .5+.68*a.b+.75*b.b+.41*c.b-.8*slope.y;
    vec3 water = charcoal + vec3(3.,4.,5.4)*soft;
    water += vec3(7.,8.,10.)*axis*(.51+soft)*power;
    water += vec3(20.,16.,14.)*broad*power*mix(.7,1.,soft);
    vec3 gleam = mix(vec3(239.,193.,165.),vec3(252.,216.,186.),near);
    water += gleam*glade*power;
    water += vec3(52.,64.,76.)*glitter*power;
    water += vec3(138.,30.,8.)*glade*uEclipse*.42;

    // Soft columns below each shell, broken into small glints by the waves.
    if(uFireCount>0) {
        vec3 radiance=vec3(0.);
        vec2 reflected=look+.23*slope+.06*grainB.xy;
        for(int i=0;i<uFireCount;i++) {
            vec3 source=uFireBearing[i];
            float bloom=gauss(length(look-source.xy)/(source.z*1.48));
            float streak=gauss(length(reflected-source.xy)/source.z);
            radiance+=uFireLight[i]*(.21*bloom+streak);
        }
        float facets=sat(.41+.52*height+.84*f.b+1.3*c.r+1.6*fine+.62*vShift.x);
        float shine=(.14+2.1*facets*facets*facets)*(.38+.62*shelter);
        water+=radiance*shine*mix(47.,132.,fresnel)*smoothstep(.0005,.009,-d.y);
    }

    if(uFestival>0.) {
        float bearing=.5+.5*look.x;
        float jitter=.068*slope.x+.027*grainA.x+.009*grainB.g;
        float streak=texture2D(uLanterns,vec2(bearing+jitter,.5)).r;
        float glow=texture2D(uLanterns,vec2(bearing+jitter*.34,.5)).r;
        float facets=sat(.34+.44*height+1.27*f.b+.77*c.r+1.64*fine+.5*vShift.x);
        float glints=(.17+2.6*facets*facets*facets)*(.32+.68*shelter);
        float light=(.22*glow+streak*glints)*(.32+.68*fresnel);
        water+=vec3(179.,86.,28.)*light*uFestival*smoothstep(.0005,.007,-d.y);
    }

    float polar = smoothstep(.22,1.12,1.-az);
    if (polar > 0.) {
        vec3 refl = reflect(d, normalize(vec3(slope.x,1.,slope.y)));
        float phi = atan(refl.x,refl.z);
        float band = curtain(phi,t);
        float bend = refl.y-band;
        float curtainLight = .27+.46*gauss(bend/.17)+.28*gauss((bend-.02)/.064);
        float folds = .64+.31*cos(6.*phi+.18*t)+.18*sin(22.*phi+t*.063);
        water += mix(vec3(9.,40.,41.),vec3(21.,18.,33.),smoothstep(.02,.24,bend))
            *polar*curtainLight*folds*(.72+height+.54*soft+.44*fine);
    }
    // Dim skylight on the faces of nearby swells.
    float rim = sat(.34+.5*soft+.73*vPos.y+.34*vShift.y+1.32*slope.x);
    water += vec3(10.,17.,25.)*smoothstep(.069,.35,-d.y)*rim*rim;
    // A broken, amber thread below the lights of the distant boat.
    vec3 boat = uBoat-cameraPosition;
    float delta = length(normalize(boat.xz)-look);
    float dist = length(boat.xz);
    float path = sat(1.-range/dist);
    float width = .0028 + .012*path;
    float twinkle = pow(sat(.36+.75*height+1.2*f.b+1.1*c.r+vShift.x+2.68*grainA.y+1.6*grainB.r),4.);
    float shimmer = gauss((delta+.011*grainB.g+.008*slope.x)/width)*exp(-3.9*path);
    if(uDetail>.001 && delta<.06) {
        vec4 proj=uMirrorVP*vec4(vPos.x,0.,vPos.z,1.);
        vec2 uv=proj.xy/proj.w*.5+.5;
        float blur=1.3+path*2.45;
        vec2 distortion=vec2(.21*slope.x+.045*grainB.x,.148*grainA.g+.03*grainB.y+.25*slope.y);
        uv+=(.25+1.32*path)*distortion;
        float valid=step(.0,uv.x)*step(uv.x,1.)*step(.0,uv.y)*step(uv.y,1.)*(1.-smoothstep(1.,1.014,range/dist));
        vec4 reflection=textureLod(uMirror,uv,blur);
        float opacity=valid*reflection.a*(1.-smoothstep(.21,.84,path))*uDetail;
        water=mix(water,reflection.rgb*vec3(175.,153.,135.),opacity*.74);
        float shadow = gauss(delta/.0068)*gauss((range-dist)/54.);
        water*=1.-.55*shadow*uDetail;
    }
    water += vec3(254.,185.,103.)*shimmer*(.78+uSignal*1.86)*(twinkle+.10)*(1.-smoothstep(.99,1.14,range/dist));
    water += vec3(23.,124.,159.)*plankton + vec3(122.,182.,198.)*foam;
    // A low veil of salt spray softens the far horizon through the long lens.
    float salt = uZoom*exp(-max(.0,-d.y)*410.);
    water = mix(water,vec3(18.,17.,18.)+vec3(29.,21.,18.)*axis*power,.56*salt);
    gl_FragColor = vec4(develop(water,gl_FragCoord.xy),1.);
}
