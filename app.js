'use strict';
const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const S={imgs:[],auds:[],res:[],busy:false,cancel:false};let uid=0,dragI=-1,lbI=0,lbUrl='';
function say(t,cls){const p=document.createElement('p');p.textContent=t;if(cls)p.className=cls;$('#log').append(p);if(!cls)p.scrollIntoView({block:'nearest'});}
function opts(){const[w,h]=$('#res').value.split('x').map(Number);return{per:Math.max(1,parseInt($('#per').value)||5),sec:Math.min(30,Math.max(.2,parseFloat($('#sec').value)||1.8)),w,h,fps:+$('#fps').value,fit:$('#fit').value,mode:$('#mode').value,vol:$('#vol').value/100,afit:$('#afit').value};}
if(!window.VideoEncoder||!window.AudioEncoder||!window.isSecureContext)say('This browser cannot use WebCodecs. Use a recent Chrome/Chromium and open the app via http://localhost (not by double-clicking the file).');
async function loadLib(){if(window.Mp4Muxer)return;for(const src of['lib/mp4-muxer.js','https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.js']){try{await new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s);});if(window.Mp4Muxer)return;}catch{}}throw new Error('Library lib/mp4-muxer.js not found. Run the curl command from the setup steps, then reload.');}
// ---------- images ----------
async function addFiles(files){const list=[...files].filter(f=>f.type.startsWith('image/')||/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));const bad=[];let n=0;
 for(const file of list){try{const bm=await createImageBitmap(file,{resizeWidth:240,resizeQuality:'low'});const c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);bm.close();
  const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.7));S.imgs.push({id:++uid,file,thumb:URL.createObjectURL(b)});}catch{bad.push(file.name);}
  if(++n%8===0){renderGrid();await sleep(0);}}
 renderGrid();if(files.length-list.length)say(`${files.length-list.length} non-image file(s) skipped.`);if(bad.length)say(`Could not read (unsupported format, e.g. HEIC): ${bad.slice(0,8).join(', ')}${bad.length>8?'…':''}`);}
function renderGrid(){const g=$('#grid'),per=opts().per;g.replaceChildren();
 S.imgs.forEach((it,i)=>{const d=document.createElement('div');d.className='tile g'+(Math.floor(i/per)%4);d.draggable=true;d.dataset.i=i;
  d.innerHTML=`<img src="${it.thumb}" alt=""><span class="badge">V${Math.floor(i/per)+1}·${i%per+1}</span><div class="tb"><button data-a="l" title="Move earlier">◀</button><button data-a="r" title="Move later">▶</button><button data-a="x" title="Remove">✕</button></div>`;g.append(d);});
 const n=S.imgs.length,o=opts();$('#count').textContent=`${n} image${n===1?'':'s'}`;
 $('#summary').textContent=n?`${n} images → ${Math.ceil(n/o.per)} video(s), about ${(o.per*o.sec).toFixed(1)}s each (last one may be shorter).`:'';}
