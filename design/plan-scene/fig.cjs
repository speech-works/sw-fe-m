// DEV ONLY (design/plan-scene): one kit avatar as an SVG group in site units (320 x 310), the same transform as
// app/components/KitAvatar/kitLook.ts stillSvg, with no blob.
const path=require('path');
const KD=path.join(__dirname,'../../app/components/KitAvatar/kit');
const Kit=require(path.join(KD,'avatarKit.js')), CAT=require(path.join(KD,'catalog.json')), STAGE=require(path.join(KD,'stage.json'));
const S=STAGE.stage, ZOOM=CAT.zoom, BP=14;
const FIGURE_T=`translate(${S.tx} ${S.ty}) scale(${S.scale})`, ZOOM_T=`translate(500 ${1000+BP}) scale(${ZOOM}) translate(-500 -1000)`;
function figure(look, uid){
  const m={parts:{...CAT.defaultManifest.parts,...look.parts,bg:null},colors:{...CAT.defaultManifest.colors,...look.colors}};
  const raw=Kit.compose(CAT,m,{shape:'none',bg:false,zoom:1,uid});
  const defs=(raw.match(/<defs>([\s\S]*?)<\/defs>/)||['',''])[1];
  const inner=raw.replace(/^<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'').replace(/<defs>[\s\S]*?<\/defs>/,'').replace(/ data-(?:part|layer)="[^"]*"/g,'');
  return {defs, g:`<g transform="${FIGURE_T}"><g transform="${ZOOM_T}">${inner}</g></g>`};
}
// The kit composer can repeat an attribute on one element (outline added to a stroked collar line). XML renderers reject
// that; react-native-svg's parser keeps the LAST value, so keep the last one here too (what the phone draws).
function dedupe(svg){return svg.replace(/<([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")+)\s*(\/?)>/g,(m,tag,attrs,sl)=>{const o=new Map();for(const a of attrs.matchAll(/([\w:-]+)="([^"]*)"/g)){o.delete(a[1]);o.set(a[1],a[2]);}return '<'+tag+[...o].map(([k,v])=>` ${k}="${v}"`).join('')+(sl?'/':'')+'>';});}
const _fig=figure;
module.exports={figure:(l,u)=>{const f=_fig(l,u);return {defs:dedupe(f.defs),g:dedupe(f.g)};},CAT,STAGE,dedupe};
