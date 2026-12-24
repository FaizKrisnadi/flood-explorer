// Data access and arithmetic. No drawing in this file.
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https?:\/\//i.test(u)?esc(u):'#';
const NM=324,FLOOD0=3,FLOOD1=312,FLOODX=313,NEWS0=181; // month index 0 = Jan 2000; 312 = Jan 2026; 313 is a partial month
const FAMS=[[0],[1,2],[4,5,6,7],[3],[8,9]],FCOL=['#cf3a3f','#008c84','#7452c4','#bd8000','#b03a86'],MIN_CODED=20;
const FLOODM=['ev','days','area','cov'],isFlood=m=>FLOODM.includes(m),isResp=m=>/^r\d$/.test(m);
const VER='20261225'; // change with every release so browsers fetch the new files
const S={view:'dash',lang:'id',scope:'ID',lv:'province',metric:'ev',base:'map',from:301,to:312,cmp:['31','32','33.21','11'],story:null,rankAll:false,news:{q:'',n:30},table:{lv:'province',q:'',sort:'ev',dir:-1,page:0,prov:'32'}};
const T=()=>TEXT[S.lang];
const DB={manifest:null,core:null,geoP:null,geoR:null,geoD:{},dist:{},news:{},latest:null,stories:null,dnames:null};
const EN={11:'Aceh',12:'North Sumatra',13:'West Sumatra',14:'Riau',15:'Jambi',16:'South Sumatra',17:'Bengkulu',18:'Lampung',19:'Bangka Belitung Islands',21:'Riau Islands',31:'Jakarta',32:'West Java',33:'Central Java',34:'Yogyakarta',35:'East Java',36:'Banten',51:'Bali',52:'West Nusa Tenggara',53:'East Nusa Tenggara',61:'West Kalimantan',62:'Central Kalimantan',63:'South Kalimantan',64:'East Kalimantan',65:'North Kalimantan',71:'North Sulawesi',72:'Central Sulawesi',73:'South Sulawesi',74:'Southeast Sulawesi',75:'Gorontalo',76:'West Sulawesi',81:'Maluku',82:'North Maluku',91:'Papua',92:'West Papua',93:'South Papua',94:'Central Papua',95:'Highland Papua',96:'Southwest Papua'};

const level=c=>c==='ID'?'country':['province','regency','district'][c.split('.').length-1];
const parent=c=>c==='ID'?null:c.includes('.')?c.slice(0,c.lastIndexOf('.')):'ID';
const rawName=c=>DB.core.names[c]||DB.dnames?.get(c)||c;
function name(c,short){
  if(c==='ID')return'Indonesia';
  let n=rawName(c);
  if(!c.includes('.'))return S.lang==='en'?(EN[c]||n):n.replace('Daerah Khusus Ibukota ','DKI ').replace('Daerah Istimewa ','DI ');
  n=n.replace('Kota Administrasi ','').replace('Kabupaten Administrasi ','');
  return short?n.replace(/^Kabupaten /,''):n.replace(/^Kabupaten /,S.lang==='en'?'Kab. ':'Kab. ');
}
const loc=()=>S.lang==='en'?'en-GB':'id-ID',nfc={};
const nf=(v,o={})=>{const k=loc()+JSON.stringify(o);return(nfc[k]??=new Intl.NumberFormat(loc(),o)).format(v)};
const pct=(v,d=0)=>nf(v*100,{maximumFractionDigits:d,minimumFractionDigits:d})+'%';
const MON=()=>S.lang==='en'?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']:['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const mLab=m=>`${MON()[m%12]} ${2000+Math.floor(m/12)}`,mIso=m=>`${2000+Math.floor(m/12)}-${String(m%12+1).padStart(2,'0')}`;
const isoM=s=>{const x=/^(\d{4})-(\d{2})$/.exec(s||'');return x?(+x[1]-2000)*12+ +x[2]-1:null};
const span=(a,b)=>a===b?mLab(a):`${mLab(a)} – ${mLab(b)}`;
const fmt=(m,v)=>v==null?'–':m==='cov'?pct(v,v<.1?1:0):isResp(m)?pct(v):m==='area'?nf(v,{notation:v>=1e5?'compact':'standard',maximumFractionDigits:v>=1e5?1:0})+' km²':nf(v);

