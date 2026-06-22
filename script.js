if(typeof Chart !== 'undefined') {
  Chart.defaults.color = '#000000';
  Chart.defaults.font.weight = 'bold';
}
// Early upload handler guard: prevents inline onchange from failing if a user clicks before the main script finishes parsing.
(function(){
  function earlyUpFile(type,input){
    setTimeout(function(){
      if(window.upFile && window.upFile !== earlyUpFile){
        window.upFile(type,input);
      }else{
        alert('Dashboard is still loading. Please try again in a moment.');
      }
    },0);
  }
  window.upFile = window.upFile || earlyUpFile;
})();



// SHOW_SEQ — only depts to show (from capacity file, excluding "Not need to Show in")

// ── DATA ──────────────────────────────────────────────────────────────────
const S={fp:null,cs:null,cap:null,skill:null,att:null};
let fpOk=false,csOk=false;
let charts={};

// SHOW_SEQ — only depts to show (from capacity file, excluding "Not need to Show in")
const FULL_SEQ=[
  {seq:'1',   dept:'surat Lot Creation'},
  {seq:'2',   dept:'Digital Imaging'},
  {seq:'3',   dept:'Galaxy Scanning'},
  {seq:'4',   dept:'Facet DNA Stock Control'},
  {seq:'6',   dept:'QC'},
  {seq:'7',   dept:'Facet Planning Stock Control'},
  {seq:'8',   dept:'Checker'},
  {seq:'9',   dept:'Laser Cutting Department'},
  {seq:'9.5', dept:'4P Department'},
  {seq:'10',  dept:'X-Ray Department'},
  {seq:'11',  dept:'X-Ray Semi-Polish'},
  {seq:'12.1',dept:'Round Galahad'},
  {seq:'12.2',dept:'Anycut Galahad'},
  {seq:'12.3',dept:'Round Manual'},
  {seq:'12.4',dept:'Fancy Manual Department'},
  {seq:'13',  dept:'Diamond Lab'},
];

const DEFAULT_CAP=[
  {seq:'1',   dept:'surat Lot Creation',         cap:700,  extra:100},
  {seq:'2',   dept:'Digital Imaging',             cap:450,  extra:50},
  {seq:'3',   dept:'Galaxy Scanning',             cap:600,  extra:45},
  {seq:'4',   dept:'Facet DNA Stock Control',     cap:300,  extra:150},
  {seq:'6',   dept:'QC',                          cap:240,  extra:50},
  {seq:'7',   dept:'Facet Planning Stock Control',cap:301,  extra:35},
  {seq:'8',   dept:'Checker',                     cap:238,  extra:40},
  {seq:'9',   dept:'Laser Cutting Department',    cap:224,  extra:60},
  {seq:'9.5', dept:'4P Department',              cap:120,  extra:100},
  {seq:'10',  dept:'X-Ray Department',            cap:105,  extra:30},
  {seq:'11',  dept:'X-Ray Semi-Polish',           cap:200,  extra:60},
  {seq:'12.1',dept:'Round Galahad',               cap:100,  extra:70},
  {seq:'12.2',dept:'Anycut Galahad',              cap:65,   extra:65},
  {seq:'12.3',dept:'Round Manual',                cap:20,   extra:30},
  {seq:'12.4',dept:'Fancy Manual Department',     cap:130,  extra:370},
  {seq:'13',  dept:'Diamond Lab',                 cap:300,  extra:150},
];

const PIPE_MAP={
  'Digital Imaging':             {up:'surat Lot Creation',dn:'Galaxy Scanning'},
  'Galaxy Scanning':             {up:'Digital Imaging',dn:'Facet DNA Stock Control'},
  'Facet DNA Stock Control':     {up:'Galaxy Scanning',dn:'QC'},
  'QC':                          {up:'Facet DNA Stock Control',dn:'Facet Planning Stock Control'},
  'Facet Planning Stock Control':{up:'QC',dn:'Checker'},
  'Checker':                     {up:'Facet Planning Stock Control',dn:'Laser Cutting Department'},
  'Laser Cutting Department':    {up:'Checker',dn:'4P Department'},
  '4P Department':               {up:'Laser Cutting Department',dn:'X-Ray Department'},
  'X-Ray Department':            {up:'4P Department',dn:'X-Ray Semi-Polish'},
  'X-Ray Semi-Polish':           {up:'X-Ray Department',dn:'Round Galahad, Anycut Galahad, Round Manual, Fancy Manual'},
  'Round Galahad':               {up:'X-Ray Semi-Polish',dn:'Diamond Lab'},
  'Anycut Galahad':              {up:'X-Ray Semi-Polish',dn:'Diamond Lab'},
  'Round Manual':                {up:'X-Ray Semi-Polish',dn:'Diamond Lab'},
  'Fancy Manual Department':     {up:'X-Ray Semi-Polish',dn:'Diamond Lab'},
  'Diamond Lab':                 {up:'Round Galahad, Anycut Galahad, Round Manual, Fancy Manual',dn:'Facet Dispatch'},
  'Facet Dispatch':              {up:'Diamond Lab',dn:'KGHO Dispatch'},
};

const SIZE_GROUPS=[
  {name:'Below 0.30 ct',min:0,max:0.2999},
  {name:'0.30–0.49 ct',min:0.30,max:0.4999},
  {name:'0.50–0.69 ct',min:0.50,max:0.6999},
  {name:'0.70–0.99 ct',min:0.70,max:0.9999},
  {name:'1.00 ct+',min:1.00,max:999},
];

// ── IndexedDB ──────────────────────────────────────────────────────────────
let db=null;
let masterDb=null;
function openNamedDB(name){
  return new Promise((r,j)=>{
    const q=indexedDB.open(name,1);
    q.onupgradeneeded=e=>{if(!e.target.result.objectStoreNames.contains('d'))e.target.result.createObjectStore('d')};
    q.onsuccess=e=>r(e.target.result);
    q.onerror=j;
  });
}
async function openDB(){db=await openNamedDB('KGI_v6_section6_mfg_logic');}
async function openMasterDB(){masterDb=await openNamedDB('KGI_master_capacity_skill');}
const dbSet=(k,v)=>new Promise((r,j)=>{const t=db.transaction('d','readwrite');t.objectStore('d').put(v,k);t.oncomplete=r;t.onerror=j});
const dbGet=(k)=>new Promise((r,j)=>{const t=db.transaction('d','readonly');const q=t.objectStore('d').get(k);q.onsuccess=e=>r(e.target.result);q.onerror=j});
const dbDel=(k)=>new Promise((r,j)=>{const t=db.transaction('d','readwrite');t.objectStore('d').delete(k);t.oncomplete=r;t.onerror=j});
const masterSet=(k,v)=>new Promise((r,j)=>{const t=masterDb.transaction('d','readwrite');t.objectStore('d').put(v,k);t.oncomplete=r;t.onerror=j});
const masterGet=(k)=>new Promise((r,j)=>{const t=masterDb.transaction('d','readonly');const q=t.objectStore('d').get(k);q.onsuccess=e=>r(e.target.result);q.onerror=j});
const masterDel=(k)=>new Promise((r,j)=>{const t=masterDb.transaction('d','readwrite');t.objectStore('d').delete(k);t.oncomplete=r;t.onerror=j});
async function legacyGet(k){
  const legacyNames=['KGI_v5_expected_split_clean','KGI_v4'];
  for(const name of legacyNames){
    try{
      const oldDb=await openNamedDB(name);
      const val=await new Promise((r,j)=>{const t=oldDb.transaction('d','readonly');const q=t.objectStore('d').get(k);q.onsuccess=e=>r(e.target.result);q.onerror=j});
      oldDb.close();
      if(val&&(!Array.isArray(val)||val.length))return val;
    }catch(e){}
  }
  return null;
}

window.onload=async()=>{
  await openDB();
  await openMasterDB();
  const fp=await dbGet('fp'),cs=await dbGet('cs');
  const att=await dbGet('attendance');
  let cap=await masterGet('cap')||await dbGet('cap')||await legacyGet('cap');
  let skill=await masterGet('skill')||await dbGet('skill')||await legacyGet('skill');
  if(fp)S.fp=fp;if(cs)S.cs=cs;if(att)S.att=normalizeAttendanceRows(att);
  if(cap){S.cap=cap;await masterSet('cap',cap);await dbSet('cap',cap);}
  if(skill){S.skill=normalizeSkillRows(skill);await masterSet('skill',S.skill);await dbSet('skill',S.skill);}
  if(S.fp&&S.fp.length&&S.cs&&S.cs.length){showApp();buildDash();}
  else showUpload();
};

function showUpload(){
  stopViewMode();
  document.getElementById('upload-screen').style.display='flex';
  document.getElementById('top-nav').style.display='none';
  document.getElementById('app').style.display='none';
}
function showApp(){
  document.getElementById('upload-screen').style.display='none';
  document.getElementById('top-nav').style.display='flex';
  document.getElementById('app').style.display='block';
}

// ── DROPDOWN ──────────────────────────────────────────────────────────────

