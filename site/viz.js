// Drawing. Every function renders into an element it is given.
'use strict';
const mixHex=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const RAMP={flood:['#2f6b9a','#4585b3','#669fc8','#92bfdd','#c0dcee','#f7fcff'],news:['#5b4f96','#7564ac','#9484c4','#b5a6da','#d6ccee','#fbf8ff']};
const RAMPL={flood:['#dcebf5','#b3d2e8','#7fb1d5','#4689b8','#1d6299','#0b3a63']};
const SCOL=['#79b8ea','#7fcf9e','#ffc65c','#f58f87']; // Dec–Feb, Mar–May, Jun–Aug, Sep–Nov on the navy sea
const SCOLW=['#2f7fb8','#3f9a62','#b87b00','#c9534b'];
const sGroup=mid=>Math.floor(((mid+1)%12)/3);
const rampFor=m=>isFlood(m)?RAMP.flood:m==='news'?RAMP.news:[.0,.2,.4,.6,.8,1].map(t=>mixHex(mixHex(FCOL[+m[1]],'#0e3357',.45),mixHex(FCOL[+m[1]],'#ffffff',.86),t));
function classes(vals){
  const v=vals.filter(x=>x>0).sort((a,b)=>a-b);if(!v.length)return[];
  const q=[];for(let i=1;i<6;i++)q.push(v[Math.min(v.length-1,Math.floor(v.length*i/6))]);
  return[...new Set(q)];
}
const clsOf=(v,b)=>{let i=0;while(i<b.length&&v>=b[i])i++;return i};
const FV=k=>`var(--f${k})`; // response colours, by theme
const isDark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