/* Monthly series per place, unpacked once. */
const SER=new Map();
function series(c){
  if(SER.has(c))return SER.get(c);
  const z=()=>new Float64Array(NM),s={ev:z(),days:z(),area:z(),cov:z(),news:z(),resp:Array.from({length:12},z)};
  if(c==='ID'){
    for(const p of kids('ID','province')){const q=series(p);for(let i=0;i<NM;i++){s.ev[i]+=q.ev[i];s.area[i]+=q.area[i];s.news[i]+=q.news[i];s.cov[i]=Math.max(s.cov[i],q.cov[i]);for(let k=0;k<12;k++)s.resp[k][i]+=q.resp[k][i]}}
  }else{
    const f=(level(c)==='district'?DB.dist[c.slice(0,2)]?.[c]:DB.core.flood[c])||[];
    for(let i=0;i<f.length;i+=5){const m=f[i];s.ev[m]=f[i+1];s.days[m]=f[i+2];s.area[m]=f[i+3];s.cov[m]=f[i+4]/1e4}
    const n=DB.core.news[c]||[];for(let i=0;i<n.length;i+=2)s.news[n[i]]=n[i+1];
    const r=DB.core.resp[c]||[];for(let i=0;i<r.length;i+=13)for(let k=0;k<12;k++)s.resp[k][r[i]]=r[i+1+k];
  }
  if(level(c)!=='district'||DB.dist[c.slice(0,2)])SER.set(c,s);
  return s;
}
const sum=(a,f,t)=>{let x=0;for(let i=Math.max(0,f);i<=Math.min(NM-1,t);i++)x+=a[i];return x};
const fams=(c,f,t)=>{const s=series(c);return FAMS.map(k=>k.reduce((x,i)=>x+sum(s.resp[i],f,t),0))};
const coded=(c,f,t)=>series(c).resp.reduce((x,a)=>x+sum(a,f,t),0);
function agg(c,m,f=S.from,t=S.to){
  const s=series(c);
  if(m==='cov'){let x=0;for(let i=f;i<=t;i++)x=Math.max(x,s.cov[i]);return x}
  if(isResp(m)){const n=coded(c,f,t);return n<MIN_CODED?null:fams(c,f,t)[+m[1]]/n}
  if(m==='days'&&c==='ID')return null;
  return sum(s[m],f,t);
}
let KID={};
const allOf=l=>KID['*'+l]??=l==='district'?[...DB.dnames.keys()]:Object.keys(DB.core.names).filter(c=>level(c)===l).sort();
function kids(c,l){
  if(c==='ID')return allOf(l||'province');
  if(level(c)==='district')c=parent(c);
  return KID[c]??=(level(c)==='province'?allOf('regency'):allOf('district')).filter(x=>x.startsWith(c+'.'));
}
/* Compare with the same calendar months earlier, so seasons line up. */
function prev(f=S.from,t=S.to){const k=Math.ceil((t-f+1)/12)*12;return[f-k,t-k]}
function delta(c,m,f=S.from,t=S.to){
  const[a,b]=prev(f,t),first=isFlood(m)?FLOOD0:NEWS0;
  if(a<first||(isFlood(m)&&t>FLOOD1))return null;
  const x=agg(c,m,f,t),y=agg(c,m,a,b);
  if(x==null||y==null)return null;
  return isResp(m)?{pp:x-y,a,b}:{r:y?(x-y)/y:null,d:x-y,y,a,b};
}
function deltaText(d){
  if(!d)return'–';
  if('pp'in d){const v=Math.round(d.pp*100);return(v>0?'+':v<0?'−':'')+nf(Math.abs(v))+(S.lang==='en'?' pts':' poin')}
  if(d.r==null)return d.d?'+'+nf(d.d):'0';
  if(d.r>=2)return nf(d.r+1,{maximumFractionDigits:1})+'×';
  const v=Math.round(d.r*100);return(v>0?'+':v<0?'−':'')+nf(Math.abs(v))+'%';
}
/* Season: mean of yearly month shares, 2015–2025, so one extreme year does not set the pattern. */
const SEASON=new Map();
function season(c){
  if(SEASON.has(c))return SEASON.get(c);
  const s=series(c).ev,ys=[];
  for(let y=15;y<=25;y++){const a=Array.from({length:12},(_,k)=>s[y*12+k]),n=a.reduce((x,v)=>x+v,0);if(n>=10)ys.push(a.map(v=>v/n))}
  let o=null;
  if(ys.length>=5){
    const p=Array.from({length:12},(_,k)=>ys.reduce((x,y)=>x+y[k],0)/ys.length);
    let b=0,bv=0;for(let k=0;k<12;k++){const v=p[k]+p[(k+1)%12]+p[(k+2)%12];if(v>bv){bv=v;b=k}}
    o={p,start:b,share:bv,years:ys.length,clear:bv>=.4,mid:(b+1)%12};
  }
  SEASON.set(c,o);return o;
}
const winLab=k=>`${MON()[k]}–${MON()[(k+2)%12]}`;
/* Months that stand out from a place's own usual share of the national count.
   Working in shares removes most of the growth in reporting over time. */