function move(i,j){if(j<0||j>=S.imgs.length||i===j)return;const[x]=S.imgs.splice(i,1);S.imgs.splice(j,0,x);renderGrid();}
function removeImg(i){URL.revokeObjectURL(S.imgs[i].thumb);S.imgs.splice(i,1);renderGrid();}
const grid=$('#grid');
grid.addEventListener('click',e=>{const t=e.target.closest('.tile');if(!t)return;const i=+t.dataset.i,a=e.target.dataset.a;if(a==='l')move(i,i-1);else if(a==='r')move(i,i+1);else if(a==='x')removeImg(i);else openLb(i);});
grid.addEventListener('dragstart',e=>{const t=e.target.closest('.tile');if(t){dragI=+t.dataset.i;e.dataTransfer.effectAllowed='move';}});
grid.addEventListener('dragover',e=>{if(dragI>=0)e.preventDefault();});
grid.addEventListener('drop',e=>{const t=e.target.closest('.tile');if(t&&dragI>=0){e.preventDefault();move(dragI,+t.dataset.i);}dragI=-1;});
function openLb(i){lbI=(i+S.imgs.length)%S.imgs.length;if(lbUrl)URL.revokeObjectURL(lbUrl);lbUrl=URL.createObjectURL(S.imgs[lbI].file);$('#lbImg').src=lbUrl;$('#lbCap').textContent=`${lbI+1}/${S.imgs.length} · ${S.imgs[lbI].file.name}`;if(!$('#lb').open)$('#lb').showModal();}
$('#lbPrev').onclick=()=>openLb(lbI-1);$('#lbNext').onclick=()=>openLb(lbI+1);$('#lbClose').onclick=()=>$('#lb').close();
$('#lb').addEventListener('close',()=>{if(lbUrl)URL.revokeObjectURL(lbUrl);lbUrl='';});
$('#lb').addEventListener('keydown',e=>{if(e.key==='ArrowLeft')openLb(lbI-1);if(e.key==='ArrowRight')openLb(lbI+1);});
$('#imgIn').onchange=e=>{addFiles(e.target.files);e.target.value='';};
const drop=$('#drop');['dragenter','dragover'].forEach(v=>drop.addEventListener(v,e=>{if(dragI<0){e.preventDefault();drop.classList.add('over');}}));
['dragleave','drop'].forEach(v=>drop.addEventListener(v,e=>{e.preventDefault();drop.classList.remove('over');}));
drop.addEventListener('drop',e=>{if(e.dataTransfer.files.length){addFiles(e.dataTransfer.files);}});
$('#clear').onclick=()=>{if(S.busy)return;S.imgs.forEach(i=>URL.revokeObjectURL(i.thumb));S.imgs=[];renderGrid();};
['per','sec'].forEach(id=>$('#'+id).addEventListener('input',renderGrid));
// ---------- audio ----------
function renderAud(){const u=$('#audList');u.replaceChildren();S.auds.forEach((f,i)=>{const li=document.createElement('li');li.textContent=`${i+1}. ${f.name}`;const b=document.createElement('button');b.textContent='remove';b.onclick=()=>{S.auds.splice(i,1);renderAud();};li.append(b);u.append(li);});}
$('#audIn').onchange=e=>{S.auds.push(...[...e.target.files].filter(f=>f.type.startsWith('audio/')||/\.(mp3|wav|m4a|aac|ogg|opus|flac)$/i.test(f.name)));e.target.value='';renderAud();};
$('#mode').onchange=()=>document.body.classList.toggle('hasaudio',$('#mode').value!=='none');
$('#vol').oninput=()=>$('#volv').textContent=$('#vol').value+'%';
// ---------- demo ----------
function demoWav(){const sr=22050,n=sr*12,b=new ArrayBuffer(44+n*2),v=new DataView(b),s=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
 s(0,'RIFF');v.setUint32(4,36+n*2,true);s(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,n*2,true);
 const N=[261.6,329.6,392,523.3];for(let i=0;i<n;i++){const t=i/sr*4,f=N[Math.floor(t)%4];v.setInt16(44+i*2,Math.sin(2*Math.PI*f*i/sr)*(1-(t%1)*.7)*9000,true);}return new File([b],'demo-tone.wav',{type:'audio/wav'});}
$('#demo').onclick=async()=>{const fl=[];for(let i=1;i<=10;i++){const c=document.createElement('canvas');c.width=720;c.height=1280;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,720,1280);g.addColorStop(0,`hsl(${i*36},80%,55%)`);g.addColorStop(1,`hsl(${i*36+60},80%,25%)`);x.fillStyle=g;x.fillRect(0,0,720,1280);x.fillStyle='#fff';x.font='bold 340px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(i,360,640);
 const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));fl.push(new File([b],`demo-${i}.jpg`,{type:'image/jpeg'}));}
 $('#per').value=5;$('#res').value='720x1280';$('#mode').value='same';$('#mode').onchange();S.auds=[demoWav()];renderAud();await addFiles(fl);say('Demo loaded: 10 images → 2 videos with a generated tone. Press Generate.','info');};