/* Map */
const pathCache=new Map();
function geom(f){
  const k=f.properties.code+(f._d?'d':'');if(pathCache.has(f))return pathCache.get(f);
  let d='',x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,big=null,ba=0;
  const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  for(const p of polys){let a=0,cx=0,cy=0;
    p.forEach((r,ri)=>{let s='';for(let i=0;i<r.length;i++){const x=+r[i][0].toFixed(3),y=+(-r[i][1]).toFixed(3);s+=(i?'L':'M')+x+' '+y;
      if(!ri){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;const n=r[(i+1)%r.length],w=x*-n[1]-n[0]*y;a+=w;cx+=(x+n[0])*w;cy+=(y-n[1])*w}}d+=s+'Z'});
    if(Math.abs(a)>ba){ba=Math.abs(a);big=[cx/(3*a),cy/(3*a)]}}
  const o={d,box:[x0,y0,x1,y1],mid:big||[(x0+x1)/2,(y0+y1)/2],area:ba};pathCache.set(f,o);return o;
}
const byCode=new Map();
function featuresFor(scope,lv){
  const l=level(scope);
  if(l==='country')return lv==='district'?allOf('province').flatMap(p=>DB.geoD[p]?.features||[]):lv==='regency'?DB.geoR.features:DB.geoP.features;
  if(l==='province')return DB.geoR.features.filter(f=>f.properties.code.startsWith(scope+'.'));
  const r=l==='district'?parent(scope):scope;return(DB.geoD[r.slice(0,2)]?.features||[]).filter(f=>f.properties.code.startsWith(r+'.'));
}
function boxOf(fs){const b=[1e9,1e9,-1e9,-1e9];for(const f of fs){const g=geom(f).box;b[0]=Math.min(b[0],g[0]);b[1]=Math.min(b[1],g[1]);b[2]=Math.max(b[2],g[2]);b[3]=Math.max(b[3],g[3])}return b}
/* o: scope, lv, metric ('season' allowed), from, to, hl:Set, dim, static */
function drawMap(el,o){
  const W=el.clientWidth||800,H=el.clientHeight||440,fs=featuresFor(o.scope,o.lv);
  if(!fs.length)return null;
  const key=o.scope+o.lv+(o.focus||'');let K=el._k;
  if(!K||K.svg.parentNode!==el){el.innerHTML='<svg role="group"><g class="gx" aria-hidden="true"></g><g class="cx"></g><g class="fx"></g><g class="hi" aria-hidden="true"></g><g class="tx" aria-hidden="true"></g></svg>';K=el._k={svg:$('svg',el),vb:o.start}}
  const val=c=>{if(o.metric==='season'){const s=season(c);return s&&s.clear?s.mid:null}return agg(c,o.metric,o.from,o.to)};
  const vals=new Map(fs.map(f=>[f.properties.code,val(f.properties.code)]));
  const br=o.metric==='season'?[]:o.br||classes([...vals.values()]),SC=o.sc||SCOL,rp=o.metric==='season'?SC:o.rp||rampFor(o.metric);
  const pick=v=>o.metric==='season'?(v==null?null:SC[sGroup(v)]):!v?null:rp[br.length?Math.round(clsOf(v,br)*5/Math.max(1,br.length)):5];
  K.svg.setAttribute('aria-label',`${name(o.scope)}, ${o.metric==='season'?T().seasonLens:T().m[o.metric]}`);
  if(K.key!==key){
    setHot(K,null);
    const near=o.scope==='ID'?[]:DB.geoP.features;
    const ctx=level(o.scope)==='regency'||level(o.scope)==='district'?DB.geoR.features.filter(f=>f.properties.code.slice(0,2)===o.scope.slice(0,2)):[];
    $('.cx',K.svg).innerHTML=near.map(f=>`<path class="ctx" d="${geom(f).d}"/>`).join('')+ctx.map(f=>`<path class="ctx" d="${geom(f).d}"/>`).join('');
    $('.fx',K.svg).innerHTML=fs.map(f=>`<path data-c="${esc(f.properties.code)}" d="${geom(f).d}" fill-rule="evenodd"${o.static?'':' role="button" tabindex="-1"'}/>`).join('');
    $('.gx',K.svg).innerHTML=GRID;let[b0,b1,b2,b3]=o.focus?boxOf(fs.filter(f=>o.focus.includes(f.properties.code))):o.scope==='ID'?[95,-6.1,141.1,11.1]:boxOf(fs);
    const pw=(b2-b0)*(o.scope==='ID'?.012:.09)+.01,ph=(b3-b1)*(o.scope==='ID'?.02:.09)+.01;b0-=pw;b2+=pw;b1-=ph;b3+=ph;
    const p=o.pad||{l:0,r:0,t:0,b:0},iw=W-p.l-p.r,ih=H-p.t-p.b,s=Math.max((b2-b0)/iw,(b3-b1)/ih),w=W*s,h=H*s,lift=o.scope==='ID'&&!o.focus&&!o.pad&&W>700?h*.05:0;
    K.home=[(b0+b2)/2-(p.l+iw/2)*s,(b1+b3)/2-(p.t+ih/2)*s+lift,w,h];moveTo(K,K.home,!K.key&&!o.start||calm(),K.key?550:750);K.key=key;K.W=W;K.H=H;
  }else if(K.W!==W||K.H!==H){K.W=W;K.H=H;K.key=null;return drawMap(el,o)}
  for(const p of $$('.fx path',K.svg)){
    const c=p.dataset.c,v=vals.get(c),q=pick(v);
    p.style.fill=q||'';p.classList.toggle('no',!q);p.classList.toggle('on',c===o.on||!!o.hl?.has(c));
    p.style.opacity=o.hl&&o.dim&&!o.hl.has(c)?.28:'';
    if(!o.static)p.setAttribute('aria-label',`${name(c)}: ${o.metric==='season'?seasonText(c):v==null?T().few:fmt(o.metric,v)}`);
  }
  const f0=$('.fx path',K.svg);if(f0&&!o.static)f0.setAttribute('tabindex','0');
  K.o=o;K.vals=vals;K.fs=fs;K.br=br;if(!K.raf)labels(K);
  return{br,rp,vals,fs,key};
}
function labels(K){
  const{o,vals,fs}=K,v0=K.vb||K.home,px=v0[2]/K.W,used=[],p=o.pad,vb=p?[v0[0],v0[1],v0[2],v0[3]-p.b*px]:v0;
  const n=o.labels??(K.W<560?4:9),sz=K.W<560?12:13;
  const score=f=>(o.hl?.has(f.properties.code)?1e15:0)+(o.metric==='season'?geom(f).area:(vals.get(f.properties.code)||0));
  let h='';
  for(const f of[...fs].sort((a,b)=>score(b)-score(a))){
    if(used.length>=n)break;const g=geom(f),[x,y]=g.mid,t=name(f.properties.code,true),w=t.length*sz*.56*px,hh=sz*1.35*px;
    if(x<vb[0]+w/2||x>vb[0]+vb[2]-w/2||y<vb[1]+hh||y>vb[1]+vb[3]-hh)continue;
    const b=[x-w/2,y-hh/2,x+w/2,y+hh/2];if(used.some(u=>b[0]<u[2]&&b[2]>u[0]&&b[1]<u[3]&&b[3]>u[1]))continue;
    used.push(b);h+=`<text x="${x}" y="${y+sz*.35*px}" font-size="${sz*px}" stroke-width="${3.2*px}">${esc(t)}</text>`;
  }
  if(o.scope==='ID'&&K.W>560)for(const[x,y,en,id]of SEAS){const t=S.lang==='en'?en:id,w=t.length*7*px;if(x-w/2<vb[0]||x+w/2>vb[0]+vb[2]||y>vb[1]+vb[3]-20*px||used.some(u=>x-w/2<u[2]&&x+w/2>u[0]&&y-16*px<u[3]&&y+6*px>u[1]))continue;h+=`<text class="sn" x="${x}" y="${y}" font-size="${12.5*px}">${t}</text>`}
  $('.tx',K.svg).innerHTML=h;
  const sc=K.svg.parentNode?.querySelector('.scale');if(sc){const km=nice(px*111.32*90/1.6),wd=km/(px*111.32);sc.innerHTML=`<i style="width:${wd.toFixed(0)}px"></i>${nf(km)} km`}
}
/* Reference lines every 5 degrees, the equator marked, and sea names. */
const GRID=(()=>{let h='';for(let x=90;x<=150;x+=5)h+=`<path d="M${x} -20V25"/>`;for(let y=-20;y<=25;y+=5)h+=`<path d="M85 ${y}H155"${y?'':' class="eq"'}/>`;return h})();
const SEAS=[[101.5,9.2,'Indian Ocean','Samudra Hindia'],[110.6,5.1,'Java Sea','Laut Jawa'],[127.6,5.6,'Banda Sea','Laut Banda'],[134.6,-4,'Pacific Ocean','Samudra Pasifik'],[135.2,9.6,'Arafura Sea','Laut Arafura'],[107,-3.4,'Natuna Sea','Laut Natuna'],[121.6,-3.3,'Sulawesi Sea','Laut Sulawesi']];
const ZMAX=14;
/* Away from its opening view, the map offers a way back. */
const moved=(el,b)=>el.closest('.hero')?.classList.toggle('in',b);
const zoomed=K=>K.vb[2]<K.home[2]*.995;
function setView(K,v){
  K.vb=v;K.svg.setAttribute('viewBox',v.map(x=>+x.toFixed(4)).join(' '));
  const el=K.svg.parentNode,r=el?.querySelector('.zoom input');if(!el||el.classList.contains('live'))return;el.classList.toggle('in',zoomed(K));moved(el,zoomed(K));if(r)r.value=Math.log(K.home[2]/v[2])/Math.log(ZMAX);
}
/* The view for a new width, keeping the point at (fx,fy) still. Zooming all the way out returns to the opening view. */
function viewAt(K,nw,fx=.5,fy=.5){
  const[x,y,w,h]=K.goal||K.vb;nw=Math.max(K.home[2]/ZMAX,nw);if(nw>=K.home[2]*.995)return K.home;
  const r=nw/w;return[x+w*(1-r)*fx,y+h*(1-r)*fy,nw,h*r];
}
function moveTo(K,to,now,D=550){
  cancelAnimationFrame(K.raf);K.raf=0;K.goal=null;const from=K.vb,set=v=>setView(K,v);
  if(now||!from||document.hidden){set(to);if(K.o)labels(K);return}
  K.goal=to;$('.tx',K.svg).innerHTML='';const t0=performance.now();
  const step=t=>{const k=Math.min(1,Math.max(0,(t-t0)/D)),e=1-(1-k)**3;set(to.map((v,i)=>from[i]+(v-from[i])*e));if(k<1)K.raf=requestAnimationFrame(step);else{K.raf=0;K.goal=null;if(K.o)labels(K)}};
  K.raf=requestAnimationFrame(step);
}
function zoomBy(el,f){const K=el._k;if(!K)return;if(!f)return moveTo(K,K.home,calm());moveTo(K,viewAt(K,(K.goal||K.vb)[2]*f),calm(),300)}
/* The place under the pointer keeps its colour and gets an outline; the rest of the map steps back. */
function setHot(K,c){
  if(!K||K.hot===c)return;K.hot=c;const g=$('.hi',K.svg),f=c&&K.fs?.find(f=>f.properties.code===c);if(!g)return;
  K.svg.classList.toggle('hot',!!f);const p=f&&$(`.fx [data-c="${c}"]`,K.svg);
  g.innerHTML=f?`<path d="${geom(f).d}" fill-rule="evenodd" style="fill:${p?.style.fill||'var(--land)'}"/>`:'';
  const v=f&&K.vals.get(c);$$('#key li').forEach((e,i)=>e.classList.toggle('at',!!v&&K.o.metric!=='season'&&i===clsOf(v,K.br)));
}
/* The wheel zooms the map. When the map is fully out, scrolling down moves the page; so does scrolling up until the page is at its top. A gesture keeps the job it started with. */
const WH={t:0,zoom:false};
function wheelZooms(e,isIn){
  const now=performance.now(),same=now-WH.t<220;WH.t=now;
  if(e.ctrlKey||e.metaKey)return WH.zoom=true;
  if(!same)WH.zoom=Math.abs(e.deltaY)>=Math.abs(e.deltaX)&&(e.deltaY>0?isIn():scrollY<2);
  return WH.zoom;
}
let BOUND=null;
function bindMap(el,onPick){
  let d=null,pin=null;BOUND?.abort();BOUND=new AbortController();const sig={signal:BOUND.signal},fg=new Map();
  const spread=()=>{const[a,b]=[...fg.values()],r=el.getBoundingClientRect();return{l:Math.hypot(a.x-b.x,a.y-b.y)||1,x:((a.x+b.x)/2-r.left)/r.width,y:((a.y+b.y)/2-r.top)/r.height}};
  const lift=e=>{fg.delete(e.pointerId);if(pin&&fg.size<2){pin=null;labels(el._k)}};
  el.addEventListener('pointerdown',e=>{if(!el._k||e.button||e.target.closest('.zoom,.tapcard')||el.classList.contains('live'))return;const K=el._k;cancelAnimationFrame(K.raf);K.raf=0;K.goal=null;
    if(e.pointerType==='touch'){fg.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fg.size===2){d=null;hideTip();setHot(K,null);pin={...spread(),vb:[...K.vb]};return}}
    d={x:e.clientX,y:e.clientY,vb:[...el._k.vb],m:0,c:e.target.dataset?.c}});
  addEventListener('pointermove',e=>{if(fg.has(e.pointerId))fg.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pin&&fg.size===2){const K=el._k,s=spread(),[x,y,w,h]=pin.vb,nw=Math.min(K.home[2],Math.max(K.home[2]/ZMAX,w*pin.l/s.l)),r=nw/w;setView(K,nw>=K.home[2]*.995?K.home:[x+w*pin.x-nw*s.x,y+h*pin.y-h*r*s.y,nw,h*r]);return}
    if(!d||!el._k)return;const s=d.vb[2]/el._k.W,dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>5)d.m=1;if(d.m){hideTip();setHot(el._k,null);el.classList.add('drag');setView(el._k,[d.vb[0]-dx*s,d.vb[1]-dy*s,d.vb[2],d.vb[3]])}},sig);
  const end=()=>{if(d?.m)labels(el._k);d=null;el.classList.remove('drag')};
  addEventListener('pointerup',e=>{lift(e);const c=d&&!d.m&&d.c,tap=d&&!d.m&&e.pointerType==='touch'&&!e.target.closest?.('.tapcard');end();if(!el.isConnected)return;if(tap)tapCard(el,c);else if(c)onPick(c)},sig);addEventListener('pointercancel',e=>{lift(e);end()},sig);
  el.addEventListener('dblclick',e=>{if(e.target.dataset?.c||e.target.closest('.zoom')||el.classList.contains('live'))return;const b=el.getBoundingClientRect(),K=el._k;moveTo(K,viewAt(K,K.vb[2]*.5,(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height),calm(),300)});
  el.addEventListener('keydown',e=>{const c=e.target.dataset?.c;if(!c)return;
    if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick(c)}
    const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!k)return;e.preventDefault();
    const fs=el._k.fs,me=geom(fs.find(f=>f.properties.code===c)).mid;let best=null,bs=1e9;
    for(const f of fs){const m=geom(f).mid,dx=m[0]-me[0],dy=m[1]-me[1],al=dx*k[0]+dy*k[1],off=Math.abs(dx*k[1])+Math.abs(dy*k[0]);if(al>1e-6&&al+2*off<bs){bs=al+2*off;best=f}}
    if(best){e.target.tabIndex=-1;const n=$(`[data-c="${best.properties.code}"]`,el);n.tabIndex=0;n.focus()}});
  el.addEventListener('focusin',e=>{const c=e.target.dataset?.c;if(c&&e.target.matches(':focus-visible')){
    /* The drawn places stay in reach of the keyboard under the live map, which shows where the focus is. */
    if(el.classList.contains('live')){const[x,y]=geom(el._k.fs.find(f=>f.properties.code===c)).mid,b=el.getBoundingClientRect(),q=GL.map.project([x,-y]);glHot(c);
      if(q.x<0||q.y<0||q.x>b.width||q.y>b.height){GL.map.panTo([x,-y],{duration:0});Object.assign(q,GL.map.project([x,-y]))}showTip(mapTip(GL.o,c),b.left+q.x,b.top+q.y);return}
    const r=e.target.getBoundingClientRect();setHot(el._k,c);showTip(mapTip(el._k.o,c),r.left+r.width/2,r.top)}});
  const off=()=>{hideTip();if(el.classList.contains('live'))glHot('');else setHot(el._k,null)};el.addEventListener('focusout',off);
  el.addEventListener('pointermove',e=>{const c=e.target.dataset?.c;if(el.classList.contains('live'))return;if(c&&!d?.m&&e.pointerType!=='touch'){setHot(el._k,c);showTip(mapTip(el._k.o,c),e.clientX,e.clientY)}else if(!d)off()});
  el.addEventListener('pointerleave',off);
  el.addEventListener('input',e=>{if(!e.target.closest('.zoom'))return;const z=+e.target.value;if(el.classList.contains('live'))liveZoom(z);else moveTo(el._k,viewAt(el._k,el._k.home[2]/ZMAX**z),true)});
  el.addEventListener('wheel',e=>{
    const K=el._k,live=el.classList.contains('live');if(!K||e.target.closest('.zoom'))return;
    if(!wheelZooms(e,()=>live?liveIn():zoomed(K))){if(live)e.stopPropagation();return}
    if(live)return;e.preventDefault();hideTip();setHot(K,null);
    const b=K.svg.getBoundingClientRect(),dy=e.deltaY*(e.deltaMode?30:1),big=Math.abs(dy)>=50&&!calm();
    moveTo(K,viewAt(K,(K.goal||K.vb)[2]*Math.exp(Math.max(-60,Math.min(60,dy))*.008),(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height),!big,180);
  },{passive:false,capture:true});
}
const seasonText=c=>{const s=season(c),t=T();return!s?t.seasonFew:!s.clear?t.seasonNone:`${winLab(s.start)}, ${pct(s.share)}`};
/* Small columns for the hover card. */
const tipBars=(a,l,r,hot)=>{const mx=Math.max(...a);if(!mx)return'';const w=220/a.length;return`<svg viewBox="0 0 220 44" width="220" height="44" preserveAspectRatio="none" aria-hidden="true">${a.map((v,i)=>`<rect class="${hot(i)?'h':''}" x="${(i*w).toFixed(1)}" y="${(44-Math.max(1,v/mx*43)).toFixed(1)}" width="${(w-1.5).toFixed(1)}" height="44"/>`).join('')}</svg><div class="ax"><em>${l}</em><em>${r}</em></div>`};
function mapTip(o,c){
  const t=T();
  if(o.metric==='season'){const s=season(c);return`<b>${esc(name(c))}</b><strong class="w">${esc(seasonText(c))}</strong>`+(s?tipBars(s.p,MON()[0],MON()[11],()=>true):'')}
  const v=agg(c,o.metric,o.from,o.to),r=[];
  if(o.metric!=='ev')r.push([t.m.ev,fmt('ev',agg(c,'ev',o.from,o.to))]);
  if(o.metric!=='news'&&level(c)!=='district')r.push([t.m.news,fmt('news',agg(c,'news',o.from,o.to))]);
  const ev=series(c).ev,y0=8,yr=Array.from({length:18},(_,i)=>{let n=0;for(let m=(y0+i)*12;m<(y0+i+1)*12;m++)n+=ev[m]||0;return n});
  return`<b>${esc(name(c))}</b><strong${v==null?' class="w"':''}>${esc(v==null?t.few:fmt(o.metric,v))}</strong><em>${esc(t.m[o.metric])}</em>`+(isFlood(o.metric)?tipBars(yr,2000+y0,2000+y0+17,i=>(y0+i+1)*12>o.from&&(y0+i)*12<=o.to):'')+r.map(([a,b])=>`<div><em>${esc(a)}</em><span>${esc(b)}</span></div>`).join('');
}
/* Touch has no hover, so a tap shows the same card with a way in. */
function tapCard(el,c){
  $('.tapcard',el)?.remove();const live=el.classList.contains('live'),mark=c=>live?glHot(c||''):setHot(el._k,c);mark(c);if(!c)return;
  if(live){const f=GL.o.fs.find(f=>f.properties.code===c)||DB.geoP.features.find(f=>f.properties.code===c),[x,y]=geom(f).mid;GL.map.easeTo({center:[x,-y],offset:[0,-el.clientHeight*.27],duration:calm()?0:400})}
  el.insertAdjacentHTML('beforeend',`<div class="tapcard">${mapTip(el._k.o,c)}<button type="button" class="x" aria-label="${T().close}">×</button>${c===S.scope?'':`<button type="button" class="btn solid" data-a="scope" data-v="${esc(c)}">${esc(T().open(name(c)))}</button>`}</div>`);
  const go=$('.tapcard .btn',el);if(go)go.onclick=()=>{GL.stay=live};$('.tapcard .x',el).onclick=()=>{$('.tapcard',el).remove();mark(null)};
}
/* On opening, the map pulls back from Java and picks out three places, until someone touches anything. */
let TOURED=false;
function tour(el){
  if(TOURED)return;TOURED=true;const K=el._k,live=GL.mode!=='atlas'&&GL.styled,m=GL.map;if(!K||calm()||document.hidden||S.scope!=='ID'||scrollY>40)return;
  const ac=new AbortController(),q={signal:ac.signal,passive:true},hot=c=>live?glHot(c||''):setHot(K,c);let tm;
  const stop=()=>{clearTimeout(tm);ac.abort();hideTip();hot(null)};
  el.addEventListener('pointermove',stop,q);for(const n of['pointerdown','wheel','keydown','scroll','focusin','input'])addEventListener(n,stop,q);
  if(live){const h=m.cameraForBounds(HOMEBOX,{padding:GL.pad});GL.quiet=true;m.jumpTo({center:[110,-6.8],zoom:h.zoom+1.4});GL.quiet=false;m.easeTo({...h,duration:1700})}
  else{const w=K.home[2]*.42,h=K.home[3]*.42;setView(K,[107-w*.4,6.6-h*.55,w,h]);moveTo(K,K.home,false,1700)}
  const by=[...K.fs].sort((a,b)=>(K.vals.get(b.properties.code)||0)-(K.vals.get(a.properties.code)||0)),pick=[];
  for(const f of by){const m=geom(f).mid;if(pick.length<3&&pick.every(p=>Math.hypot(geom(p).mid[0]-m[0],geom(p).mid[1]-m[1])>8))pick.push(f)}
  let i=0;const next=()=>{if(!el.isConnected||S.scope!=='ID')return stop();if(i>=pick.length)return;
    const f=pick[i++],c=f.properties.code,r=el.getBoundingClientRect(),[x,y]=geom(f).mid,V=K.vb,p=live?m.project([x,-y]):{x:(x-V[0])/V[2]*r.width,y:(y-V[1])/V[3]*r.height};
    hot(c);showTip(mapTip(K.o,c),r.left+p.x+8,r.top+p.y);tm=setTimeout(next,1700)};
  tm=setTimeout(next,1950);
}
const showTip=(h,x,y)=>{const e=$('#tip');e.innerHTML=h;e.hidden=false;const r=e.getBoundingClientRect();e.style.left=Math.max(8,Math.min(innerWidth-r.width-8,x+14))+'px';e.style.top=(y+18+r.height>innerHeight?y-r.height-12:y+18)+'px'};
const hideTip=()=>{$('#tip').hidden=true};