function expected(c,m){
  const s=series(c).ev,N=series('ID').ev;let a=0,b=0;
  for(let y=15;y<=25;y++){const k=y*12+m%12;if(k!==m&&k<=FLOOD1){a+=s[k];b+=N[k]-s[k]}}
  return b>0?(N[m]-s[m])*a/b:0; // the place itself is left out of the national total
}
function unusual(c,n=3){
  const s=series(c).ev,out=[];if(c==='ID')return out;
  for(let m=180;m<=FLOOD1;m++){
    const exp=expected(c,m);if(s[m]>=20&&exp>=5&&s[m]>exp*1.5)out.push({c,m,v:s[m],exp,z:(s[m]-exp)/Math.sqrt(exp)});
  }
  return out.sort((x,y)=>y.z-x.z).slice(0,n);
}
function similar(c,n=3){
  const me=season(c);if(!me)return[];
  return allOf(level(c)).filter(x=>x!==c&&season(x)).map(x=>({c:x,d:season(x).p.reduce((t,v,i)=>t+Math.abs(v-me.p[i]),0)/2})).sort((a,b)=>a.d-b.d).slice(0,n);
}
function rankOf(c,m,f=S.from,t=S.to){const p=kids(parent(c),level(c));const v=agg(c,m,f,t);return{r:p.filter(x=>agg(x,m,f,t)>v).length+1,n:p.length,p:parent(c)}}

