
const $ = id => document.getElementById(id);
const canvas = $("preview");
const ctx = canvas.getContext("2d");

let media = [];
let clips = [];
let musicFile = null;
let musicUrl = null;
let musicElement = null;
let playing = false;
let history = [];
let historyIndex = -1;
let previewTimer = null;

$("year").textContent = new Date().getFullYear();

function remember(){
  const state = clips.map(c=>({...c}));
  history = history.slice(0,historyIndex+1);
  history.push(state);
  if(history.length>30) history.shift();
  historyIndex = history.length-1;
}
function restore(state){
  clips = state.map(c=>({...c}));
  renderTimeline();
}
function undo(){
  if(historyIndex>0){historyIndex--;restore(history[historyIndex]);}
}
function redo(){
  if(historyIndex<history.length-1){historyIndex++;restore(history[historyIndex]);}
}
$("undoBtn").onclick=undo;
$("redoBtn").onclick=redo;

document.querySelectorAll(".navBtn").forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll(".navBtn").forEach(b=>b.classList.remove("active"));
    document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
    btn.classList.add("active");
    $(btn.dataset.page).classList.add("active");
  };
});

$("mediaInput").onchange=e=>{
  [...e.target.files].forEach(file=>{
    const url=URL.createObjectURL(file);
    const item={id:crypto.randomUUID(),file,url,name:file.name,type:file.type};
    media.push(item);
    addMediaToList(item);
  });
  e.target.value="";
};

function addMediaToList(item){
  const div=document.createElement("div");
  div.className="mediaItem";
  const name=document.createElement("span");
  name.textContent=item.name;
  const btn=document.createElement("button");
  btn.textContent="Add to Timeline";
  btn.onclick=()=>addClip(item);
  div.append(name,btn);
  $("mediaList").append(div);
}

function addClip(item){
  const clip={id:crypto.randomUUID(),itemId:item.id,name:item.name,
    type:item.type,start:0,end:3,duration:3,rotation:0,crop:"fit",speed:1};
  if(item.type.startsWith("video/")){
    const v=document.createElement("video");
    v.preload="metadata";
    v.src=item.url;
    v.onloadedmetadata=()=>{
      clip.duration=v.duration||3;
      clip.end=clip.duration;
      renderTimeline();
    };
  }
  clips.push(clip);
  remember();
  renderTimeline();
}

function getItem(clip){return media.find(m=>m.id===clip.itemId);}

function renderTimeline(){
  const box=$("timeline");
  box.innerHTML="";
  if(!clips.length){box.textContent="No clips yet. Add media from Media Library.";return;}
  clips.forEach((clip,index)=>{
    const div=document.createElement("div");
    div.className="clip";
    const top=document.createElement("div");
    top.className="clip-top";
    const title=document.createElement("strong");
    title.textContent=(index+1)+". "+clip.name;
    top.append(title);
    const settings=document.createElement("div");
    settings.className="clip-settings";

    function field(labelText,value,change,min,max,step){
      const label=document.createElement("label");
      label.textContent=labelText;
      const input=document.createElement("input");
      input.type="number";input.value=value;
      input.min=min;input.max=max;input.step=step;
      input.onchange=()=>{
        change(Number(input.value));
        remember();
      };
      label.append(input);settings.append(label);
    }

    if(clip.type.startsWith("video/")){
    field("Start (sec)",clip.start,v=>clip.start=Math.max(0,v),0,999,0.1);
    field("End (sec)",clip.end,v=>clip.end=Math.max(clip.start+0.1,v),0.1,999,0.1);
    }else{
      field("Duration (sec)",clip.duration,v=>{clip.duration=Math.max(0.5,v);clip.end=clip.duration;},0.5,60,0.5);
    }

    const actions=document.createElement("div");
    actions.className="clip-actions";
    const buttons=[
      ["Preview",()=>previewClip(clip)],
      ["Split at midpoint",()=>splitClip(clip)],
      ["Move Up",()=>moveClip(index,-1)],
      ["Move Down",()=>moveClip(index,1)],
      ["Duplicate",()=>{clips.splice(index+1,0,{...clip,id:crypto.randomUUID()});remember();renderTimeline();}],
      ["Remove",()=>removeClip(index)]
    ];
    buttons.forEach(([text,fn])=>{
      const b=document.createElement("button");b.textContent=text;b.onclick=fn;actions.append(b);
    });
    div.append(top,settings,actions);box.append(div);
  });
}