/* Two records on one clock: floods rise, reported responses hang below. */
const nice=v=>{if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));return[1,1.25,1.5,2,2.5,3,4,5,6,8,10].map(k=>k*p).find(k=>k>=v)};
// Charts open on recent years, and reach back when the chosen period starts earlier.
const firstMonth=(o,usual)=>Math.min(usual,Math.floor(o.from/12)*12);
function drawTimeline(el,o){
  const W=el.clientWidth,mob=W<600,L=mob?52:58,R=8,H=mob?250:300,c=o.scope,s=series(c),rc=level(c)==='district'?parent(c):c,rs=series(rc);
  const m0=firstMonth(o,mob?96:60),m1=NM-1,bw=(W-L-R)/(m1-m0+1),x=m=>L+(m-m0)*bw,fm=isFlood(o.metric)&&!(o.metric==='days'&&c==='ID')?o.metric:'ev',top=30,mid=Math.round(H*.55),bot=H-20,A=s[fm];
  let mx=0,rx=0;const fam=[];for(let m=m0;m<=m1;m++){mx=Math.max(mx,A[m]);const f=FAMS.map(k=>k.reduce((t,i)=>t+rs.resp[i][m],0));fam[m]=f;rx=Math.max(rx,f.reduce((a,b)=>a+b,0))}
  const my=nice(mx),ry=nice(rx),y=v=>mid-6-v/my*(mid-6-top),yr=v=>v/ry*(bot-mid-6),gap=bw>3?.8:0,t=T();let h='';
  for(let yv=Math.ceil(m0/12);yv<=26;yv++){const X=x(yv*12);h+=`<line x1="${X}" x2="${X}" y1="${top-4}" y2="${bot}" stroke="var(--grid)"/>`;if(!(yv%(mob?4:2)))h+=`<text x="${X+3}" y="${H-5}">${2000+yv}</text>`}
  for(const f of[.5,1]){h+=`<line x1="${L}" x2="${W-R}" y1="${y(my*f)}" y2="${y(my*f)}" stroke="var(--grid)"/><text x="${L-6}" y="${y(my*f)+4}" text-anchor="end">${fm==='cov'?pct(my*f):nf(my*f,{notation:'compact',maximumFractionDigits:1})}</text>`}
  h+=`<text x="${L-6}" y="${mid+6+yr(ry)}" text-anchor="end">${nf(ry,{notation:'compact',maximumFractionDigits:1})}</text>`;
  let fl='';for(let m=m0;m<=FLOODX;m++)if(A[m])fl+=`M${(x(m)+gap/2).toFixed(1)} ${mid-6}V${y(A[m]).toFixed(1)}h${(bw-gap).toFixed(2)}V${mid-6}z`;
  h+=`<path d="${fl}" fill="var(--ev)"/>`;
  FAMS.forEach((_,k)=>{let d='';for(let m=NEWS0;m<=m1;m++){const f=fam[m];if(!f[k])continue;const a=f.slice(0,k).reduce((p,q)=>p+q,0);d+=`M${(x(m)+gap/2).toFixed(1)} ${(mid+6+yr(a)).toFixed(1)}h${(bw-gap).toFixed(2)}v${yr(f[k]).toFixed(1)}h-${(bw-gap).toFixed(2)}z`}h+=`<path d="${d}" fill="${FV(k)}"${isResp(o.metric)&&+o.metric[1]!==k?' opacity=".22"':''}/>`});
  h+=`<line x1="${L}" x2="${W-R}" y1="${mid}" y2="${mid}" stroke="var(--ink)" stroke-width="1.5"/>`;
  h+=`<rect x="${x(FLOODX+1)}" y="${top}" width="${x(m1+1)-x(FLOODX+1)}" height="${mid-6-top}" fill="url(#ht)"/><text class="ax" x="${L}" y="14">${esc(t.m[fm])}, ${esc(t.perMonth)}</text>`;
  const a=Math.max(m0,o.from),b=Math.max(m0,o.to);
  h+=`<g class="br"><rect class="s0" x="${L}" y="${top-6}" width="${Math.max(0,x(a)-L)}" height="${bot-top+6}" fill="var(--fade)" opacity=".66"/><rect class="s1" x="${x(b+1)}" y="${top-6}" width="${Math.max(0,W-R-x(b+1))}" height="${bot-top+6}" fill="var(--fade)" opacity=".66"/><rect class="brs" x="${x(a)}" y="${top-6}" width="${Math.max(2,x(b+1)-x(a))}" height="${bot-top+6}" fill="none" stroke="#d21f2b" stroke-width="2"/></g>`;
  h+=`<text class="ax" x="${L+4}" y="${bot-(mob?6:24)}">${esc(t.tl2)}</text>${mob?'':`<text x="${L+4}" y="${bot-7}">${esc(t.tln)}</text><text x="${W-R}" y="14" text-anchor="end">${esc(t.tle)}</text>`}`;
  el.innerHTML=`<svg style="height:${H}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.tl)}, ${esc(name(c))}"><defs><pattern id="ht" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="var(--line)"/></pattern></defs>${h}</svg>`;
  const svg=$('svg',el),mAt=e=>Math.max(m0,Math.min(m1,Math.floor(m0+(e.clientX-svg.getBoundingClientRect().left-L)/bw)));let st=null;
  const paint=(p,q)=>{$('.s0',svg).setAttribute('width',Math.max(0,x(p)-L));$('.s1',svg).setAttribute('x',x(q+1));$('.s1',svg).setAttribute('width',Math.max(0,W-R-x(q+1)));$('.brs',svg).setAttribute('x',x(p));$('.brs',svg).setAttribute('width',x(q+1)-x(p))};
  svg.onpointerdown=e=>{if(e.button)return;st=mAt(e);svg.setPointerCapture(e.pointerId)};
  svg.onpointermove=e=>{const m=mAt(e);if(st!=null)paint(Math.min(st,m),Math.max(st,m));
    const f=fam[m];showTip(`<b>${st!=null&&m!==st?esc(span(Math.min(st,m),Math.max(st,m))):mLab(m)}</b><div><em>${esc(t.m[fm])}</em><span>${m>FLOODX?esc(t.nodata):fmt(fm,A[m])}</span></div>${m>=NEWS0?FAMS.map((_,k)=>f[k]?`<div><em><i class="sw" style="background:${FV(k)}"></i> ${esc(t.m['r'+k])}</em><span>${nf(f[k])}</span></div>`:'').join(''):''}`,e.clientX,e.clientY)};
  svg.onpointerup=e=>{if(st==null)return;const m=mAt(e),p=Math.min(st,m),q=Math.max(st,m);st=null;hideTip();o.onPick(p,q)};
  svg.onpointercancel=()=>{st=null;paint(a,b);hideTip()};svg.onpointerleave=()=>{if(st==null)hideTip()};
}