// ---------- rendering ----------
function drawFit(c,bm,w,h,fit){c.fillStyle='#000';c.fillRect(0,0,w,h);const big=Math.max(w/bm.width,h/bm.height),sm=Math.min(w/bm.width,h/bm.height);
 if(fit==='blur'){c.filter='blur(40px)';c.drawImage(bm,(w-bm.width*big)/2,(h-bm.height*big)/2,bm.width*big,bm.height*big);c.filter='none';}
 const k=fit==='cover'?big:sm;c.drawImage(bm,(w-bm.width*k)/2,(h-bm.height*k)/2,bm.width*k,bm.height*k);}
async function pickVideo(o){const br=Math.round(o.w*o.h*o.fps*.1);for(const codec of['avc1.64002A','avc1.4D002A','avc1.42002A']){const cfg={codec,width:o.w,height:o.h,bitrate:br,framerate:o.fps};try{if((await VideoEncoder.isConfigSupported(cfg)).supported)return cfg;}catch{}}throw new Error('H.264 encoding is not supported at this resolution/frame rate here. Try 720×1280 at 30 fps.');}
async function pickAudio(){for(const[codec,mux]of[['mp4a.40.2','aac'],['opus','opus']]){try{if((await AudioEncoder.isConfigSupported({codec,sampleRate:48000,numberOfChannels:2,bitrate:128000})).supported)return{codec,mux};}catch{}}throw new Error('This browser cannot encode audio. Choose “No music”.');}
async function prepAudio(file,dur,o){const ac=new AudioContext();let buf;try{buf=await ac.decodeAudioData(await file.arrayBuffer());}catch{throw new Error(`Cannot decode audio “${file.name}”`);}finally{ac.close();}
 const off=new OfflineAudioContext(2,Math.ceil(dur*48000),48000),src=off.createBufferSource(),g=off.createGain(),fade=Math.min(1,dur/4);src.buffer=buf;src.loop=o.afit==='loop';
 g.gain.setValueAtTime(o.vol,0);g.gain.setValueAtTime(o.vol,dur-fade);g.gain.linearRampToValueAtTime(0,dur);src.connect(g).connect(off.destination);src.start(0);return off.startRendering();}
async function renderVideo(files,vi,o,vcfg,onp){
 const com=$('#common').files[0],pos=$('#cpos').value;let mark=null;
 if(com){if(pos==='logo')mark=await createImageBitmap(com);else{if(pos!=='end')files=[com,...files];if(pos!=='start')files=[...files,com];}}
 const n=Math.max(1,Math.round(o.sec*o.fps)),total=n*files.length,dur=total/o.fps;let audio=null,ac=null;
 if(o.mode!=='none'){audio=await prepAudio(o.mode==='same'?S.auds[0]:S.auds[vi%S.auds.length],dur,o);ac=await pickAudio();}
 const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:o.w,height:o.h,frameRate:o.fps},audio:audio?{codec:ac.mux,sampleRate:48000,numberOfChannels:2}:undefined,fastStart:'in-memory'});
 let err=null;const ve=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>err=e});let ae=null;
 try{ve.configure(vcfg);const cv=new OffscreenCanvas(o.w,o.h),cx=cv.getContext('2d');let f=0;
  for(const file of files){if(S.cancel)throw new Error('Cancelled');let bm;try{bm=await createImageBitmap(file);}catch{throw new Error(`Cannot decode image “${file.name}” — remove it and retry`);}
   drawFit(cx,bm,o.w,o.h,o.fit);bm.close();
   if(mark){const w=o.w*.25,h=w*mark.height/mark.width;cx.drawImage(mark,o.w-w-30,30,w,h);}
   for(let k=0;k<n;k++,f++){if(err)throw err;const fr=new VideoFrame(cv,{timestamp:Math.round(f*1e6/o.fps),duration:Math.round(1e6/o.fps)});ve.encode(fr,{keyFrame:f%(o.fps*2)===0});fr.close();
    while(ve.encodeQueueSize>8)await sleep(2);if(f%10===0){onp(f/total*(audio?.9:.97));await sleep(0);}}}
  await ve.flush();if(err)throw err;
  if(audio){ae=new AudioEncoder({output:(c,m)=>muxer.addAudioChunk(c,m),error:e=>err=e});ae.configure({codec:ac.codec,sampleRate:48000,numberOfChannels:2,bitrate:128000});
   const L=audio.getChannelData(0),R=audio.getChannelData(1),N=audio.length,CH=4800;
   for(let s=0;s<N;s+=CH){const m=Math.min(CH,N-s),d=new Float32Array(m*2);d.set(L.subarray(s,s+m),0);d.set(R.subarray(s,s+m),m);
    const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:m,numberOfChannels:2,timestamp:Math.round(s/48000*1e6),data:d});ae.encode(ad);ad.close();while(ae.encodeQueueSize>20)await sleep(2);}
   await ae.flush();if(err)throw err;}
  muxer.finalize();onp(1);return new Blob([muxer.target.buffer],{type:'video/mp4'});
 }finally{try{if(ve.state!=='closed')ve.close();}catch{}try{if(ae&&ae.state!=='closed')ae.close();}catch{}}}
