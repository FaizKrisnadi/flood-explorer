// The live map: streets by default, satellite on request. The drawn atlas stands in until it loads, or if it cannot.
'use strict';
const GLV='https://unpkg.com/maplibre-gl@5.6.2/dist/maplibre-gl',GL={mode:'map',map:null,el:null,ready:null,seq:0,o:null};
const RAMPM=['#b9d5e9','#8fbcdc','#649fca','#3e83b6','#1d6299','#0b3a63'],RAMPN=['#d6caee','#c0afe4','#ac97d9','#8a70c4','#694aa5','#43256f'];
/* The atlas ramps run dark to light for the navy sea. On a pale street map they run light to dark. */
const rampLight=m=>isFlood(m)?RAMPM:m==='news'?RAMPN:[0,.2,.4,.6,.8,1].map(t=>mixHex(mixHex(FCOL[+m[1]],'#ffffff',.8),mixHex(FCOL[+m[1]],'#14202e',.35),t));
const glLoad=()=>GL.ready??=new Promise((ok,no)=>{
  const add=(tag,o)=>{const e=Object.assign(document.createElement(tag),{crossOrigin:'anonymous'},o);e.onerror=()=>no(Error('MapLibre did not load'));document.head.append(e);return e};
  add('link',{rel:'stylesheet',href:GLV+'.css',integrity:'sha384-gNYNsUmuZqDYiT3gbirWTV5K7rt71RoveS/yXAaU09d4ZUmeDVTD3XoqB6uJAIFR'});
  add('script',{src:GLV+'.js',integrity:'sha384-1qC0PnXk2fgMDybOtZF1ui4LM5Sxm7o0TbEkwfxTTVdlZvuNENNGCKUub7d644HP'}).onload=()=>ok();
}).catch(e=>{GL.ready=null;throw e});
/* One street style, coloured for the theme. The satellite pictures are the same in both. */
const TINT={light:{land:'#faf9f6',water:'#e1ebf1',green:'#e6ece2',line:'#d6d9dc',edge:'#9aa9b8',text:'#2b3a4a',sea:'#6c8ba3',halo:'#ffffff'},dark:{land:'#1d2b3a',water:'#0b1724',green:'#1f3038',line:'#33475b',edge:'#5b7289',text:'#e3ebf3',sea:'#7d9db9',halo:'#0b1724'}};
function tint(st){
  const c=TINT[isDark()?'dark':'light'],lang=S.lang;
  for(const l of st.layers){
    const p=l.paint??={},w=/water/.test(l.id);
    if(l.type==='background')p['background-color']=c.land;
    else if(l.type==='fill'){p['fill-color']=w?c.water:/wood|park|grass|landcover/.test(l.id)?c.green:/building/.test(l.id)?c.line:c.land;delete p['fill-outline-color'];delete p['fill-pattern']}
    else if(l.type==='line')p['line-color']=w?c.water:/boundary|admin/.test(l.id)?c.edge:/casing/.test(l.id)?c.land:c.line;
    else if(l.type==='symbol'){p['text-color']=w?c.sea:c.text;p['text-halo-color']=w?c.water:c.halo;p['text-halo-width']=1.4;delete p['icon-color'];
      if(isDark()&&l.layout?.['icon-image'])p['icon-opacity']=.35;
      if(/^(label|place|water)/.test(l.id)&&l.layout?.['text-field'])l.layout['text-field']=['coalesce',['get','name:'+lang],['get','name:latin'],['get','name']]}
  }
  st.layers=st.layers.filter(l=>l.type!=='raster');return st;
}
let STREET=null;
const glStyle=async mode=>{const c=DB.manifest.basemap_modes[mode];if(c.kind==='style_object')return structuredClone(c.style);
  STREET??=await(await fetch(c.style_url,{signal:AbortSignal.timeout(15000)})).json();return tint(structuredClone(STREET))};