// ── FILE UTILS ────────────────────────────────────────────────────────────
function parseF(name,res){
  if(name.toLowerCase().endsWith('.csv')){
    const lines=res.split('\n');
    const h=lines[0].split(',').map(s=>s.trim().replace(/"/g,''));
    return lines.slice(1).filter(l=>l.trim()).map(l=>{
      const v=l.split(',').map(s=>s.trim().replace(/"/g,''));
      const o={};h.forEach((k,i)=>o[k]=v[i]||'');return o;
    });
  }
  const wb=XLSX.read(res,{type:'array',cellDates:true});
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:'',raw:false});
}
function gc(o,ns){
  for(const n of ns){const k=Object.keys(o).find(k=>k.toLowerCase().replace(/[_\s]/g,'')==n.toLowerCase().replace(/[_\s]/g,''));if(k!==undefined)return o[k];}return '';
}

function keyNorm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function normalizeSkillRows(rows){
  if(!rows||!rows.length)return [];
  const hasDept=rows.some(r=>Object.keys(r).some(k=>keyNorm(k)==='department'));
  if(hasDept)return rows;
  const keys=Object.keys(rows[0]||{});
  const headerIdx=rows.findIndex(r=>{
    const vals=Object.values(r).map(v=>keyNorm(v));
    return vals.includes('department') && vals.some(v=>v.includes('actiontype')) && vals.some(v=>v.includes('perdaycapacity')||v==='capacity');
  });
  if(headerIdx<0)return rows;
  const headerRow=rows[headerIdx];
  const headers=keys.map(k=>String(headerRow[k]||k).trim());
  return rows.slice(headerIdx+1).map(r=>{
    const o={};
    keys.forEach((k,i)=>{const h=headers[i]||k;o[h]=r[k]??'';});
    return o;
  }).filter(r=>String(Object.values(r).join('')).trim());
}
function firstSkillVal(row,names){
  const ks=Object.keys(row||{});
  for(const n of names){const target=keyNorm(n);const k=ks.find(k=>keyNorm(k)===target);if(k!==undefined)return row[k];}
  for(const n of names){const target=keyNorm(n);const k=ks.find(k=>keyNorm(k).includes(target)||target.includes(keyNorm(k)));if(k!==undefined)return row[k];}
  return '';
}
function normalizeWorkerCode(v){return String(v||'').trim().toUpperCase().replace(/\s+/g,'');}
function rowValLoose(row,names){
  const ks=Object.keys(row||{});
  for(const n of names){const target=keyNorm(n);const k=ks.find(k=>keyNorm(k)===target);if(k!==undefined)return row[k];}
  for(const n of names){const target=keyNorm(n);const k=ks.find(k=>keyNorm(k).includes(target)||target.includes(keyNorm(k)));if(k!==undefined)return row[k];}
  return '';
}
function getSkillWorkerCode(row){
  return normalizeWorkerCode(rowValLoose(row,['Worker Code','WorkerCode','Worker_Code','FP Code','FPCode','FP_Code','Employee Code','Emp Code','EmpCode','EmployeeCode','Code','Worker ID','Employee ID']));
}
function normalizeAttendanceRows(rows){
  return (rows||[]).map(r=>{
    const code=normalizeWorkerCode(rowValLoose(r,['Worker Code','WorkerCode','Worker_Code','FP Code','FPCode','FP_Code','Employee Code','Emp Code','EmpCode','EmployeeCode','Code','Worker ID','Employee ID']));
    const present=String(rowValLoose(r,['Present','Attendance','Is Present','IsPresent','PRESENT'])||'').trim().toUpperCase();
    return {workerCode:code,present:present};
  }).filter(r=>r.workerCode);
}
function presentWorkerSet(){
  if(!S.att||!S.att.length)return null;
  return new Set(S.att.filter(r=>String(r.present||'').toUpperCase()==='Y').map(r=>r.workerCode));
}
function skillRowIsPresent(row){
  const set=presentWorkerSet();
  if(!set)return true;
  const code=getSkillWorkerCode(row);
  return code&&set.has(code);
}
function numVal(v){
  if(v===null||v===undefined)return 0;
  if(typeof v==='number')return isNaN(v)?0:v;
  const n=parseFloat(String(v).replace(/,/g,'').replace(/[^0-9.\-]/g,''));
  return isNaN(n)?0:n;
}
function nFP(r){return{
  origLabel:String(gc(r,['Originallabel','originallabel'])).trim(),
  shape:String(gc(r,['Shape','shape'])).trim(),
  clarity:String(gc(r,['Clarity','clarity'])).trim(),
  color:String(gc(r,['Color','Colour','color','colour'])).trim(),
  exppol:parseFloat(gc(r,['Exppol','exppol']))||0,
  value:parseFloat(gc(r,['Net_Stone_Value','NetStoneValue','net_stone_value','Stone_Value']))||0,
  status:String(gc(r,['Status','status'])).trim(),
  isfinal:String(gc(r,['Isfinal','isfinal'])).trim(),
  seqno:String(gc(r,['Seqno','seqno'])).trim(),
};}
function nCS(r){
  let ed='';
  const raw=gc(r,['Ent_Date','EntDate','ent_date','ENT_DATE']);
  if(raw instanceof Date)ed=raw.toISOString().split('T')[0];
  else if(typeof raw==='string'&&raw)ed=raw.trim();
  else if(typeof raw==='number'&&raw>40000)ed=new Date((raw-25569)*86400*1000).toISOString().split('T')[0];
  return{
    id:String(gc(r,['Packet_Id','PacketId','packetid'])).trim(),
    dept:String(gc(r,['Department','department'])).trim(),
    ptype:String(gc(r,['Packettype','PacketType','packettype'])).trim(),
    shape:String(gc(r,['Shape','shape'])).trim(),
    exppol:parseFloat(gc(r,['Exppol','exppol']))||0,
    value:parseFloat(gc(r,['Stone_Value','StoneValue','stone_value']))||0,
    entDate:ed,
    lotno:String(gc(r,['Lotno','lotno'])).trim(),
  };
}
function nCAP(r){return{
  seq:gc(r,['Seq_No','SeqNo','seq_no','Seq','SQ','Sq','seq'])||999,
  dept:String(gc(r,['Department','department','Dept','dept','Department Name'])).trim(),
  cap:parseFloat(gc(r,['Capacity','capacity','Per_Day_Capacity','Cap']))||0,
  extra:parseFloat(gc(r,['Extra','extra','Extra_Buffer','Buffer','buffer']))||0,
};}
function readF(file,cb){
  var rd=new FileReader();
  rd.onerror=function(e){cb(new Error('FileReader error: '+(e.target.error||'unknown')));};
  rd.onload=function(e){
    try{
      var result=parseF(file.name,e.target.result);
      cb(null,result);
    }catch(er){
      cb(er);
    }
  };
  if(file.name.toLowerCase().endsWith('.csv')){
    rd.readAsText(file);
  }else{
    rd.readAsArrayBuffer(file);
  }
}
function parseDate(s){if(!s)return null;const d=new Date(s);return isNaN(d)?null:d;}
function fuzzy(a,b){const n=s=>s.toLowerCase().replace(/[-_\s]/g,'');return n(a)===n(b)||n(a).includes(n(b))||n(b).includes(n(a));}
function getSZ(ct){for(const g of SIZE_GROUPS)if(ct>=g.min&&ct<=g.max)return g.name;return 'Unknown';}
function getShapeGroup(shape){
  if(!shape)return 'Fancy';
  const s=shape.toUpperCase().trim();
  return ['ROUND','OLDEUROPEAN','OLDEUROPEAN-OG','OEC','ROUND-HA','OEC-VC','OLDMINE-SQ'].some(p=>s===p||s.startsWith(p))?'Round':'Fancy';
}
function getPolishDept(shape,capList){
  const s=(shape||'').toUpperCase().trim();
  if(s.startsWith('ROUND')||['OLDEUROPEAN','OEC','OLDMINE-SQ'].some(p=>s===p||s.startsWith(p)))
    return capList.find(d=>d.dept.toLowerCase().includes('round galahad'))?.dept||'Round Galahad';
  return capList.find(d=>d.dept.toLowerCase().includes('fancy manual'))?.dept||'Fancy Manual Department';
}

// ── UPLOAD (first screen) ─────────────────────────────────────────────────
function upFile(type,input){
  var file=input.files[0];
  if(!file){console.log('No file selected');return;}
  console.log('Uploading '+type+': '+file.name+' ('+file.size+' bytes)');
  readF(file,async function(err,rows){
    if(err){
      console.error('Parse error:',err);
      alert('Could not read file: '+file.name+'\n\nError: '+(err.message||err)+'\n\nPlease make sure the file is a valid Excel or CSV file.');
      return;
    }
    if(!rows||!rows.length){
      alert('File appears to be empty: '+file.name);
      return;
    }
    console.log('Parsed '+rows.length+' rows from '+type);
    try{
      if(type==='fp'){
        S.fp=rows.map(nFP).filter(function(r){return r.origLabel&&r.status==='Active'&&r.isfinal==='final';});
        await dbSet('fp',S.fp);
        fpOk=true;
        var uc=document.getElementById('uc-fp');if(uc){uc.style.borderColor='#00d68f';uc.style.background='rgba(0,214,143,0.08)';}
        document.getElementById('fn-fp').textContent=file.name+' · '+S.fp.length.toLocaleString()+' stones';
        console.log('FP loaded: '+S.fp.length+' stones');
      }else if(type==='cs'){
        S.cs=rows.map(nCS);
        await dbSet('cs',S.cs);
        csOk=true;
        var uc=document.getElementById('uc-cs');if(uc){uc.style.borderColor='#00d68f';uc.style.background='rgba(0,214,143,0.08)';}
        document.getElementById('fn-cs').textContent=file.name+' · '+S.cs.length.toLocaleString()+' stones';
        console.log('CS loaded: '+S.cs.length+' stones');
      }else{
        S.cap=rows.map(nCAP).filter(function(r){return r.dept&&r.cap>0;});
        await dbSet('cap',S.cap);
        await masterSet('cap',S.cap);
        var uc=document.getElementById('uc-cap');if(uc){uc.style.borderColor='#00d68f';uc.style.background='rgba(0,214,143,0.08)';}
        document.getElementById('fn-cap').textContent=file.name+' · '+S.cap.length+' depts';
        console.log('CAP loaded: '+S.cap.length+' depts');
      }
      if(fpOk&&csOk){
        var rb=document.getElementById('run-btn');
        if(rb){
          rb.disabled=false;
          rb.style.opacity='1';
          rb.style.cursor='pointer';
          rb.style.boxShadow='0 4px 24px rgba(212,168,67,0.4)';
        }
        console.log('Both FP and CS loaded. Run button enabled.');
      }
    }catch(saveErr){
      console.error('Save error:',saveErr);
      alert('File was read successfully but could not be saved.\n\n'+saveErr.message);
    }
  });
}
function runFirst(){if(!fpOk||!csOk)return;showApp();buildDash();}

// ── UPDATE (nav dropdown) ──────────────────────────────────────────────────
function updFile(type,input){
  const file=input.files[0];if(!file)return;
  readF(file,async(err,rows)=>{
    if(err){alert('Error reading file: '+err.message);return;}
    if(type==='fp'){
      const newR=rows.map(nFP).filter(r=>r.origLabel&&r.status==='Active'&&r.isfinal==='final');
      S.fp=newR;
      await dbSet('fp',S.fp);
      var el=document.getElementById('upd-fp-n');
      if(el)el.textContent=file.name+' · '+S.fp.length.toLocaleString()+' stones';
    }else if(type==='cs'){
      S.cs=rows.map(nCS);
      await dbSet('cs',S.cs);
      var el=document.getElementById('upd-cs-n');
      if(el)el.textContent=file.name+' · '+S.cs.length.toLocaleString()+' stones';
    }else{
      S.cap=rows.map(nCAP).filter(r=>r.dept&&r.cap>0);
      await dbSet('cap',S.cap);
      await masterSet('cap',S.cap);
      var el=document.getElementById('upd-cap-n');
      if(el)el.textContent=file.name+' · '+S.cap.length+' depts';
    }
    updateNavMeta();
  });
}
function upSkill(input){
  const file=input.files[0];if(!file)return;
  readF(file,async(err,rows)=>{
    if(err){alert('Error: '+err.message);return;}
    S.skill=normalizeSkillRows(rows);
    await dbSet('skill',S.skill);
    await masterSet('skill',S.skill);
    await masterSet('skill',S.skill);
    buildDash();
  });
}
function updSkill(input){
  const file=input.files[0];if(!file)return;
  readF(file,async(err,rows)=>{
    if(err){alert('Error: '+err.message);return;}
    S.skill=normalizeSkillRows(rows);
    await dbSet('skill',S.skill);
    await masterSet('skill',S.skill);
    // Update UI
    const n=document.getElementById('upd-skill-n');
    const st=document.getElementById('upd-skill-status');
    const info=document.getElementById('upd-skill-info');
    if(n)n.textContent=file.name;
    if(st){st.textContent='✅ '+rows.length+' workers loaded';st.style.color='#16a34a';}
    if(info){
      const prod=S.skill.filter(r=>(firstSkillVal(r,['Action_Type','action_type','ActionType','Action Type'])||'').toString().toLowerCase().includes('production'));
      info.textContent=prod.length+' Production workers · '+(S.skill.length-prod.length)+' Supportive';
    }
    updateNavMeta();
    buildDash();
  });
}
function updAttendance(input){
  const file=input.files[0];if(!file)return;
  readF(file,async(err,rows)=>{
    if(err){alert('Error: '+err.message);return;}
    S.att=normalizeAttendanceRows(rows);
    await dbSet('attendance',S.att);
    const present=(S.att||[]).filter(r=>String(r.present||'').toUpperCase()==='Y').length;
    const n=document.getElementById('upd-att-n');
    const info=document.getElementById('upd-att-info');
    if(n)n.textContent=file.name;
    if(info)info.textContent=present+' present workers · '+S.att.length+' attendance rows';
    updateNavMeta();
    buildDash();
  });
}
async function clearAll(){
  if(!confirm('Clear all saved data and reset?'))return;
  for(const k of['fp','cs','cap','skill','attendance'])await dbDel(k);
  if(masterDb){await masterDel('cap');await masterDel('skill');}
  Object.assign(S,{fp:null,cs:null,cap:null,skill:null,att:null});
  fpOk=csOk=false;
  closeFolderPopup();
  showUpload();
}
async function clearAllData(){
  await clearAll();
}

function updateNavMeta(){
  const fp=S.fp||[],cs=S.cs||[],cap=S.cap||DEFAULT_CAP;
  // Top navbar FP/CS/Cap counts intentionally hidden to keep the header clean.
  const meta=document.getElementById('nav-meta');
  if(meta)meta.textContent='';
  // Update file popup info only.
  var fpInfo=document.getElementById('upd-fp-info');
  var capInfo=document.getElementById('upd-cap-info');
  var attInfo=document.getElementById('upd-att-info');
  if(fpInfo)fpInfo.textContent=fp.length?fp.length.toLocaleString()+' planning stones saved':'No planning data loaded';
  if(capInfo)capInfo.textContent=S.cap?S.cap.length+' departments loaded':'Using default capacity values';
  if(attInfo){
    const present=(S.att||[]).filter(r=>String(r.present||'').toUpperCase()==='Y').length;
    attInfo.textContent=S.att&&S.att.length?present+' present workers · '+S.att.length+' attendance rows':'No attendance loaded';
  }
}

function toggleFolder(e){
  e.stopPropagation();
  var p=document.getElementById('folder-popup');
  var isOpen=p.style.display==='block';
  p.style.display=isOpen?'none':'block';
  if(!isOpen)updateNavMeta();
}
function closeFolderPopup(){
  var p=document.getElementById('folder-popup');
  if(p)p.style.display='none';
}
// Close popup when clicking outside
document.addEventListener('click',function(e){
  var wrap=document.querySelector('.folder-wrap');
  if(wrap&&!wrap.contains(e.target))closeFolderPopup();
});


// ── VIEW MODE AUTO SCROLL / STATE CONTROL ─────────────────────────────
let viewModeTimer=null;
let viewModeIndex=0;
const VIEW_MODE_DELAY=10000;
function getViewPages(){
  return ['view-page-1','view-page-1A','view-page-2','view-page-4']
    .map(id=>document.getElementById(id))
    .filter(Boolean);
}
function updateViewIndicator(){
  const el=document.getElementById('view-page-indicator');
  if(!el)return;
  const labels=['Pipeline','Department Summary','Stage + Priority','WIP + Shape + Size'];
  el.textContent='View '+(viewModeIndex+1)+' / 4 · '+(labels[viewModeIndex]||'Dashboard');
}

// v51 VIEW MODE STATE OVERRIDE: fixed shell, no scroll positioning.
function setActiveViewPage(){
  const pages=getViewPages();
  let activePage=null;
  pages.forEach((p,idx)=>{
    const active=idx===viewModeIndex;
    p.classList.toggle('view-page-active',active);
    if(active)activePage=p;
  });
  const actualPageNo=activePage ? String(activePage.id).replace('view-page-','') : String(viewModeIndex+1);
  document.body.setAttribute('data-view-page',actualPageNo);
  
  // Re-draw 2D Flowchart if it becomes active to fix zero-width SVG bugs
  if (activePage && activePage.id === 'view-page-1A' && typeof window.redrawFlowchart2DPaths === 'function') {
    setTimeout(window.redrawFlowchart2DPaths, 50);
  }
}
function clearActiveViewPage(){
  getViewPages().forEach(p=>p.classList.remove('view-page-active'));
  document.body.removeAttribute('data-view-page');
}
function fitBoard2D() {
  const board = document.getElementById('board-2d');
  if (!board) return;
  board.style.transform = '';
  board.style.marginTop = '';
  if (typeof window.redrawFlowchart2DPaths === 'function') {
    clearTimeout(window._fitTimer);
    window._fitTimer = setTimeout(window.redrawFlowchart2DPaths, 120);
  }
}
window.addEventListener('resize', fitBoard2D);

function refreshViewModeSizing(){
  const kpi=document.getElementById('kpi-strip');
  const kh=kpi?kpi.offsetHeight:0;
  document.documentElement.style.setProperty('--kpi-h',kh+'px');
  fitBoard2D();
}
function setViewButton(active){
  const b=document.getElementById('view-mode-btn');
  if(!b)return;
  b.classList.toggle('active',!!active);
  b.textContent=active?'⏹ Stop View':'🎬 View Mode';
  document.body.classList.toggle('view-mode-on',!!active);
  if(active){
    window.scrollTo(0,0);
    setTimeout(refreshViewModeSizing,20);
  }else{
    document.documentElement.style.setProperty('--kpi-h','0px');
  }
}
function scrollToViewPage(i){
  const pages=getViewPages();
  if(!pages.length)return;
  viewModeIndex=((i%pages.length)+pages.length)%pages.length;
  setActiveViewPage();
  updateViewIndicator();
  refreshViewModeSizing();
  window.scrollTo(0,0);
}
function toggleViewMode(){
  if(document.body.classList.contains('view-mode-on')) stopViewMode();
  else startViewMode();
}
function startViewMode(){
  const pages=getViewPages();
  if(!pages.length)return;
  stopViewMode(false);
  viewModeIndex=0;
  setViewButton(true);
  setActiveViewPage();
  updateViewIndicator();
  refreshViewModeSizing();
  setTimeout(()=>scrollToViewPage(0),80);
  viewModeTimer=setInterval(()=>{
    const p=getViewPages();
    if(!p.length){stopViewMode();return;}
    scrollToViewPage((viewModeIndex+1)%p.length);
  },VIEW_MODE_DELAY);
}
function stopViewMode(updateButton=true){
  if(viewModeTimer){clearInterval(viewModeTimer);viewModeTimer=null;}
  clearActiveViewPage();
  document.body.classList.remove('view-mode-on');
  document.documentElement.style.setProperty('--kpi-h','0px');
  if(updateButton)setViewButton(false);
}

// ── SORT HELPER ────────────────────────────────────────────────────────────
function makeSortable(id){
  const tbl=document.getElementById(id);if(!tbl)return;
  const ths=tbl.querySelectorAll('thead th');let sc=-1,sd=1;
  ths.forEach((th,i)=>{
    th.addEventListener('click',()=>{
      if(sc===i)sd*=-1;else{sc=i;sd=1;}
      ths.forEach(t=>t.classList.remove('asc','desc'));
      th.classList.add(sd===1?'asc':'desc');
      const tbody=tbl.querySelector('tbody');
      [...tbody.querySelectorAll('tr')].sort((a,b)=>{
        const av=a.cells[i]?.textContent.trim()||'';
        const bv=b.cells[i]?.textContent.trim()||'';
        const an=parseFloat(av.replace(/[$,d%]/g,''));
        const bn=parseFloat(bv.replace(/[$,d%]/g,''));
        if(!isNaN(an)&&!isNaN(bn))return sd*(an-bn);
        return sd*av.localeCompare(bv);
      }).forEach(r=>tbody.appendChild(r));
    });
  });
}
function destroyChart(id){if(charts[id]){charts[id].destroy();delete charts[id];}}
function fmtDollar(v){return '$'+Math.round(Number(v)||0).toLocaleString('en-US');}
let _topRows=[], _topSort='value', _topDir=-1;

// ── BUILD DASHBOARD ────────────────────────────────────────────────────────
function buildDash(){
  stopViewMode();
  if(!S.fp||!S.cs)return;
  if(S.skill&&S.skill.length)S.skill=normalizeSkillRows(S.skill);
  if(S.att&&S.att.length)S.att=normalizeAttendanceRows(S.att);
  const today=new Date();today.setHours(0,0,0,0);
  const capList=S.cap||DEFAULT_CAP;
  if(!capList.find(function(c){return c.dept==='4P Department';})){
    capList.push({seq:'9.5',dept:'4P Department',cap:120,extra:100});
  }
  const capDepts=new Set(capList.map(c=>c.dept));
  const prodT=new Set(['makeable','polish','rough','tops']);

  const csAll=S.cs;
  const csActive=csAll.filter(r=>prodT.has((r.ptype||'').toLowerCase()));
  const csOriginal=csAll.filter(r=>{const p=(r.ptype||'').toLowerCase().trim();return p==='orignal rough'||p==='original rough'||p==='original';});
  const csSB=csAll.filter(r=>fuzzy(r.dept||'','surat Rough Stone Bank')||(r.dept||'').toLowerCase().includes('stone bank'));
  const sbIds=new Set(csSB.map(r=>r.id));
  const mfg=csAll.filter(r=>{
    const p=(r.ptype||'').toLowerCase().trim();
    if(p==='orignal rough'||p==='original rough'||p==='original')return false;
    if(p==='by_product'||p==='byproduct'||p==='by product')return false;
    if(sbIds.has(r.id))return false;return true;
  });
  const normStoneNo=v=>String(v||'').trim().toUpperCase().replace(/\s+/g,'');
  const parentStoneNo=v=>normStoneNo(v).replace(/-\d+$/,'');
  const fpActive=(S.fp||[]).filter(r=>String(r.status||'').trim().toLowerCase()==='active'&&String(r.isfinal||'').trim().toLowerCase()==='final');
  const parentStockSet=new Set(csAll.map(r=>normStoneNo(r.id)).filter(id=>id&&!/-\d+$/.test(id)));
  const splitParentSet=new Set(csAll.map(r=>normStoneNo(r.id)).filter(id=>/-\d+$/.test(id)).map(id=>parentStoneNo(id)));
  const newStones=fpActive.filter(r=>{
    const parent=parentStoneNo(r.origLabel);
    return parent&&parentStockSet.has(parent)&&!splitParentSet.has(parent);
  });

  // Enrich CS with days
  const csE=csActive.map(r=>{
    const d=parseDate(r.entDate);
    const days=d?Math.max(0,Math.floor((today-d)/86400000)):0;
    return{...r,days,sz:getSZ(r.exppol)};
  });

  // Avg days waiting — exclude Stone Bank and TOPS dept
  const csForAvg=csE.filter(r=>{
    if(fuzzy(r.dept||'','surat Rough Stone Bank')||(r.dept||'').toLowerCase().includes('stone bank'))return false;
    if(fuzzy(r.dept||'','TOPS Management')||(r.dept||'').toLowerCase().includes('tops management'))return false;
    return true;
  });
  const avgDays=csForAvg.length?Math.round(csForAvg.reduce((a,r)=>a+r.days,0)/csForAvg.length):0;

  // Dept utils — use FULL_SEQ order for pipeline
  const allDeptNames=[...new Set(csAll.map(r=>r.dept).filter(Boolean))];
  function matchDept(d){
    if(csAll.find(r=>r.dept===d))return d;
    return allDeptNames.find(n=>fuzzy(n,d))||d;
  }
  const deptCnt={};
  csAll.forEach(r=>{if(r.dept)deptCnt[r.dept]=(deptCnt[r.dept]||0)+1;});
  // 4P Department: all Makable-ptype stones in Laser Cutting
  deptCnt['4P Department']=csAll.filter(function(r){
    return (r.dept||'').toLowerCase().includes('laser')&&
           (r.ptype||'').toLowerCase().includes('mak');
  }).length;

  // Cap lookup
  function getCap(dept){
    const matched=matchDept(dept);
    return capList.find(c=>c.dept===dept||c.dept===matched||fuzzy(c.dept,dept));
  }

  // Pipeline ordered by FULL_SEQ
  const pipelineData=FULL_SEQ.map(({seq,dept})=>{
    const matched=matchDept(dept);
    const count=deptCnt[matched]||deptCnt[dept]||0;
    const cfg=getCap(dept);
    return{seq,dept,matched,count,cap:cfg?cfg.cap:null,threshold:cfg?cfg.cap+cfg.extra:null};
  });

  // Dept summary — ALL FULL_SEQ depts (not just cap file)
  const deptSum={};
  csE.forEach(r=>{
    if(!r.dept)return;
    // match to FULL_SEQ dept
    const seqDept=FULL_SEQ.find(d=>d.dept===r.dept||fuzzy(d.dept,r.dept));
    const key=seqDept?seqDept.dept:r.dept;
    if(!deptSum[key])deptSum[key]={dept:key,count:0,value:0,exppol:0,stones:[],totalDays:0};
    deptSum[key].count++;
    deptSum[key].value+=r.value;
    deptSum[key].exppol+=r.exppol;
    deptSum[key].stones.push(r);
    deptSum[key].totalDays+=r.days;
  });
  // Also add csAll stones that are not in csE (non-production types)
  csAll.forEach(r=>{
    if(!r.dept)return;
    const seqDept=FULL_SEQ.find(d=>d.dept===r.dept||fuzzy(d.dept,r.dept));
    const key=seqDept?seqDept.dept:r.dept;
    if(!deptSum[key])deptSum[key]={dept:key,count:0,value:0,exppol:0,stones:[],totalDays:0};
  });
  // 4P Department aggregate derived directly from csAll (bypasses prodT filter)
  (function(){
    const fourPRaw=csAll.filter(function(r){
      return (r.dept||'').toLowerCase().includes('laser')&&
             (r.ptype||'').toLowerCase().includes('mak');
    });
    const fourP=fourPRaw.map(function(r){
      const d=parseDate(r.entDate);
      const days=d?Math.max(0,Math.floor((today-d)/86400000)):0;
      return Object.assign({},r,{days:days,sz:getSZ(r.exppol)});
    });
    deptSum['4P Department']={
      dept:'4P Department',
      count:fourP.length,
      value:fourP.reduce(function(s,r){return s+r.value;},0),
      exppol:fourP.reduce(function(s,r){return s+r.exppol;},0),
      stones:fourP,
      totalDays:fourP.reduce(function(s,r){return s+r.days;},0)
    };
  })();
  window._deptSum=deptSum;

  const deptUtil=capList.map(c=>{
    const matched=matchDept(c.dept);
    const count=deptCnt[matched]||deptCnt[c.dept]||0;
    return{...c,matched,count,threshold:c.cap+c.extra,util:c.cap>0?Math.round((count/c.cap)*100):0};
  });
  const topC=deptUtil.slice().sort((a,b)=>b.util-a.util)[0]||{dept:'—',util:0,count:0,threshold:0,cap:0};

  // Values
  const wipVal=mfg.filter(r=>r.value>0).reduce((a,r)=>a+r.value,0);
  const predVal=newStones.filter(r=>r.value>0).reduce((a,r)=>a+r.value,0);

  // ── HEADER ──────────────────────────────────────────────────────────────
  const now=new Date();
  document.getElementById('dash-date').textContent=now.toLocaleDateString('en-IN',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  const refreshText='Last Refresh: '+now.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})+' '+now.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});
  const rt=document.getElementById('refresh-t'); if(rt)rt.textContent=refreshText;
  const rti=document.getElementById('last-refresh-inline'); if(rti)rti.textContent=refreshText;
  updateNavMeta();

  // ── ALERT ────────────────────────────────────────────────────────────────
  const overDepts=deptUtil.filter(d=>d.count>d.threshold).map(d=>d.dept);
  const aboveDepts=deptUtil.filter(d=>d.count>d.cap&&d.count<=d.threshold).map(d=>d.dept);
  document.getElementById('alert-wrap').innerHTML=overDepts.length
    ?`<div class="alert al-r"><div style="font-size:24px">🛑</div><div><h3>OVERSTOCK: ${overDepts.join(', ')}</h3><p>Exceeded capacity + buffer. Do not release new rough.</p></div></div>`
    :aboveDepts.length
    ?`<div class="alert al-o"><div style="font-size:24px">⚠️</div><div><h3>ABOVE CAPACITY: ${aboveDepts.join(', ')}</h3><p>Above daily capacity but within buffer. Monitor closely.</p></div></div>`
    :`<div class="alert al-g"><div style="font-size:24px">✅</div><div><h3>Pipeline OK — All departments within normal range</h3><p>Continue normal operations.</p></div></div>`;

  // ── KPI ROW 1 ────────────────────────────────────────────────────────────
  document.getElementById('kpi-strip').innerHTML=[
    {col:'#3b82f6',bg:'#eff6ff',icon:'📦',lbl:'Total Stones in Stock',  val:csAll.length.toLocaleString(),          sub:'All packet types'},
    {col:'#d4a843',bg:'#fffbf5',icon:'💎',lbl:'Original Stones',        val:csOriginal.length.toLocaleString(),      sub:'Packet: Original Rough'},
    {col:'#14b8a6',bg:'#f0fdfa',icon:'🏦',lbl:'Stone Bank',             val:csSB.length.toLocaleString(),            sub:'surat Rough Stone Bank'},
    {col:'#2563eb',bg:'#eff6ff',icon:'⚙️',lbl:'MFG Process',            val:mfg.length.toLocaleString(),             sub:'Excl. Original+ByProduct+Bank'},
    {col:'#f59e0b',bg:'#fffbf5',icon:'💰',lbl:'WIP Value',              val:'$'+(wipVal/1000000).toFixed(2)+' M', sub:'Makeable+Rough+Tops+Polish'},
    {col:'#10b981',bg:'#f0fdf4',icon:'✂️',lbl:'Expected Split Pieces',  val:newStones.length.toLocaleString(),       sub:'Not yet in pipeline'},
    {col:'#8b5cf6',bg:'#faf5ff',icon:'💵',lbl:'Expected Split Value',   val:'$'+(predVal/1000000).toFixed(2)+' M',sub:'From Final Planning'},
  ].map(k=>`<div class="kpi-card" style="border-top-color:${k.col}"><div class="kpi-icon" style="background:${k.bg};color:${k.col}">${k.icon}</div><div class="kpi-body"><div class="kpi-lbl">${k.lbl}</div><div class="kpi-val" style="color:${k.col}">${k.val}</div><div class="kpi-sub">${k.sub}</div></div></div>`).join('');

  // ── PIPELINE — Vertical bar chart: Stock (bars) + Capacity (gold line) ──
  {
    destroyChart('pipeline');
    const pipeCanvas = document.getElementById('ch-pipeline');
    if(pipeCanvas){
      // Popup click disabled for Pipeline Load chart
      pipeCanvas.onclick = null;
      pipeCanvas.style.cursor = 'default';

      function wrapChartLabel(text, maxLen=13){
        const words = String(text || '').split(/\s+/).filter(Boolean);
        const lines = [];
        let line = '';
        words.forEach(word => {
          const test = line ? line + ' ' + word : word;
          if(test.length > maxLen && line){
            lines.push(line);
            line = word;
          }else{
            line = test;
          }
        });
        if(line) lines.push(line);
        return lines;
      }
      const pLabels = pipelineData.map(d => wrapChartLabel(d.dept, 13));
      const pStock  = pipelineData.map(d => d.count);
      const pCap    = pipelineData.map(d => d.cap||0);
      const ctx = pipeCanvas.getContext('2d');
      const createGradient = (c1, c2) => {
        const g = ctx.createLinearGradient(0, 0, 0, 400);
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        return g;
      };
      const gradRed = createGradient('rgba(239, 68, 68, 0.95)', 'rgba(239, 68, 68, 0.4)');
      const gradOrange = createGradient('rgba(245, 158, 11, 0.95)', 'rgba(245, 158, 11, 0.4)');
      const gradGreen = createGradient('rgba(16, 185, 129, 0.95)', 'rgba(16, 185, 129, 0.4)');
      const gradGray = createGradient('rgba(148, 163, 184, 0.8)', 'rgba(148, 163, 184, 0.3)');

      const pColors = pipelineData.map(d =>
        !d.cap ? gradGray :
        d.count > d.threshold ? gradRed :
        d.count > d.cap       ? gradOrange :
                                gradGreen
      );
      const pBorderColors = pipelineData.map(d =>
        !d.cap ? 'rgba(148, 163, 184, 1)' :
        d.count > d.threshold ? 'rgba(220, 38, 38, 1)' :
        d.count > d.cap       ? 'rgba(217, 119, 6, 1)' :
                                'rgba(5, 150, 105, 1)'
      );

      charts['pipeline'] = new Chart(pipeCanvas, {
        data:{
          labels: pLabels,
          datasets:[
            {
              type:'bar', label:'Current Stock',
              data:pStock, backgroundColor:pColors,
              borderColor:pBorderColors,
              borderWidth:1, borderRadius:{topLeft:6, topRight:6, bottomLeft:0, bottomRight:0}, borderSkipped:false, order:2
            },
            {
              type:'line', label:'Capacity / Day',
              data:pCap,
              borderColor:'#fbbf24', backgroundColor:'rgba(251, 191, 36, 0.15)',
              borderWidth:3, pointRadius:6, pointHoverRadius:8,
              pointBackgroundColor:'#fff', pointBorderColor:'#fbbf24', pointBorderWidth:3,
              tension:0.4, fill:true, order:1
            }
          ]
        },
        options:{
          responsive:true, maintainAspectRatio:false,
          interaction:{mode:'index', intersect:false},
          plugins:{
            legend:{
              display:true, position:'top',
              labels:{font:{size:11, family:"'Inter', sans-serif", weight:'600'}, usePointStyle:true, padding:15, color:'#1e293b'}
            },
            tooltip:{
              backgroundColor: 'rgba(15, 23, 42, 0.95)',
              titleFont: { size: 13, weight: 'bold', family: "'Inter', sans-serif" },
              bodyFont: { size: 12, family: "'Inter', sans-serif" },
              padding: 12,
              cornerRadius: 8,
              displayColors: true,
              callbacks:{
                title:function(items){ return pipelineData[items[0].dataIndex].dept; },
                label:function(ctx){
                  const d=pipelineData[ctx.dataIndex];
                  if(ctx.datasetIndex===0){
                    const util=d.cap?Math.round((d.count/d.cap)*100):null;
                    const st=!d.cap?'':d.count>d.threshold?'Overstock':d.count>d.cap?'Above Cap':'Normal';
                    return [' Stock: '+d.count.toLocaleString(), util!==null?' Util: '+util+'%':'', ' '+st].filter(Boolean);
                  }
                  return ' Cap/day: '+ctx.raw.toLocaleString();
                }
              }
            }
          },
          scales:{
            x:{ticks:{font:{size:10, family:"'Inter', sans-serif", weight:'600'},color:'#64748b',maxRotation:0,minRotation:0,autoSkip:false}, grid:{display:false}, border:{display:false}},
            y:{beginAtZero:true, ticks:{font:{size:10, family:"'Inter', sans-serif", weight:'500'},color:'#64748b'}, grid:{display:false}, border:{display:false},
               title:{display:true, text:'Stone Count', font:{size:11, weight:'bold', family:"'Inter', sans-serif"}, color:'#475569'}}
          },
          animation:{
            duration: 1500,
            easing: 'easeOutQuart',
            onComplete:function(){
              const ch=charts['pipeline']; if(!ch) return;
              const ctx2=ch.ctx, barMeta=ch.getDatasetMeta(0), lineMeta=ch.getDatasetMeta(1);
              ctx2.save(); ctx2.textAlign='center';
              // Stock count labels on bars
              barMeta.data.forEach(function(bar,i){
                const v=pStock[i];
                ctx2.font='bold 10px "Inter", sans-serif';
                ctx2.fillStyle='#1e293b';
                if(v){ ctx2.fillText(v.toLocaleString(), bar.x, bar.y-6); }
              });
              // Capacity/day count labels on the orange capacity line markers
              lineMeta.data.forEach(function(pt,i){
                const d=pipelineData[i];
                if(d.cap){
                  ctx2.font='bold 10px "Inter", sans-serif';
                  ctx2.fillStyle='#1e293b';
                  ctx2.fillText(d.cap.toLocaleString(), pt.x, pt.y-14);
                }
              });
              ctx2.restore();
            }
          }
        }
      });
    }
  }

    // ── BOTTLENECK SEVERITY CHART ──────────────────────────────────────────
  {
    if(document.getElementById('ch-severity')){
      destroyChart('severity');
      const sevData=pipelineData.map(d=>{
        const util=d.cap?Math.round((d.count/d.cap)*100):0;
        const sev=d.threshold&&d.count>d.threshold?'High':d.cap&&d.count>d.cap?'Med':'Low';
        return{...d,util,sev};
      }).sort((a,b)=>b.util-a.util);
      charts['severity']=new Chart(document.getElementById('ch-severity'),{
        type:'bar',
        data:{labels:sevData.map(d=>d.dept.length>18?d.dept.substring(0,16)+'…':d.dept),
          datasets:[{label:'Utilization %',data:sevData.map(d=>d.util),
            backgroundColor:sevData.map(d=>d.sev==='High'?'rgba(239, 68, 68, 0.9)':d.sev==='Med'?'rgba(245, 158, 11, 0.9)':'rgba(16, 185, 129, 0.9)'),
            borderRadius:4,borderSkipped:false}]},
        options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,
          plugins:{legend:{display:false},tooltip:{
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            titleFont: { size: 12, weight: 'bold', family: "'Inter', sans-serif" },
            bodyFont: { size: 11, family: "'Inter', sans-serif" },
            padding: 10, cornerRadius: 6
          }},
          scales:{
            x:{ticks:{font:{size:9, family:"'Inter', sans-serif"},color:'#64748b',callback:v=>v+'%'},grid:{color:'rgba(0,0,0,0.04)'},border:{display:false}},
            y:{ticks:{font:{size:10, family:"'Inter', sans-serif"},color:'#475569'},grid:{display:false},border:{display:false}}
          },
          animation:{onComplete:function(){
            const ch=charts['severity'];if(!ch)return;
            const ctx=ch.ctx;ctx.save();ctx.font='bold 10px "Inter", sans-serif';ctx.fillStyle='#1e293b';
            ch.getDatasetMeta(0).data.forEach((bar,i)=>{
              const v=sevData[i].util;
              if(v>0)ctx.fillText(v+'%  ('+sevData[i].count+')',bar.x+5,bar.y+4);
            });
            ctx.restore();
          }}
        }
      });
    }
  }
  // ── CAPACITY UTILIZATION CHART ─────────────────────────────────────────
  {
    if(document.getElementById('ch-util')){
      destroyChart('util');
      const uData=deptUtil.slice().sort((a,b)=>b.util-a.util);
      charts['util']=new Chart(document.getElementById('ch-util'),{
        type:'bar',
        data:{labels:uData.map(d=>d.dept.length>18?d.dept.substring(0,16)+'…':d.dept),
          datasets:[
            {label:'Used %',data:uData.map(d=>Math.min(d.util,100)),
              backgroundColor:uData.map(d=>d.count>d.threshold?'rgba(239, 68, 68, 0.9)':d.count>d.cap?'rgba(245, 158, 11, 0.9)':'rgba(16, 185, 129, 0.9)'),
              borderRadius:4,borderSkipped:false},
            {label:'Available %',data:uData.map(d=>Math.max(0,100-Math.min(d.util,100))),
              backgroundColor:'rgba(203, 213, 225, 0.4)',borderRadius:4,borderSkipped:false}
          ]},
        options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,
          plugins:{
            legend:{display:true,position:'top',labels:{font:{size:10, family:"'Inter', sans-serif"},boxWidth:12,padding:10,color:'#475569'}},
            tooltip:{
              backgroundColor: 'rgba(15, 23, 42, 0.95)',
              titleFont: { size: 12, weight: 'bold', family: "'Inter', sans-serif" },
              bodyFont: { size: 11, family: "'Inter', sans-serif" },
              padding: 10, cornerRadius: 6
            }
          },
          scales:{
            x:{stacked:true,max:100,ticks:{font:{size:9, family:"'Inter', sans-serif"},color:'#64748b',callback:v=>v+'%'},grid:{color:'rgba(0,0,0,0.04)'},border:{display:false}},
            y:{stacked:true,ticks:{font:{size:10, family:"'Inter', sans-serif"},color:'#475569'},grid:{display:false},border:{display:false}}
          }
        }
      });
    }
  }

    // ── WIP AGING — Department Level (avg days high → low) ─────────────────
  {
    const agExc=['surat Rough Stone Bank','Central Stock Department','TOPS Management'];
    const deptAgArr=FULL_SEQ.map(({seq,dept})=>{
      if(agExc.some(e=>fuzzy(dept,e)))return null;
      const matched=matchDept(dept);
      const stones=csE.filter(r=>r.dept===matched||r.dept===dept);
      if(!stones.length)return null;
      const totalD=stones.reduce((a,r)=>a+r.days,0);
      const avg=Math.round(totalD/stones.length);
      return{dept,seq,avg,count:stones.length,totalD};
    }).filter(Boolean).sort((a,b)=>b.avg-a.avg);
    const maxDA=Math.max(...deptAgArr.map(d=>d.avg),1);
    const agEl=document.getElementById('aging-wrap');
    if(agEl){
      const highest=deptAgArr[0]?deptAgArr[0].avg:0;
      const highRisk=deptAgArr.filter(d=>d.avg>3).length;
      const avgAll=deptAgArr.length?((deptAgArr.reduce((a,d)=>a+d.avg,0)/deptAgArr.length).toFixed(1)):0;
      const barHtml=deptAgArr.map(d=>{
        const w=Math.max(Math.round((d.avg/maxDA)*100),2);
        const c=d.avg>3?'#ef4444':d.avg>=3?'#f59e0b':'#10b981';
        const lbl=d.dept;
        return`<div class="ag-row" title="${d.dept}: ${d.totalD} total days ÷ ${d.count} stones">
          <div class="ag-lbl">${lbl}</div>
          <div class="ag-track"><div class="ag-fill" style="width:${w}%;background:${c}"><span>${w>18?d.avg+'d':''}</span></div></div>
          <div class="ag-ct">${d.avg}d</div>
        </div>`;
      }).join('')||'<div style="font-size:11px;color:#374151;padding:6px 0">No dept data</div>';
      const normalCnt=deptAgArr.filter(d=>d.avg<=2).length;
      const watchCnt=deptAgArr.filter(d=>d.avg===3).length;
      const highCnt=deptAgArr.filter(d=>d.avg>3).length;
      agEl.innerHTML=`<div class="aging-bucket-grid">
        <div class="aging-bucket green"><div class="bico">✓</div><div><div class="blbl">Normal ≤2d</div><div class="bnum">${normalCnt}</div></div></div>
        <div class="aging-bucket orange"><div class="bico">!</div><div><div class="blbl">Watch 3d</div><div class="bnum">${watchCnt}</div></div></div>
        <div class="aging-bucket red"><div class="bico">▲</div><div><div class="blbl">High &gt;3d</div><div class="bnum">${highCnt}</div></div></div>
      </div><div class="aging-bars">${barHtml}</div>
      <div class="aging-risk-legend"><span><i class="g"></i>Normal ≤ 2d</span><span><i class="o"></i>Watch = 3d</span><span><i class="r"></i>High Risk &gt; 3d</span></div>
      <div class="aging-note">${highCnt?highCnt+' departments are above 3 days. Immediate aging review required.':'No departments above 3 days. Keep monitoring the watch category.'}</div>`;
    }
    window._deptAgArr=deptAgArr;
  }

    // ── DEPT SUMMARY TABLE  // ── DEPT SUMMARY TABLE — ALL FULL_SEQ depts ─────────────────────────────
  const deptSumOrdered=FULL_SEQ.map(({seq,dept})=>{
    const key=Object.keys(deptSum).find(k=>k===dept||fuzzy(k,dept));
    const d=key?deptSum[key]:{dept,count:0,value:0,exppol:0,stones:[],totalDays:0};
    return{...d,dept,seq};
  });

  // ── DEPARTMENT CARD GRID — ALL FULL_SEQ depts ─────────────────────────
  function escAttr(x){return String(x||'').replace(/&/g,'&amp;').replace(/'/g,'&#39;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function localHeadNameForDept(dept){
    const names={
    'surat Lot Creation':'Ashish Amichandwala','Digital Imaging':'Ashish Amichandwala','Galaxy Scanning':'Nitin Varia','Facet DNA Stock Control':'Jitendra Khunt','Central Stock Control':'Jatin Valani','GLX Scan (SDT)':'SDT','QC':'Nitin Varia','Facet Planning Stock Control':'Viren Gandhi','Checker':'Viren Gandhi','Surat Rough Stone Bank':'Ashish Amichandwala','Laser Cutting Department':'Nimesh Patel','4P Department':'Department Head','X-Ray Department':'Hetal Shah','X-Ray Semi-Polish':'Hetal Shah','Round Galahad':'Jitesh Jain','Fancy Manual Department':'Gordhan Rawal','Round Manual':'Arpit Kalsariya','MFG Services':'Kamlesh Shah','Diamond Lab':'Pankaj Shah','TOPS Management':'Jatin Valani','KGHO Dispatch':'Jayesh Shah','Anycut Galahad':'Jitesh Jain','Facet Dispatch':'Pankaj Shah'
  };
    const k=Object.keys(names).find(x=>x===dept||fuzzy(x,dept));
    return k?names[k]:'Department Head';
  }
  function localFakeHeadSvg(dept){
    const initials=deptInitials(dept);
    const palettes=[['#dbeafe','#1d4ed8','#111827'],['#ccfbf1','#0f766e','#111827'],['#fef3c7','#d97706','#111827'],['#ede9fe','#7c3aed','#111827'],['#fee2e2','#dc2626','#111827']];
    let sum=0; String(dept||'').split('').forEach(ch=>sum+=ch.charCodeAt(0));
    const p=palettes[sum%palettes.length];
    return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fake department head photo">
      <defs><linearGradient id="g${sum}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs>
      <rect width="64" height="64" rx="10" fill="url(#g${sum})"/>
      <circle cx="32" cy="25" r="11" fill="#f8c9a5"/>
      <path d="M19 25c2-10 8-15 16-13 7 1 11 6 10 14-7-5-15-6-26-1z" fill="#1f2937" opacity=".95"/>
      <path d="M15 58c2-14 10-22 17-22s15 8 17 22" fill="#0f172a" opacity=".88"/>
      <path d="M22 57c1-8 5-13 10-13s9 5 10 13" fill="#ffffff" opacity=".9"/>
      <text x="32" y="61" text-anchor="middle" font-size="9" font-family="Arial" font-weight="800" fill="#ffffff" opacity=".95">${initials}</text>
    </svg>`;
  }
  const grid=document.getElementById('dept-card-grid');
  if(grid){
    grid.innerHTML=deptSumOrdered.map(d=>{
      const cfg=getCap(d.dept);
      const os=cfg&&d.count>cfg.cap+cfg.extra;
      const ac=cfg&&d.count>cfg.cap&&!os;
      const stTxt=os?'Overstock':ac?'Above Cap':'Normal';
      const stKey=os?'over':ac?'above':'normal';
      const avgD=d.stones.length?Math.round(d.totalDays/d.stones.length):0;
      const util=cfg?Math.min(Math.round((d.count/(cfg.cap+cfg.extra))*100),100):0;
      const fillC=os?'#ef4444':ac?'#f59e0b':'#10b981';
      const openName=escAttr(d.dept);
      return `<div class="dept-card status-${stKey}" data-dept="${openName}" onclick="openPop('${openName}')" title="Click to open ${escAttr(d.dept)} analysis">
        <div class="dept-card-seq">${d.seq}</div>
        <div>
          <div class="dept-card-head">
            <div class="dept-fake-photo">${localFakeHeadSvg(d.dept)}</div>
            <div class="dept-card-title"><div class="dept-card-name">${d.dept}</div><div class="dept-card-headname">${localHeadNameForDept(d.dept)}</div></div>
          </div>
          <div class="dept-card-metrics">
            <div class="dept-card-metric"><div class="lbl">Stone Count</div><div class="val">${d.count.toLocaleString()}</div></div>
            <div class="dept-card-metric"><div class="lbl">Total Value</div><div class="val money">${fmtDollar(d.value)}</div></div>
            <div class="dept-card-metric"><div class="lbl">Exp Polish</div><div class="val">${d.exppol.toFixed(2)} ct</div></div>
            <div class="dept-card-metric"><div class="lbl">Avg Waiting</div><div class="val ${avgD>3?'bad-days':'good-days'}">${avgD}d</div></div>
          </div>
        </div>
        <div class="dept-card-status"><span class="status-pill ${stKey}">${stTxt}</span><div class="util-mini"><span style="width:${util}%;background:${fillC}"></span></div></div>
      </div>`;
    }).join('');
  }
  const dt=document.getElementById('dept-tbl'); if(dt)dt.innerHTML='';

  // ── STAGE TABLE — FULL_SEQ order ────────────────────────────────────────
  let stHTML=`<thead><tr>
    <th style="width:44px">Seq</th>
    <th>Stage Name</th>
    <th style="width:60px;text-align:right">Stock</th>
    <th style="width:58px;text-align:right">Cap/Day</th>
    <th style="width:58px;text-align:right">Util%</th>
    <th style="width:86px">Bottleneck</th>
    <th>Upstream</th>
    <th>Downstream</th>
  </tr></thead><tbody>`;
  pipelineData.forEach(d=>{
    const util=d.cap?Math.round((d.count/d.cap)*100):0;
    const over=d.threshold&&d.count>d.threshold;
    const above=d.cap&&d.count>d.cap&&!over;
    const bn=over?'<span class="st-over">Yes</span>':above?'<span class="st-warn">Monitor</span>':'<span class="st-ok">No</span>';
    const pm=PIPE_MAP[d.dept]||{up:'—',dn:'—'};
    const upTxt=over?pm.up:'—';
    const dnTxt=over?pm.dn:'—';
    const uc=util>=80?'#dc2626':util>=60?'#d97706':'#374151';
    stHTML+=`<tr class="stage-row" data-dept="${d.dept.replace(/"/g,'&quot;')}" style="cursor:pointer">
      <td style="color:#111827;font-weight:700;font-size:10px">${d.seq}</td>
      <td style="font-weight:600;color:#111827">${d.dept}</td>
      <td style="font-family:monospace;text-align:right">${d.count}</td>
      <td style="font-family:monospace;text-align:right;color:#1f2937">${d.cap||'—'}</td>
      <td style="font-family:monospace;text-align:right;font-weight:700;color:${uc}">${d.cap?util+'%':'—'}</td>
      <td class="stage-bottleneck-cell">${bn}</td>
      <td class="stage-flow-cell">${upTxt}</td>
      <td class="stage-flow-cell">${dnTxt}</td>
    </tr>`;
  });
  const stageTbl=document.getElementById('stage-tbl');
  if(stageTbl){
    stageTbl.innerHTML=stHTML+'</tbody>';
    // Popup click disabled for Stage-Level Performance table
  }
  makeSortable('stage-tbl');
  renderStageFlowCards(pipelineData);

  // ── EXPECTED SPLIT — SHAPE WISE TABLE WITH CAPACITY STATUS ──────────────
  {
    const shapeCnt={};
    newStones.forEach(r=>{
      const s=(r.shape||'Unknown').toUpperCase().trim();
      if(!shapeCnt[s])shapeCnt[s]={count:0,value:0,exppol:0};
      shapeCnt[s].count++;
      shapeCnt[s].value+=r.value||0;
      shapeCnt[s].exppol+=r.exppol||0;
    });
    function sgc(row,names){return firstSkillVal(row,names);}
    const prodSkill=normalizeSkillRows(S.skill||[]).filter(r=>{
      const at=String(sgc(r,['Action_Type','ActionType','action_type','Action Type'])||'').toLowerCase();
      return (!at || at.includes('production')) && skillRowIsPresent(r);
    });
    const shapeCap={};
    prodSkill.forEach(r=>{
      const shapes=String(sgc(r,['Shape_Capable','ShapeCapable','shape_capable','Shape Capable','Shape Capable Y confirmed skill','Shape','Skill'])||'');
      const cap=numVal(sgc(r,['Per_Day_Capacity','PerDayCapacity','per_day_capacity','Per Day Capacity','Per Day\nCapacity','Production Capacity/Day','Capacity','cap']));
      if(isNaN(cap)||cap<=0)return;
      shapes.split(',').map(s=>s.trim().toUpperCase()).filter(Boolean).forEach(sh=>{
        if(sh==='NO SHAPE DATA')return;
        if(!shapeCap[sh])shapeCap[sh]={cap:0,workers:0};
        shapeCap[sh].cap+=cap;
        shapeCap[sh].workers++;
      });
    });
    function findShapeCap(shape){
      if(shapeCap[shape])return shapeCap[shape];
      if(shapeCap.ALL)return shapeCap.ALL;
      const k=Object.keys(shapeCap).find(k=>k===shape||k.includes(shape)||shape.includes(k));
      return k?shapeCap[k]:null;
    }
    const rows=Object.entries(shapeCnt).map(([shape,d])=>{
      const wk=findShapeCap(shape);
      const cap=wk?Math.round(wk.cap):0;
      const gap=cap?d.count-cap:null;
      let cls='nodata',label='No skill data';
      if(cap){
        if(d.count>cap){cls='over';label='Over capacity';}
        else if(d.count>cap*0.8){cls='warn';label='Near capacity';}
        else{cls='ok';label='OK';}
      }
      return{shape,count:d.count,value:d.value,exppol:d.exppol,cap,workers:wk?wk.workers:0,gap,cls,label};
    }).sort((a,b)=>b.count-a.count).slice(0,10);
    const el=document.getElementById('shape-wrap');
    if(el){
      rows.sort((a,b)=>((b.gap||-999999)-(a.gap||-999999)) || b.count-a.count);
      window._shapeRiskRows=rows;
      const maxVal=Math.max(...rows.map(r=>Math.max(r.count,r.cap||0)),1);
      el.innerHTML=`<div class="shape-risk-legend">
        <span><i class="inc"></i>Incoming demand</span>
        <span><i class="cap"></i>Capacity/day</span>
        <span><i class="ok"></i>OK / surplus</span>
      </div><div class="shape-risk-list">`+rows.map((r,i)=>{
        const incW=Math.max(Math.round((r.count/maxVal)*100),2);
        const capW=r.cap?Math.max(Math.round((r.cap/maxVal)*100),1):0;
        const gapTxt=r.gap===null?'No Skill':(r.gap>0?('Gap '+r.gap.toLocaleString()):('Surplus '+Math.abs(r.gap).toLocaleString()));
        const gapCls=r.gap===null?'gap-bad':(r.gap>0?'gap-bad':'gap-ok');
        return `<div class="shape-risk-row" title="${r.shape}: Incoming ${r.count.toLocaleString()}, Capacity/day ${r.cap?r.cap.toLocaleString():'No skill data'}, ${gapTxt}, Exp Polish ${r.exppol.toFixed(2)}">
          <div class="shape-rank">${i+1}</div>
          <div class="shape-risk-name">${r.shape}</div>
          <div class="shape-risk-bars">
            <div class="shape-risk-label">${r.count.toLocaleString()} incoming / ${r.cap?r.cap.toLocaleString():'—'} cap</div>
            <div class="shape-risk-track"><div class="shape-risk-in ${r.cls}" style="width:${incW}%"></div></div>
            ${capW?`<div class="shape-risk-capline" style="width:${capW}%"></div>`:''}
          </div>
          <div class="shape-risk-gap"><div class="${gapCls}">${gapTxt}</div><div class="ct">${r.exppol.toFixed(1)} ct</div></div>
          <div class="shape-risk-status ${r.cls==='over'?'over':(r.cls==='warn'?'warn':'ok')}">${r.cls==='over'?'Over Cap':(r.cls==='warn'?'Near':'OK')}</div>
        </div>`;
      }).join('')+`</div><div class="shape-note">${rows.filter(r=>r.gap!==null&&r.gap>0).length?'Focus on the highest gap shapes first for capacity planning.':'No shape capacity gap detected from current data.'}</div>`;
    }
  }

  // ── WORKER SKILL CAPACITY SECTION ────────────────────────────────────────
  // Runs only when S.skill is loaded — dynamically reacts to any new upload
  const skillSec=document.getElementById('skill-section');
  if(S.skill && S.skill.length>0 && skillSec){
    skillSec.style.display='block';

    // Helper: get field value using fuzzy key match
    const gSkill=(row,names)=>firstSkillVal(row,names);
    const nSkill=(row,names)=>numVal(gSkill(row,names));

    // Separate Production vs Supportive workers
    const prodWorkers=S.skill.filter(r=>{
      const at=String(gSkill(r,['Action_Type','ActionType','action_type','Action Type'])||'').toLowerCase();
      return at.includes('production');
    });
    const suppWorkers=S.skill.filter(r=>{
      const at=String(gSkill(r,['Action_Type','ActionType','action_type','Action Type'])||'').toLowerCase();
      return at.includes('supportive')||at.includes('support');
    });

    // Update section meta
    const smeta=document.getElementById('skill-meta');
    if(smeta)smeta.textContent=prodWorkers.length+' Production workers · '+suppWorkers.length+' Supportive workers · Last updated when file uploaded';

    // ── A: DEPT CAPACITY GAUGES ──────────────────────────────────────────
    // For each production dept: sum worker capacity vs current stock
    const PROD_DEPTS=[
      {dept:'Fancy Manual Department', key:'fancy manual'},
      {dept:'Round Galahad',           key:'round galahad'},
      {dept:'Anycut Galahad',          key:'anycut galahad'},
      {dept:'Round Manual',            key:'round manual'},
      {dept:'X-Ray Semi-Polish',       key:'x-ray semi'},
      {dept:'Laser Cutting Department',key:'laser cutting'},
      {dept:'X-Ray Department',        key:'x-ray department'},
    ];

    const gaugeRows=PROD_DEPTS.map(pd=>{
      // Sum production worker capacity for this dept
      const dWorkers=prodWorkers.filter(r=>{
        const d=String(gSkill(r,['Department','department'])||'').toLowerCase();
        return d.includes(pd.key.toLowerCase())||fuzzy(d,pd.dept);
      });
      const workerCap=dWorkers.reduce((a,r)=>{
        const c=nSkill(r,['Per_Day_Capacity','PerDayCapacity','per_day_capacity','Per Day Capacity','Per Day\nCapacity','Production Capacity/Day','Capacity','Cap']);
        return a+(isNaN(c)?0:c);
      },0);
      // Current stock in that dept
      const stock=deptCnt[pd.dept]||deptCnt[Object.keys(deptCnt).find(k=>fuzzy(k,pd.dept))||'']||0;
      const backlogDays=workerCap>0?Math.round((stock/workerCap)*10)/10:null;
      const util=workerCap>0?Math.min(Math.round((stock/workerCap)*100),999):null;
      const col=util===null?'#94a3b8':util>=200?'#dc2626':util>=100?'#f59e0b':'#10b981';
      return{dept:pd.dept,workers:dWorkers.length,workerCap:Math.round(workerCap),stock,backlogDays,util,col};
    }).filter(d=>d.stock>0||d.workers>0);

    const maxGauge=Math.max(...gaugeRows.map(d=>Math.max(d.stock,d.workerCap)),1);
    const skillGaugeEl=document.getElementById('skill-gauges');
    if(skillGaugeEl)skillGaugeEl.innerHTML=gaugeRows.map(d=>{
      const sw=Math.min(Math.round((d.stock/maxGauge)*100),100);
      const cw=Math.min(Math.round((d.workerCap/maxGauge)*100),100);
      const shortDept=d.dept.length>24?d.dept.substring(0,22)+'…':d.dept;
      return`<div style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;margin-bottom:2px">
          <span style="font-size:9.5px;font-weight:600;color:#111827">${shortDept}</span>
          <span style="font-size:9.5px;font-weight:700;color:${d.col}">${d.util!==null?d.util+'% load':' —'}</span>
        </div>
        <div style="position:relative;height:16px;background:#f1f5f9;border-radius:3px;overflow:hidden;margin-bottom:2px">
          <div style="position:absolute;left:0;top:0;height:100%;width:${cw}%;background:#c4b5fd;border-radius:3px"></div>
          <div style="position:absolute;left:0;top:0;height:100%;width:${sw}%;background:${d.col};border-radius:3px;opacity:0.85"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:9px;color:#1f2937">
          <span>Stock: <b style="color:${d.col}">${d.stock}</b> | Cap: <b style="color:#7c3aed">${d.workerCap}/day</b> | Workers: ${d.workers}</span>
          <span style="font-weight:700;color:${d.backlogDays&&d.backlogDays>1?'#dc2626':'#16a34a'}">${d.backlogDays!==null?d.backlogDays+'d backlog':'No data'}</span>
        </div>
      </div>`;
    }).join('')||'<div style="font-size:11px;color:#374151">No production dept data</div>';

    // ── B: SHAPE DEMAND vs WORKER CAPACITY ───────────────────────────────
    // For each incoming shape — how many workers can make it vs how many stones coming
    const shapeWorkerMap={};
    prodWorkers.forEach(r=>{
      const shapes=String(gSkill(r,['Shape_Capable','ShapeCapable','shape_capable','Shape Capable (Y=confirmed skill)','Shape'])||'');
      const cap=nSkill(r,['Per_Day_Capacity','PerDayCapacity','per_day_capacity','Per Day Capacity','Per Day\nCapacity','Production Capacity/Day','Capacity','Cap']);
      if(isNaN(cap)||cap<=0)return;
      // Split shape list
      shapes.split(',').map(s=>s.trim().toUpperCase()).filter(Boolean).forEach(sh=>{
        if(sh==='ALL'||sh==='NO SHAPE DATA')return;
        if(!shapeWorkerMap[sh])shapeWorkerMap[sh]={workerCap:0,workerCount:0};
        shapeWorkerMap[sh].workerCap+=cap;
        shapeWorkerMap[sh].workerCount++;
      });
    });

    // Compare with incoming stones per shape from newStones
    const incomingShapes={};
    newStones.forEach(r=>{
      const s=(r.shape||'Unknown').toUpperCase().trim();
      if(!incomingShapes[s])incomingShapes[s]={count:0,value:0};
      incomingShapes[s].count++;
      incomingShapes[s].value+=r.value||0;
    });

    // Build comparison — show top 10 by incoming count
    const shapeDemand=Object.entries(incomingShapes)
      .map(([shape,data])=>{
        const wk=shapeWorkerMap[shape]||shapeWorkerMap[Object.keys(shapeWorkerMap).find(k=>k===shape||k.includes(shape)||shape.includes(k))||'']||null;
        const workerCap=wk?Math.round(wk.workerCap):0;
        const gap=workerCap>0?data.count-workerCap:null;
        const overloaded=gap!==null&&gap>0;
        return{shape,count:data.count,value:data.value,workerCap,gap,overloaded,workers:wk?wk.workerCount:0};
      })
      .sort((a,b)=>b.count-a.count)
      .slice(0,10);

    const maxDem=Math.max(...shapeDemand.map(d=>Math.max(d.count,d.workerCap||0)),1);
    const skillShapeEl=document.getElementById('skill-shapes');
    if(skillShapeEl)skillShapeEl.innerHTML=shapeDemand.map(d=>{
      const iw=Math.max(Math.round((d.count/maxDem)*100),1);
      const cw=d.workerCap>0?Math.max(Math.round((d.workerCap/maxDem)*100),1):0;
      const col=d.overloaded?'#ef4444':d.workerCap===0?'#94a3b8':'#10b981';
      const status=d.overloaded?'🔴 Overloaded':d.workerCap===0?'⚪ No data':'✅ OK';
      return`<div style="margin-bottom:7px">
        <div style="display:flex;justify-content:space-between;margin-bottom:2px">
          <span style="font-size:9.5px;font-weight:600;color:#111827">${d.shape}</span>
          <span style="font-size:9px;font-weight:700;color:${col}">${status}</span>
        </div>
        <div style="position:relative;height:14px;background:#f1f5f9;border-radius:3px;overflow:hidden">
          ${cw>0?`<div style="position:absolute;left:0;top:0;height:100%;width:${cw}%;background:#c4b5fd;border-radius:3px"></div>`:''}
          <div style="position:absolute;left:0;top:0;height:100%;width:${iw}%;background:${col};border-radius:3px;opacity:0.85"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:9px;color:#1f2937;margin-top:1px">
          <span>Incoming: <b style="color:${col}">${d.count}</b> | Workers cap: <b style="color:#7c3aed">${d.workerCap||'—'}/day</b></span>
          <span style="color:${d.value>0?'#d97706':'#374151'};font-weight:600">${d.value>0?fmtDollar(d.value):''}</span>
        </div>
      </div>`;
    }).join('')||'<div style="font-size:11px;color:#374151">No incoming stones data</div>';

    // ── C: GRADE ALERT ────────────────────────────────────────────────────
    // Stones with value > grade limit being processed by lower-grade workers
    const gradeAlerts=[];
    const GRADE_LIMITS={'a':999999999,'b':5000,'c':3000,'d':2000};
    const anycut_workers=S.skill.filter(r=>{
      const dept=String(gSkill(r,['Department','department'])||'').toLowerCase();
      return dept.includes('anycut');
    });
    // Check each stone in current stock for grade mismatch
    const polishDeptStones=csE.filter(r=>
      fuzzy(r.dept||'','Anycut Galahad')||fuzzy(r.dept||'','Fancy Manual')
    );
    let gradeCount=0;
    polishDeptStones.forEach(stone=>{
      if(!stone.value||stone.value<=0)return;
      anycut_workers.forEach(w=>{
        const desig=String(gSkill(w,['Designation','designation'])||'').toLowerCase();
        const grade=desig.includes('grade a')?'a':desig.includes('grade b')?'b':desig.includes('grade c')?'c':desig.includes('grade d')?'d':null;
        if(!grade)return;
        const limit=GRADE_LIMITS[grade];
        if(stone.value>limit)gradeCount++;
      });
    });
    // Simpler: count high-value stones in polishing depts
    const highVal=polishDeptStones.filter(r=>r.value>5000);
    const vHighVal=polishDeptStones.filter(r=>r.value>3000&&r.value<=5000);
    let gradeHTML='';
    if(highVal.length>0||vHighVal.length>0){
      gradeHTML=`<div style="background:#fef9c3;border:1px solid #fde68a;border-radius:7px;padding:9px 12px;display:flex;align-items:flex-start;gap:10px">
        <span style="font-size:18px;flex-shrink:0">⚠️</span>
        <div>
          <div style="font-size:11px;font-weight:700;color:#92400e;margin-bottom:3px">Grade Allocation Alert</div>
          <div style="font-size:10px;color:#78350f;line-height:1.6">
            ${highVal.length>0?`<b>${highVal.length} stones</b> with value > $5,000 in polishing depts — require <b>Grade A workers only</b> (All value). Grade B/C/D workers handle max $5,000/$3,000/$2,000.<br>`:''}
            ${vHighVal.length>0?`<b>${vHighVal.length} stones</b> with value $3,000–$5,000 — require <b>Grade A or B workers</b>.<br>`:''}
            Check assignment before processing high-value stones.
          </div>
        </div>
      </div>`;
    }else{
      gradeHTML=`<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:7px;padding:9px 12px;font-size:10px;color:#15803d;font-weight:600">
        ✅ No grade mismatch alerts — stone values appear within worker grade limits.
      </div>`;
    }
    const skillGradeEl=document.getElementById('skill-grade');
    if(skillGradeEl)skillGradeEl.innerHTML=gradeHTML;

  } else if(skillSec){
    skillSec.style.display='none';
  }

  // ── SIZE WISE 4 FIXED ROWS ─────────────────────────────────────────────────
  function normMfgShape(shape){
    const s=String(shape||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
    if(!s)return 'FANCY';
    if(s==='ROUND'||s.startsWith('R'))return 'ROUND';
    if(s.includes('OLDMINE'))return 'OLDMINE';
    return 'FANCY';
  }
  function clarityRank(c){
    const s=String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
    const map={IF:1,VVS1:2,VVS2:3,VS1:4,VS2:5,SI1:6,SI2:7,SI3:8,I1:9,I2:10,I3:11};
    return map[s]||999;
  }
  function colorRank(c){
    const s=String(c||'').toUpperCase().replace(/[^A-Z]/g,'');
    const map={D:1,E:2,F:3,G:4,H:5,I:6,J:7};
    return map[s]||999;
  }
  function clarityBetween(c,from,to){
    const r=clarityRank(c);
    return r>=clarityRank(from)&&r<=clarityRank(to);
  }
  function colorDtoJ(c){
    const r=colorRank(c);
    return r>=1&&r<=7;
  }
  function assignMfgDept(r){
    const shape=normMfgShape(r.shape);
    const ct=Number(r.exppol)||0;
    const cl=r.clarity;
    const co=r.color;

    // X-Ray channel first
    if(shape==='ROUND'&&ct>=0.30&&ct<=0.499&&clarityBetween(cl,'IF','SI2')&&colorDtoJ(co))return 'Round Galahad';
    if(shape==='ROUND'&&ct>=0.50&&ct<=0.999&&clarityBetween(cl,'IF','SI3')&&colorDtoJ(co))return 'Round Galahad';
    if(shape==='ROUND'&&ct>=1.00&&colorDtoJ(co))return 'Round Galahad';
    if(shape==='FANCY'&&ct>=0.70&&colorDtoJ(co))return 'Anycut Galahad';
    if(shape==='OLDMINE'&&ct>=0.50&&colorDtoJ(co))return 'Anycut Galahad';

    // Galaxy channel second
    if(shape==='ROUND'&&ct>=0.01&&ct<=0.299)return 'Round Manual';
    if(shape==='ROUND'&&ct>=0.30&&ct<=0.499&&clarityRank(cl)>=clarityRank('SI3'))return 'Round Manual';
    if(shape==='ROUND'&&ct>=0.50&&ct<=0.999&&clarityRank(cl)>=clarityRank('I1'))return 'Round Manual';
    if(shape==='FANCY'&&ct>=0.01&&ct<=0.699)return 'Fancy Manual Department';
    if(shape==='OLDMINE'&&ct>=0.01&&ct<=0.499)return 'Fancy Manual Department';
    return null;
  }
  const FIXED=[
    {dept:'Round Manual',sg:'Round'},
    {dept:'Round Galahad',sg:'Round'},
    {dept:'Fancy Manual Department',sg:'Fancy'},
    {dept:'Anycut Galahad',sg:'Fancy'},
  ];
  function section6LogicRows(dept){
    const rows={
      'Round Galahad':{
        channel:'X-Ray Channel',priority:'Checked first',shape:'ROUND',
        criteria:[
          ['0.30 – 0.499','IF – SI2','D – J'],
          ['0.50 – 0.999','IF – SI3','D – J'],
          ['1.00 and above','ALL','D – J']
        ],
        logic:['Check X-Ray Channel rules first.','If matched, assign to Round Galahad.','Galaxy Channel is checked only when there is no X-Ray match.']
      },
      'Anycut Galahad':{
        channel:'X-Ray Channel',priority:'Checked first',shape:'FANCY / OLDMINE',
        criteria:[
          ['FANCY: 0.70 and above','ALL','D – J'],
          ['OLDMINE: 0.50 and above','ALL','D – J']
        ],
        logic:['Check X-Ray Channel rules first.','If matched, assign to Anycut Galahad.','Galaxy Channel is checked only when there is no X-Ray match.']
      },
      'Round Manual':{
        channel:'Galaxy Channel',priority:'Checked after X-Ray',shape:'ROUND',
        criteria:[
          ['0.01 – 0.299','ALL','ALL'],
          ['0.30 – 0.499','SI3 DOWN','ALL'],
          ['0.50 – 0.999','I1 DOWN','ALL']
        ],
        logic:['Check X-Ray Channel rules first.','If no X-Ray match, check Galaxy Channel rules.','If matched, assign to Round Manual.']
      },
      'Fancy Manual Department':{
        channel:'Galaxy Channel',priority:'Checked after X-Ray',shape:'FANCY / OLD MINE',
        criteria:[
          ['FANCY: 0.01 – 0.699','ALL','ALL'],
          ['OLD MINE: 0.01 – 0.499','ALL','ALL']
        ],
        logic:['Check X-Ray Channel rules first.','If no X-Ray match, check Galaxy Channel rules.','If matched, assign to Fancy Manual Department.']
      }
    };
    return rows[dept]||null;
  }
  window.openSection6Logic=function(dept){
    const cfg=section6LogicRows(dept);
    if(!cfg)return;
    const crit=cfg.criteria.map(r=>`<tr><td style="padding:8px 10px;border:1px solid #e5e7eb;font-weight:700">${r[0]}</td><td style="padding:8px 10px;border:1px solid #e5e7eb">${r[1]}</td><td style="padding:8px 10px;border:1px solid #e5e7eb">${r[2]}</td></tr>`).join('');
    document.getElementById('pop-title').textContent='Assignment Logic — '+dept;
    document.getElementById('pop-body').innerHTML=`
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px 14px;margin-bottom:14px;color:#0f172a;font-size:12px;font-weight:700;line-height:1.45">
        These are the parameters used to assign expected incoming stones to <b>${dept}</b>. Data source is Final Planning only where Status = Active, Isfinal = final, and parent packet exists in Current Stock.
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px">
        <tr><td style="padding:9px 10px;border:1px solid #e5e7eb;font-weight:800;background:#f9fafb;width:38%">Channel</td><td style="padding:9px 10px;border:1px solid #e5e7eb">${cfg.channel}</td></tr>
        <tr><td style="padding:9px 10px;border:1px solid #e5e7eb;font-weight:800;background:#f9fafb">Priority</td><td style="padding:9px 10px;border:1px solid #e5e7eb">${cfg.priority}</td></tr>
        <tr><td style="padding:9px 10px;border:1px solid #e5e7eb;font-weight:800;background:#f9fafb">Applies to shape</td><td style="padding:9px 10px;border:1px solid #e5e7eb">${cfg.shape}</td></tr>
      </table>
      <div style="font-size:13px;font-weight:900;color:#111827;margin:0 0 8px">Criteria used</div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px">
        <thead><tr style="background:#f1f5f9"><th style="padding:8px 10px;border:1px solid #e5e7eb;text-align:left">Size / shape rule</th><th style="padding:8px 10px;border:1px solid #e5e7eb;text-align:left">Clarity</th><th style="padding:8px 10px;border:1px solid #e5e7eb;text-align:left">Colour</th></tr></thead>
        <tbody>${crit}</tbody>
      </table>
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 14px;color:#111827;font-size:12px;line-height:1.55">
        <div style="font-weight:900;margin-bottom:6px">Logic</div>
        <ol style="margin:0;padding-left:18px">${cfg.logic.map(x=>`<li style="margin:4px 0">${x}</li>`).join('')}</ol>
      </div>`;
    document.getElementById('pop-overlay').classList.add('show');
  };
  const szRes=FIXED.map(row=>({...row,matched:matchDept(row.dept),count:0,exppol:0}));
  newStones.forEach(r=>{
    const dept=assignMfgDept(r);
    const m=szRes.find(row=>row.dept===dept);
    if(m){m.count++;m.exppol+=Number(r.exppol)||0;}
  });
  const sizeTiles=szRes.map((r,i)=>{
    const cls=r.sg==='Fancy'?'fancy':'';
    const icon=r.sg==='Fancy'?'💠':'💎';
    return `<div class="size-tile ${cls}" onclick="openSection6Logic('${r.dept.replace(/'/g,"\\'")}')" style="cursor:pointer">
      <div class="title"><span class="badge">${icon}</span><span>${r.matched}</span></div>
      <div class="size-line"><span class="k">Shape Group</span><span class="v">${r.sg}</span></div>
      <div class="size-line"><span class="k">Count</span><span class="v size-ct">${r.count.toLocaleString()}</span></div>
      <div class="size-line"><span class="k">Total Exp Polish</span><span class="v size-ct">${r.exppol.toFixed(2)} ct</span></div>
    </div>`;
  }).join('');
  document.getElementById('sz-tbl-wrap').innerHTML='<div class="size-card-grid">'+sizeTiles+'</div><div class="size-note">Incoming size mix includes Round and Fancy groups. Based on Final Planning data.</div>';

  const page4Exec=document.getElementById('page4-exec-strip');
  if(page4Exec){
    const ag=window._deptAgArr||[];
    const highestAg=ag[0]?ag[0].avg:0;
    const highestDept=ag[0]?ag[0].dept:'—';
    const over3=ag.filter(d=>d.avg>3).length;
    const avgAg=ag.length?(ag.reduce((a,d)=>a+d.avg,0)/ag.length).toFixed(1):'0.0';
    const shapeRows=(window._shapeRiskRows||rows||[]);
    const overShapes=shapeRows.filter(r=>r.gap!==null&&r.gap>0).length;
    const largestGapRow=shapeRows.filter(r=>r.gap!==null).sort((a,b)=>(b.gap||0)-(a.gap||0))[0];
    const biggestSize=szRes.slice().sort((a,b)=>b.count-a.count)[0];
    page4Exec.innerHTML=`
      <div class="page4-exec-chip orange"><div class="x-ico">⏱</div><div><div class="x-lbl">Highest Aging</div><div class="x-val">${highestAg}d</div><div class="x-sub">${highestDept}</div></div></div>
      <div class="page4-exec-chip orange"><div class="x-ico">👥</div><div><div class="x-lbl">Departments &gt; 3d</div><div class="x-val">${over3}</div><div class="x-sub">Out of ${ag.length} departments</div></div></div>
      <div class="page4-exec-chip green"><div class="x-ico">↗</div><div><div class="x-lbl">Average Aging</div><div class="x-val">${avgAg}d</div><div class="x-sub">Overall average</div></div></div>
      <div class="page4-exec-chip red"><div class="x-ico">◇</div><div><div class="x-lbl">Shapes Over Capacity</div><div class="x-val">${overShapes}</div><div class="x-sub">Out of ${shapeRows.length} shapes</div></div></div>
      <div class="page4-exec-chip red"><div class="x-ico">↗</div><div><div class="x-lbl">Largest Shape Gap</div><div class="x-val">${largestGapRow&&largestGapRow.gap?largestGapRow.gap.toLocaleString():'0'}</div><div class="x-sub">${largestGapRow?largestGapRow.shape:'—'}</div></div></div>
      <div class="page4-exec-chip purple"><div class="x-ico">◆</div><div><div class="x-lbl">Largest Incoming Count</div><div class="x-val">${biggestSize?biggestSize.count.toLocaleString():'0'}</div><div class="x-sub">${biggestSize?biggestSize.matched:'—'}</div></div></div>`;
  }



  // ── INSIGHTS & RECOMMENDATIONS ────────────────────────────────────────
  {
    const insEl=document.getElementById('insights-wrap');
    if(insEl){
      const ovD=deptUtil.filter(d=>d.count>d.threshold);
      const abD=deptUtil.filter(d=>d.count>d.cap&&d.count<=d.threshold);
      const topC=deptUtil.slice().sort((a,b)=>b.util-a.util)[0]||{dept:'None',util:0,count:0,threshold:0};
      const avgW=csForAvg.length?Math.round(csForAvg.reduce((a,r)=>a+r.days,0)/csForAvg.length):0;
      const highW=csE.filter(r=>r.days>=7).length;
      const top1=csE.filter(r=>r.value>0).sort((a,b)=>b.value-a.value)[0];
      const rel=ovD.length>0?'HOLD':abD.length>0?'CAUTION':'RELEASE';
      const relBg=ovD.length>0?'#fef2f2':abD.length>0?'#fffbf5':'#f0fdf4';
      insEl.innerHTML=[
        {icon:'⚠️',bg:'#fef2f2',title:'Biggest Bottleneck',
         body:topC.dept+' — '+topC.util+'% utilization · '+topC.count.toLocaleString()+' stones waiting',
         recs:topC.count>(topC.threshold||0)?['Do not release more rough here','Clear high-value stones first']:['Monitor closely','Prepare downstream capacity']},
        {icon:'⏳',bg:'#fffbf5',title:'Waiting Time Alert',
         body:'Avg '+avgW+'d waiting · '+highW.toLocaleString()+' stones waiting 7+ days',
         recs:highW>50?['Prioritise stones >7 days immediately','Review pre-process stage bottlenecks']:['Waiting time within range']},
        {icon:rel==='HOLD'?'🛑':rel==='CAUTION'?'⚠️':'✅',bg:relBg,title:'Rough Release: '+rel,
         body:ovD.length>0?'Overstock: '+ovD.map(d=>d.dept).join(', '):abD.length>0?'Above cap: '+abD.map(d=>d.dept).join(', '):'All depts within normal range',
         recs:rel==='HOLD'?['Stop all rough release today','Clear existing WIP first']:rel==='CAUTION'?['Release small quantities only','Focus on shapes with capacity']:['Release per size-wise table','Prioritise high-value stones']},
        {icon:'💎',bg:'#f0fdf4',title:'Top Priority Stone',
         body:top1?top1.id+' · '+fmtDollar(top1.value)+' · '+top1.dept+' · '+top1.days+'d waiting':'No value data available',
         recs:top1&&top1.days>3?['Move immediately — high value + high wait','Assign to Grade A worker']:['Top stone on track']},
        {icon:'🔮',bg:'#eff6ff',title:'Expected Incoming',
         body:newStones.length.toLocaleString()+' new stones · $'+(predVal/10000000).toFixed(2)+' Cr expected value',
         recs:newStones.length>500?['Large batch incoming — prepare polishing depts','Check worker availability by shape']:['Normal incoming volume']},
      ].map(i=>'<div class="ins-item"><div class="ins-icon" style="background:'+i.bg+'">'+i.icon+'</div><div class="ins-body"><h4>'+i.title+'</h4><p>'+i.body+'</p><ul class="rec">'+i.recs.map(r=>'<li>'+r+'</li>').join('')+'</ul></div></div>').join('');
    }
  }

  // ── TOP PRIORITY STONES ────────────────────────────────────────────────────
  _topRows=csE.filter(r=>r.value>0).sort((a,b)=>b.value-a.value).slice(0,20);
  _topSort='value';
  _topDir=-1;
  renderTopPriority();

  // ── INSIGHTS PANEL (guarded)
  {
    const insEl=document.getElementById('insights-panel');
    if(insEl){
      const overD=deptUtil.filter(d=>d.count>d.threshold);
      const aboveD=deptUtil.filter(d=>d.count>d.cap&&d.count<=d.threshold);
      const top1=csE.filter(r=>r.value>0).sort((a,b)=>b.value-a.value)[0];
      const longW=csE.filter(r=>r.days>=7);
      const avgD2=csE.length?Math.round(csE.reduce((a,r)=>a+r.days,0)/csE.length):0;
      const relDec=overD.length>0?'HOLD — Constraint overloaded':aboveD.length>0?'CAUTION — Above capacity':'RELEASE — Pipeline clear';
      const relC=overD.length>0?'#dc2626':aboveD.length>0?'#d97706':'#16a34a';
      const relBg=overD.length>0?'#fff5f5':aboveD.length>0?'#fffbf5':'#f0fdf4';
      const cards=[
        {icon:'⚠️',bg:'#fef2f2',tc:'#dc2626',title:'Biggest Bottleneck',lines:[topC.dept+' — primary constraint today.',topC.count.toLocaleString()+' stones · '+topC.util+'% utilization.',topC.util>200?'Critical — immediate action required.':topC.util>100?'Above capacity — monitor closely.':'Within manageable range.']},
        {icon:'📦',bg:relBg,tc:relC,title:'Rough Release Decision',lines:[relDec+'.',overD.length>0?overD.map(d=>d.dept).join(', ')+' is overloaded.':aboveD.length>0?aboveD.map(d=>d.dept).join(', ')+' above cap.':'All depts normal.',newStones.length.toLocaleString()+' expected split pieces waiting.','$'+(predVal/1000000).toFixed(2)+' M planned value incoming.']},
        {icon:'⏳',bg:'#fffbf5',tc:'#d97706',title:'Waiting Time Alert',lines:['Avg wait: '+avgD2+' days across all active stones.',longW.length+' stones waiting 7+ days — priority action.',longW.length>0?'Longest: '+longW[0].id+' ('+longW[0].days+'d) in '+longW[0].dept:'No critical wait time issues today.','Days ≥ 3 flagged red in all tables.']},
        {icon:'💎',bg:'#f5f3ff',tc:'#7c3aed',title:'Top Priority Stone',lines:[top1?'Stone: '+top1.id+' — '+fmtDollar(top1.value):'No data.',top1?'Location: '+top1.dept:'—',top1?'Shape: '+(top1.shape||'—')+' · Exp Polish: '+top1.exppol.toFixed(3)+'ct':'—',top1&&top1.days>3?'⚠️ Waiting '+top1.days+' days — process immediately!':'Processing on schedule.']},
        {icon:'🎯',bg:'#f0fdf4',tc:'#16a34a',title:'Recommended Actions',lines:[overD.length>0?'1. HOLD rough release — '+overD[0].dept+' full.':aboveD.length>0?'1. Release with caution — '+aboveD[0].dept+'.':'1. Normal release — pipeline clear.',longW.length>0?'2. Prioritise '+longW.length+' stones (7+ days waiting).':'2. Waiting times acceptable.',top1&&top1.days>3?'3. Expedite stone '+top1.id+' immediately.':'3. High-value stones on schedule.',newStones.length>100?'4. Review '+newStones.length+' planned stones before release.':'4. Incoming volume manageable.']},
        {icon:'📊',bg:'#eff6ff',tc:'#2563eb',title:'Pipeline Summary',lines:['Total: '+csAll.length.toLocaleString()+' stones in system.','WIP value: $'+(wipVal/1000000).toFixed(2)+' M in active pipeline.','MFG active: '+mfg.length.toLocaleString()+' production stones.',overD.length+' overstock · '+aboveD.length+' above cap · '+(deptUtil.length-overD.length-aboveD.length)+' normal.']},
      ];
      insEl.innerHTML=cards.map(c=>`<div style="background:${c.bg};border-radius:8px;padding:10px 12px;border-left:3px solid ${c.tc}"><div style="display:flex;align-items:center;gap:7px;margin-bottom:7px"><span style="font-size:18px">${c.icon}</span><span style="font-size:11px;font-weight:700;color:${c.tc}">${c.title}</span></div>${c.lines.map(l=>`<div style="font-size:10px;color:#374151;margin-bottom:3px;line-height:1.5">• ${l}</div>`).join('')}</div>`).join('');
    }
  }

  window._csE=csE;
}


function jsQ(x){return String(x||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\r?\n/g,' ');}
function shortDeptLabel(dept){
  const m={
    'surat Lot Creation':'surat Lot\nCreation','Digital Imaging':'Digital\nImaging','Galaxy Scanning':'Galaxy\nScanning','Facet DNA Stock Control':'Facet DNA\nStock Ctrl','QC':'QC','Facet Planning Stock Control':'Facet Planning\nStock Ctrl','Checker':'Checker','Laser Cutting Department':'Laser Cutting\nDept.','X-Ray Department':'X-Ray\nDepartment','X-Ray Semi-Polish':'X-Ray\nSemi-Polish','Round Galahad':'Round\nGalahad','Anycut Galahad':'Anycut\nGalahad','Round Manual':'Round\nManual','Fancy Manual Department':'Fancy Manual\nDepartment','Diamond Lab':'Diamond\nLab'
  };
  return (m[dept]||dept||'—').split('\n').map(x=>x.trim()).join('<br>');
}
function stageIconForDept(dept){
  const s=String(dept||'').toLowerCase();
  if(s.includes('lot'))return '▧';
  if(s.includes('digital'))return '▣';
  if(s.includes('galaxy'))return '✣';
  if(s.includes('facet dna'))return '★';
  if(s==='qc')return '✓';
  if(s.includes('planning'))return '▤';
  if(s.includes('checker'))return '⌕';
  if(s.includes('4p'))return '⬡';
  if(s.includes('laser'))return '✂';
  if(s.includes('x-ray'))return '◆';
  if(s.includes('round'))return '○';
  if(s.includes('anycut'))return '△';
  if(s.includes('fancy'))return '★';
  if(s.includes('diamond'))return '◇';
  return '•';
}
function stageFlowLinks(dept){
  const mapped=PIPE_MAP[dept];
  if(mapped)return mapped;
  const idx=FULL_SEQ.findIndex(x=>x.dept===dept);
  return {
    up: idx>0 ? FULL_SEQ[idx-1].dept : '—',
    dn: idx>=0 && idx<FULL_SEQ.length-1 ? FULL_SEQ[idx+1].dept : '—'
  };
}
function flowShortLabel(dept){
  if(!dept || dept==='—')return '—';
  return String(shortDeptLabel(dept)).replace(/<br\s*\/?>(\s*)/gi,' ').replace(/\s+/g,' ').trim();
}
function renderStageFlowCards(pipelineData){
  const wrap=document.getElementById('stage-flow-wrap');
  if(!wrap)return;
  const deptSummaryFor=(dept)=>{
    const ds=window._deptSum||{};
    return ds[dept]||Object.values(ds).find(v=>fuzzy(v.dept,dept))||null;
  };
  const waitingDaysFor=(dept)=>{
    const s=deptSummaryFor(dept);
    if(!s || !s.count)return '0';
    const avg=(s.totalDays||0)/s.count;
    return Number.isFinite(avg) ? (Math.round(avg*10)/10).toString() : '0';
  };
  const cardHtml=(d, clone=false)=>{
    const over=d.threshold&&d.count>d.threshold;
    const above=d.cap&&d.count>d.cap&&!over;
    const key=over?'over':above?'warn':'normal';
    const links=stageFlowLinks(d.dept);
    const upLabel=links.up==='—'?'—':flowShortLabel(links.up);
    const downLabel=links.dn==='—'?'—':flowShortLabel(links.dn);
    const waiting=waitingDaysFor(d.dept);
    return `<div class="stage-v73-card ${key}${clone?' stage-v73-clone':''}" title="${d.dept} | Stock ${d.count.toLocaleString()} | Waiting Days ${waiting} | Upstream ${links.up} | Downstream ${links.dn}">
      <div class="stage-v73-seq">${d.seq}</div>
      <div class="stage-v73-name">${flowShortLabel(d.dept)}</div>
      <div class="stage-v73-body">
        <div class="stage-v73-left">
          <div><span>Stock</span><b>${d.count.toLocaleString()}</b></div>
          <div><span>Waiting Days</span><b>${waiting}</b></div>
        </div>
        <div class="stage-v73-right">
          <div><span class="arrow up">↑</span><b>${upLabel}</b></div>
          <div><span class="arrow down">↓</span><b>${downLabel}</b></div>
        </div>
      </div>
    </div>`;
  };
  const original=pipelineData.map(d=>cardHtml(d,false)).join('');
  const clone=pipelineData.map(d=>cardHtml(d,true)).join('');
  wrap.innerHTML='<div class="stage-v73-track" data-loop="true">'+original+clone+'</div>';
  scheduleStageFlowCarousel();
}

let _stageCarouselTimer=null;
function scheduleStageFlowCarousel(){
  const wrap=document.getElementById('stage-flow-wrap');
  if(!wrap)return;
  if(_stageCarouselTimer){clearInterval(_stageCarouselTimer);_stageCarouselTimer=null;}
  wrap.classList.remove('is-paused');
  wrap.onmouseenter=function(){wrap.classList.add('is-paused');};
  wrap.onmouseleave=function(){wrap.classList.remove('is-paused');};
  setTimeout(function(){
    const track=wrap.querySelector('.stage-v73-track')||wrap.querySelector('.stage-v72-track')||wrap.querySelector('.stage-flow-one-row');
    if(!track || wrap.scrollWidth<=wrap.clientWidth+4)return;
    const half=track.scrollWidth/2;
    if(!half || half<=wrap.clientWidth)return;
    _stageCarouselTimer=setInterval(function(){
      if(!document.body.contains(wrap)){clearInterval(_stageCarouselTimer);_stageCarouselTimer=null;return;}
      if(wrap.classList.contains('is-paused'))return;
      wrap.scrollLeft += 0.85;
      if(wrap.scrollLeft>=half){wrap.scrollLeft -= half;}
    },24);
  },300);
}


function topSort(col){
  if(_topSort===col)_topDir*=-1;
  else{_topSort=col;_topDir=-1;}
  renderTopPriority();
}
function renderTopPriority(){
  const wrap=document.getElementById('top-stones-wrap');
  if(!wrap)return;
  let rows=_topRows.slice();
  rows.sort((a,b)=>{
    let av,bv;
    if(_topSort==='value'){av=a.value||0;bv=b.value||0;}
    else if(_topSort==='exppol'){av=a.exppol||0;bv=b.exppol||0;}
    else if(_topSort==='days'){av=a.days||0;bv=b.days||0;}
    else {av=0;bv=0;}
    return _topDir*(av-bv);
  });
  rows=rows.slice(0,10);
  const maxVal=Math.max(1,...rows.map(r=>r.value||0));
  const arr=(col)=>_topSort===col?(_topDir===-1?'↓':'↑'):'↕';
  let html=`<table class="priority-table-graphic">
    <thead><tr>
      <th style="width:62px">Rank</th>
      <th style="width:130px">Packet ID</th>
      <th>Department</th>
      <th style="width:140px">Shape</th>
      <th class="sortable" style="width:84px;text-align:right" onclick="topSort('exppol')">Size ${arr('exppol')}</th>
      <th class="sortable" style="width:44%" onclick="topSort('value')">Value (USD) ${arr('value')}</th>
      <th class="sortable" style="width:90px;text-align:center" onclick="topSort('days')">Days Aging ${arr('days')}</th>
    </tr></thead><tbody>`;
  rows.forEach((r,i)=>{
    const rankClass=i===0?'top1':i===1?'top2':i===2?'top3':'';
    const daysBad=(r.days||0)>3;
    const pct=Math.max(3,Math.round(((r.value||0)/maxVal)*100));
    const dept=r.dept||'—';
    html+=`<tr class="${daysBad?'high-age':''}">
      <td><span class="rank-badge ${rankClass}">${i+1}</span></td>
      <td style="font-family:monospace;font-weight:900;white-space:nowrap">${r.id||'—'}</td>
      <td><div class="priority-dept"><span class="mini-ico">${stageIconForDept(dept)}</span><span class="txt" title="${dept}">${dept}</span></div></td>
      <td><span class="shape-chip">${r.shape||'—'}</span></td>
      <td style="text-align:right;font-family:monospace;color:#2563eb;font-weight:900">${(r.exppol||0).toFixed(3)}</td>
      <td><div class="value-bar-cell"><div class="value-track"><div class="value-fill" style="width:${pct}%"></div></div><div class="value-text">${fmtDollar(r.value)}</div></div></td>
      <td style="text-align:center"><span class="days-pill ${daysBad?'bad':'ok'}">${r.days||0}d</span></td>
    </tr>`;
  });
  wrap.innerHTML=html+'</tbody></table>';
}





// Global department-head helpers used by the department popup.
// These intentionally duplicate the card-render helpers because the original
// card helpers are scoped inside buildDash(), while openPop()/buildDirectorPanel()
// run in global scope.
function headNameForDept(dept){
  const names={
    'surat Lot Creation':'Ashish Amichandwala','Digital Imaging':'Ashish Amichandwala','Galaxy Scanning':'Nitin Varia','Facet DNA Stock Control':'Jitendra Khunt','Central Stock Control':'Jatin Valani','GLX Scan (SDT)':'SDT','QC':'Nitin Varia','Facet Planning Stock Control':'Viren Gandhi','Checker':'Viren Gandhi','Surat Rough Stone Bank':'Ashish Amichandwala','Laser Cutting Department':'Nimesh Patel','4P Department':'Department Head','X-Ray Department':'Hetal Shah','X-Ray Semi-Polish':'Hetal Shah','Round Galahad':'Jitesh Jain','Fancy Manual Department':'Gordhan Rawal','Round Manual':'Arpit Kalsariya','MFG Services':'Kamlesh Shah','Diamond Lab':'Pankaj Shah','TOPS Management':'Jatin Valani','KGHO Dispatch':'Jayesh Shah','Anycut Galahad':'Jitesh Jain','Facet Dispatch':'Pankaj Shah'
  };
  const k=Object.keys(names).find(x=>x===dept||fuzzy(x,dept));
  return k?names[k]:'Department Head';
}
function fakeHeadSvg(dept){
  if (dept && dept.includes('Laser Cutting')) {
    return `<img src="https://images.unsplash.com/photo-1563821035074-129031d2cb37?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=60" style="width:100%; height:100%; object-fit:cover; border-radius:10px" alt="Department Head" />`;
  }
  const initials=deptInitials(dept);
  const palettes=[['#dbeafe','#1d4ed8','#111827'],['#ccfbf1','#0f766e','#111827'],['#fef3c7','#d97706','#111827'],['#ede9fe','#7c3aed','#111827'],['#fee2e2','#dc2626','#111827']];
  let sum=0; String(dept||'').split('').forEach(ch=>sum+=ch.charCodeAt(0));
  const p=palettes[sum%palettes.length];
  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fake department head photo">
    <defs><linearGradient id="gg${sum}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs>
    <rect width="64" height="64" rx="10" fill="url(#gg${sum})"/>
    <circle cx="32" cy="25" r="11" fill="#f8c9a5"/>
    <path d="M19 25c2-10 8-15 16-13 7 1 11 6 10 14-7-5-15-6-26-1z" fill="#1f2937" opacity=".95"/>
    <path d="M15 58c2-14 10-22 17-22s15 8 17 22" fill="#0f172a" opacity=".88"/>
    <path d="M22 57c1-8 5-13 10-13s9 5 10 13" fill="#ffffff" opacity=".9"/>
    <text x="32" y="61" text-anchor="middle" font-size="9" font-family="Arial" font-weight="800" fill="#ffffff" opacity=".95">${initials}</text>
  </svg>`;
}

