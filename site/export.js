// Downloads: figures as CSV, the map as PNG.
'use strict';
const save=(blob,file)=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);toast(T().saved)};
const fileName=(what,ext)=>`flood-${what.toLowerCase().replace(/\./g,'-')}-${mIso(S.from)}-${mIso(S.to)}.${ext}`;
async function saveCsv(codes,what){
  const{toCsv}=await import('./explorer-utils.mjs?v='+VER);
  const head=['code','name','within','level','period_from','period_to','unique_event_count','event_start_days','cumulative_intersection_area_km2','max_coverage_ratio','news_reports','dataset_version','coverage_note','source'];
  const note='Events may intersect multiple areas. Days count event start dates. Area is cumulative; repeated footprints can overlap. Flood records end 2026-02-03. Zero means no records in this release, not no flood.';
  const rows=codes.map(c=>[c,rawName(c),parent(c)==='ID'?'Indonesia':rawName(parent(c)),level(c),mIso(S.from),mIso(S.to),agg(c,'ev'),agg(c,'days'),+agg(c,'area').toFixed(1),+agg(c,'cov').toFixed(5),level(c)==='district'?'':agg(c,'news'),DB.manifest.dataset_version,note,'https://doi.org/10.5281/zenodo.18647054; https://www.gdeltproject.org/']);
  save(new Blob([toCsv([head,...rows])],{type:'text/csv;charset=utf-8'}),fileName(what,'csv'));
}
const loadImage=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('image'));i.src=src});
/* The page's styles do not reach a standalone SVG, so copy the ones that draw it. */
async function atlasImage(svg,w,h){
  const copy=svg.cloneNode(true),from=[...svg.querySelectorAll('path,text')],to=[...copy.querySelectorAll('path,text')];
  from.forEach((e,i)=>{const c=getComputedStyle(e),t=to[i];t.removeAttribute('class');t.setAttribute('style',`fill:${c.fill};stroke:${c.stroke};stroke-width:${c.strokeWidth};stroke-dasharray:${c.strokeDasharray};stroke-linejoin:round;opacity:${c.opacity};vector-effect:${c.vectorEffect}`+(e.tagName==='text'?`;font:${c.fontStyle} ${c.fontWeight} ${c.fontSize} sans-serif;text-anchor:middle;paint-order:stroke`:''))});
  copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width',w);copy.setAttribute('height',h);
  const u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));
  try{return await loadImage(u)}finally{URL.revokeObjectURL(u)}
}
async function saveMap(){
  const el=$('#map'),svg=$(':scope>svg',el),w=svg.clientWidth,full=svg.clientHeight,h=full,k=2,top=74,low=86,live=GL.mode!=='atlas'&&GL.map&&GL.styled,t=T(),css=getComputedStyle(document.documentElement),V=n=>css.getPropertyValue('--'+n).trim();
  const img=live?GL.map.getCanvas():await atlasImage(svg,w*k,full*k);
  const cv=Object.assign(document.createElement('canvas'),{width:w*k,height:(h+top+low)*k}),g=cv.getContext('2d'),F='"Plus Jakarta Sans",sans-serif';
  g.scale(k,k);g.fillStyle=V('card');g.fillRect(0,0,w,h+top+low);g.fillStyle=V('water');g.fillRect(0,top,w,h);g.drawImage(img,0,0,img.width,img.height*h/full,0,top,w,h);
  const put=(s,x,y,f,c=V('ink'))=>{g.font=f+' '+F;g.fillStyle=c;g.fillText(s,x,y,w-x-16)};
  const what=S.metric==='season'?t.seasonLens:t.m[S.metric];
  put(`${name(S.scope)}: ${what.toLowerCase()}`,18,33,'700 20px');put(S.metric==='season'?t.seasonKey:span(S.from,S.to),18,56,'500 13px',V('mute'));
  let x=18;const y=top+h+16,chip=(c,s,wd,dash)=>{g.fillStyle=c;g.fillRect(x,y,wd,11);if(dash){g.strokeStyle=V('mute');g.strokeRect(x+.5,y+.5,wd-1,10)}g.font='500 11.5px '+F;g.fillStyle=V('soft-ink')};
  if(S.metric==='season')for(const[i,n]of[...t.seasons,t.seasonNone].entries()){chip(seasonCols()[i]||V('land'),n,12,i>3);g.fillText(n,x+17,y+10);x+=g.measureText(n).width+34}
  else{const{br,rp}=GL.last,n=br.length+1,wd=Math.min(58,(w-150)/n);for(let i=0;i<n;i++){chip(rp[br.length?Math.round(i*5/br.length):5],'',wd);if(i<n-1){g.textAlign='center';g.fillText(shortFmt(S.metric,br[i]),x+wd,y+25);g.textAlign='left'}x+=wd}x+=22;chip(V('land'),'',24,1);g.fillText(isResp(S.metric)?t.few:t.nodata,x+31,y+10)}
  put(`${t.src}: Groundsource, GDELT, cahyadsn/wilayah`+(live?'. '+glCredit():''),18,y+44,'400 11.5px',V('mute'));put('flood.faizkrisnadi.com',18,y+61,'600 11.5px',V('mute'));
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));if(!blob)throw Error('png');save(blob,fileName(S.scope==='ID'?'indonesia':S.scope,'png'));
}
const glCredit=()=>new DOMParser().parseFromString(DB.manifest.basemap_modes[GL.mode].attribution_html,'text/html').body.textContent.trim();
