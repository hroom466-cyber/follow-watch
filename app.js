import {importFiles,compare,username,excludeAccounts,validateExclusions,isDeletedUsername} from './tracker.js';
const $=id=>document.getElementById(id);
const KEY='followwatch.snapshots.v1';
const fmt=n=>Number(n).toLocaleString();
const dateText=s=>new Date(s+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
const shortDate=s=>new Date(s+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function validDate(d){return /^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(new Date(d+'T12:00:00').getTime())&&d<=today()}
function validate(raw){
  if(!Array.isArray(raw))throw Error('Invalid history format.');
  let last='';
  return raw.map(s=>{
    if(!s||!validDate(s.date)||s.date<last||!Array.isArray(s.followers)||!Array.isArray(s.following))throw Error('Invalid snapshot or snapshot dates.');
    last=s.date;
    const fix=arr=>{if(arr.some(v=>typeof v!=='string'||username(v)!==v))throw Error('Invalid username in backup.');return [...new Set(arr)].sort()};
    return {date:s.date,followers:fix(s.followers),following:fix(s.following)};
  });
}
let snapshots=[],exclusions=[],storageIssue='';
try{
 const saved=JSON.parse(localStorage.getItem(KEY)||'[]');
 snapshots=validate(Array.isArray(saved)?saved:saved.snapshots);
 exclusions=validateExclusions(Array.isArray(saved)?[]:(saved.exclusions||[]));
}catch(e){storageIssue='Saved data could not be read. Try a different browser profile or restore a backup in Settings.';}
function persist(next,hidden=exclusions){
  try{localStorage.setItem(KEY,JSON.stringify({snapshots:next,exclusions:hidden}));snapshots=next;exclusions=hidden;storageIssue='';return true;}
  catch(e){toast('Could not save. Browser storage may be full or disabled. Export your history in Settings before clearing data.');return false;}
}
let view='overview',query='',sort='asc',page=0,prepared=null,parseSeq=0;
const info={
  followers:{label:'Followers',description:'Every account in your latest followers export.',icon:'◎'},
  following:{label:'Following',description:'Every account you follow according to your latest export.',icon:'↗'},
  lost:{label:'Unfollowers',description:'Accounts present in your preceding followers export but missing from the latest one.',icon:'−'},
  nonfollowers:{label:'Not following back',description:'Accounts you follow that are not in your latest followers list.',icon:'↔'},
  gained:{label:'New followers',description:'Accounts that appear in your latest followers export but were absent in the preceding one.',icon:'+'},
  mutuals:{label:'Mutual followers',description:'Accounts you follow who also follow you.',icon:'✓'},
  fans:{label:'You don’t follow back',description:'Followers you are not following in your latest export.',icon:'↙'}
};
const rawLatest=()=>snapshots.at(-1);
const automaticCounts=(s=rawLatest())=>({followers:s?.followers.filter(isDeletedUsername)||[],following:s?.following.filter(isDeletedUsername)||[]});
const manualExclusions=()=>exclusions.filter(n=>!isDeletedUsername(n));
const latest=()=>excludeAccounts(rawLatest(),exclusions);
const previous=()=>excludeAccounts(snapshots.at(-2),exclusions);
const result=()=>latest()?compare(latest(),previous()):null;
const changes=()=>snapshots.length>=2;
const pageSize=50;
function toast(msg){$('toast').textContent=msg;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').textContent='',5000);}
function empty(title,desc,icon='◎',action=false){return '<div class="empty"><div class="empty-icon">'+icon+'</div><h3>'+title+'</h3><p>'+desc+'</p>'+(action?'<button class="primary" data-import>Import data</button>':'')+'</div>'}
function pagehead(title,desc,extra=''){return '<div class="pagehead"><div><h1>'+title+'</h1><p>'+desc+'</p></div>'+extra+'</div>'}
function metric(key,label,n,note,cl=''){return '<button class="metric" data-view="'+key+'"><div class="metric-top"><span class="metric-icon '+cl+'">'+info[key].icon+'</span>'+label+'</div><strong class="number">'+(n===null?'—':fmt(n))+'</strong><span class="metric-note '+(cl==='negative'?'negative-text':'')+'">'+note+'</span></button>'}
function dateRange(){return changes()?dateText(previous().date)+' to '+dateText(latest().date):''}
function status(){
  const el=$('statusPill');el.classList.toggle('ready',!!latest());el.innerHTML='<i></i>'+(latest()?'Updated '+shortDate(latest().date):'No imports yet');
}
function overview(){
 const r=result(),prev=previous(),current=latest(),net=prev?current.followers.length-prev.followers.length:0;
 const header=pagehead('Follower overview','Understand your audience, one Instagram export at a time.',current?'<button class="secondary" data-view="history">View import history</button>':'');
 const banner=current?
 '<div class="banner"><div><h2>'+ (changes()?'Your latest comparison is ready':'Your first snapshot is saved')+'</h2><p>'+(changes()?'Comparing '+dateRange()+'. Import a fresh export whenever you want to check for changes.':'Import another complete export later to find new followers and people who unfollowed you.')+'</p></div><button class="primary" data-import>Import new export</button></div>':
 '<div class="banner"><div><h2>Start tracking your followers</h2><p>Import your Instagram data to build your first snapshot. No password, login or connection to your Instagram account required.</p></div><button class="primary" data-import>Import first export</button></div>';
 const cards='<div class="cards">'+metric('followers','Followers',r?r.followers.length:null,prev?(net>=0?'+':'')+fmt(net)+' net since last import':'Total followers')+metric('following','Following',r?r.following.length:null,current&&rawLatest().following.length!==current.following.length?fmt(rawLatest().following.length)+' in export · '+fmt(rawLatest().following.length-current.following.length)+' excluded':'Accounts in export','neutral')+metric('lost','Unfollowers',changes()?r.lost.length:null,changes()?'Missing since last import':'Needs two imports','negative')+metric('nonfollowers','Not following back',r?r.nonfollowers.length:null,'One-sided follows','neutral')+'</div>';
 let activity;
 if(!current)activity=empty('No follower history yet','Your first import starts your history. New followers and unfollowers appear after your second import.','◷');
 else if(!changes())activity=empty('Waiting for another import','Your baseline is ready. Take a fresh Instagram export after some time to detect changes.','◷');
 else activity='<div class="mini-row"><div class="mini-left"><span class="avatar">+</span><div><strong>New followers</strong><br><span class="sub">'+dateRange()+'</span></div></div><button data-view="gained" class="textbtn positive-text">+'+fmt(r.gained.length)+' · View</button></div><div class="mini-row"><div class="mini-left"><span class="avatar" style="background:#fbecef;color:#bd4c60">−</span><div><strong>Unfollowers</strong><br><span class="sub">'+dateRange()+'</span></div></div><button data-view="lost" class="textbtn negative-text">−'+fmt(r.lost.length)+' · View</button></div>';
 const history=snapshots.slice(-7).map(s=>excludeAccounts(s,exclusions));
 let chart=history.length?'<div class="graph" role="img" aria-label="Follower totals: '+history.map(s=>dateText(s.date)+' '+fmt(s.followers.length)).join(', ')+'">'+history.map(s=>'<div class="graph-col"><b>'+fmt(s.followers.length)+'</b><div class="graph-bar" style="height:'+Math.max(1,s.followers.length/Math.max(1,...history.map(x=>x.followers.length))*78)+'%"></div></div>').join('')+'</div><div class="graph-dates">'+history.map(s=>'<span>'+shortDate(s.date)+'</span>').join('')+'</div>':empty('Your growth starts here','Follower counts will appear with each import.','▥');
 const rel=r?'<div class="bar-group"><div class="bar-label"><span>Mutual followers</span><span>'+fmt(r.mutuals.length)+'</span></div><div class="track"><span style="width:'+r.mutuals.length/Math.max(1,r.following.length,r.followers.length)*100+'%"></span></div><button class="textbtn" data-view="mutuals">View accounts</button></div><div class="bar-group"><div class="bar-label"><span>Not following back</span><span>'+fmt(r.nonfollowers.length)+'</span></div><div class="track"><span class="orange" style="width:'+r.nonfollowers.length/Math.max(1,r.following.length,r.followers.length)*100+'%"></span></div><button class="textbtn" data-view="nonfollowers">View accounts</button></div><div class="bar-group"><div class="bar-label"><span>You don’t follow back</span><span>'+fmt(r.fans.length)+'</span></div><div class="track"><span class="blue" style="width:'+r.fans.length/Math.max(1,r.following.length,r.followers.length)*100+'%"></span></div><button class="textbtn" data-view="fans">View accounts</button></div>':empty('See your connections','Import your data to find mutual followers and one-sided follows.','↔');
 const auto=automaticCounts(),manual=manualExclusions();
 const exclusionNotice=current?'<div class="notice exclusion-notice"><span><strong>Deleted-account cleanup:</strong> '+fmt(auto.following.length)+' following and '+fmt(auto.followers.length)+' follower usernames starting with <code>__deleted__</code> automatically excluded.'+(manual.length?' '+fmt(manual.length)+' manually excluded username(s).':'')+' Other account statuses are not available in exports.</span><button class="textbtn" data-view="settings">Manage exclusions</button></div>':'';
 return header+banner+cards+exclusionNotice+'<div class="split"><section class="panel"><div class="panel-head"><div><h2>Follow activity</h2><p>Changes between your two latest imports</p></div></div>'+activity+'</section><section class="panel"><div class="panel-head"><div><h2>Connection breakdown</h2><p>Based on your latest snapshot</p></div></div>'+rel+'</section><section class="panel"><div class="panel-head"><div><h2>Follower growth</h2><p>Followers per imported snapshot</p></div><button class="textbtn" data-view="history">History</button></div>'+chart+'</section></div><div style="margin-top:15px"><button class="textbtn" data-view="settings">Settings & data</button></div>';
}
function filtered(){
 const r=result();
 const names=r?.[view]||[];
 let list=names.filter(n=>n.includes(query.trim().toLowerCase().replace(/^@/,'')));
 if(sort==='desc')list=[...list].reverse();
 return list;
}
function listPage(){
 const detail=info[view],r=result(),needed=['lost','gained'].includes(view),available=!!r&&(!needed||changes());
 const count=available?r[view].length:null;
 let out=pagehead(detail.label,detail.description,available?'<button class="secondary" id="exportCSV">Export CSV</button>':'');
 if(needed&&changes())out+='<div class="notice">Comparing '+dateRange()+'. Missing or new usernames can also result from account deactivation, renaming, or incomplete exports; they are not proof of an unfollow or follow action.</div>';
 if(!available)return out+'<section class="panel">'+empty(!r?'Import your Instagram data':'A second import is needed',!r?'Upload your first full followers and following export to view your accounts.':'Your first import is saved. Import a newer full export to measure changes.',detail.icon,true)+'</section>';
 return out+'<div class="notice exclusion-notice"><span>'+fmt(count)+' included accounts. Usernames starting with __deleted__ are automatically hidden. Use Exclude for other verified inactive accounts. Exclusions adjust your counts, not your Instagram account.</span><button class="textbtn" data-view="settings">Manage exclusions</button></div><div class="list-toolbar"><div class="search"><span>⌕</span><input type="search" id="search" placeholder="Search usernames" aria-label="Search usernames"></div><select id="sort" aria-label="Sort accounts"><option value="asc">A to Z</option><option value="desc">Z to A</option></select></div><div class="panel list-panel" id="accountList"></div>';
}
function renderList(){
 const el=$('accountList');if(!el)return;
 const r=result(),list=filtered(),total=list.length,pages=Math.max(1,Math.ceil(total/pageSize));
 page=Math.min(page,pages-1);const start=page*pageSize;
 if(!total){el.innerHTML=empty(query?'No matching accounts':'No accounts in this list',query?'Try a different username.':'No usernames match this category in your imported data.','◎');return;}
 const f=new Set(r.followers),g=new Set(r.following);
 const rows=list.slice(start,start+pageSize).map(n=>{
  let label=view==='lost'?'Missing':view==='gained'?'New follower':f.has(n)&&g.has(n)?'Mutual':f.has(n)?'Follower':'Not following back';
  let cl=view==='lost'?'lost':label==='Not following back'?'notback':'';
  return '<div class="accountrow"><div class="mini-left"><span class="avatar">'+n[0].toUpperCase()+'</span><span class="usertext">@'+n+'</span></div><span class="tag '+cl+'">'+label+'</span><div class="account-actions"><a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/'+encodeURIComponent(n)+'/">Profile</a><button class="exclude-btn" data-exclude="'+n+'" aria-label="Exclude @'+n+'">Exclude</button></div></div>';
 }).join('');
 el.innerHTML='<div class="tablehead"><span>Account</span><span class="relation">Relationship</span><span style="text-align:right">Actions</span></div>'+rows+'<div class="pagination"><span>'+fmt(start+1)+'–'+fmt(Math.min(start+pageSize,total))+' of '+fmt(total)+' accounts</span><div><button class="secondary" id="prevPage" '+(page===0?'disabled':'')+'>Previous</button><button class="secondary" id="nextPage" '+(page+1===pages?'disabled':'')+'>Next</button></div></div>';
 $('prevPage').onclick=()=>{page--;renderList()};$('nextPage').onclick=()=>{page++;renderList()};
}
function historyPage(){
 return pagehead('Import history','Original export counts in import order. Dashboard comparisons apply your manual exclusions.','<button class="primary" data-import>+ New import</button>')+(snapshots.length?'<div class="notice">Your history is saved in this browser only. Export a backup from Settings & data before switching devices or clearing browser storage.</div><section class="panel">'+[...snapshots].reverse().map((s,i)=>{let idx=snapshots.length-1-i;return '<div class="history-row"><div><strong>'+dateText(s.date)+'</strong><p>'+(i===0?'Latest snapshot':idx===0?'First snapshot':'Saved snapshot')+'</p></div><div class="counts">'+fmt(s.followers.length)+' followers · '+fmt(s.following.length)+' following</div></div>'}).join('')+'</section>':'<section class="panel">'+empty('No snapshots yet','Import your first Instagram export to create a baseline.','◷',true)+'</section>');
}
function settingsPage(){
 const manual=manualExclusions();
 const excludedList=manual.length?'<div class="excluded-list">'+manual.map(n=>'<div class="mini-row"><div class="mini-left"><span class="avatar">'+n[0].toUpperCase()+'</span><span class="usertext">@'+n+'</span></div><button class="secondary" data-include="'+n+'" aria-label="Restore @'+n+'">Restore</button></div>').join('')+'</div>':'<p class="muted-copy">No manually excluded accounts yet.</p>';
 const auto=automaticCounts(),autoUsers=[...new Set([...auto.followers,...auto.following])].sort();
 const autoFollowerSet=new Set(auto.followers),autoFollowingSet=new Set(auto.following);
 const autoRows=autoUsers.map(n=>'<div class="mini-row"><span class="usertext">@'+n+'</span><span class="tag">'+(autoFollowerSet.has(n)&&autoFollowingSet.has(n)?'Both lists':autoFollowingSet.has(n)?'Following':'Follower')+'</span></div>').join('');
 const autoPanel='<section class="panel exclusion-panel"><div class="panel-head"><div><h2>Automatically excluded ('+fmt(autoUsers.length)+')</h2><p>Latest export: '+fmt(auto.following.length)+' following and '+fmt(auto.followers.length)+' followers with the <code>__deleted__</code> username prefix. These are automatically omitted from all counts and comparisons. Original exports are kept intact.</p></div></div>'+(autoRows?'<div class="excluded-list">'+autoRows+'</div>':'<p class="muted-copy">No deleted-prefix accounts in the latest export.</p>')+'</section>';
 const excludedPanel='<section class="panel exclusion-panel"><div class="panel-head"><div><h2>Manually excluded accounts ('+fmt(manual.length)+')</h2><p>These usernames are omitted from all follower and following counts and comparisons. Original exports are unchanged. Other than the deleted-username rule, account status cannot be inferred from an export. Verify accounts before excluding.</p></div></div><form id="excludeForm"><label for="excludeInput" class="field-label">Add verified inactive usernames</label><textarea id="excludeInput" rows="3" placeholder="username1, username2" required></textarea><p class="field-note">Separate usernames with spaces, commas or new lines. Only usernames in your imported history can be added.</p><button class="primary" type="submit">Exclude accounts</button></form>'+excludedList+'</section>';
 return pagehead('Settings & data','Manage your local follower history.')+autoPanel+excludedPanel+'<section class="panel"><div class="settings-row"><div><h3>Export history backup</h3><p>Save all '+snapshots.length+' snapshots and your exclusions to a JSON backup.</p></div><button class="secondary" id="backup" '+(!snapshots.length?'disabled':'')+'>Download backup</button></div><div class="settings-row"><div><h3>Restore history</h3><p>Replace saved snapshots with a FollowWatch history backup. Back up current data first.</p></div><button class="secondary" id="restore">Choose backup</button><input type="file" accept=".json" id="restoreInput" hidden></div><div class="settings-row"><div><h3>Clear local history</h3><p>Delete all saved snapshots and exclusions from this browser.</p></div><button class="danger" id="clearData">Clear history</button></div></section><div class="notice" style="margin-top:18px">No account connection is made. Data is saved only in browser storage on this device. Do not clear browser data unless you have a backup.</div>';
}
function render(){
  status();
  document.querySelectorAll('.nav[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-current',b.dataset.view===view?'page':'false')});
  const html=view==='overview'?overview():view==='history'?historyPage():view==='settings'?settingsPage():listPage();
  $('app').innerHTML=(storageIssue?'<div class="notice warn">'+storageIssue+'</div>':'')+html;
  if($('search')){
    $('search').value=query;$('sort').value=sort;
    $('search').oninput=e=>{query=e.target.value;page=0;renderList()};
    $('sort').onchange=e=>{sort=e.target.value;page=0;renderList()};
    $('exportCSV').onclick=()=>{download('followwatch-'+view+'-'+latest().date+'.csv','username\n'+filtered().map(n=>'"'+n+'"').join('\n'),'text/csv')};
    renderList();
  }
  if(view==='settings'){
    $('excludeForm').onsubmit=e=>{
      e.preventDefault();
      const tokens=$('excludeInput').value.trim().split(/[\s,;]+/).filter(Boolean);
      const names=tokens.map(username);
      if(!tokens.length||names.some(n=>!n)){toast('Please enter valid Instagram usernames.');return;}
      const known=new Set(snapshots.flatMap(s=>[...s.followers,...s.following]));
      const unknown=names.filter(n=>!known.has(n));
      if(unknown.length){toast('Not in your saved exports: @'+unknown[0]);return;}
      addExclusions(names);
    };
    $('backup').onclick=()=>download('followwatch-history-'+today()+'.json',JSON.stringify({format:'followwatch-v1',snapshots,exclusions},null,2),'application/json');
    $('restore').onclick=()=>$('restoreInput').click();
    $('restoreInput').onchange=async e=>{
      const f=e.target.files[0];if(!f)return;
      try{const raw=JSON.parse(await f.text());if(raw.format!=='followwatch-v1')throw Error('Not a FollowWatch backup.');const next=validate(raw.snapshots),hidden=validateExclusions(raw.exclusions||[]);if(window.confirm('Replace your current history with '+next.length+' saved snapshots?')){if(persist(next,hidden)){render();toast('History restored.')}}}catch(err){toast('Could not restore: '+err.message)}
      e.target.value='';
    };
    $('clearData').onclick=()=>{if(window.confirm('Permanently delete all local snapshots and exclusions? This cannot be undone without a backup.')){if(persist([],[])){render();toast('Local history cleared.')}}};
  }
}
function addExclusions(names){
  const next=validateExclusions([...exclusions,...names.filter(n=>!isDeletedUsername(n))]);
  const count=next.length-exclusions.length;
  if(!count){toast('Already excluded automatically or manually.');return;}
  if(persist(snapshots,next)){render();toast(count+' account(s) excluded from counts. Restore them in Settings.');}
}
function download(name,content,type){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function navigate(v){if(!info[v]&&!['overview','history','settings'].includes(v))v='overview';view=v;query='';page=0;sort='asc';render();window.scrollTo(0,0);}
function readHash(){navigate(location.hash.slice(1)||'overview')}
window.addEventListener('hashchange',readHash);
document.addEventListener('click',e=>{
 const exclude=e.target.closest('[data-exclude]');
 if(exclude){addExclusions([exclude.dataset.exclude]);return;}
 const include=e.target.closest('[data-include]');
 if(include){if(persist(snapshots,exclusions.filter(n=>n!==include.dataset.include))){render();toast('@'+include.dataset.include+' restored to counts.');}return;}
 const btn=e.target.closest('[data-view]');
 if(btn){const v=btn.dataset.view;if(location.hash==='#'+v)navigate(v);else location.hash=v;}
 if(e.target.closest('[data-import]'))openImport();
});
function openImport(){
  prepared=null;parseSeq++;$('files').value='';$('parseResult').replaceChildren();$('captureDate').value=today();$('captureDate').max=today();$('captureDate').min=latest()?.date||'';$('confirm').checked=false;$('saveImport').disabled=true;
  $('importDialog').showModal();
}
$('topImport').onclick=openImport;
$('cancelImport').onclick=()=>$('importDialog').close();
function checkSave(){$('saveImport').disabled=!(prepared&&$('confirm').checked&&validDate($('captureDate').value)&&(!latest()||$('captureDate').value>=latest().date));}
$('confirm').onchange=checkSave;$('captureDate').oninput=checkSave;
function message(text,cls){const node=document.createElement('div');node.className='notice '+cls;node.textContent=text;$('parseResult').replaceChildren(node)}
async function load(files){
  const token=++parseSeq;prepared=null;$('confirm').checked=false;checkSave();
  if(!files.length){$('parseResult').replaceChildren();return}
  message('Reading export locally…','');
  try{
    const parsed=await importFiles(files);
    if(token!==parseSeq||!$('importDialog').open)return;
    prepared=parsed;const auto=automaticCounts(parsed);message('Ready to save: '+fmt(parsed.followers.length)+' unique followers and '+fmt(parsed.following.length)+' unique following accounts in the export. '+fmt(auto.followers.length)+' follower and '+fmt(auto.following.length)+' following usernames with the deleted prefix will be automatically excluded.',(!parsed.followers.length||!parsed.following.length)?'warn':'');checkSave();
  }catch(err){if(token===parseSeq)message(err.message||'Unable to read export.','error')}
}
$('files').onchange=e=>load([...e.target.files]);
for(const event of ['dragenter','dragover'])$('dropzone').addEventListener(event,e=>{e.preventDefault();$('dropzone').classList.add('drag')});
for(const event of ['dragleave','drop'])$('dropzone').addEventListener(event,e=>{e.preventDefault();$('dropzone').classList.remove('drag')});
$('dropzone').addEventListener('drop',e=>load([...e.dataTransfer.files]));
$('saveImport').onclick=()=>{
  if($('saveImport').disabled)return;
  const next={date:$('captureDate').value,...prepared};
  if(persist([...snapshots,next])){$('importDialog').close();if(location.hash==='#overview')navigate('overview');else location.hash='overview';toast('Snapshot saved.');}
};
$('importDialog').addEventListener('close',()=>{parseSeq++;prepared=null});
readHash();
