// Street and satellite backgrounds. MapLibre loads only when one is chosen.
'use strict';
const GLV='https://unpkg.com/maplibre-gl@5.6.2/dist/maplibre-gl',GL={mode:'atlas',map:null,el:null,ready:null,seq:0,o:null};
const RAMPN=['#e6def5','#cdbfeb','#ac97d9','#8a70c4','#694aa5','#43256f'];
/* The atlas ramps run dark to light for the navy sea. On a pale street map they run light to dark. */
const rampLight=m=>isFlood(m)?RAMPL.flood:m==='news'?RAMPN:[0,.2,.4,.6,.8,1].map(t=>mixHex(mixHex(FCOL[+m[1]],'#ffffff',.8),mixHex(FCOL[+m[1]],'#14202e',.35),t));
const glLoad=()=>GL.ready??=new Promise((ok,no)=>{
  const add=(tag,o)=>{const e=Object.assign(document.createElement(tag),{crossOrigin:'anonymous'},o);e.onerror=()=>no(Error('MapLibre did not load'));document.head.append(e);return e};
  add('link',{rel:'stylesheet',href:GLV+'.css',integrity:'sha384-gNYNsUmuZqDYiT3gbirWTV5K7rt71RoveS/yXAaU09d4ZUmeDVTD3XoqB6uJAIFR'});
  add('script',{src:GLV+'.js',integrity:'sha384-1qC0PnXk2fgMDybOtZF1ui4LM5Sxm7o0TbEkwfxTTVdlZvuNENNGCKUub7d644HP'}).onload=()=>ok();
}).catch(e=>{GL.ready=null;throw e});
const glStyle=mode=>{const c=DB.manifest.basemap_modes[mode];return c.kind==='style_object'?structuredClone(c.style):c.style_url};
const glFill=(o,v,br,rp)=>o.metric==='season'?(v==null?null:SCOL[sGroup(v)]):!v?null:rp[br.length?Math.round(clsOf(v,br)*5/br.length):5];
function glPaint(){
  const m=GL.map,o=GL.o;if(!m||!o||!GL.styled)return;
  const fc={type:'FeatureCollection',features:o.fs.map(f=>{const c=f.properties.code,q=glFill(o,o.vals.get(c),o.br,o.rp);return{type:'Feature',geometry:f.geometry,properties:{code:c,fill:q||'#000000',on:q?1:0,sel:c===o.on?1:0}}})};
  if(m.getSource('fx'))m.getSource('fx').setData(fc);
  else{
    m.addSource('fx',{type:'geojson',data:fc});const[far,near]=GL.mode==='map'?[.78,.5]:[.8,.3]; // the ground shows through as you zoom in
    m.addLayer({id:'fx',type:'fill',source:'fx',paint:{'fill-color':['get','fill'],'fill-opacity':['interpolate',['linear'],['zoom'],5,['*',['get','on'],far],10,['*',['get','on'],near]]}});
    m.addLayer({id:'fx-line',type:'line',source:'fx',paint:{'line-color':GL.mode==='map'?'#14202e':'#ffffff','line-width':['case',['==',['get','sel'],1],3,.7],'line-opacity':['case',['==',['get','sel'],1],1,.6]}});
  }
  if(GL.key!==o.key){GL.key=o.key;const[a,b,c,d]=o.scope==='ID'?[95,-6.1,141.1,11.1]:boxOf(o.fs);m.fitBounds([[a,-d],[c,-b]],{padding:o.pad?{left:o.pad.l+8,right:o.pad.r+8,top:o.pad.t+8,bottom:o.pad.b+8}:28,duration:calm()?0:500})}
}
/* Draws the same classes as the atlas map. Returns false when the background is off. */
async function drawLive(el,o){
  const my=++GL.seq;
  if(GL.mode==='atlas'){el.classList.remove('live');GL.el?.remove();return}
  GL.o=o;el.classList.add('live');
  try{await glLoad()}catch{if(my===GL.seq)glOff();return}
  if(my!==GL.seq||!el.isConnected)return;
  if(!GL.el){GL.el=document.createElement('div');GL.el.className='gl'}
  if(GL.el.parentNode!==el)el.append(GL.el);
  if(!GL.map){
    const m=GL.map=new maplibregl.Map({container:GL.el,style:glStyle(GL.mode),center:[118,-2.4],zoom:3.8,attributionControl:{compact:false},canvasContextAttributes:{preserveDrawingBuffer:true},dragRotate:false,cooperativeGestures:true});
    GL.shown=GL.mode;m.touchZoomRotate.disableRotation();
    m.on('style.load',()=>{GL.styled=true;clearTimeout(GL.wait);glPaint()});
    m.on('click','fx',e=>setScope(e.features[0].properties.code));
    m.on('mousemove','fx',e=>{m.getCanvas().style.cursor='pointer';showTip(mapTip(GL.o,e.features[0].properties.code),e.originalEvent.clientX,e.originalEvent.clientY)});
    m.on('mouseleave','fx',()=>{m.getCanvas().style.cursor='';hideTip()});
    m.on('movestart',hideTip);glWait();
  }else if(GL.shown!==GL.mode){GL.shown=GL.mode;GL.styled=false;GL.map.setStyle(glStyle(GL.mode),{diff:false});glWait()}
  GL.map.resize();glPaint();
}
/* A background that never arrives must not leave an empty panel. */
const glWait=()=>{clearTimeout(GL.wait);GL.wait=setTimeout(()=>{if(!GL.styled)glOff()},15000)};
function glOff(){clearTimeout(GL.wait);GL.map?.remove();GL.map=null;GL.el?.remove();GL.el=null;GL.styled=false;GL.key=null;GL.mode='atlas';toast(T().nobase);const s=$('#base');if(s)s.value='atlas';mapOn()}