// Delegated click handler for Department Wise Summary cards.
// No UI/layout change; it only ensures cards open the existing department popup.
document.addEventListener('click',function(e){
  const card=e.target.closest && e.target.closest('.dept-card');
  if(!card) return;
  const grid=document.getElementById('dept-card-grid');
  if(grid && grid.contains(card)){
    e.preventDefault();
    e.stopPropagation();
    const dept=card.getAttribute('data-dept') || card.getAttribute('data-department') || card.dataset.dept || card.querySelector('.dept-card-name')?.textContent?.trim();
    if(dept && typeof window.openPop==='function') window.openPop(dept);
  }
},true);

// ── DIRECTOR DEPARTMENT ANALYSIS HELPERS ────────────────────────────────
const DEPT_MASTER={
  'surat Lot Creation':{purpose:'Create single packets from bulk lots received from KGHO.',key:'Lot creation, packet creation, barcode creation.'},
  'Digital Imaging':{purpose:'Capture stone-wise video, Yehuda color, manual color, clarity, and fluorescence in ERP.',key:'Rough video, Yehuda color reading, and manual CSFP input.'},
  'Facet DNA Stock Control':{purpose:'Capture the rough diamond signature and recall it to match with the polished diamond for identification and security using DiaDNA technology.',key:'Diamond identification from rough to polish, diamond security.'},
  'Galaxy Scanning':{purpose:'Capture setup file with dopping for the Galaxy machine for inclusion scanning.',key:'Inclusion capture, support planning for polish yield and value addition.'},
  'Central Stock Control':{purpose:'Centralized department for stone transfer and return for outsourcing.',key:'Outsourcing stone movement management.'},
  'GLX Scan (SDT)':{purpose:'Capture inclusions in rough diamonds by Galaxy scan machine.',key:'Inclusion capture.'},
  'QC':{purpose:'Quality check of inclusion capture by Galaxy machine file.',key:'Inclusion quality check.'},
  'Facet Planning Stock Control':{purpose:'Base planning for final prediction support with shape, polish size, cut, and symmetry-wise planning in rough diamonds.',key:'Base planning, value estimation, support for final prediction.'},
  'Checker':{purpose:'Quality check of base planning by checker for value addition and final prediction.',key:'Value addition, final expected polish plan prediction.'},
  'Surat Rough Stone Bank':{purpose:'Hold stones before final prediction based on demand for expected polish goods or order goods.',key:'Hold stones based on demand.'},
  'Laser Cutting Department':{purpose:'Cutting rough stones by marking based on final prediction. Bifurcation map with final prediction. Performs cutting, 4P cutting, and faceting.',key:'Diamond splitting, shape-wise 4P and faceting cutting, mapping with final prediction.'},
  'X-Ray Department':{purpose:'Capture accurate rough model with X-Ray machine, shape-wise mapping in Pacor planning, and prepare stones for semi-polishing.',key:'Accurate rough model, high-accuracy expected polish estimation with parameters.'},
  'X-Ray Semi-Polish':{purpose:'Prepare shape-wise process for all types of stones for final polishing with approx. 85% to 90% yield.',key:'Pre-polishing, 85% to 90% pre-work for polishing.'},
  'Round Galahad':{purpose:'Processes round and fancy-shape stones using Galahad production capability.',key:'Final polishing, pre-polished grading.'},
  'Anycut Galahad':{purpose:'Processes eligible fancy or anycut stones through Galahad capability.',key:'Fancy Galahad capacity, size routing, output stability.'},
  'Fancy Manual Department':{purpose:'Performs skilled manual faceting on 0.50 down expected fancy-shape stones.',key:'Archive expected polish asking, fancy-shape final polishing, pre-polished grading.'},
  'Round Manual':{purpose:'Performs skilled manual faceting on 0.30 down and weaker-grade expected round-shape stones.',key:'Archive expected polish asking, round-shape final polishing, pre-polished grading.'},
  'MFG Services':{purpose:'Centralized department for movement for outsourcing.',key:'Polish outsourcing stone movement management.'},
  'Diamond Lab':{purpose:'Final laboratory and quality handling before dispatch or next control stage.',key:'Final verification, lab throughput, and parameter check.'},
  'TOPS Management':{purpose:'Handles small-size stones which are not polished and then dispatched.',key:'Handle all small-size stones and dispatch.'},
  'KGHO Dispatch':{purpose:'All stones are dispatched here, rough and polish.',key:'Final handover and flow completion visibility.'},
  'Facet Dispatch':{purpose:'All polished stones arrive here after processing is complete, where they are stored accordingly and dispatched as per requirements.',key:'Storage and dispatch of finished polished stones.'}
};
function deptInfoFor(dept){
  const k=Object.keys(DEPT_MASTER).find(x=>x===dept||fuzzy(x,dept));
  return DEPT_MASTER[k]||{purpose:'Handles assigned production activity in the manufacturing pipeline.',key:'Daily throughput, WIP aging, quality and priority control.'};
}
function deptInitials(dept){return String(dept||'D').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'DH';}
function skillVal(row,names){
  const norm=s=>String(s||'').toLowerCase().replace(/[_\s\n\r\/()]+/g,'');
  for(const n of names){const k=Object.keys(row||{}).find(k=>norm(k)===norm(n)||norm(k).includes(norm(n))||norm(n).includes(norm(k)));if(k!==undefined)return row[k];}
  return '';
}
function skillSummaryForDept(dept,stockCount){
  const rows=S.skill||[];
  if(!rows.length)return {workers:'—',prod:'—',cap:0,coverage:'—',status:'No Skill Data',statusClass:'no'};

  const dRows=rows.filter(r=>fuzzy(String(skillVal(r,['Department','Dept'])||''),dept));
  const availableRows=dRows.filter(r=>skillRowIsPresent(r));
  const prodRows=availableRows.filter(r=>String(skillVal(r,['Action Type','Action_Type','ActionType'])||'').toLowerCase().includes('production'));

  // Capacity must come only from present production-action workers, never from absent/supportive/non-production rows.
  const cap=prodRows.reduce((a,r)=>a+(parseFloat(skillVal(r,[
    'Per Day Capacity','Per_Day_Capacity','PerDayCapacity','Production Capacity/Day','Capacity/Day'
  ])||0)||0),0);

  let coverage='—', status='No Capacity', statusClass='no';
  if(cap>0){
    const cov=(stockCount||0)/cap;
    coverage=(Math.round(cov*10)/10).toFixed(1)+' day';
    if(cov<=1){status='OK';statusClass='ok';}
    else if(cov<=2){status='Tight';statusClass='warn';}
    else{status='Short';statusClass='over';}
  }
  return {workers:availableRows.length,prod:prodRows.length,cap:Math.round(cap),coverage,status,statusClass};
}
function buildDirectorPanel(dept,stones,totalVal,totalDays,avgD){
  const cfg=(S.cap||DEFAULT_CAP).find(c=>c.dept===dept||fuzzy(c.dept,dept));
  const cap=cfg?cfg.cap:0, threshold=cfg?cfg.cap+cfg.extra:0, util=cap?Math.round((stones.length/cap)*100):0;
  const over=cfg&&stones.length>threshold, monitor=cfg&&stones.length>cap&&!over;
  const status=over?'yes':monitor?'monitor':'no';
  const statusText=over?'Bottleneck':monitor?'Monitor':'Normal';
  const pm=PIPE_MAP[dept]||{up:'—',dn:'—'};
  const info=deptInfoFor(dept), sk=skillSummaryForDept(dept,stones.length);
  const highVal=stones.filter(r=>(r.value||0)>10000).length;
  const aging=stones.filter(r=>(r.days||0)>3).length;
  const action=over?['Stop additional release from upstream until backlog reduces.','Prioritize high-value and aging (>3 days) stones.','Review worker allocation and shift skilled capacity if possible.','Monitor output vs capacity every 4 hours.']:monitor?['Avoid extra release unless priority is approved.','Watch stock movement and clear high-value stones first.','Prepare support if utilization continues rising.']:['Continue normal flow.','Maintain priority discipline for high-value stones.','Watch stones aging more than 3 days.'];
  return `<div class="exec-panel">
    <div class="exec-card"><h4>Department Head</h4><div class="exec-head"><div class="dept-fake-photo" style="width:92px;height:92px;flex-basis:92px;border-radius:10px">${fakeHeadSvg(dept).replaceAll("46","92")}</div><div><div class="exec-name">${headNameForDept(dept)}</div><div class="exec-role">Head — ${dept}</div></div></div></div>
    <div class="exec-card"><h4>About ${dept}</h4><div class="exec-purpose">${info.purpose}</div><div class="exec-purpose" style="margin-top:8px"><b>Key responsibility:</b> ${info.key}</div></div>
    <div class="exec-card"><h4>Department Status</h4><div class="exec-status-badge ${status}">${statusText}</div><div class="exec-small"><b>Reason:</b> ${over?'Stock is above capacity plus buffer. Backlog risk is active.':monitor?'Stock is above daily capacity but still inside buffer. Watch closely.':'Stock is within planned capacity range.'}</div><div class="exec-small" style="margin-top:10px"><b>Director focus:</b> ${over?'Protect downstream output and clear value-at-risk.':monitor?'Prevent this department from becoming tomorrow’s bottleneck.':'Maintain normal throughput and aging control.'}</div></div>
  </div>
  <div class="exec-metrics">
    <div class="exec-metric"><div class="v" style="color:#2563eb">${stones.length.toLocaleString()}</div><div class="l">Current Stock</div></div>
    <div class="exec-metric"><div class="v" style="color:#059669">${cap?cap.toLocaleString():'—'}</div><div class="l">Capacity / Day</div></div>
    <div class="exec-metric"><div class="v" style="color:${util>100?'#dc2626':'#059669'}">${cap?util+'%':'—'}</div><div class="l">Utilization</div></div>
    <div class="exec-metric"><div class="v" style="color:${avgD>3?'#dc2626':'#059669'}">${avgD}d</div><div class="l">Avg Days Waiting</div></div>
    <div class="exec-metric"><div class="v" style="color:#d97706">${fmtDollar(totalVal)}</div><div class="l">Total Value</div></div>
  </div>
  <div class="exec-grid">
    <div class="exec-card"><h4>Impact Analysis</h4><div class="exec-impact-title impact-up">Upstream Impact</div><div class="exec-small">${over?pm.up+' is feeding stones into this department.':'No major upstream constraint today.'}</div><hr style="border:0;border-top:1px solid #e5e7eb;margin:9px 0"><div class="exec-impact-title impact-down">Downstream Impact</div><div class="exec-small">${over?'Delayed output can impact '+pm.dn+'.':'Downstream flow is not materially blocked.'}</div><hr style="border:0;border-top:1px solid #e5e7eb;margin:9px 0"><div class="exec-impact-title impact-biz">Business Impact</div><div class="exec-small">${aging?aging+' stones are waiting more than 3 days. ':'No critical aging concentration. '}Value-at-risk: ${fmtDollar(totalVal)}.</div></div>
    <div class="exec-card"><h4>Recommended Actions</h4><ul class="exec-list">${action.map(a=>'<li>'+a+'</li>').join('')}</ul>${over?'<div class="exec-note">Top priority: clear aging and high-value stones first.</div>':''}</div>
    <div class="exec-card"><h4>Skill & Capacity Summary</h4><table class="skill-mini-table"><tr><td>Available Workers</td><td>${sk.workers}</td></tr><tr><td>Production Workers</td><td>${sk.prod}</td></tr><tr><td>Worker Capacity / Day</td><td>${sk.cap?sk.cap.toLocaleString():'—'}</td></tr><tr><td>Coverage Days</td><td>${sk.coverage}</td></tr></table><div class="exec-small" style="margin-top:7px;color:#374151">Available workers are calculated from Worker Attendance when uploaded; otherwise based on Skill Matrix.</div></div>
  </div>`;
}