function splitClip(clip){
  const mid=(clip.start+clip.end)/2;
  if(mid-clip.start<0.1||clip.end-mid<0.1)return alert("Clip is too short to split.");
  const second={...clip,id:crypto.randomUUID(),start:mid};
  clip.end=mid;
  clips.splice(clips.indexOf(clip)+1,0,second);
  remember();renderTimeline();
}
function moveClip(index,delta){
  const next=index+delta;
  if(next<0||next>=clips.length)return;
  [clips[index],clips[next]]=[clips[next],clips[index]];
  remember();renderTimeline();
}
function removeClip(index){
  clips.splice(index,1);remember();renderTimeline();
}

let activePreview=null, busy=false;
const SIZES={"9:16":[720,1280],"16:9":[1280,720],"1:1":[1080,1080],"4:5":[864,1080]};
function setSize(){
  [canvas.width,canvas.height]=SIZES[$("ratio").value];
}
function previewClip(clip){ if(busy)return; stopPreview(); activePreview=clip; drawClipFrame(clip); }
let P={t:1,d:2}, logo=null;
const V=id=>$(id).value;
function place(pos,w,h){
  const W=canvas.width,H=canvas.height,m=40;
  return {tl:[m,m],tr:[W-w-m,m],c:[(W-w)/2,(H-h)/2],bl:[m,H-h-m],br:[W-w-m,H-h-m]}[pos];
}
function drawOverlay(){
  const W=canvas.width,H=canvas.height;
  if(logo){
    const w=W*V("logoSize")/100, h=w*logo.naturalHeight/logo.naturalWidth;
    ctx.drawImage(logo,...place(V("logoPos"),w,h),w,h);
  }
  const s=V("sticker");
  if(s){
    const z=Number(V("stickerSize"))||120;
    ctx.font=z+"px sans-serif";ctx.textAlign="left";ctx.textBaseline="top";
    ctx.fillText(s,...place(V("stickerPos"),ctx.measureText(s).width,z));
    ctx.textBaseline="alphabetic";
  }
  const text=V("overlayText"); if(!text)return;
  const size=Number(V("fontSize"))||48, style=V("textStyle"), anim=V("textAnim"), a=Math.min(1,P.t/0.6);
  let y={top:size+60,center:H/2,bottom:H-80}[V("textPosition")];
  ctx.save();
  ctx.font=`bold ${size}px ${V("fontFamily")}`;ctx.textAlign="center";
  if(anim==="fade")ctx.globalAlpha=a;
  if(anim==="slide")y+=(1-a)*80;
  const shown=anim==="type"?text.slice(0,Math.ceil(text.length*Math.min(1,P.t/1.2))):text;
  const tw=Math.min(W-60,ctx.measureText(shown).width);
  if(style==="box"){ctx.fillStyle="#000a";ctx.fillRect((W-tw)/2-20,y-size,tw+40,size*1.35);}
  if(style==="outline"){ctx.lineWidth=size/8;ctx.strokeStyle="#000";ctx.lineJoin="round";ctx.strokeText(shown,W/2,y,W-60);}
  if(style==="neon"){ctx.shadowColor=V("fontColor");ctx.shadowBlur=30;}
  ctx.fillStyle=V("fontColor");ctx.fillText(shown,W/2,y,W-60);
  ctx.restore();
}
function drawSource(source){
  const W=canvas.width,H=canvas.height;
  const w=source.videoWidth||source.naturalWidth, h=source.videoHeight||source.naturalHeight;
  const angle=Number(V("rotation")), side=angle%180!==0, bw=side?H:W, bh=side?W:H, mode=V("crop");
  const tr=V("transition"), edge=Math.max(0,Math.min(1,P.t/0.5,(P.d-P.t)/0.5));
  let zoom=V("zoom")/100, dx=0;
  if(V("motion")==="in")zoom*=1+0.15*Math.min(1,P.t/P.d);
  if(V("motion")==="out")zoom*=1.15-0.15*Math.min(1,P.t/P.d);
  if(tr==="zoom")zoom*=1+(1-edge)*0.3;
  if(tr==="slide")dx=(1-Math.min(1,P.t/0.5))*W;
  ctx.fillStyle=V("bgColor");ctx.fillRect(0,0,W,H);
  const look=`${V("filter")==="none"?"":V("filter")} brightness(${V("bright")}%) contrast(${V("contrast")}%) saturate(${V("saturate")}%)`;
  const paint=(scale,filter)=>{
    ctx.save();ctx.translate(W/2+dx,H/2);ctx.rotate(angle*Math.PI/180);
    if(V("flip")==="h")ctx.scale(-1,1);
    if(V("flip")==="v")ctx.scale(1,-1);
    ctx.filter=filter;
    ctx.drawImage(source,-w*scale/2,-h*scale/2,w*scale,h*scale);
    ctx.restore();
  };
  if(mode==="blur")paint(Math.max(bw/w,bh/h)*1.1,look+" blur(25px) brightness(0.6)");
  paint((mode==="fill"?Math.max:Math.min)(bw/w,bh/h)*zoom,look);
  drawOverlay();
  if((tr==="fade"||tr==="white")&&edge<1){
    ctx.globalAlpha=1-edge;ctx.fillStyle=tr==="fade"?"#000":"#fff";ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
  }
}
function loadImage(url){ const img=new Image(); img.src=url; return img.decode().then(()=>img); }
function loadVideo(url,start){
  return new Promise((resolve,reject)=>{
    const v=document.createElement("video");
    v.preload="auto"; v.playsInline=true;
    v.onerror=()=>reject(new Error("Video file could not be opened."));
    v.onloadeddata=()=>{
      if(!start)return resolve(v);
      v.onseeked=()=>resolve(v); v.currentTime=start;
    };
    v.src=url;
  });
}
async function drawClipFrame(clip){
  const item=getItem(clip); if(!item)return;
  P={t:1,d:2};
  drawSource(item.type.startsWith("image/")?await loadImage(item.url):await loadVideo(item.url,clip.start+0.01));
}
let run=0;
async function playClip(clip,alive,audio){
  const item=getItem(clip); if(!item)return;
  if(item.type.startsWith("image/")){
    const img=await loadImage(item.url), t=performance.now();
    while(alive()&&performance.now()-t<clip.duration*1000){
      P={t:(performance.now()-t)/1000,d:clip.duration}; drawSource(img); await new Promise(r=>setTimeout(r,33));
    }
    return;
  }
  const v=await loadVideo(item.url,clip.start);
  v.playbackRate=Number($("speed").value);
  if(audio){
    const gain=audio.ac.createGain(); gain.gain.value=Number($("videoVolume").value);
    audio.ac.createMediaElementSource(v).connect(gain); gain.connect(audio.out);
  }else v.volume=Number($("videoVolume").value);
  await v.play();
  while(alive()&&v.currentTime<clip.end&&!v.ended){
    P={t:(v.currentTime-clip.start)/v.playbackRate,d:(clip.end-clip.start)/v.playbackRate}; drawSource(v); await new Promise(r=>setTimeout(r,33));
  }
  v.pause();
}
$("playBtn").onclick=async()=>{
  if(busy)return;
  if(!clips.length)return alert("Add clips first.");
  stopPreview();
  const id=run, alive=()=>id===run;
  if(musicElement){musicElement.currentTime=0;musicElement.volume=Number($("musicVolume").value);musicElement.play().catch(()=>{});}
  for(const clip of clips){ if(!alive())return; activePreview=clip; await playClip(clip,alive); }
  if(alive())stopPreview();
};
$("pauseBtn").onclick=stopPreview;
function stopPreview(){run++;if(musicElement)musicElement.pause();}
$("ratio").onchange=()=>{if(busy)return;setSize();if(activePreview&&!busy)drawClipFrame(activePreview);};

