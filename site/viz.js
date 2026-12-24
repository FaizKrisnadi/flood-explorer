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
  if(!K||K.svg.parentNode!==el){el.innerHTML='<svg role="group"><g class="gx" aria-hidden="true"></g><g class="cx"></g><g class="fx"></g><g class="tx" aria-hidden="true"></g></svg>';K=el._k={svg:$('svg',el)}}
  const val=c=>{if(o.metric==='season'){const s=season(c);return s&&s.clear?s.mid:null}return agg(c,o.metric,o.from,o.to)};
  const vals=new Map(fs.map(f=>[f.properties.code,val(f.properties.code)]));
  const br=o.metric==='season'?[]:classes([...vals.values()]),rp=o.metric==='season'?SCOL:rampFor(o.metric);
  const pick=v=>o.metric==='season'?(v==null?null:SCOL[sGroup(v)]):!v?null:rp[br.length?Math.round(clsOf(v,br)*5/Math.max(1,br.length)):5];
  K.svg.setAttribute('aria-label',`${name(o.scope)}, ${o.metric==='season'?T().seasonLens:T().m[o.metric]}`);
  if(K.key!==key){
    const near=o.scope==='ID'?[]:DB.geoP.features;
    const ctx=level(o.scope)==='regency'||level(o.scope)==='district'?DB.geoR.features.filter(f=>f.properties.code.slice(0,2)===o.scope.slice(0,2)):[];
    $('.cx',K.svg).innerHTML=near.map(f=>`<path class="ctx" d="${geom(f).d}"/>`).join('')+ctx.map(f=>`<path class="ctx" d="${geom(f).d}"/>`).join('');
    $('.fx',K.svg).innerHTML=fs.map(f=>`<path data-c="${esc(f.properties.code)}" d="${geom(f).d}" fill-rule="evenodd"${o.static?'':' role="button" tabindex="-1"'}/>`).join('');
    $('.gx',K.svg).innerHTML=GRID;let[b0,b1,b2,b3]=o.focus?boxOf(fs.filter(f=>o.focus.includes(f.properties.code))):o.scope==='ID'?[95,-6.1,141.1,11.1]:boxOf(fs);
    const pw=(b2-b0)*(o.scope==='ID'?.012:.09)+.01,ph=(b3-b1)*(o.scope==='ID'?.02:.09)+.01;b0-=pw;b2+=pw;b1-=ph;b3+=ph;
    const p=o.pad||{l:0,r:0,t:0,b:0},iw=W-p.l-p.r,ih=H-p.t-p.b,s=Math.max((b2-b0)/iw,(b3-b1)/ih),w=W*s,h=H*s,lift=o.scope==='ID'&&!o.focus&&!o.pad&&W>700?h*.05:0;
    K.home=[(b0+b2)/2-(p.l+iw/2)*s,(b1+b3)/2-(p.t+ih/2)*s+lift,w,h];moveTo(K,K.home,!K.key||calm());K.key=key;K.W=W;K.H=H;
  }else if(K.W!==W||K.H!==H){K.W=W;K.H=H;K.key=null;return drawMap(el,o)}
  for(const p of $$('.fx path',K.svg)){
    const c=p.dataset.c,v=vals.get(c),q=pick(v);
    p.style.fill=q||'';p.classList.toggle('no',!q);p.classList.toggle('on',c===o.on||!!o.hl?.has(c));
    p.style.opacity=o.hl&&o.dim&&!o.hl.has(c)?.28:'';
    if(!o.static)p.setAttribute('aria-label',`${name(c)}: ${o.metric==='season'?seasonText(c):v==null?T().few:fmt(o.metric,v)}`);
  }
  const f0=$('.fx path',K.svg);if(f0&&!o.static)f0.setAttribute('tabindex','0');
  K.o=o;K.vals=vals;K.fs=fs;labels(K);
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
  if(o.scope==='ID'&&K.W>560)for(const[x,y,en,id]of SEAS){if(p&&x<104)continue; /* the headline sits there */const t=S.lang==='en'?en:id,w=t.length*7*px;if(x-w/2<vb[0]||x+w/2>vb[0]+vb[2]||y>vb[1]+vb[3]-20*px||used.some(u=>x-w/2<u[2]&&x+w/2>u[0]&&y-16*px<u[3]&&y+6*px>u[1]))continue;h+=`<text class="sn" x="${x}" y="${y}" font-size="${12.5*px}">${t}</text>`}
  $('.tx',K.svg).innerHTML=h;
  const sc=K.svg.parentNode?.querySelector('.scale');if(sc){const km=nice(px*111.32*90/1.6),wd=km/(px*111.32);sc.innerHTML=`<i style="width:${wd.toFixed(0)}px"></i>${nf(km)} km`}
}
/* Reference lines every 5 degrees, the equator marked, and sea names. */
const GRID=(()=>{let h='';for(let x=90;x<=150;x+=5)h+=`<path d="M${x} -20V25"/>`;for(let y=-20;y<=25;y+=5)h+=`<path d="M85 ${y}H155"${y?'':' class="eq"'}/>`;return h})();
const SEAS=[[101.5,9.2,'Indian Ocean','Samudra Hindia'],[110.6,5.1,'Java Sea','Laut Jawa'],[127.6,5.6,'Banda Sea','Laut Banda'],[134.6,-4,'Pacific Ocean','Samudra Pasifik'],[135.2,9.6,'Arafura Sea','Laut Arafura'],[107,-3.4,'Natuna Sea','Laut Natuna'],[121.6,-3.3,'Sulawesi Sea','Laut Sulawesi']];
function moveTo(K,to,now){
  cancelAnimationFrame(K.raf);const from=K.vb,set=v=>{K.vb=v;K.svg.setAttribute('viewBox',v.map(x=>+x.toFixed(4)).join(' '))};
  if(now||!from||document.hidden){set(to);if(K.o)labels(K);return}
  $('.tx',K.svg).innerHTML='';const t0=performance.now(),D=550;
  const step=t=>{const k=Math.min(1,Math.max(0,(t-t0)/D)),e=1-(1-k)**3;set(to.map((v,i)=>from[i]+(v-from[i])*e));if(k<1)K.raf=requestAnimationFrame(step);else labels(K)};
  K.raf=requestAnimationFrame(step);
}
function zoomBy(el,f){const K=el._k;if(!K)return;if(!f)return moveTo(K,K.home,calm());const[x,y,w,h]=K.vb,nw=Math.min(K.home[2]*1.3,Math.max(K.home[2]/14,w*f)),r=nw/w;moveTo(K,[x+w*(1-r)/2,y+h*(1-r)/2,nw,h*r],calm())}
function bindMap(el,onPick){
  let d=null;
  el.addEventListener('pointerdown',e=>{if(!el._k||e.button||e.target.closest('.zoom'))return;d={x:e.clientX,y:e.clientY,vb:[...el._k.vb],m:0,c:e.target.dataset?.c}});
  addEventListener('pointermove',e=>{if(!d||!el._k)return;const s=d.vb[2]/el._k.W,dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>5)d.m=1;if(d.m){hideTip();el._k.vb=[d.vb[0]-dx*s,d.vb[1]-(e.pointerType==='touch'?0:dy*s),d.vb[2],d.vb[3]];el._k.svg.setAttribute('viewBox',el._k.vb.join(' '))}});
  addEventListener('pointerup',()=>{if(d&&!d.m&&d.c&&el.isConnected)onPick(d.c);d=null});addEventListener('pointercancel',()=>d=null);
  el.addEventListener('keydown',e=>{const c=e.target.dataset?.c;if(!c)return;
    if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick(c)}
    const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!k)return;e.preventDefault();
    const fs=el._k.fs,me=geom(fs.find(f=>f.properties.code===c)).mid;let best=null,bs=1e9;
    for(const f of fs){const m=geom(f).mid,dx=m[0]-me[0],dy=m[1]-me[1],al=dx*k[0]+dy*k[1],off=Math.abs(dx*k[1])+Math.abs(dy*k[0]);if(al>1e-6&&al+2*off<bs){bs=al+2*off;best=f}}
    if(best){e.target.tabIndex=-1;const n=$(`[data-c="${best.properties.code}"]`,el);n.tabIndex=0;n.focus()}});
  el.addEventListener('focusin',e=>{const c=e.target.dataset?.c;if(c&&e.target.matches(':focus-visible')){const r=e.target.getBoundingClientRect();showTip(mapTip(el._k.o,c),r.left+r.width/2,r.top)}});
  el.addEventListener('focusout',hideTip);
  el.addEventListener('pointermove',e=>{const c=e.target.dataset?.c;if(c&&!d?.m&&e.pointerType!=='touch')showTip(mapTip(el._k.o,c),e.clientX,e.clientY);else if(!d)hideTip()});
  el.addEventListener('pointerleave',hideTip);
  /* A plain wheel scrolls the page. With Ctrl or Command, or a trackpad pinch, it zooms at the pointer. */
  el.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey)||el.classList.contains('live')||!el._k)return;e.preventDefault();const K=el._k,b=K.svg.getBoundingClientRect(),[x,y,w,h]=K.vb,fx=(e.clientX-b.left)/b.width,fy=(e.clientY-b.top)/b.height,nw=Math.min(K.home[2]*1.3,Math.max(K.home[2]/14,w*Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.008))),r=nw/w;hideTip();moveTo(K,[x+w*(1-r)*fx,y+h*(1-r)*fy,nw,h*r],true)},{passive:false});
}
const seasonText=c=>{const s=season(c),t=T();return!s?t.seasonFew:!s.clear?t.seasonNone:`${winLab(s.start)}, ${pct(s.share)}`};
function mapTip(o,c){
  const t=T();if(o.metric==='season')return`<b>${esc(name(c))}</b>${esc(seasonText(c))}`;
  const v=agg(c,o.metric,o.from,o.to),r=[[t.m[o.metric],v==null?t.few:fmt(o.metric,v)]];
  if(o.metric!=='ev')r.push([t.m.ev,fmt('ev',agg(c,'ev',o.from,o.to))]);
  if(o.metric!=='news'&&level(c)!=='district')r.push([t.m.news,fmt('news',agg(c,'news',o.from,o.to))]);
  return`<b>${esc(name(c))}</b>`+r.map(([a,b])=>`<div><em>${esc(a)}</em><span>${esc(b)}</span></div>`).join('');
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
  for(let yv=Math.ceil(m0/12);yv<=26;yv++){const X=x(yv*12);h+=`<line x1="${X}" x2="${X}" y1="${top-4}" y2="${bot}" stroke="#e6ebf0"/>`;if(!(yv%(mob?4:2)))h+=`<text x="${X+3}" y="${H-5}">${2000+yv}</text>`}
  for(const f of[.5,1]){h+=`<line x1="${L}" x2="${W-R}" y1="${y(my*f)}" y2="${y(my*f)}" stroke="#e6ebf0"/><text x="${L-6}" y="${y(my*f)+4}" text-anchor="end">${fm==='cov'?pct(my*f):nf(my*f,{notation:'compact',maximumFractionDigits:1})}</text>`}
  h+=`<text x="${L-6}" y="${mid+6+yr(ry)}" text-anchor="end">${nf(ry,{notation:'compact',maximumFractionDigits:1})}</text>`;
  let fl='';for(let m=m0;m<=FLOODX;m++)if(A[m])fl+=`M${(x(m)+gap/2).toFixed(1)} ${mid-6}V${y(A[m]).toFixed(1)}h${(bw-gap).toFixed(2)}V${mid-6}z`;
  h+=`<path d="${fl}" fill="#1d6299"/>`;
  FAMS.forEach((_,k)=>{let d='';for(let m=NEWS0;m<=m1;m++){const f=fam[m];if(!f[k])continue;const a=f.slice(0,k).reduce((p,q)=>p+q,0);d+=`M${(x(m)+gap/2).toFixed(1)} ${(mid+6+yr(a)).toFixed(1)}h${(bw-gap).toFixed(2)}v${yr(f[k]).toFixed(1)}h-${(bw-gap).toFixed(2)}z`}h+=`<path d="${d}" fill="${FCOL[k]}"${isResp(o.metric)&&+o.metric[1]!==k?' opacity=".22"':''}/>`});
  h+=`<line x1="${L}" x2="${W-R}" y1="${mid}" y2="${mid}" stroke="#14202e" stroke-width="1.5"/>`;
  h+=`<rect x="${x(FLOODX+1)}" y="${top}" width="${x(m1+1)-x(FLOODX+1)}" height="${mid-6-top}" fill="url(#ht)"/><text class="ax" x="${L}" y="14">${esc(t.m[fm])}, ${esc(t.perMonth)}</text>`;
  const a=Math.max(m0,o.from),b=Math.max(m0,o.to);
  h+=`<g class="br"><rect class="s0" x="${L}" y="${top-6}" width="${Math.max(0,x(a)-L)}" height="${bot-top+6}" fill="#fff" opacity=".62"/><rect class="s1" x="${x(b+1)}" y="${top-6}" width="${Math.max(0,W-R-x(b+1))}" height="${bot-top+6}" fill="#fff" opacity=".62"/><rect class="brs" x="${x(a)}" y="${top-6}" width="${Math.max(2,x(b+1)-x(a))}" height="${bot-top+6}" fill="none" stroke="#d21f2b" stroke-width="2"/></g>`;
  h+=`<text class="ax" x="${L+4}" y="${bot-(mob?6:24)}">${esc(t.tl2)}</text>${mob?'':`<text x="${L+4}" y="${bot-7}">${esc(t.tln)}</text><text x="${W-R}" y="14" text-anchor="end">${esc(t.tle)}</text>`}`;
  el.innerHTML=`<svg style="height:${H}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.tl)}, ${esc(name(c))}"><defs><pattern id="ht" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="#dbe2ea"/></pattern></defs>${h}</svg>`;
  const svg=$('svg',el),mAt=e=>Math.max(m0,Math.min(m1,Math.floor(m0+(e.clientX-svg.getBoundingClientRect().left-L)/bw)));let st=null;
  const paint=(p,q)=>{$('.s0',svg).setAttribute('width',Math.max(0,x(p)-L));$('.s1',svg).setAttribute('x',x(q+1));$('.s1',svg).setAttribute('width',Math.max(0,W-R-x(q+1)));$('.brs',svg).setAttribute('x',x(p));$('.brs',svg).setAttribute('width',x(q+1)-x(p))};
  svg.onpointerdown=e=>{if(e.button)return;st=mAt(e);svg.setPointerCapture(e.pointerId)};
  svg.onpointermove=e=>{const m=mAt(e);if(st!=null)paint(Math.min(st,m),Math.max(st,m));
    const f=fam[m];showTip(`<b>${st!=null&&m!==st?esc(span(Math.min(st,m),Math.max(st,m))):mLab(m)}</b><div><em>${esc(t.m[fm])}</em><span>${m>FLOODX?esc(t.nodata):fmt(fm,A[m])}</span></div>${m>=NEWS0?FAMS.map((_,k)=>f[k]?`<div><em><i class="sw" style="background:${FCOL[k]}"></i> ${esc(t.m['r'+k])}</em><span>${nf(f[k])}</span></div>`:'').join(''):''}`,e.clientX,e.clientY)};
  svg.onpointerup=e=>{if(st==null)return;const m=mAt(e),p=Math.min(st,m),q=Math.max(st,m);st=null;hideTip();o.onPick(p,q)};
  svg.onpointercancel=()=>{st=null;paint(a,b);hideTip()};svg.onpointerleave=()=>{if(st==null)hideTip()};
}