function clearResults(){S.res.forEach(r=>r.url&&URL.revokeObjectURL(r.url));S.res=[];$('#results').replaceChildren();$('#zip').disabled=true;}
const mb=b=>(b/1048576).toFixed(1)+' MB';
async function generate(){
 if(S.busy)return;if(!S.imgs.length)return say('Add some images first.');if(!window.VideoEncoder)return say('WebCodecs is not available in this browser.');
 const o=opts();if(o.mode!=='none'&&!S.auds.length)return say('Add an audio file or choose “No music”.');
 try{await loadLib();}catch(e){return say(e.message);}
 let vcfg;try{vcfg=await pickVideo(o);if(o.mode!=='none'){const a=await pickAudio();if(a.mux==='opus')say('AAC audio is not available here, so Opus audio is used. Chrome and VLC play it; Instagram may reject it — re-encode if so.','info');}}catch(e){return say(e.message);}
 clearResults();S.busy=true;S.cancel=false;$('#go').disabled=true;$('#cancel').disabled=false;
 const groups=[];for(let i=0;i<S.imgs.length;i+=o.per)groups.push(S.imgs.slice(i,i+o.per).map(x=>x.file));
 if(o.mode==='each'&&S.auds.length<groups.length)say(`Only ${S.auds.length} audio file(s) for ${groups.length} videos — they will repeat.`,'info');
 let done=0,failed=0,warned=false;const upd=(p=0)=>{$('#allBar').style.width=((done+p)/groups.length*100)+'%';$('#allTxt').textContent=`Video ${Math.min(done+1,groups.length)} of ${groups.length} · ${failed} failed`;};upd();
 for(let g=0;g<groups.length&&!S.cancel;g++){
  const name=`reel_${String(g+1).padStart(2,'0')}.mp4`,card=document.createElement('div');card.className='rc';card.innerHTML=`<b>${name}</b><div class="prog"><div></div></div><span class="hint">Rendering…</span>`;$('#results').append(card);
  const bar=card.querySelector('.prog div'),st=card.querySelector('span');
  try{const blob=await renderVideo(groups[g],g,o,vcfg,p=>{bar.style.width=p*100+'%';upd(p);});const url=URL.createObjectURL(blob);S.res.push({name,blob,url});
   card.innerHTML=`<b>${name}</b><video controls playsinline src="${url}"></video><span class="ok">Done · ${mb(blob.size)}</span><a class="btn" href="${url}" download="${name}">⬇ Download</a>`;
   $('#zip').disabled=false;const tot=S.res.reduce((a,r)=>a+r.blob.size,0);if(tot>1.2*1073741824&&!warned){warned=true;say(`Finished videos use ${mb(tot)} of memory. Download them (ZIP) soon; for very large batches, generate in smaller groups.`,'info');}
  }catch(e){failed++;const m=e.message||String(e);card.innerHTML=`<b>${name}</b><span class="err">Failed: ${m.replace(/[<>&]/g,'')}${e.name==='RangeError'?' (out of memory — download finished videos, then run fewer at once)':''}</span>`;if(m==='Cancelled')break;}
  done++;upd();await sleep(50);}
 S.busy=false;$('#go').disabled=false;$('#cancel').disabled=true;$('#allTxt').textContent=S.cancel?'Cancelled.':`Finished: ${S.res.length} video(s) ready, ${failed} failed.`;}