/* Loading */
const get=async p=>{const r=await fetch(`data/latest/${p}?v=${VER}`,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(p+' '+r.status);return r.json()};
const J=p=>get(DB.manifest.atlas.base_path+'/'+p);
const once={};
const need=(k,p,put)=>once[k]??=J(p).then(put).catch(e=>{delete once[k];throw e});
const loadBase=async()=>{DB.manifest=await get('build_manifest.json');return Promise.all([need('core','core.json',d=>DB.core=d),need('gp','geo-province.json',d=>DB.geoP=d),need('gr','geo-regency.json',d=>DB.geoR=d),need('dn','districts.json',d=>DB.dnames=new Map(d))])};
const loadDistricts=p=>Promise.all([need('gd'+p,`geo/${p}.json`,d=>DB.geoD[p]=d),need('dd'+p,`district/${p}.json`,d=>{DB.dist[p]=d;for(const k of SER.keys())if(level(k)==='district'&&k.startsWith(p))SER.delete(k)})]);
const loadAllDistricts=()=>Promise.all(allOf('province').map(loadDistricts));
/* Fail closed: without the link screen, no report is shown. */
const eligible=a=>a.filter(r=>globalThis.FloodReportIntegrity?.isPublishable({source_url:r[4]}));
const loadNews=p=>need('n'+p,`news/${p}.json`,d=>DB.news[p]=eligible(d));
const loadLatest=()=>need('latest','latest.json',d=>DB.latest=eligible(d));
const loadStories=()=>need('st','stories.json',d=>DB.stories=d);
const famOf=a=>a<0?-1:FAMS.findIndex(k=>k.includes(a));
function reports(c,f,t,o={}){
  const src=c==='ID'?DB.latest:DB.news[c.slice(0,2)];if(!src)return null;
  const r=level(c)==='district'?parent(c):c,a=mIso(f),b=mIso(t)+'-32',q=(o.q||'').toLowerCase();
  return src.filter(x=>(r==='ID'||x[0]===r||(level(r)==='province'&&x[0].startsWith(r)))&&x[1]>=a&&x[1]<=b&&(o.fam==null||famOf(x[5])===o.fam)&&(!q||(x[2]+' '+x[3]+' '+x[6]).toLowerCase().includes(q)));
}
/* Address: #view-code-from-to-metric, then letters for a map level or background other than the usual. */
const BASES={imagery:'i',hybrid:'h',atlas:'a'};
const toHash=()=>S.view==='stories'&&S.story?`stories-${S.story}`:`${S.view}-${S.scope==='ID'?'id':S.scope.replace(/\./g,'')}-${mIso(S.from).replace('-','')}-${mIso(S.to).replace('-','')}-${S.metric}${S.scope==='ID'&&S.lv!=='province'?'-'+S.lv[0]:''}${BASES[S.base]?'-'+BASES[S.base]:''}`;
/* Indonesian is the default, so only English is written into the address. */
const toUrl=()=>(S.lang==='en'?'?lang=en':location.pathname)+'#'+toHash();
function readHash(){
  const p=location.hash.slice(1).split('-');if(!Object.hasOwn(TEXT.en.tabs,p[0]))return false;
  S.view=p[0];S.story=null;
  if(p[0]==='stories'){if(p[1]&&STORIES.some(s=>s.id===p[1]))S.story=p[1];return true}
  const d=p[1]&&p[1]!=='id'?[p[1].slice(0,2),p[1].slice(2,4),p[1].slice(4,6)].filter(Boolean).join('.'):'ID';
  S.scope=d==='ID'||DB.core.names[d]||DB.dnames.has(d)?d:'ID';
  const a=isoM((p[2]||'').replace(/^(\d{4})(\d{2})$/,'$1-$2')),b=isoM((p[3]||'').replace(/^(\d{4})(\d{2})$/,'$1-$2'));
  if(a!=null&&b!=null&&a>=0&&b<NM&&a<=b){S.from=a;S.to=b}
  if(p[4]&&Object.hasOwn(TEXT.en.m,p[4]))S.metric=p[4];
  const more=p.slice(5);S.lv=more.includes('r')?'regency':more.includes('d')?'district':'province';S.base=Object.keys(BASES).find(k=>more.includes(BASES[k]))||'map';
  return true;
}

/* Links shared from the earlier map used ?level=&code=&from=&to=&metric=&view=. */
function readOldLink(q){
  const known=['level','code','from','to','metric','view'].some(k=>q.has(k));if(!known)return false;
  const c=q.get('code'),lv=q.get('level');S.scope=c&&(DB.core.names[c]||DB.dnames.has(c))?c:'ID';
  S.lv=['regency','district'].includes(lv)?lv:'province';
  const a=isoM((q.get('from')||'').slice(0,7)),b=isoM((q.get('to')||'').slice(0,7)),f=a==null?FLOOD0:a,t=b==null?FLOODX:b;
  if(f>=0&&t<NM&&f<=t){S.from=f;S.to=t}
  S.metric={unique_event_count:'ev',flood_days:'days',sum_intersection_area_km2:'area',max_coverage_ratio:'cov'}[q.get('metric')]||'ev';
  S.view={reports:'news',data:'methods'}[q.get('view')]||'dash';return true;
}
