// Both the order of these fields and the order of their choices are part of v2.
export const shapes={
  cut:['Crop','Buns','Waves','Shaved','Buzz','Fade','Quiff','Curls','Part'],
  facial:['Clean','Moustache','Goatee','Beard'],
  top:['Coat','Crewneck','Hoodie','Varsity'],
  frames:['None','Round','Square']
}
export const extras={pin:'Star pin',hoops:'Hoop earrings'}
export const dyes={skin:'Skin',hair:'Hair',eyes:'Eyes',beard:'Beard',coat:'Top',scarf:'Accent',jeans:'Pants',boots:'Boots',metal:'Jewelry',rim:'Frames'}
export const palettes={
  skin:['#ffcca3','#e9a574','#c47d55','#925338','#623831'],
  hair:['#582f2b','#272335','#ad5435','#ebba72','#bdb8d6'],
  coat:['#448f96','#b84b4c','#e8a242','#8b74ba','#e9d8ba'],
  scarf:['#ff6740','#ffc363','#94dcd4','#f3aac9','#b6a6ee']
}
export const baseLook={
  cut:'Shaved',facial:'Clean',top:'Crewneck',frames:'None',pin:false,wrap:'None',hoops:false,
  skin:'#c47d55',hair:'#28232d',eyes:'#804531',beard:'#28232d',coat:'#657997',
  scarf:'#e8cc94',jeans:'#3e465f',boots:'#813e32',metal:'#f6b359',rim:'#493741'
}
const legacy=/^[0-2][0-4]{4}[01]$/
const fields=Object.keys(dyes)
// The original scarf flag (1) used the wearer's seat to choose the style.
// Keep that meaning for saved outfits. New choices travel with the Keeper.
const wraps=['None',undefined,'Flowing','Draped']
export const scarves=wraps.filter(Boolean)
export function valid(code) {
  if(typeof code!=='string') return false
  if(legacy.test(code)) return true
  if(!/^v2\.[0-9]{4}[01][0-3][01]\.[0-9a-f]+$/i.test(code) || code.length!==11+6*fields.length) return false
  return Object.values(shapes).every((list,i)=>list[code[i+3]]!==undefined)
}
export function encode(style) {
  const shape=Object.entries(shapes).map(([key,list])=>list.indexOf(style[key])).join('')
  const bits=[Number(style.pin),wraps.indexOf(style.wrap),Number(style.hoops)].join('')
  return 'v2.'+shape+bits+'.'+fields.map(k=>style[k].slice(1)).join('')
}
export function outfit(code) {
  if(!valid(code)) code='000000'
  if(legacy.test(code)) {
    const style={cut:shapes.cut[code[0]],glasses:code[5]==='1'}
    Object.entries(palettes).forEach(([key,list],i)=>{style[key]=list[code[i+1]]})
    return style
  }
  const style={}
  Object.entries(shapes).forEach(([key,list],i)=>{style[key]=list[code[i+3]]})
  style.pin=code[7]==='1'
  if(code[8]!=='1') style.wrap=wraps[code[8]]
  style.hoops=code[9]==='1'
  fields.forEach((key,i)=>{style[key]='#'+code.slice(11+i*6,17+i*6).toLowerCase()})
  return style
}
export function completeLook(style,seat=0) {
  const {glasses,...look}=style
  return {...baseLook,wrap:seat?'Draped':'Flowing',pin:true,top:'Coat',frames:glasses?'Round':'None',beard:style.hair,...look}
}
export const starters={
  'Start from scratch':baseLook,
  Sam:completeLook(outfit('000000')),
  Lou:completeLook(outfit('212130'),1),
  Ember:{...baseLook,cut:'Quiff',facial:'Moustache',top:'Hoodie',skin:'#e9a574',coat:'#b34431',hair:'#512728',beard:'#512728',frames:'Round'},
  Luna:{...baseLook,cut:'Waves',top:'Coat',skin:'#ffcca3',hair:'#56304b',coat:'#7161aa',wrap:'Draped',scarf:'#a2dcd9',pin:true}
}
