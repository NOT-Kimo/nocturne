varying vec3 vNormal;
float maria(vec2 p) {
    float n = .51*texture2D(uNoise,p/256.).g;
    n += .25*texture2D(uNoise,turn(p)*2./256.).g;
    n += .14*texture2D(uNoise,p*4.5/256.).g;
    n += .10*texture2D(uNoise,turn(p)*11./256.).g;
    return n;
}
// Bowl, shadow, and raised rim from a jittered field of impact sites.
float crater(vec2 p){
    vec2 cell = floor(p);
    vec3 seed = textureLod(uNoise,(cell+.5)/256.,0.).rgb;
    vec2 d = (fract(p)-.5)-(seed.rg-.5)*.35;
    float r = length(d)/(.048+.24*seed.b);
    float bowl = (1.-smoothstep(.32,.97,r))*(dot(d,vec2(2.,-1.8))-.23);
    return bowl + .42*gauss((r-1.)/.19);
}
float basin(vec2 q, float x, float y, float rx, float ry) {
    return 1.-smoothstep(.72,1.1,length((q-vec2(x,y))/vec2(rx,ry)));
}
float ejecta(vec2 p) {
    float a=atan(p.y,p.x);
    float striae=textureLod(uNoise,vec2(a*0.15915494,.37),0.).x;
    return (.33*pow(striae,4.)*exp(-length(p)*3.9)+.45*gauss(length(p)/.041));
}
void main() {
    vec3 n = normalize(vNormal);
    vec3 pole = normalize(cross(uMoon,vec3(0.,1.,0.)));
    vec2 p = vec2(dot(n,pole),dot(n,cross(pole,uMoon)));
    float zoom = uZoom;
    // Broad basalt plains with weathered margins and fine radial ejecta.
    vec2 q=p+.22*(vec2(maria(p*8.+4.),maria(p*8.-13.))-.5);
    float seas=max(basin(q,-.24,.51,.35,.29),basin(q,-.65,.16,.26,.47));
    seas=max(seas,basin(q,-.35,-.16,.28,.21));
    seas=max(seas,basin(q,-.6,-.44,.12,.1));
    seas=max(seas,basin(q,.22,.41,.19,.18));
    seas=max(seas,basin(q,.46,.15,.244,.19));
    seas=max(seas,basin(q,.77,.33,.10,.125));
    seas=max(seas,basin(q,.74,-.07,.14,.17));
    seas=max(seas,basin(q,.51,-.25,.103,.10));
    float debris = .55*maria(p*13.) + .39*maria(p*44.)+.25*maria(p*123.);
    float relief = .195 + 1.12*(debris-.58) + .48*seas + .14*(1.-dot(n,-uMoon));
    relief -= zoom*(.29*crater(p*6.8)+.23*crater(p*12.5)+.15*crater(p*29.5)
            +ejecta(p-vec2(-.11,-.677))+.63*ejecta(p-vec2(-.33,.15)));
    float visibility = max(zoom*.76, smoothstep(0.,.86,uEclipse));
    vec3 color = vec3(270.,264.,254.)-vec3(78.,82.,84.)*relief*(.16+visibility)-zoom*vec3(10.,13.,16.);
    float penumbra = length(p-vec2(uShadow,.08));
    float light = smoothstep(1.005,1.32,penumbra);
    vec3 ember = mix(vec3(49.,16.,14.),vec3(201.,87.,39.),pow(length(p),3.));
    ember *= (1.-.6*relief);
    color = mix(ember,color,light);
    gl_FragColor=vec4(color/255.,uMoonlight*(1.-uDay)*(1.-uStorm)*(1.-.42*uFog));
}
