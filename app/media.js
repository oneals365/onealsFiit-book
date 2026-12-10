// Ripped 2 Shredz 102.0: pictures are kept as files on the phone.
// The app's web storage only holds about 5 MB, and every flyer (and each copy of a section) sat inside it,
// so after enough flyers nothing new could be saved. Now each picture is written once to a file
// and the saved data only holds a short "r2sm:<id>" in its place; reading puts the picture back.
// Loaded before everything else so the app always sees whole pictures.
(function(){
const N=window.NativeSync;
if(!(N&&N.putImage&&N.getImage))return;   // a plain browser: nothing changes
const REF='r2sm:';
const BIG=/"(data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+\/=]{16000,})"/g;
const SMALL=/"r2sm:([a-z0-9]{4,64})"/g;
const memo=new Map(),stored=new Set(),cache=new Map();
function hashOf(s){
 let h=memo.get(s);if(h)return h;
 let a=0x811c9dc5,b=0x9e3779b9^s.length;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519);b^=b>>>15}
 h='m'+(a>>>0).toString(36)+(b>>>0).toString(36)+s.length.toString(36);
 memo.set(s,h);return h;
}
function slim(v){
 if(typeof v!=='string'||v.length<16000||v.indexOf('"data:')<0)return v;
 return v.replace(BIG,(all,data)=>{const h=hashOf(data);
  if(!stored.has(h)){let ok=false;try{ok=N.putImage(h,data)}catch(e){}if(!ok)return all;stored.add(h)}
  cache.set(h,data);return '"'+REF+h+'"'});
}
function fat(v){
 if(typeof v!=='string'||v.indexOf('"'+REF)<0)return v;
 return v.replace(SMALL,(all,h)=>{let d=cache.get(h);
  if(!d){try{d=N.getImage(h)}catch(e){d=''}if(d){cache.set(h,d);stored.add(h);memo.set(d,h)}}
  return d?JSON.stringify(d):all});
}
const realSet=Storage.prototype.setItem,realGet=Storage.prototype.getItem;
Storage.prototype.setItem=function(k,v){
 const s=slim(String(v));
 try{return realSet.call(this,k,s)}
 catch(e){try{if(typeof toast==='function')toast('Phone storage is full')}catch(x){}throw e}
};
Storage.prototype.getItem=function(k){return fat(realGet.call(this,k))};
window.__r2sMedia={slim,fat,raw:k=>realGet.call(localStorage,k)};

// Move pictures already saved inside the app's storage out to files (frees the space right away).
try{
 const keys=[];for(let i=0;i<localStorage.length;i++)keys.push(localStorage.key(i));
 keys.forEach(k=>{const raw=realGet.call(localStorage,k);if(raw&&raw.length>=16000&&raw.indexOf('"data:')>=0){try{realSet.call(localStorage,k,slim(raw))}catch(e){}}});
 // Tidy up picture files nothing points at any more (only ones older than a day).
 const keep=new Set();keys.forEach(k=>{const raw=realGet.call(localStorage,k)||'';let m;SMALL.lastIndex=0;while((m=SMALL.exec(raw)))keep.add(m[1])});
 if(N.keepImages)N.keepImages(Array.from(keep).join(','));
}catch(e){}
})();