/* The months under the map: one row of columns for whatever the map shows. */
/* The usual year: each month's share of the flood records, in the season colours of the map. */
function drawYear(el,c){
  const s=season(c),t=T();if(!s){el.innerHTML=`<p class="empty">${t.seasonFew}</p>`;return}
  const W=el.clientWidth,H=el.clientHeight,bw=W/12,mx=Math.max(...s.p),bot=H-18,col=seasonCols(),all=W>520;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name(c))}: ${esc(seasonText(c))}">${s.p.map((v,i)=>{const h=Math.max(1,v/mx*(bot-16)),x=(i+.5)*bw;return`<rect x="${(i*bw+2).toFixed(1)}" y="${(bot-h).toFixed(1)}" width="${(bw-4).toFixed(1)}" height="${h.toFixed(1)}" fill="${col[sGroup(i)]}"/><text x="${x}" y="${H-4}" text-anchor="middle">${MON()[i]}</text>${all||v===mx?`<text class="v" x="${x}" y="${(bot-h-4).toFixed(1)}" text-anchor="middle">${pct(v)}</text>`:''}`}).join('')}</svg>`;
}
function drawMonths(el,o){
  const W=el.clientWidth,H=el.clientHeight||62,mob=W<560,c=o.scope,rc=level(c)==='district'?parent(c):c,k=isResp(o.metric)?+o.metric[1]:null,fl=k==null&&o.metric!=='news',t=T();
  const fm=!fl?o.metric:isFlood(o.metric)&&!(o.metric==='days'&&c==='ID')?o.metric:'ev',rs=series(rc),A=k!=null?Array.from({length:NM},(_,m)=>FAMS[k].reduce((a,i)=>a+rs.resp[i][m],0)):series(fl?c:rc)[fm];
  const m0=firstMonth(o,mob?144:96),m1=NM-1,L=2,bw=(W-L*2)/(m1-m0+1),x=m=>L+(m-m0)*bw,top=17,bot=H-17,col=k!=null?FV(k):fl?'var(--ev)':'var(--news)',gap=bw>3?.8:0;
  let mx=0;for(let m=m0;m<=m1;m++)mx=Math.max(mx,A[m]||0);const a=Math.max(m0,o.from),b=Math.max(m0,o.to);
  const bars=(p,q)=>{let d='';for(let m=p;m<=q;m++)if(A[m]&&(!fl||m<=FLOODX))d+=`M${(x(m)+gap/2).toFixed(1)} ${bot}V${(bot-Math.max(1,A[m]/(mx||1)*(bot-top))).toFixed(1)}h${(bw-gap).toFixed(2)}V${bot}z`;return d};
  let h='';for(let y=Math.ceil(m0/12);y<=26;y++)if(!(y%(mob?4:2)))h+=`<text x="${x(y*12)}" y="${H-3}">${2000+y}</text>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.m[o.metric==='season'?'ev':fm])}, ${esc(t.perMonth)}, ${esc(name(c))}"><path d="${bars(m0,m1)}" fill="${col}" opacity=".42"/><path class="on" d="${bars(a,b)}" fill="${col}"/><path d="M${L} ${bot+.5}H${W-L}" stroke="var(--field)"/><rect class="sel" x="${x(a)}" y="${top-4}" width="${Math.max(3,x(b+1)-x(a))}" height="${bot-top+5}"/><text x="${L}" y="11">${esc(k!=null?t.m[o.metric]:t.m[fm])}, ${esc(t.perMonth)}</text>${h}</svg>`;
  const svg=$('svg',el),at=e=>Math.max(m0,Math.min(m1,Math.floor(m0+(e.clientX-svg.getBoundingClientRect().left-L)/bw)));let st=null;
  const paint=(p,q)=>{$('.sel',svg).setAttribute('x',x(p));$('.sel',svg).setAttribute('width',Math.max(3,x(q+1)-x(p)));$('.on',svg).setAttribute('d',bars(p,q))};
  svg.onpointerdown=e=>{if(e.button)return;st=at(e);svg.setPointerCapture(e.pointerId);paint(st,st)};
  svg.onpointermove=e=>{const m=at(e);if(st!=null)paint(Math.min(st,m),Math.max(st,m));showTip(`<b>${st!=null&&m!==st?esc(span(Math.min(st,m),Math.max(st,m))):mLab(m)}</b><div><em>${esc(k!=null?t.m[o.metric]:t.m[fm])}</em><span>${fl&&m>FLOODX||!fl&&m<NEWS0?esc(t.nodata):k!=null?nf(A[m]):fmt(fm,A[m])}</span></div>`,e.clientX,e.clientY)};
  svg.onpointerup=e=>{if(st==null)return;const m=at(e),p=Math.min(st,m),q=Math.max(st,m);st=null;hideTip();o.onPick(p,q)};
  svg.onpointercancel=()=>{st=null;paint(a,b);hideTip()};svg.onpointerleave=()=>{if(st==null)hideTip()};
}