$("overlayText").oninput=()=>{if(activePreview&&!busy)drawClipFrame(activePreview);};
["fontSize","fontColor","textPosition","filter","rotation","crop"].forEach(id=>{
  $(id).onchange=()=>{if(activePreview&&!busy)drawClipFrame(activePreview);};
});

$("audioInput").onchange=e=>{
  const file=e.target.files[0];
  if(!file)return;
  if(musicUrl)URL.revokeObjectURL(musicUrl);
  musicFile=file;musicUrl=URL.createObjectURL(file);
  musicElement=new Audio(musicUrl);
  $("audioStatus").textContent="Selected: "+file.name;
};

async function renderVideo(items,filename,box){
  if(!window.MediaRecorder||!canvas.captureStream)throw new Error("Export is not supported in this browser.");
  stopPreview(); setSize();
  const ac=new AudioContext(), out=ac.createMediaStreamDestination();
  await ac.resume();
  const stream=canvas.captureStream(30);
  out.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
  let music=null;
  if(musicUrl){
    music=new Audio(musicUrl); music.loop=true;
    const gain=ac.createGain(); gain.gain.value=Number($("musicVolume").value);
    ac.createMediaElementSource(music).connect(gain); gain.connect(out);
  }
  const mime=["video/mp4;codecs=avc1.640028,mp4a.40.2","video/mp4","video/webm;codecs=vp8,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
  const ext=mime&&mime.startsWith("video/mp4")?"mp4":"webm";
  const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6000000});
  const chunks=[];
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  const stopped=new Promise(r=>rec.onstop=r);
  try{
    ctx.fillStyle="#000";ctx.fillRect(0,0,canvas.width,canvas.height);
    rec.start();
    if(music)await music.play().catch(()=>{});
    for(const clip of items)await playClip(clip,()=>true,{ac,out});
  }finally{
    if(music)music.pause();
    if(rec.state!=="inactive"){rec.stop();await stopped;}
    stream.getTracks().forEach(t=>t.stop());
    await ac.close();
  }
  const blob=new Blob(chunks,{type:mime});
  if(!blob.size)throw new Error("Export failed. Please try again.");
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob); link.download=filename+"."+ext;
  link.textContent="⬇ Download "+link.download;
  box.append(link);
}
function lock(on){busy=on;["exportBtn","playBtn","ratio"].forEach(id=>$(id).disabled=on);}
$("exportBtn").onclick=async()=>{
  if(!clips.length)return alert("Add media to timeline first.");
  document.querySelector('[data-page="editor"]').click();
  lock(true); $("exportBtn").textContent="Exporting...";
  $("exportDownloads").innerHTML="";
  try{
    await renderVideo(clips,"moazzam-studio-video",$("exportDownloads"));
    $("exportDownloads").scrollIntoView({behavior:"smooth",block:"center"});
  }catch(e){alert(e.message||"Export failed.");}
  lock(false); $("exportBtn").textContent="Export Video";
};

$("saveProjectBtn").onclick=()=>{
  const data={version:1,clips:clips.map(c=>({...c}))};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="moazzam-studio-project.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$("loadProjectBtn").onclick=()=>$("projectInput").click();
$("projectInput").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    alert("Add the same files to the Media Library first; matching clips will be loaded.");
    clips=data.clips.map(c=>{const m=media.find(x=>x.name===c.name);return m&&{...c,itemId:m.id};}).filter(Boolean);
    remember();renderTimeline();
  }catch{alert("Invalid project file.");}
};

setSize();
renderTimeline();
remember();
const redraw=()=>{if(activePreview&&!busy)drawClipFrame(activePreview);};
document.querySelectorAll(".pro input:not([type=file]), .pro select").forEach(el=>el.oninput=redraw);
$("logoInput").onchange=async e=>{
  const f=e.target.files[0];
  logo=f?await loadImage(URL.createObjectURL(f)):null; redraw();
};
$("logoRemove").onclick=()=>{logo=null;$("logoInput").value="";redraw();};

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
