export const username = v => {
  if(typeof v!=='string') return null;
  const s=v.trim().replace(/^@/,'').toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s) ? s : null;
};
export function urlUsername(v) {
  try {
    const u=new URL(v);
    if(!['instagram.com','www.instagram.com','m.instagram.com'].includes(u.hostname)||!['http:','https:'].includes(u.protocol))return null;
    const p=u.pathname.split('/').filter(Boolean);
    if(p[0]==='_u'&&p.length===2) return username(decodeURIComponent(p[1]));
    if(p.length===1&&!['accounts','explore','reels','direct','stories','p','about'].includes(p[0])) return username(decodeURIComponent(p[0]));
  }catch{}
  return null;
}
export function fileInfo(name){
  const base=name.split(/[/\\]/).pop();
  let m=/^followers(?:_(\d+))?\.(json|html?)$/i.exec(base);
  if(m)return {kind:'followers',part:m[1]?Number(m[1]):null,ext:m[2].toLowerCase()};
  m=/^following(?:_(\d+))?\.(json|html?)$/i.exec(base);
  return m?{kind:'following',part:m[1]?Number(m[1]):null,ext:m[2].toLowerCase()}:null;
}
export function parseJSON(raw,kind){
  let value=JSON.parse(raw.replace(/^\uFEFF/,''));
  let list=Array.isArray(value)?value:value?.['relationships_'+kind];
  if(!Array.isArray(list)) throw Error('Unexpected Instagram JSON structure.');
  const names=[];
  for(const row of list){
    if(!row||typeof row!=='object')throw Error('Unexpected account entry.');
    const items=row.string_list_data;
    let name;
    if(Array.isArray(items)){
      for(const i of items) {
        name=username(i?.value)||urlUsername(i?.href);
        if(name)break;
      }
    }
    name=name||username(row.title);
    if(!name)throw Error('An account entry is missing a valid username. Please use a fresh Instagram export.');
    names.push(name);
  }
  return names;
}
export function parseHTML(raw){
  const template=document.createElement('template');template.innerHTML=raw;const doc=template.content;
  const names=Array.from(doc.querySelectorAll('a[href]')).map(a=>urlUsername(a.getAttribute('href'))).filter(Boolean);
  if(!names.length&&!/followers|following/i.test((doc.querySelector('title')?.textContent||'')+' '+(doc.querySelector('h1')?.textContent||'')))throw Error('No Instagram account links found. Use the original export file.');
  return names;
}
const decoder=new TextDecoder();
export async function extractZip(file){
  const buf=await file.arrayBuffer(), a=new Uint8Array(buf), d=new DataView(buf);
  if(a.length<22)throw Error('Invalid ZIP file.');
  let end=-1;
  for(let p=a.length-22;p>=Math.max(0,a.length-65557);p--)if(d.getUint32(p,true)===0x06054b50&&p+22+d.getUint16(p+20,true)===a.length){end=p;break;}
  if(end<0)throw Error('Could not read ZIP directory.');
  if(d.getUint16(end+4,true)||d.getUint16(end+6,true))throw Error('Split ZIP archives are not supported. Extract the files first.');
  let n=d.getUint16(end+10,true),p=d.getUint32(end+16,true),total=0;
  if(n===65535||p===4294967295)throw Error('ZIP64 archive: extract the followers and following files first.');
  const files=[];
  for(let i=0;i<n;i++){
    if(p+46>a.length||d.getUint32(p,true)!==0x02014b50)throw Error('Invalid ZIP directory.');
    const flags=d.getUint16(p+8,true),method=d.getUint16(p+10,true),size=d.getUint32(p+20,true),unpacked=d.getUint32(p+24,true),len=d.getUint16(p+28,true),extra=d.getUint16(p+30,true),comment=d.getUint16(p+32,true),offset=d.getUint32(p+42,true);
    if(p+46+len+extra+comment>a.length)throw Error('Invalid ZIP entry.');
    const name=decoder.decode(a.subarray(p+46,p+46+len));
    p+=46+len+extra+comment;
    if(!fileInfo(name)||name.startsWith('__MACOSX/'))continue;
    total+=unpacked;
    if(total>100*1024*1024||flags&1)throw Error('Encrypted or oversized archive. Extract the follower files first.');
    if(offset+30>a.length||d.getUint32(offset,true)!==0x04034b50)throw Error('Invalid ZIP member.');
    const start=offset+30+d.getUint16(offset+26,true)+d.getUint16(offset+28,true);
    if(start+size>a.length)throw Error('Truncated ZIP member.');
    const bytes=a.subarray(start,start+size);
    let out;
    if(method===0)out=bytes;
    else if(method===8){const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const chunks=[];let length=0;while(true){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>unpacked||length>100*1024*1024){await reader.cancel();throw Error('Invalid compressed size.');}chunks.push(r.value);}out=new Uint8Array(length);let pos=0;for(const chunk of chunks){out.set(chunk,pos);pos+=chunk.length;}}
    else throw Error('Unsupported ZIP compression. Extract the files first.');
    if(out.length!==unpacked)throw Error('ZIP file appears incomplete.');
    files.push({name,raw:decoder.decode(out)});
  }
  return files;
}
export async function importFiles(selected){
  let data=[];
  if(selected.length===1&&/\.zip$/i.test(selected[0].name)) data=await extractZip(selected[0]);
  else {
    if(selected.some(x=>/\.zip$/i.test(x.name)))throw Error('Choose one ZIP by itself or select all extracted follower and following files together.');
    for(const f of selected)if(fileInfo(f.name))data.push({name:f.name,raw:await f.text()});
  }
  const snapshot={followers:[],following:[]};
  for(const kind of ['followers','following']){
    const entries=data.map(f=>({...f,...fileInfo(f.name)})).filter(f=>f.kind===kind);
    if(!entries.length)throw Error('Missing '+kind+' file(s). Select both followers and following from the same full export.');
    const exts=new Set(entries.map(f=>f.ext==='json'?'json':'html'));
    if(exts.size!==1)throw Error('Mixed formats found. Select only one copy of the export.');
    if(entries.length>1||entries.some(f=>f.part!==null)){
      const parts=entries.map(f=>f.part).sort((a,b)=>a-b);
      if(parts.some((v,i)=>v!==i+1))throw Error('Missing or duplicate '+kind+' file parts. Select every numbered file from one export.');
    }
    const names=new Set();
    for(const f of entries){
      let parsed;
      try{parsed=f.ext==='json'?parseJSON(f.raw,kind):parseHTML(f.raw);}catch(e){throw Error(f.name.split('/').pop()+': '+e.message);}
      for(const n of parsed)names.add(n);
    }
    snapshot[kind]=[...names].sort();
  }
  return snapshot;
}
export function compare(current,previous){
  const f=new Set(current.followers),g=new Set(current.following),p=new Set(previous?.followers||[]);
  return {
    followers:current.followers,following:current.following,
    nonfollowers:current.following.filter(n=>!f.has(n)),
    fans:current.followers.filter(n=>!g.has(n)),
    mutuals:current.following.filter(n=>f.has(n)),
    lost:previous?previous.followers.filter(n=>!f.has(n)):[],
    gained:previous?current.followers.filter(n=>!p.has(n)):[],
  };
}

// Keep the original exports intact. Apply the same manual exclusions to both
// snapshots so excluding a username never creates a false follower change.
// Instagram uses this exact username prefix for deleted-account placeholders.
// It is a naming rule, not a live account-status check.
export function isDeletedUsername(name){
  return typeof name==='string' && name.toLowerCase().startsWith('__deleted__');
}
export function excludeAccounts(snapshot, exclusions){
  if(!snapshot)return snapshot;
  const hidden=new Set(exclusions);
  const keep=n=>!hidden.has(n)&&!isDeletedUsername(n);
  return {...snapshot,followers:snapshot.followers.filter(keep),following:snapshot.following.filter(keep)};
}
export function validateExclusions(raw){
  if(!Array.isArray(raw)||raw.some(n=>typeof n!=='string'||username(n)!==n))throw Error('Invalid excluded usernames.');
  return [...new Set(raw)].sort();
}