const glLook=()=>GL.mode==='map'?`map-${isDark()?'dark':'light'}-${S.lang}`:GL.mode;
/* The street and drawn maps follow the theme; satellite pictures always need the light-on-dark ramp. */
const paleMap=()=>(GL.mode==='map'||GL.mode==='atlas')&&!isDark(),mapRamp=m=>paleMap()?rampLight(m):rampFor(m),seasonCols=()=>paleMap()?SCOLW:SCOL;
const HOMEBOX=[[95,-11.1],[141.1,6.1]];
const glFill=(o,v,br,rp)=>o.metric==='season'?(v==null?null:seasonCols()[sGroup(v)]):!v?null:rp[br.length?Math.round(clsOf(v,br)*5/br.length):5];
function glPaint(){
  const m=GL.map,o=GL.o;if(!m||!o||!GL.styled)return;
  const fc={type:'FeatureCollection',features:o.fs.map(f=>{const c=f.properties.code,q=glFill(o,o.vals.get(c),o.br,o.rp);return{type:'Feature',geometry:f.geometry,properties:{code:c,fill:q||'#000000',on:q?1:0,sel:c===o.on?1:0}}})};
  const near={type:'FeatureCollection',features:o.scope==='ID'?[]:DB.geoP.features};
  if(m.getSource('fx')){m.getSource('fx').setData(fc);m.getSource('near').setData(near)}
  else{
    const pale=paleMap(),street=GL.mode==='map',ls=m.getStyle().layers,[far,by]=street?[.82,.5]:[.8,.3]; // the ground shows through as you zoom in
    /* Place names sit above the colours. */
    const under=street?ls.find(l=>l.type==='symbol')?.id:undefined;
    m.addSource('near',{type:'geojson',data:near});m.addSource('fx',{type:'geojson',data:fc});
    m.addLayer({id:'near',type:'fill',source:'near',paint:{'fill-color':pale?'#5f7a94':'#8fb0cf','fill-opacity':.07}},under);
    m.addLayer({id:'near-line',type:'line',source:'near',paint:{'line-color':pale?'#5f7a94':'#8fb0cf','line-width':1,'line-opacity':.6}},under);
    m.addLayer({id:'fx',type:'fill',source:'fx',paint:{'fill-color':['get','fill'],'fill-opacity':['interpolate',['linear'],['zoom'],5,['*',['get','on'],far],10,['*',['get','on'],by]]}},under);
    m.addLayer({id:'fx-line',type:'line',source:'fx',paint:{'line-color':['case',['==',['get','sel'],1],pale?'#14202e':'#ffffff',street&&!pale?'#0d1722':'#ffffff'],'line-width':['case',['==',['get','sel'],1],3,.9],'line-opacity':['case',['==',['get','sel'],1],1,.75]}},under);
    for(const src of['near','fx'])m.addLayer({id:src+'-hot',type:'line',source:src,filter:['==',['get','code'],''],paint:{'line-color':pale?'#d21f2b':'#ffc94d','line-width':3.5}},under);
    GL.hot='';
  }
  GL.pad=o.pad?{left:o.pad.l+8,right:o.pad.r+8,top:o.pad.t+8,bottom:o.pad.b+8}:28;
  hold();
  if(GL.fit!==o.scope){const first=!GL.cam;GL.fit=o.scope;const[a,b,c,d]=o.scope==='ID'?[]:boxOf(o.fs),box=o.scope==='ID'?HOMEBOX:[[a,-d],[c,-b]];
    const cam=m.cameraForBounds(box,{padding:GL.pad});const stay=GL.stay&&cam&&m.getZoom()>cam.zoom+.6;GL.stay=false;GL.home=cam?.zoom??m.getZoom();GL.cam=cam||{center:m.getCenter(),zoom:GL.home};
    if(cam&&!stay)m.easeTo({...cam,duration:calm()||first?0:900})}
  glSync();
}
/* Nobody should be able to drag Indonesia out of sight: the limit is the opening view with a little to spare. */
function hold(){
  const m=GL.map,{clientWidth:W,clientHeight:H}=GL.el,k=W+'x'+H;if(!W||GL.held===k)return;const cam=m.cameraForBounds(HOMEBOX,{padding:GL.pad});if(!cam)return;GL.held=k;
  const M=maplibregl.MercatorCoordinate,c=M.fromLngLat(cam.center),s=1/(512*2**cam.zoom),dx=W*s*.56,dy=H*s*.56,at=(x,y)=>new M(c.x+x,c.y+y).toLngLat();
  m.setMaxBounds([at(-dx,dy),at(dx,-dy)]);
}
/* Slider, way back, and one-finger dragging, which waits until the map is zoomed in so that a swipe can still scroll the page. */
function glSync(){
  const m=GL.map,el=$('#map');if(!m||!el||GL.home==null)return;const r=$('.zoom input',el);if(r)r.value=Math.max(0,m.getZoom()-GL.home)/Math.log2(ZMAX);
  m.dragPan[GL.touch&&!liveIn()?'disable':'enable']();
  if(GL.quiet||m.isMoving())return;const a=m.project(GL.cam.center),b=m.project(m.getCenter());moved(el,Math.abs(m.getZoom()-GL.home)>.05||Math.hypot(a.x-b.x,a.y-b.y)>40);
}
/* Zooming in on Indonesia swaps provinces for regencies, and back again on the way out. */
function autoLevel(){
  if(S.scope!=='ID'||S.view!=='dash'||S.pinLv||GL.home==null)return;const z=GL.map.getZoom()-GL.home,lv=z>1.5?'regency':z<1.2?'province':S.lv;
  if(lv!==S.lv&&S.lv!=='district'){S.lv=lv;hideTip();const e=$('#mlv');if(e)e.value=lv;mapOn();rank()}
}
/* What is under the pointer: the coloured places first, then the provinces around them. */
const glAt=e=>GL.map.getLayer('fx')?GL.map.queryRenderedFeatures(e.point,{layers:['fx','near']})[0]?.properties.code:null;
function glHot(c){
  if(GL.hot===c||!GL.map?.getLayer('fx-hot'))return;GL.hot=c;for(const s of['fx','near'])GL.map.setFilter(s+'-hot',['==',['get','code'],s==='near'&&GL.o.vals.has(c)?'':c]);
  const v=c&&GL.o.vals.get(c);$$('#key li').forEach((e,i)=>e.classList.toggle('at',!!v&&GL.o.metric!=='season'&&i===clsOf(v,GL.o.br)));
}
const liveIn=()=>!!GL.map&&GL.home!=null&&GL.map.getZoom()>GL.home+.02;
const liveZoom=z=>{if(GL.map&&GL.home!=null)GL.map.setZoom(GL.home+z*Math.log2(ZMAX))};
/* Lays the live map over the drawn one, which stays in view until the live map is ready. */
async function drawLive(el,o){
  const my=++GL.seq;
  if(GL.mode==='atlas'){el.classList.remove('live');GL.el?.remove();return}
  GL.o=o;if(GL.styled&&GL.shown===glLook())el.classList.add('live');
  let style;try{[style]=await Promise.all([GL.shown===glLook()&&GL.map?null:glStyle(GL.mode),glLoad()])}catch(e){console.error(e);if(my===GL.seq)glOff();return}
  if(my!==GL.seq||!el.isConnected)return;
  if(!GL.el){GL.el=document.createElement('div');GL.el.className='gl'}
  if(GL.el.parentNode!==el)el.append(GL.el);
  if(!GL.map){
    const m=GL.map=new maplibregl.Map({container:GL.el,style,center:[118,-2.4],zoom:3.8,maxZoom:14,maxBounds:[[62,-58],[174,58]],renderWorldCopies:false,attributionControl:{compact:false},canvasContextAttributes:{preserveDrawingBuffer:true},dragRotate:false,pitchWithRotate:false,touchPitch:false});
    GL.shown=glLook();m.scrollZoom.setWheelZoomRate(1/180);m.touchZoomRotate.disableRotation();m.keyboard.disableRotation();GL.touch=matchMedia('(pointer:coarse)').matches;
    m.on('style.load',()=>{GL.styled=true;clearTimeout(GL.wait);glPaint();const e=$('#map');e?.classList.add('live');if(e)tour(e)});
    m.on('zoom',glSync);m.on('moveend',glSync);m.on('zoomend',autoLevel);
    GL.el.addEventListener('pointerdown',e=>{GL.touch=e.pointerType==='touch';glSync()},true);GL.el.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')GL.touch=false},true);
    m.on('click',e=>{const c=glAt(e);if(GL.touch)tapCard($('#map'),c);else if(c&&c!==S.scope){GL.stay=true;setScope(c)}});
    m.on('mousemove',e=>{if(GL.touch)return;const c=glAt(e);m.getCanvas().style.cursor=c?'pointer':'';glHot(c||'');if(c)showTip(mapTip(GL.o,c),e.originalEvent.clientX,e.originalEvent.clientY);else hideTip()});
    m.on('mouseout',()=>{glHot('');hideTip()});m.on('dragstart',hideTip);m.on('zoomstart',e=>{if(e.originalEvent)hideTip()});glWait();
  }else if(GL.shown!==glLook()){GL.shown=glLook();GL.styled=false;GL.map.setStyle(style,{diff:false});glWait()}
  GL.map.resize();glPaint();
}
/* A background that never arrives must not leave an empty panel. */
const glWait=()=>{clearTimeout(GL.wait);GL.wait=setTimeout(()=>{if(!GL.styled)glOff()},15000)};
function glOff(){clearTimeout(GL.wait);GL.map?.remove();GL.map=null;GL.el?.remove();GL.el=null;GL.styled=false;GL.fit=GL.cam=GL.held=null;GL.mode='atlas';toast(T().nobase);const s=$('#base');if(s)s.value='atlas';mapOn()}