// ── POPUP ─────────────────────────────────────────────────────────────────
let _pStones=[],_pSort='value',_pDir=-1,_pDept='',_pPage=1,_pLimit=15;
function openPop(dept){
  _pDept=dept||'';
  const d=window._deptSum&&(window._deptSum[dept]||Object.values(window._deptSum).find(v=>fuzzy(v.dept,dept)));
  // If dept not in cap list, try from csE
  let stones=d?d.stones:(window._csE||[]).filter(r=>r.dept===dept||fuzzy(r.dept,dept));
  if(!stones.length){
    _pStones=[];
    _pSort='value';_pDir=-1;
    document.getElementById('pop-title').textContent=dept+' — Analysis';
    const directorPanel=buildDirectorPanel(dept,[],0,0,0);
    document.getElementById('pop-body').innerHTML=
      `${directorPanel}<div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:16px;font-size:13px;font-weight:800;color:#374151">No stones currently in this department.</div>`;
    document.getElementById('pop-overlay').classList.add('show');
    return;
  }
  _pStones=stones.slice().sort((a,b)=>b.value-a.value);
  _pSort='value';_pDir=-1;_pPage=1;

  const totalVal=stones.reduce((a,r)=>a+r.value,0);
  const totalDays=stones.reduce((a,r)=>a+r.days,0);
  const avgD=stones.length?Math.round(totalDays/stones.length):0;

  const shapes=['All',...new Set(_pStones.map(r=>r.shape||'—'))].sort();
  const ptypes=['All',...new Set(_pStones.map(r=>r.ptype||'—'))].sort();
  document.getElementById('pop-title').textContent=dept+' — Analysis';
  const directorPanel=buildDirectorPanel(dept,stones,totalVal,totalDays,avgD);
  document.getElementById('pop-body').innerHTML=
    `${directorPanel}
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
      <label style="font-size:11px;color:#1f2937;font-weight:700">Shape:</label>
      <select id="pop-sf" onchange="_pPage=1;renderPop()" style="font-size:11px;padding:4px 8px;border:1px solid #e5e7eb;border-radius:6px;color:#111827;font-family:inherit">
        ${shapes.map(s=>`<option${s==='All'?' selected':''}>${s}</option>`).join('')}
      </select>
      <label style="font-size:11px;color:#1f2937;font-weight:700;margin-left:8px">Packet Type:</label>
      <select id="pop-pf" onchange="_pPage=1;renderPop()" style="font-size:11px;padding:4px 8px;border:1px solid #e5e7eb;border-radius:6px;color:#111827;font-family:inherit">
        ${ptypes.map(s=>`<option${s==='All'?' selected':''}>${s}</option>`).join('')}
      </select>
      <button class="pop-export-btn" onclick="exportPopExcel()" title="Export current filtered department stones to Excel">⬇ Export Excel</button>
      <span id="pop-cnt" style="font-size:11px;color:#1f2937;font-weight:700;margin-left:auto"></span>
    </div>
    <div id="pop-tbl"></div>`;
  renderPop();
  document.getElementById('pop-overlay').classList.add('show');
}
function getPopFilteredRows(){
  const sf=document.getElementById('pop-sf')?.value||'All';
  const pf=document.getElementById('pop-pf')?.value||'All';
  let rows=_pStones.slice();
  if(sf!=='All')rows=rows.filter(r=>(r.shape||'—')===sf);
  if(pf!=='All')rows=rows.filter(r=>(r.ptype||'—')===pf);
  rows.sort((a,b)=>{
    const av=_pSort==='value'?(a.value||0):_pSort==='days'?(a.days||0):(a.exppol||0);
    const bv=_pSort==='value'?(b.value||0):_pSort==='days'?(b.days||0):(b.exppol||0);
    return _pDir*(av-bv);
  });
  return rows;
}
function exportPopExcel(){
  const rows=getPopFilteredRows();
  const sf=document.getElementById('pop-sf')?.value||'All';
  const pf=document.getElementById('pop-pf')?.value||'All';
  const data=rows.map((r,i)=>({
    '#':i+1,
    'Packet ID':r.id||'',
    'Department':_pDept||r.dept||'',
    'Shape':r.shape||'',
    'Packet Type':r.ptype||'',
    'Exp Polish (ct)':Number((r.exppol||0).toFixed(3)),
    'Value ($)':Math.round(r.value||0),
    'Days Waiting':r.days||0
  }));
  const meta=[
    {'#':'Department','Packet ID':_pDept||''},
    {'#':'Shape Filter','Packet ID':sf},
    {'#':'Packet Type Filter','Packet ID':pf},
    {'#':'Exported Rows','Packet ID':rows.length},
    {}
  ];
  const sheetData=meta.concat(data);
  const fileDept=String(_pDept||'Department').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_+|_+$/g,'')||'Department';
  const ts=new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
  if(window.XLSX){
    const ws=XLSX.utils.json_to_sheet(sheetData,{skipHeader:false});
    const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,ws,'Stones');
    XLSX.writeFile(wb,`${fileDept}_Stones_${ts}.xlsx`);
  }else{
    const headers=['#','Packet ID','Department','Shape','Packet Type','Exp Polish (ct)','Value ($)','Days Waiting'];
    const csv=[headers.join(',')].concat(data.map(o=>headers.map(h=>'"'+String(o[h]??'').replace(/"/g,'""')+'"').join(','))).join('\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${fileDept}_Stones_${ts}.csv`;a.click();URL.revokeObjectURL(a.href);
  }
}
function renderPop(){
  const allRows=getPopFilteredRows();
  const totalRows = allRows.length;
  const totalPages = Math.ceil(totalRows / _pLimit) || 1;
  if(_pPage > totalPages) _pPage = totalPages;
  if(_pPage < 1) _pPage = 1;
  const startIndex = (_pPage - 1) * _pLimit;
  const rows = allRows.slice(startIndex, startIndex + _pLimit);

  document.getElementById('pop-cnt').textContent=totalRows+' stones shown';
  const vA=_pSort==='value'?(_pDir===-1?'↓':'↑'):'↕';
  const dA=_pSort==='days'?(_pDir===-1?'↓':'↑'):'↕';
  const sA=_pSort==='exppol'?(_pDir===-1?'↓':'↑'):'↕';
  let h=`<table style="width:100%;border-collapse:collapse;font-size:11px">
    <thead><tr style="background:#1a3c6e">
      <th style="padding:8px 10px;color:#fff;font-size:10px">#</th>
      <th style="padding:8px 10px;color:#fff;font-size:10px;text-align:left">Packet ID</th>
      <th style="padding:8px 10px;color:#fff;font-size:10px;text-align:left">Shape</th>
      <th style="padding:8px 10px;color:#fff;font-size:10px;text-align:left">Packet Type</th>
      <th style="padding:8px 10px;color:#fff;font-size:10px;cursor:pointer;text-decoration:underline;text-align:right" onclick="popSort('exppol')">Exp Polish (ct) ${sA}</th>
      <th style="padding:8px 10px;color:#fff;font-size:10px;cursor:pointer;text-decoration:underline;text-align:right" onclick="popSort('value')">Value ($) ${vA}</th>
      <th style="padding:8px 10px;color:#fff;font-size:10px;cursor:pointer;text-decoration:underline;text-align:right" onclick="popSort('days')">Days ${dA}</th>
    </tr></thead><tbody>`;
  rows.forEach((r,i)=>{
    const dc=r.days>3?'#dc2626':'#16a34a';
    const num = startIndex + i + 1;
    h+=`<tr style="border-bottom:1px solid #f3f4f6">
      <td style="padding:7px 10px;color:#374151;font-family:monospace">${num}</td>
      <td style="padding:7px 10px;font-family:monospace;color:#111827;font-weight:600">${r.id}</td>
      <td style="padding:7px 10px;color:#111827">${r.shape||'—'}</td>
      <td style="padding:7px 10px;color:#111827">${r.ptype||'—'}</td>
      <td style="padding:7px 10px;font-family:monospace;color:#111827;text-align:right">${r.exppol.toFixed(3)}</td>
      <td style="padding:7px 10px;text-align:right;font-family:monospace;color:#d97706;font-weight:700">${fmtDollar(r.value)}</td>
      <td style="padding:7px 10px;text-align:right;font-weight:700;color:${dc}">${r.days}d</td>
    </tr>`;
  });
  h+='</tbody></table>';
  if(totalRows > _pLimit){
    h += `<div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;padding:10px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:11px">
      <button onclick="popPage(-1)" ${(_pPage===1)?'disabled':''} style="padding:4px 8px;border:1px solid #d1d5db;border-radius:4px;background:${(_pPage===1)?'#f3f4f6':'#fff'};cursor:${(_pPage===1)?'not-allowed':'pointer'}">Prev</button>
      <span>Page ${_pPage} of ${totalPages}</span>
      <button onclick="popPage(1)" ${(_pPage===totalPages)?'disabled':''} style="padding:4px 8px;border:1px solid #d1d5db;border-radius:4px;background:${(_pPage===totalPages)?'#f3f4f6':'#fff'};cursor:${(_pPage===totalPages)?'not-allowed':'pointer'}">Next</button>
    </div>`;
  }
  document.getElementById('pop-tbl').innerHTML=h;
}
function popPage(dir){_pPage+=dir;renderPop();}
function popSort(col){if(_pSort===col)_pDir*=-1;else{_pSort=col;_pDir=-1;}_pPage=1;renderPop();}
function closePop(){document.getElementById('pop-overlay').classList.remove('show');}

/* v74: set 3A card width from the actual carousel width so exactly 4 cards fit. */
(function(){
  function setStageV74CardWidth(){
    var wrap=document.getElementById('stage-flow-wrap');
    if(!wrap)return;
    var visible=4;
    var gap=22;
    var pad=36;
    var available=Math.max(960, wrap.clientWidth || 0) - pad - (gap*(visible-1));
    var card=Math.floor(available/visible);
    card=Math.max(240, Math.min(390, card));
    wrap.style.setProperty('--stage-v74-card-w', card+'px');
  }
  window.setStageV74CardWidth=setStageV74CardWidth;
  window.addEventListener('resize', setStageV74CardWidth);
  document.addEventListener('DOMContentLoaded', function(){
    setStageV74CardWidth();
    var wrap=document.getElementById('stage-flow-wrap');
    if(wrap){
      try{new MutationObserver(setStageV74CardWidth).observe(wrap,{childList:true,subtree:false});}catch(e){}
    }
  });
  setInterval(setStageV74CardWidth,1200);
})();


// --- 2D FLOWCHART JS ---
function initFlowchart2D() {
    // Compressed Y coordinates to fit cleanly within 8% to 90%
    const nodes = [
      { id: 1, label: "Surat Lot Creation", x: 15, y: 10, dept: "surat Lot Creation", borderColor: "#3b82f6", badgeColor: "#3b82f6" },
      { id: 2, label: "Digital Imaging", x: 32, y: 10, dept: "Digital Imaging", borderColor: "#0284c7", badgeColor: "#0284c7" },
      { id: 3, label: "Facet DNA", x: 50, y: 10, dept: "Facet DNA Stock Control", borderColor: "#0d9488", badgeColor: "#0d9488" },
      { id: 4, label: "Galaxy Scanning", x: 68, y: 10, dept: "Galaxy Scanning", borderColor: "#4f46e5", badgeColor: "#4f46e5" },
      { id: 5, label: "Central Stock Control", x: 85, y: 10, dept: "Central Stock Control", borderColor: "#0f766e", badgeColor: "#0f766e" },
      
      { id: 6, label: "GLX Scan (SDT)", x: 15, y: 25, dept: "GLX Scan (SDT)", borderColor: "#2563eb", badgeColor: "#2563eb" },
      { id: 7, label: "QC", x: 32, y: 25, dept: "QC", borderColor: "#059669", badgeColor: "#059669" },
      { id: 8, label: "FPSC", x: 50, y: 25, dept: "Facet Planning Stock Control", borderColor: "#16a34a", badgeColor: "#16a34a" },
      { id: 9, label: "Checker", x: 68, y: 25, dept: "Checker", borderColor: "#4338ca", badgeColor: "#4338ca" },
      { id: "SB", label: "Surat Rough Stone Bank", x: 90, y: 25, dept: "Surat Rough Stone Bank", badgeColor: "#059669", borderColor: "#059669" },
      
      { id: 10, label: "Laser Cutting", x: 50, y: 40, dept: "Laser Cutting Department", borderColor: "#ea580c", badgeColor: "#ea580c" },
      
      { id: 11, label: "X-Ray Dept", x: 15, y: 55, dept: "X-Ray Department", borderColor: "#2563eb", badgeColor: "#2563eb" },
      { id: 14, label: "Fancy Manual", x: 32, y: 55, dept: "Fancy Manual Department", borderColor: "#db2777", badgeColor: "#db2777" },
      { id: 15, label: "Round Manual", x: 50, y: 55, dept: "Round Manual", borderColor: "#ea580c", badgeColor: "#ea580c" },
      { id: 16, label: "MFG Services", x: 68, y: 55, dept: "MFG Services", borderColor: "#0d9488", badgeColor: "#0d9488" },
      { id: 17, label: "TOPS Management", x: 85, y: 55, dept: "TOPS Management", borderColor: "#16a34a", badgeColor: "#16a34a" },
      
      { id: 12, label: "X-Ray Semi-Polish", x: 15, y: 68, dept: "X-Ray Semi-Polish", borderColor: "#2563eb", badgeColor: "#2563eb" },
      { id: 18, label: "Diamond Lab", x: 50, y: 64, dept: "Diamond Lab", borderColor: "#7c3aed", badgeColor: "#7c3aed", finalStack: true },
      
      { id: 13, label: "Round Galahad", x: 15, y: 81, dept: "Round Galahad", borderColor: "#2563eb", badgeColor: "#2563eb" },
      { id: 19, label: "Facet DNA", x: 50, y: 74, dept: "Facet DNA Stock Control", borderColor: "#7c3aed", badgeColor: "#7c3aed", finalStack: true },
      { id: 21, label: "Facet Dispatch", x: 50, y: 84, dept: "Facet Dispatch", borderColor: "#d97706", badgeColor: "#d97706", finalStack: true },
      
      { id: 20, label: "KGHO Dispatch", x: 50, y: 94, dept: "KGHO Dispatch", borderColor: "#10b981", badgeColor: "#10b981", finalStack: true }
    ];

    const edges = [
      { from: 1, to: 2 }, { from: 2, to: 3 }, { from: 3, to: 4 }, { from: 4, to: 5 },
      { from: 5, to: 6, pathType: 'snake' },
      { from: 6, to: 7 }, { from: 7, to: 8 }, { from: 8, to: 9 }, 
      { from: 9, to: "SB", bidirectional: true, color: '#059669' },
      { from: 9, to: 10, pathType: 'snake-down', color: '#8b5cf6' },
      { from: 10, to: 11, pathType: 'split', color: '#2563eb' },
      { from: 10, to: 14, pathType: 'split', color: '#db2777' },
      { from: 10, to: 15, color: '#ea580c' },
      { from: 10, to: 16, pathType: 'split', color: '#0d9488' },
      { from: 10, to: 17, pathType: 'split', color: '#16a34a' },
      { from: 11, to: 12, color: '#2563eb' },
      { from: 12, to: 13, color: '#2563eb' },
      { from: 13, to: 18, pathType: 'up-right', color: '#2563eb' },
      { from: 14, to: 18, pathType: 'L-right', color: '#db2777' },
      { from: 15, to: 18, color: '#ea580c' },
      { from: 16, to: 18, pathType: 'L-left', color: '#0d9488' },
      { from: 17, to: 20, pathType: 'snake-down-long', color: '#16a34a' },
      { from: 18, to: 19, color: '#7c3aed' },
      { from: 19, to: 21, color: '#d97706' },
      { from: 21, to: 20, color: '#d97706' }
    ];

    const nodeIcons = {
      1: 'https://img.icons8.com/color/48/clipboard.png',
      2: 'https://img.icons8.com/color/48/barcode-scanner.png', // camera/scanner
      3: 'https://img.icons8.com/color/48/workstation.png', // dna
      4: 'https://img.icons8.com/color/48/scanner.png', // galaxy scanner
      5: 'https://img.icons8.com/color/48/safe.png', // central stock
      6: 'https://img.icons8.com/color/48/factory.png', // sdt
      7: 'https://img.icons8.com/color/48/approval.png', // qc
      8: 'https://img.icons8.com/color/48/workstation.png', // fpsc
      9: 'https://img.icons8.com/color/48/search.png', // checker
      "SB": 'https://img.icons8.com/color/48/safe.png', // stone bank
      10: 'https://img.icons8.com/color/48/laser-beam.png', // laser cutting
      11: 'https://img.icons8.com/color/48/microscope.png', // xray
      12: 'https://img.icons8.com/color/48/microscope.png', // xray semipolish
      13: 'https://img.icons8.com/color/48/settings--v1.png', // round galahad
      14: 'https://img.icons8.com/color/48/search.png', // fancy manual
      15: 'https://img.icons8.com/color/48/search.png', // round manual
      16: 'https://img.icons8.com/color/48/workstation.png', // mfg services
      17: 'https://img.icons8.com/color/48/search.png', // tops dept
      18: 'https://img.icons8.com/color/48/microscope.png', // diamond lab
      19: 'https://img.icons8.com/color/48/scanner.png', // dna
      21: 'https://img.icons8.com/color/48/approval.png', // facet dispatch
      20: 'https://img.icons8.com/color/48/truck.png' // kgho dispatch
    };
    const fallbackIcon = 'https://img.icons8.com/color/48/factory.png';

    const board = document.getElementById('board-2d');
    const svg = document.getElementById('paths-2d');
    if (!board || !svg) return;
    const nodeMap = new Map();

    nodes.forEach((n, index) => {
      nodeMap.set(n.id, n);
      const div = document.createElement('div');
      div.className = 'node-2d' + (n.finalStack ? ' final-stack-node' : '');
      div.id = 'node-' + n.id;
      div.style.left = n.x + '%';
      div.style.top = n.y + '%';
      if (n.borderColor) {
        div.style.borderTop = `3px solid ${n.borderColor}`;
        div.style.boxShadow = `0 4px 15px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255,255,255,1), 0 -2px 10px ${n.borderColor}33`;
      }
      
      div.style.animationDelay = `${index * 0.05}s`;
      
      div.innerHTML = `
        <div class="node-left">
          <div class="icon-wrap">
            <img src="${nodeIcons[n.id] || fallbackIcon}" alt="icon" />
          </div>
        </div>
        <div class="node-right">
          <div class="node-title" ${n.borderColor ? `style="color:${n.borderColor}"` : ''}>${n.label}</div>
        </div>
      `;
      div.onclick = () => {
        if(typeof openPop === 'function') openPop(n.dept);
      };
      board.appendChild(div);
      n.el = div;
    });

    function drawPaths() {
      svg.innerHTML = '';
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      const createMarker = (id, color) => {
        const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
        marker.setAttribute('id', id);
        marker.setAttribute('viewBox', '0 0 10 10');
        marker.setAttribute('refX', '8');
        marker.setAttribute('refY', '5');
        marker.setAttribute('markerWidth', '6');
        marker.setAttribute('markerHeight', '6');
        marker.setAttribute('orient', 'auto-start-reverse');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
        path.setAttribute('fill', color);
        marker.appendChild(path);
        return marker;
      };
      
      const colors = new Set(edges.map(e => e.color || '#3b82f6'));
      colors.forEach(c => defs.appendChild(createMarker(`arrow-${c.replace('#','')}`, c)));
      svg.appendChild(defs);

      const boardRect = board.getBoundingClientRect();
      if(boardRect.width === 0 || boardRect.height === 0) return; // Prevent 0,0 draw
      
      const scale = board.offsetWidth ? (boardRect.width / board.offsetWidth) : 1;

      let _pathCounter = 0;
      edges.forEach(e => {
        const n1 = nodeMap.get(e.from);
        const n2 = nodeMap.get(e.to);
        if (!n1 || !n2) return;

        const r1 = n1.el.getBoundingClientRect();
        const r2 = n2.el.getBoundingClientRect();

        // Calculate absolute center points relative to the SVG board
        const p1 = { 
          x: ((r1.left - boardRect.left) / scale) + ((r1.width / scale) / 2), 
          y: ((r1.top - boardRect.top) / scale) + ((r1.height / scale) / 2) 
        };
        const p2 = { 
          x: ((r2.left - boardRect.left) / scale) + ((r2.width / scale) / 2), 
          y: ((r2.top - boardRect.top) / scale) + ((r2.height / scale) / 2) 
        };

        const color = e.color || '#3b82f6';
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-width', '2.5');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        path.setAttribute('marker-end', `url(#arrow-${color.replace('#','')})`);
        // Add flowing animation (smooth loop)
        path.setAttribute('class', 'animated-flow-path');
        
        if (e.bidirectional) {
          path.setAttribute('marker-start', `url(#arrow-${color.replace('#','')})`);
        }

        let d = '';

        // Offset from center to actual edge of each node so arrows don't render under the box.
        // Uses real rendered size, including compact final dispatch stack cards.
        const offX1 = (r1.width / scale) / 2 + 2;
        const offY1 = (r1.height / scale) / 2 + 2;
        const offX2 = (r2.width / scale) / 2 + 2;
        const offY2 = (r2.height / scale) / 2 + 2;

        if (e.pathType === 'snake') {
            d = `M ${p1.x + offX1} ${p1.y} L ${boardRect.width - 25} ${p1.y} L ${boardRect.width - 25} ${p1.y + (p2.y - p1.y)/2} L 40 ${p1.y + (p2.y - p1.y)/2} L 40 ${p2.y} L ${p2.x - offX2 - 5} ${p2.y}`;
        } else if (e.pathType === 'snake-down') {
            d = `M ${p1.x} ${p1.y + offY1} L ${p1.x} ${p1.y + offY1 + 20} L ${p2.x} ${p1.y + offY1 + 20} L ${p2.x} ${p2.y - offY2 - 5}`;
        } else if (e.pathType === 'split') {
            d = `M ${p1.x} ${p1.y + offY1} L ${p1.x} ${p1.y + offY1 + 20} L ${p2.x} ${p1.y + offY1 + 20} L ${p2.x} ${p2.y - offY2 - 5}`;
        } else if (e.pathType === 'L-right') {
            d = `M ${p1.x} ${p1.y + offY1} L ${p1.x} ${p2.y - 15} L ${p2.x - offX2 - 5} ${p2.y - 15}`;
        } else if (e.pathType === 'up-right') {
            d = `M ${p1.x + offX1} ${p1.y} L ${p1.x + offX1 + 15} ${p1.y} L ${p1.x + offX1 + 15} ${p2.y + 15} L ${p2.x - offX2 - 5} ${p2.y + 15}`;
        } else if (e.pathType === 'L-left') {
            d = `M ${p1.x} ${p1.y + offY1} L ${p1.x} ${p2.y} L ${p2.x + offX2 + 5} ${p2.y}`;
        } else if (e.pathType === 'snake-down-long') {
            d = `M ${p1.x} ${p1.y + offY1} L ${p1.x} ${p2.y + 15} L ${p2.x + offX2 + 5} ${p2.y + 15}`;
        } else if (e.pathType === 'bypass-right') {
            d = `M ${p1.x + offX1} ${p1.y} L ${p1.x + offX1 + 25} ${p1.y} L ${p1.x + offX1 + 25} ${p2.y - 15} L ${p2.x + offX2 + 5} ${p2.y - 15}`;
        } else {
            if (Math.abs(p1.y - p2.y) < 20) { 
                d = `M ${p1.x + offX1} ${p1.y} L ${p2.x - offX2 - 5} ${p2.y}`;
            } else { 
                d = `M ${p1.x} ${p1.y + offY1} L ${p2.x} ${p2.y - offY2 - 5}`;
            }
        }
        
        path.setAttribute('d', d);
        // give each path a stable id so we can reference it from <mpath>
        const pathId = `flow-path-${Date.now().toString(36)}-${_pathCounter++}`;
        path.setAttribute('id', pathId);
        svg.appendChild(path);

        // --- Traveling Diamond Animation ---
        const diamondGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const diamondShape = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        diamondShape.setAttribute('points', '0,-5 5,0 0,5 -5,0');
        diamondShape.setAttribute('fill', '#ffffff');
        diamondShape.setAttribute('stroke', color);
        diamondShape.setAttribute('stroke-width', '2');
        diamondShape.style.filter = `drop-shadow(0 0 3px ${color})`;

        // Use <animateMotion><mpath href="#pathId"/></animateMotion> for broader support
        const anim = document.createElementNS('http://www.w3.org/2000/svg', 'animateMotion');
        const pathLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const dur = Math.max(1.5, pathLen / 120); // Dynamic speed based on path length
        anim.setAttribute('dur', dur + 's');
        anim.setAttribute('repeatCount', 'indefinite');
        anim.setAttribute('rotate', 'auto');

        const mpath = document.createElementNS('http://www.w3.org/2000/svg', 'mpath');
        // Use namespaced href for compatibility
        mpath.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', `#${pathId}`);
        anim.appendChild(mpath);

        diamondGroup.appendChild(diamondShape);
        diamondGroup.appendChild(anim);
        svg.appendChild(diamondGroup);
      });
      // Force SVG re-parse to kickstart animateMotion and CSS animations cross-browser
      svg.innerHTML = svg.innerHTML;
    }

    // Delay drawing slightly to ensure DOM is fully laid out and bounding rects aren't 0
    setTimeout(() => { drawPaths(); }, 50);
    setTimeout(() => { drawPaths(); }, 300); // Failsafe
    window.redrawFlowchart2DPaths = drawPaths;
    
    let lastW = window.innerWidth, lastH = window.innerHeight;
    window.addEventListener('resize', () => {
      if (window.innerWidth !== lastW || window.innerHeight !== lastH) {
        lastW = window.innerWidth; lastH = window.innerHeight;
        clearTimeout(window._resizeTimer);
        window._resizeTimer = setTimeout(drawPaths, 150);
      }
    });

    window.updateFlowchart2D = () => {
      if(!window._deptSum) return;
      nodes.forEach(n => {
        const search = n.dept.toLowerCase().replace(/[^a-z0-9]/g, '');
        const key = Object.keys(window._deptSum).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === search || k.includes(n.dept) || n.dept.includes(k));
        const d = key ? window._deptSum[key] : null;
        
        const sEl = document.getElementById('n'+n.id+'-stock');
        const vEl = document.getElementById('n'+n.id+'-val');
        const wEl = document.getElementById('n'+n.id+'-wait');
        
        if(sEl) sEl.textContent = d ? d.count.toLocaleString() : '-';
        if(vEl) {
           vEl.textContent = d ? '$'+Math.round(d.value).toLocaleString() : '-';
        }
        if(wEl) {
           const avg = d && d.count ? (d.totalDays/d.count) : 0;
           wEl.textContent = d ? avg.toFixed(1)+'d' : '-';
           wEl.style.color = avg > 3 ? '#ef4444' : '#10b981';
        }

        // Color node dynamically based on capacity status
        let cfgCap = DEFAULT_CAP;
        try { if(typeof S !== 'undefined' && S.cap) cfgCap = S.cap; } catch(e){}
        const cfg = cfgCap.find(c=>c.dept===n.dept || fuzzy(c.dept, n.dept));
        let statusColor = n.borderColor || '#10b981';
        
        if (cfg && d) {
          const cap=cfg.cap, threshold=cap+cfg.extra;
          const over = d.count > threshold;
          const monitor = d.count > cap && !over;
          statusColor = over ? '#ef4444' : monitor ? '#f59e0b' : '#10b981';
        }
        
        // Force specific nodes to always be green
        if (n.id === 20 || n.id === 17) statusColor = '#10b981';
        
        const nodeEl = document.getElementById('node-' + n.id);
        if (nodeEl) {
           nodeEl.style.borderTop = `3px solid ${statusColor}`;
           nodeEl.style.boxShadow = `0 4px 15px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255,255,255,1), 0 -2px 10px ${statusColor}40`;
           const titleEl = nodeEl.querySelector('.node-title');
           if (titleEl) titleEl.style.color = statusColor;
        }
      });
    };
    window.updateFlowchart2D();
    setInterval(window.updateFlowchart2D, 2000);
}
document.addEventListener('DOMContentLoaded', initFlowchart2D);
// --- END 2D FLOWCHART JS ---