/* The months under the map: one row of columns for whatever the map shows. */
function drawMonths(el,o){
  const W=el.clientWidth,H=el.clientHeight||62,mob=W<560,c=o.scope,rc=level(c)==='district'?parent(c):c,k=isResp(o.metric)?+o.metric[1]:null,fl=k==null&&o.metric!=='news',t=T();
  const fm=!fl?o.metric:isFlood(o.metric)&&!(o.metric==='days'&&c==='ID')?o.metric:'ev',rs=series(rc),A=k!=null?Array.from({length:NM},(_,m)=>FAMS[k].reduce((a,i)=>a+rs.resp[i][m],0)):series(fl?c:rc)[fm];
  const m0=firstMonth(o,mob?144:96),m1=NM-1,L=2,bw=(W-L*2)/(m1-m0+1),x=m=>L+(m-m0)*bw,top=17,bot=H-17,col=k!=null?rampFor(o.metric)[4]:fl?'#8cc0e4':'#b5a6da',gap=bw>3?.8:0;
  let mx=0;for(let m=m0;m<=m1;m++)mx=Math.max(mx,A[m]||0);const a=Math.max(m0,o.from),b=Math.max(m0,o.to);
  const bars=(p,q)=>{let d='';for(let m=p;m<=q;m++)if(A[m]&&(!fl||m<=FLOODX))d+=`M${(x(m)+gap/2).toFixed(1)} ${bot}V${(bot-Math.max(1,A[m]/(mx||1)*(bot-top))).toFixed(1)}h${(bw-gap).toFixed(2)}V${bot}z`;return d};
  let h='';for(let y=Math.ceil(m0/12);y<=26;y++)if(!(y%(mob?4:2)))h+=`<text x="${x(y*12)}" y="${H-3}">${2000+y}</text>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.m[o.metric==='season'?'ev':fm])}, ${esc(t.perMonth)}, ${esc(name(c))}"><path d="${bars(m0,m1)}" fill="${col}" opacity=".42"/><path class="on" d="${bars(a,b)}" fill="${col}"/><path d="M${L} ${bot+.5}H${W-L}" stroke="#4f7aa3"/><rect class="sel" x="${x(a)}" y="${top-4}" width="${Math.max(3,x(b+1)-x(a))}" height="${bot-top+5}"/><text x="${L}" y="11">${esc(k!=null?t.m[o.metric]:t.m[fm])}, ${esc(t.perMonth)}</text>${h}</svg>`;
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
  const inW=k=>[0,1,2].some(i=>(s.start+i)%12===k),col=o.dark?SCOL:SCOLW;let h='';
  for(const g of[.1,.2,.3])if(g<=mx)h+=`<circle cx="${cx}" cy="${cx}" r="${rad(g).toFixed(1)}" fill="none" stroke="${o.dark?'#33567a':'#d3dae2'}"/>`;
  s.p.forEach((v,k)=>{const a0=k*A-A/2+.025,a1=k*A+A/2-.025,q=rad(v);h+=`<path d="M${pt(r0,a0)}L${pt(q,a0)}A${q} ${q} 0 0 1 ${pt(q,a1)}L${pt(r0,a1)}A${r0} ${r0} 0 0 0 ${pt(r0,a0)}Z" fill="${col[sGroup(k)]}" opacity="${inW(k)?1:.5}"><title>${MON()[k]}: ${pct(v)}</title></path>`;
    const[lx,ly]=[cx+(R+z*.075)*Math.sin(k*A),cx-(R+z*.075)*Math.cos(k*A)];h+=`<text x="${lx.toFixed(1)}" y="${(ly+4.5).toFixed(1)}" text-anchor="middle" style="font-size:13px;font-weight:${inW(k)?700:500};fill:${o.dark?'#fff':'#14202e'}">${MON()[k]}</text>`});
  return`<svg class="wheel" viewBox="0 0 ${z} ${z}" role="img" aria-label="${esc(name(c))}: ${s.p.map((v,k)=>MON()[k]+' '+pct(v)).join(', ')}">${h}</svg>`;
}
const stack=(f,tot)=>f.map((v,k)=>v?`<i style="width:${v/tot*100}%;background:${FCOL[k]}" title="${esc(T().m['r'+k])}: ${pct(v/tot)}"></i>`:'').join('');
const famKey=()=>`<div class="leg">${FCOL.map((c,k)=>`<span><i style="background:${c}"></i>${esc(T().m['r'+k])}</span>`).join('')}</div>`;
/* Simple columns. rows: [label, value, colour, title] */
function columns(rows,o={}){
  const mx=o.max||Math.max(...rows.map(r=>r[1]||0),1);
  return`<div class="colm${rows.length>9&&rows.some(r=>r[0].length>2)?' tight':''}" style="--n:${rows.length};--h:${o.h||220}px">${rows.map(r=>`<div title="${esc(r[3]||r[0]+': '+nf(r[1]))}"><b>${r[4]??''}</b><i style="height:${(r[1]||0)/mx*100}%;background:${r[2]}"></i><span>${esc(r[0])}</span></div>`).join('')}</div>`;
}
/* Lines on one axis. series: {n,c,v:[]} ; ends labelled */
function lines(el,o){
  const W=el.clientWidth||600,H=o.h||320,L=44,R=o.right??(W<520?16:190),tp=14,B=36,n=o.x.length,x=i=>L+(W-L-R)*i/(n-1),mx=o.max,y=v=>H-B-(H-B-tp)*v/mx,dk=o.dark;let h='';
  const ink=dk?'#fff':'#14202e',mu=dk?'#b9cadb':'#566373',ln=dk?'#33567a':'#e6ebf0';
  for(let g=0;g<=mx+1e-9;g+=o.step)h+=`<line x1="${L}" x2="${W-R}" y1="${y(g)}" y2="${y(g)}" stroke="${ln}"/><text x="${L-7}" y="${y(g)+4}" text-anchor="end" style="fill:${mu}">${o.f(g)}</text>`;
  o.x.forEach((t,i)=>{if(!(i%(o.every||1)))h+=`<text x="${x(i)}" y="${H-14}" text-anchor="middle" style="fill:${mu}">${esc(t)}</text>`});
  if(o.mark!=null)h+=`<line x1="${x(o.mark)}" x2="${x(o.mark)}" y1="${tp}" y2="${H-B}" stroke="${ink}" stroke-dasharray="3 4"/>`;
  const ends=o.series.map((s,i)=>({i,y:y(s.v.at(-1))})).sort((a,b)=>a.y-b.y);for(let i=1;i<ends.length;i++)ends[i].y=Math.max(ends[i].y,ends[i-1].y+18);
  o.series.forEach((s,i)=>{const on=!o.focus||o.focus.includes(i);h+=`<path d="${s.v.map((v,j)=>(j?'L':'M')+x(j).toFixed(1)+' '+y(v).toFixed(1)).join('')}" fill="none" stroke="${s.c}" stroke-width="${on?3:1.5}" opacity="${on?1:.35}"/>${on?s.v.map((v,j)=>`<circle cx="${x(j)}" cy="${y(v)}" r="4" fill="${s.c}"><title>${esc(s.n)}, ${esc(o.x[j])}: ${o.f(v)}</title></circle>`).join(''):''}`});
  if(R>60)for(const e of ends){const s=o.series[e.i],on=!o.focus||o.focus.includes(e.i);h+=`<text x="${W-R+10}" y="${e.y+4}" style="fill:${ink};font-weight:${on?700:400};opacity:${on?1:.6}">${esc(s.n)}</text>`}
  el.innerHTML=`<svg class="ch" viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;display:block" role="img" aria-label="${esc(o.label||'')}">${h}</svg>`;
}