/* Flood calendar: twelve spokes, January at the top, length is the month's usual share of the year. */
function wheel(c,o={}){
  const s=season(c),z=o.size||260,r0=z*.14,R=z*.37,cx=z/2;if(!s)return`<p class="empty">${esc(T().seasonFew)}</p>`;
  const mx=Math.max(.3,...s.p),pt=(r,a)=>`${(cx+r*Math.sin(a)).toFixed(1)} ${(cx-r*Math.cos(a)).toFixed(1)}`,A=Math.PI/6,rad=v=>Math.sqrt(r0*r0+(R*R-r0*r0)*v/mx);
  const inW=k=>[0,1,2].some(i=>(s.start+i)%12===k),col=o.dark||isDark()?SCOL:SCOLW;let h='';
  for(const g of[.1,.2,.3])if(g<=mx)h+=`<circle cx="${cx}" cy="${cx}" r="${rad(g).toFixed(1)}" fill="none" stroke="${o.dark?'#33567a':'var(--line)'}"/>`;
  s.p.forEach((v,k)=>{const a0=k*A-A/2+.025,a1=k*A+A/2-.025,q=rad(v);h+=`<path d="M${pt(r0,a0)}L${pt(q,a0)}A${q} ${q} 0 0 1 ${pt(q,a1)}L${pt(r0,a1)}A${r0} ${r0} 0 0 0 ${pt(r0,a0)}Z" fill="${col[sGroup(k)]}" opacity="${inW(k)?1:.5}"><title>${MON()[k]}: ${pct(v)}</title></path>`;
    const[lx,ly]=[cx+(R+z*.075)*Math.sin(k*A),cx-(R+z*.075)*Math.cos(k*A)];h+=`<text x="${lx.toFixed(1)}" y="${(ly+4.5).toFixed(1)}" text-anchor="middle" style="font-size:13px;font-weight:${inW(k)?700:500};fill:${o.dark?'#fff':'var(--ink)'}">${MON()[k]}</text>`});
  return`<svg class="wheel" viewBox="0 0 ${z} ${z}" role="img" aria-label="${esc(name(c))}: ${s.p.map((v,k)=>MON()[k]+' '+pct(v)).join(', ')}">${h}</svg>`;
}
const stack=(f,tot)=>f.map((v,k)=>v?`<i style="width:${v/tot*100}%;background:${FV(k)}" title="${esc(T().m['r'+k])}: ${pct(v/tot)}"></i>`:'').join('');
const famKey=()=>`<div class="leg">${FCOL.map((c,k)=>`<span><i style="background:${FV(k)}"></i>${esc(T().m['r'+k])}</span>`).join('')}</div>`;
/* Simple columns. rows: [label, value, colour, title] */
function columns(rows,o={}){
  const mx=o.max||Math.max(...rows.map(r=>r[1]||0),1);
  return`<div class="colm${rows.length>9&&rows.some(r=>r[0].length>2)?' tight':''}" style="--n:${rows.length};--h:${o.h||220}px">${rows.map(r=>`<div title="${esc(r[3]||r[0]+': '+nf(r[1]))}"><b>${r[4]??''}</b><i style="height:${(r[1]||0)/mx*100}%;background:${r[2]}"></i><span>${esc(r[0])}</span></div>`).join('')}</div>`;
}
/* Lines on one axis. series: {n,c,v:[]} ; ends labelled */
function lines(el,o){
  const W=el.clientWidth||600,H=o.h||320,L=44,R=o.right??(W<520?16:190),tp=14,B=36,n=o.x.length,x=i=>L+(W-L-R)*i/(n-1),mx=o.max,y=v=>H-B-(H-B-tp)*v/mx,dk=o.dark;let h='';
  const ink=dk?'#fff':'var(--ink)',mu=dk?'#b9cadb':'var(--mute)',ln=dk?'#33567a':'var(--grid)';
  for(let g=0;g<=mx+1e-9;g+=o.step)h+=`<line x1="${L}" x2="${W-R}" y1="${y(g)}" y2="${y(g)}" stroke="${ln}"/><text x="${L-7}" y="${y(g)+4}" text-anchor="end" style="fill:${mu}">${o.f(g)}</text>`;
  o.x.forEach((t,i)=>{if(!(i%(o.every||1)))h+=`<text x="${x(i)}" y="${H-14}" text-anchor="middle" style="fill:${mu}">${esc(t)}</text>`});
  if(o.mark!=null)h+=`<line x1="${x(o.mark)}" x2="${x(o.mark)}" y1="${tp}" y2="${H-B}" stroke="${ink}" stroke-dasharray="3 4"/>`;
  const ends=o.series.map((s,i)=>({i,y:y(s.v.at(-1))})).sort((a,b)=>a.y-b.y);for(let i=1;i<ends.length;i++)ends[i].y=Math.max(ends[i].y,ends[i-1].y+18);
  o.series.forEach((s,i)=>{const on=!o.focus||o.focus.includes(i);h+=`<path d="${s.v.map((v,j)=>(j?'L':'M')+x(j).toFixed(1)+' '+y(v).toFixed(1)).join('')}" fill="none" stroke="${s.c}" stroke-width="${on?3:1.5}" opacity="${on?1:.35}"/>${on?s.v.map((v,j)=>`<circle cx="${x(j)}" cy="${y(v)}" r="4" fill="${s.c}"><title>${esc(s.n)}, ${esc(o.x[j])}: ${o.f(v)}</title></circle>`).join(''):''}`});
  if(R>60)for(const e of ends){const s=o.series[e.i],on=!o.focus||o.focus.includes(e.i);h+=`<text x="${W-R+10}" y="${e.y+4}" style="fill:${ink};font-weight:${on?700:400};opacity:${on?1:.6}">${esc(s.n)}</text>`}
  el.innerHTML=`<svg class="ch" viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;display:block" role="img" aria-label="${esc(o.label||'')}">${h}</svg>`;
}