$('#go').onclick=generate;$('#cancel').onclick=()=>{S.cancel=true;$('#allTxt').textContent='Cancelling…';};
// ---------- ZIP (store-only; MP4s are already compressed) ----------
const CT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u){let c=~0;for(let i=0;i<u.length;i++)c=CT[(c^u[i])&255]^(c>>>8);return(~c)>>>0;}
async function makeZip(items){const parts=[],cen=[],enc=new TextEncoder();let off=0;const d=new Date(),dt=((d.getFullYear()-1980)<<9|(d.getMonth()+1)<<5|d.getDate()),tm=(d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1);
 for(const it of items){const nm=enc.encode(it.name),crc=crc32(new Uint8Array(await it.blob.arrayBuffer())),sz=it.blob.size;
  const lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x800,true);lh.setUint16(10,tm,true);lh.setUint16(12,dt,true);lh.setUint32(14,crc,true);lh.setUint32(18,sz,true);lh.setUint32(22,sz,true);lh.setUint16(26,nm.length,true);
  const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x800,true);ch.setUint16(12,tm,true);ch.setUint16(14,dt,true);ch.setUint32(16,crc,true);ch.setUint32(20,sz,true);ch.setUint32(24,sz,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
  parts.push(lh.buffer,nm,it.blob);cen.push(ch.buffer,nm);off+=30+nm.length+sz;}
 const cs=cen.reduce((a,b)=>a+(b.byteLength??b.length),0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,items.length,true);e.setUint16(10,items.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
 return new Blob([...parts,...cen,e.buffer],{type:'application/zip'});}
$('#zip').onclick=async()=>{if(!S.res.length)return;$('#zip').disabled=true;try{const z=await makeZip(S.res),u=URL.createObjectURL(z),a=document.createElement('a');a.href=u;a.download='reels.zip';a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);}catch(e){say('ZIP failed: '+e.message+' (likely out of memory — download videos individually).');}$('#zip').disabled=false;};
window.addEventListener('beforeunload',e=>{if(S.res.length||S.busy){e.preventDefault();e.returnValue='';}});
renderGrid();

// Mobile: Share / Save button beside every video download link
;(()=>{
  const add=a=>{
    if(a.dataset.share||!a.href.startsWith("blob:")||!navigator.canShare)return;
    a.dataset.share="1";
    const b=document.createElement("button");
    b.type="button";b.textContent="📤 Share / Save";b.style.margin="6px";
    let file=null;
    fetch(a.href).then(r=>r.blob()).then(x=>{file=new File([x],a.download,{type:x.type.split(";")[0]});}).catch(()=>{});
    b.onclick=async()=>{
      if(!file)return alert("File tayyar ho rahi hai, dobara dabayein.");
      try{
        if(!navigator.canShare({files:[file]}))return alert("Is browser mein share nahi chalta. Link Chrome mein kholein.");
        await navigator.share({files:[file]});
      }catch(e){if(e.name!=="AbortError")alert("Share nahi hua: "+e.message);}
    };
    a.after(b);
  };
  new MutationObserver(()=>document.querySelectorAll("a[download]").forEach(add)).observe(document.body,{childList:true,subtree:true});
})();
