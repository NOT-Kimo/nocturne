varying vec3 vPos;
varying vec2 vShift;
varying float vCompression;
uniform sampler2D uChop,uSkyView;
uniform bool uSpectral;
uniform mat4 projectionMatrix;
uniform vec4 uRipples[6];
uniform vec4 uFlow[6];
uniform float uClock,uDetail,uSignal;
uniform mat4 uMirrorVP;
uniform sampler2D uMirror;
uniform int uFireCount;
uniform vec3 uFireLight[8], uFireBearing[8];
uniform sampler2D uLanterns,uMeteorLight;
uniform float uFestival;

// Measure the projected pixel on the smooth swell, independently of the
// triangle rasterising it. Distant pixels are much longer down the ray.
vec2 across, along;
vec3 wave(vec2 p,float metres) {
    return textureGrad(uSea,p/metres,across/metres,along/metres).rgb-128./255.;
}
// Both glint scales stay anchored to the sea. Scaling the coordinates
// with the lens would sweep the entire pattern across the surface.
void glints(vec2 point,float compress,float scale,out vec3 a,out vec3 b) {
    vec2 p=point*compress*scale;
    vec2 dx=across*compress*scale;
    vec2 dy=along*compress*compress*scale;
    vec2 drift=vec2(.022,.094)*uWindTime;
    a=textureGrad(uSea,(p-drift)/9.4,dx/9.4,dy/9.4).rgb-.5;
    b=textureGrad(uSea,(p+.058*a.rg-drift*.61)/3.5,dx/3.5,dy/3.5).rgb-.5;
}
void main() {
    vec3 ray=vPos-cameraPosition;
    vec3 d=normalize(ray);
    vec2 look=normalize(d.xz);
    float range=length(ray);
    float footprint=range*uPixel;
    float near=smoothstep(.0,.075,-d.y);
    float grazing=max(.022,-d.y-dot(d.xz,vShift));
    across=vec2(look.y,-look.x)*footprint;
    along=look*(footprint/grazing);
    float t=uWindTime;
    vec2 p=vPos.xz+vShift*1.23;
    vec2 roll,wind;
    if(uSpectral) {
        roll=textureGrad(uChop,p/78.,across/78.,along/78.).rg;
        wind=textureGrad(uChop,(p+roll*.43)/12.7,across/12.7,along/12.7).ba;
    } else {
        roll=-wave(p-vec2(.52,2.8)*t,112.).rg*.89;
        wind=-wave(p+.48*roll-vec2(-.14,1.06)*t,21.).rg*.57;
    }

    // Short waves are carried by longer ones. A varying wind fetch
    // breaks up the crests without rotating copies across one another.
    vec3 a=wave(p-t*vec2(.38,2.1),93.);
    vec2 q=p+roll*.81+wind*.13;
    vec3 b=wave(q-t*vec2(-.23,1.31),37.);
    vec3 c=wave(q+.52*b.rg-t*vec2(.09,.78),14.3);
    vec3 f=wave(q+.19*c.rg-t*vec2(.05,.48),5.6);
    vec3 m=wave(q+.093*f.rg-t*vec2(-.036,.29),2.09);
    float rough=sat(.51+1.43*vCompression+1.12*a.b+.74*b.b);
    vec2 slope=vShift+roll+wind*(.59+.42*rough);
    slope-=(.14*b.rg+.28*c.rg+.31*f.rg+.21*m.rg)*(.46+.94*rough);

    slope+=uRain*(.32*roll+.39*wind-.19*f.rg-.21*m.rg);

    // Keep a narrow band of glints where individual ripples merge.
    // Compress depth smoothly so the distance detail has no hard rings.
    float reach=length(p);
    float compress=38./(38.+reach);
    const float coarse=1.34, fineScale=6.14;
    vec3 grainA=vec3(0.),grainB=vec3(0.);
    if(uZoom<1.) glints(p,compress,coarse,grainA,grainB);
    if(uZoom>0.) {
        vec3 detailA,detailB;
        glints(p,compress,fineScale,detailA,detailB);
        // Preserve contrast through the transition between independent bands.
        vec2 weight=normalize(vec2(1.-uZoom,uZoom));
        grainA=weight.x*grainA+weight.y*detailA;
        grainB=weight.x*grainB+weight.y*detailB;
    }
    float farWeight=smoothstep(.065,.64,footprint/max(.006,-d.y));
    float haze=smoothstep(.0006,.032,-d.y*mix(coarse,fineScale,uZoom));
    float broken=farWeight*(.22+.78*haze)*(.67*grainA.b+.43*grainB.b);
    float fine=(grainA.y+.63*grainB.y+.5*grainB.b)*farWeight*(.32+.68*haze);
    slope=mix(slope,vShift*.63,farWeight*(.38+.4*uZoom));
    slope-=farWeight*(.24+.76*haze)*(.42*grainA.rg+.31*grainB.rg);
    float height=(a.b+.5*b.b+.27*c.b)*(1.-.75*farWeight)+.88*broken;
    // Keep the long swells moving at their dispersion speed. The wind
    // controls the short ripples independently of wave height.
    float chopScale=(.18+.82*sqrt(uWaves))*(.5+.5*min(1.65,uWind));
    slope=vShift+(slope-vShift)*chopScale;
    height*=chopScale;
    fine*=chopScale;
    broken*=chopScale;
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
    float lobe = exp(-spec/mix(.037,.072,scatter));
    float silk = exp(-spec/mix(.007,.041,scatter));
    // Broaden specular energy when the projected pixel covers many wavelets.
    float width2=.0014+.007*smoothstep(.04,.31,footprint);
    float glitter = exp(-spec/width2)*(.0014/width2);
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
    // Average unresolved facet directions for the broad sky reflection.
    // The sun and moon still catch the fine surface normals individually.
    float unresolved=smoothstep(.04,.82,footprint/max(.008,-d.y));
    vec2 skySlope=mix(slope,vShift,.17*unresolved);
    vec3 normal=normalize(vec3(skySlope.x,1.,skySlope.y));
    float facing=sat(-dot(d,normal));
    float fresnel=.02+.98*pow(1.-facing,5.);
    vec3 refl=reflect(d,normal);
    // Reproject the actual cloud and sky pass into the wave facets.
    // Outside the view, blend to the analytic horizon/zenith colours.
    vec4 clip=projectionMatrix*viewMatrix*vec4(refl,0.);
    vec2 uvSky=.5+.5*clip.xy/max(.001,clip.w);
    vec2 edge=min(uvSky,1.-uvSky);
    float visible=smoothstep(0.,.1,min(edge.x,edge.y))*smoothstep(.0,.05,refl.y);
    vec3 sky=texture2D(uSkyView,uvSky).rgb*255.;
    glade *= mix(.72,1.16,shelter)*(.86+.15*fresnel);
    float soft=.5+.9*height-.8*slope.y;
    vec3 water = charcoal + vec3(3.,4.,5.4)*soft;
    water += vec3(7.,8.,10.)*axis*(.51+soft)*power;
    water += vec3(20.,16.,14.)*broad*power*mix(.7,1.,soft);
    vec3 gleam = mix(vec3(239.,193.,165.),vec3(252.,216.,186.),near);
    // Preserve the blue of deeper water in the troughs. The sky takes
    // over on grazing faces, and a few steep crests transmit more light.
    float crest=smoothstep(.01,.23,vCompression+.22*height);
    vec3 depth=vec3(3.,14.,24.)+vec3(3.,18.,19.)*crest;
    water+=depth*(.3+.7*shelter)*(1.-fresnel)*(.62+.38*power);
    water+=min(sky,vec3(72.))*visible*fresnel*.47*(1.-uDay);
    water += gleam*glade*power*max(.35,1.+.78*broken);
    water += vec3(14.,19.,26.)*max(-.2,broken)*(.55+uZoom);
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
        float phi = atan(refl.x,refl.z);
        float band = curtain(phi,uTime);
        float bend = refl.y-band;
        float curtainLight = .27+.46*gauss(bend/.17)+.28*gauss((bend-.02)/.064);
        float folds = .64+.31*cos(6.*phi+.18*t)+.18*sin(22.*phi+t*.063);
        water += mix(vec3(9.,40.,41.),vec3(21.,18.,33.),smoothstep(.02,.24,bend))
            *polar*curtainLight*folds*(.72+height+.54*soft+.44*fine);
    }
    // Dim skylight on the faces of nearby swells.
    float rim = sat(.34+.5*soft+.73*vPos.y+.34*vShift.y+1.32*slope.x);
    water += vec3(10.,17.,25.)*smoothstep(.069,.35,-d.y)*rim*rim;
    if(uDay>0.) {
        float rise=smoothstep(9.,41.,uDawn);
        float sun=smoothstep(-.018,.013,uSun.y);
        float x=length(look-normalize(uSun.xz));
        float warm=gauss(x/.48);
        vec3 deep=mix(vec3(28.,23.,61.),vec3(42.,71.,109.),rise);
        vec3 peach=mix(vec3(188.,70.,96.),vec3(255.,161.,113.),rise);
        deep=mix(deep,vec3(43.,24.,66.),uEvening);
        peach=mix(peach,mix(vec3(163.,58.,122.),vec3(251.,103.,54.),rise),uEvening);
        float elevation=sat(abs(refl.y));
        vec3 horizon=mix(peach*.66,peach,warm);
        vec3 high=mix(vec3(62.,47.,99.),vec3(95.,147.,186.),rise);
        high=mix(high,vec3(85.,53.,126.),uEvening);
        vec3 reflection=mix(high,horizon,exp(-elevation*4.1));
        reflection=mix(reflection,sky,(.79-.32*unresolved)*visible);
        vec3 transmitted=deep*.72+vec3(9.,47.,50.)*crest*(.45+.55*rise);
        float reflectance=mix(.27+.60*fresnel,.68,max(distant,.48*unresolved));
        reflectance*=.83+.17*smoothstep(-.10,.06,refl.y);
        vec3 day=mix(transmitted,reflection,reflectance);
        day=mix(day,deep*.43+peach*(.26+.21*warm),.37*unresolved);
        day*=.88+(.18-.11*unresolved)*(shelter-.5)+.19*height+.24*fine;
        day+=vec3(16.,12.,10.)*rim*rim;
        // A low sun selects a narrow set of facets. Broaden the lobe
        // with distance to integrate unresolved glitter near the horizon.
        vec2 target=(uSun.xz-d.xz)/max(.055,uSun.y-d.y);
        vec2 tilt=slope-target;
        float variance=mix(.0015,.012,smoothstep(.008,.22,footprint));
        float l2=dot(tilt,tilt);
        float gleam=exp(-l2/variance)*(.0029/variance);
        float halo=exp(-l2/(.023+variance));
        float facets=sat(.54+.7*height+.86*f.b+.87*c.r+1.6*fine+.47*slope.y);
        float path=(.64*halo+2.3*gleam)*(.32+1.9*facets*facets)*(.58+.55*shelter);
        float width=.013+.22*abs(d.y)+.013*scatter;
        day+=vec3(74.,41.,11.)*gauss(x/(width*3.6))*(.24+.76*sun)*(.32+facets);
        vec3 sunlight=vec3(330.,249.,161.)*path*sun;
        day+=sunlight/(1.+sunlight*.00235);
        day=mix(day,peach*(.53+.31*warm),.45*exp(245.*d.y));
        water=mix(water,day,uDay);
    }
    if(uStorm>0.) {
        // Cloud light, isolated glints from the return stroke and a diffuse
        // column scattered by rain and spray behind the boat.
        float x=stormBearing(d).x;
        float crosswind=x-uStrike.x;
        float flash=uStrike.z;
        float column=gauss(crosswind/.27);
        vec3 steel=vec3(39.,60.,87.)+uDay*vec3(34.,31.,26.);
        vec3 light=vec3(145.,165.,225.);
        vec3 lowSky=steel*(1.27-.65*smoothstep(.0,.46,abs(refl.y)));
        lowSky+=light*flash*(.19+.92*column);
        vec3 clouds=mix(lowSky,sky,visible*.68);
        float waveLight=sat(.44+.37*shelter+.68*height+.61*slope.y+.77*fine);
        vec3 dark=vec3(4.,13.,22.)+vec3(14.,32.,38.)*crest;
        vec3 sea=mix(dark,clouds,.18+.62*fresnel)*(.36+.77*waveLight);
        sea+=steel*max(0.,.09+.58*fine+.25*height);
        float spark=gauss((crosswind+.16*slope.x+.05*grainB.x)/(.009+.16*abs(d.y)));
        float facets=sat(.36+.74*height+1.67*fine+.71*c.r+1.8*slope.y);
        sea+=light*flash*(.07+.35*column)*waveLight;
        sea+=light*uStrike.w*(.24*column+2.9*spark)*(.18+1.9*facets*facets);
        if(uStrike.w>.001) {
            vec2 mirror=vec2(x,-d.y)+slope*vec2(.21,.44)+.075*grainA.rg;
            sea+=bolt(mirror,2.75)*uStrike.w*vec3(525.,602.,780.)*(.21+facets);
        }
        vec3 mist=steel*1.04+flash*light*(.14+.69*column);
        sea=mix(sea,mist,.84*exp(128.*d.y));
        vec3 hot=max(vec3(0.),sea-172.);
        sea-=hot*hot/(hot+vec3(95.,106.,150.));
        water=mix(water,sea,mix(uStorm,frontCover(uSun.y,.5),uDay));
    }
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
        vec2 distortion=vec2(.21*slope.x+.045*grainB.x,.148*grainA.g+.03*grainB.y+.25*slope.y+.2*broken);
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
    if(uShower>0.) {
        float u=.5+.5*look.x+.095*slope.x+.021*grainA.x;
        vec3 streak=texture2D(uMeteorLight,vec2(u,.5)).rgb;
        float facets=sat(.38+.67*height+.93*f.b+.76*c.r+1.43*fine);
        water+=uShower*(vec3(9.,17.,33.)*(.52+.63*soft)
              +streak*(21.+150.*facets*facets)*shelter)*(.36+.64*fresnel);
    }
    // Broken flecks of aerated water on the most compressed crests.
    float froth=smoothstep(.168,.255,vCompression+.25*height);
    float lace=smoothstep(.02,.33,c.b+f.b*.76+m.b*.64);
    water+=mix(vec3(38.,54.,66.),vec3(160.,153.,143.),uDay)*froth*lace*(.35+.65*rim);
    if(uFog>0.) water=mix(water,uMist,uFog*(1.-exp(-range*(.0025+.009*uFog))));
    vec2 screen=gl_FragCoord.xy/uView-.5;
    gl_FragColor=vec4(water*(1.-.48*dot(screen,screen))/255.,1.);
}
