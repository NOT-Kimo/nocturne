uniform sampler2D uNoise, uSea;
uniform vec3 uMoon, uBoat, uSun;
uniform float uStorm,uWeatherTime,uRain;
uniform bool uFreeWeather;
uniform bool uFront;
uniform float uFog,uMoonlight,uWind,uWaves,uWindTime,uCloudTime,uEvening;
uniform vec3 uMist;
uniform vec4 uStrike;
uniform sampler2D uBolt;
uniform float uShower, uDawn, uDay;
uniform float uRadius, uTime, uOpen, uEclipse, uShadow, uPixel, uZoom;
uniform vec2 uView;

// Work in display-referred intensities. Values are expressed in 8-bit
// increments so the small differences between near-black tones stay explicit.
float sq(float x) { return x*x; }
float sat(float x) { return clamp(x,0.,1.); }
float gauss(float x) { return exp2(-x*x); }
float grain(vec2 p) {
    return fract(52.982 * fract(dot(p,vec2(0.06711056,0.00583715))))-0.5;
}
vec3 develop(vec3 c, vec2 px) {
    vec2 v = px/uView-.5;
    float falloff = 1.0-.48*dot(v,v);
    return (c * falloff + (1.6+min(c.r*.09,2.))*grain(px))/255.;
}
vec2 turn(vec2 p) { return mat2(.8,.6,-.6,.8)*p; }
vec2 back(vec2 p) { return mat2(.8,-.6,.6,.8)*p; }
float angleLight(vec3 dir) {
    return dot(normalize(dir.xz),normalize(uMoon.xz));
}
// Angular coordinates keep the return stroke aligned with its reflection.
vec2 stormBearing(vec3 d) {
    if(!uFreeWeather) return d.xy/max(.05,-d.z);
    float angle=atan(d.x,-d.z)-uStrike.x;
    return vec2(uStrike.x+atan(sin(angle),cos(angle)),d.y/max(.05,length(d.xz)));
}
vec3 bolt(vec2 bearing, float blur) {
    vec2 uv=vec2(.5,0.)+(bearing-vec2(uStrike.x,0.))/max(.001,uStrike.y);
    if(uv.x<=0. || uv.x>=1. || uv.y<0. || uv.y>=1.) return vec3(0.);
    float veil=1.-smoothstep(.55,1.,uv.y);
    return textureLod(uBolt,uv,blur).rgb*veil;
}
float moonPower() {
    return uMoonlight*(1.-uStorm)*(.56+.44*uOpen) * (1.-.97*uEclipse);
}

float frontCover(float altitude,float noise) {
    if(!uFront) return uStorm;
    float edge=1.38*uStorm-.16+.075*noise;
    return (1.-smoothstep(edge-.15,edge+.21,altitude))*smoothstep(0.,.22,uStorm);
}

// The far side of the sky. Use the same folded profile in the sea reflection.
float curtain(float bearing, float t) {
    float x = bearing*3.9+.24*sin(t*.15+bearing*2.);
    float h = sin(x+1.4)+.52*sin(2.3*x+.2*t)+.25*cos(4.7*x-t*.17);
    return .235 + h*.057 + .037*sin(bearing*1.4-.08*t);
}
