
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

    field("Start (sec)",clip.start,v=>clip.start=Math.max(0,v),0,999,0.1);
    field("End (sec)",clip.end,v=>clip.end=Math.max(clip.start+0.1,v),0.1,999,0.1);
    if(clip.type.startsWith("image/")){
      field("Duration (sec)",clip.duration,v=>{clip.duration=Math.max(0.5,v);clip.end=clip.duration;},0.5,60,0.5);
    }

    const actions=document.createElement("div");
    actions.className="clip-actions";
    const buttons=[
      ["Preview",()=>previewClip(clip)],
      ["Split at midpoint",()=>splitClip(clip)],
      ["Move Up",()=>moveClip(index,-1)],
      ["Move Down",()=>moveClip(index,1)],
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

let activePreview=null;
function previewClip(clip){
  activePreview=clip;
  drawClipFrame(clip,0);
}
function drawBackground(){
  ctx.fillStyle="#05070d";
  ctx.fillRect(0,0,canvas.width,canvas.height);
}
function drawOverlay(){
  const text=$("overlayText").value;
  if(!text)return;
  ctx.fillStyle=$("fontColor").value;
  ctx.font=`bold ${Number($("fontSize").value)||48}px Arial`;
  ctx.textAlign="center";
  let y=canvas.height-55;
  if($("textPosition").value==="top")y=75;
  if($("textPosition").value==="center")y=canvas.height/2;
  ctx.fillText(text,canvas.width/2,y,canvas.width-60);
}
function drawSource(source,clip){
  drawBackground();
  const rotation=Number(clip?.rotation ?? $("rotation").value)||0;
  const crop=clip?.crop || $("crop").value;
  const w=source.videoWidth||source.naturalWidth||canvas.width;
  const h=source.videoHeight||source.naturalHeight||canvas.height;
  ctx.save();
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.rotate(rotation*Math.PI/180);
  let dw=canvas.width,dh=canvas.height;
  if(crop==="fit"){
    const ratio=Math.min(canvas.width/w,canvas.height/h);
    dw=w*ratio;dh=h*ratio;
  }else{
    const ratio=Math.max(canvas.width/w,canvas.height/h);
    dw=w*ratio;dh=h*ratio;
  }
  ctx.filter=$("filter").value;
  ctx.drawImage(source,-dw/2,-dh/2,dw,dh);
  ctx.restore();
  ctx.filter="none";
  drawOverlay();
}
function drawClipFrame(clip,time){
  const item=getItem(clip);
  if(!item)return;
  if(item.type.startsWith("image/")){
    const img=new Image();
    img.onload=()=>drawSource(img,clip);
    img.src=item.url;
  }else{
    const video=document.createElement("video");
    video.src=item.url;video.muted=true;
    video.onloadedmetadata=()=>{
      video.currentTime=Math.min(clip.start+time,clip.end);
      video.onseeked=()=>drawSource(video,clip);
    };
  }
}

$("playBtn").onclick=async()=>{
  if(!clips.length)return alert("Add clips first.");
  stopPreview();
  playing=true;
  let index=0;
  async function next(){
    if(!playing||index>=clips.length){playing=false;return;}
    const clip=clips[index];
    const item=getItem(clip);
    const duration=item.type.startsWith("image/")?clip.duration:Math.max(.1,clip.end-clip.start);
    if(item.type.startsWith("image/")){
      drawClipFrame(clip,0);
      previewTimer=setTimeout(()=>{index++;next();},duration*1000);
    }else{
      const video=document.createElement("video");
      video.src=item.url;video.muted=true;video.playbackRate=Number($("speed").value);
      video.onloadedmetadata=async()=>{
        video.currentTime=clip.start;
        video.onseeked=async()=>{
          const stream=canvas.captureStream(25);
          const draw=()=>{
            if(!playing)return;
            drawSource(video,clip);
            if(video.currentTime>=clip.end){video.pause();index++;next();return;}
            requestAnimationFrame(draw);
          };
          await video.play();
          draw();
        };
      };
    }
  }
  next();
};
$("pauseBtn").onclick=stopPreview;
function stopPreview(){playing=false;clearTimeout(previewTimer);}

$("overlayText").oninput=()=>{if(activePreview)drawClipFrame(activePreview,0);};
["fontSize","fontColor","textPosition","filter","rotation","crop"].forEach(id=>{
  $(id).onchange=()=>{if(activePreview)drawClipFrame(activePreview,0);};
});

$("audioInput").onchange=e=>{
  const file=e.target.files[0];
  if(!file)return;
  if(musicUrl)URL.revokeObjectURL(musicUrl);
  musicFile=file;musicUrl=URL.createObjectURL(file);
  musicElement=new Audio(musicUrl);
  $("audioStatus").textContent="Selected: "+file.name;
};

async function renderVideo(items,duration,filename){
  if(!window.MediaRecorder||!canvas.captureStream)throw new Error("WebM export is not supported in this browser.");
  const stream=canvas.captureStream(30);
  let audioContext=null;
  let recorderStream=stream;
  let audioSource=null;
  let destination=null;

  if(musicFile){
    audioContext=new AudioContext();
    destination=audioContext.createMediaStreamDestination();
    audioSource=audioContext.createMediaElementSource(musicElement);
    const musicGain=audioContext.createGain();
    musicGain.gain.value=Number($("musicVolume").value);
    audioSource.connect(musicGain);
    musicGain.connect(destination);
    const videoGain=audioContext.createGain();
    const silentSource=audioContext.createMediaStreamSource(new MediaStream());
    void silentSource;
    destination.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
  }

  const mime=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
  const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:{});
  const chunks=[];
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  const stopped=new Promise(resolve=>recorder.onstop=resolve);
  recorder.start();
  const started=performance.now();
  let audioStarted=false;

  try{
    for(const clip of items){
      const item=getItem(clip);
      if(!item)continue;
      const seconds=item.type.startsWith("image/")?clip.duration:Math.max(.1,clip.end-clip.start);
      if(item.type.startsWith("image/")){
        const img=new Image();
        img.src=item.url;
        await img.decode();
        const frames=Math.ceil(seconds*30);
        for(let i=0;i<frames;i++){
          drawSource(img,clip);
          await new Promise(r=>setTimeout(r,1000/30));
        }
      }else{
        const video=document.createElement("video");
        video.src=item.url;video.muted=true;video.playbackRate=Number($("speed").value);
        await new Promise((resolve,reject)=>{
          video.onloadedmetadata=resolve;video.onerror=reject;
        });
        video.currentTime=clip.start;
        await new Promise(resolve=>video.onseeked=resolve);
        await video.play();
        while(video.currentTime<clip.end&&!video.ended){
          drawSource(video,clip);
          await new Promise(r=>requestAnimationFrame(r));
        }
        video.pause();
      }
      if(musicElement&&!audioStarted){
        musicElement.currentTime=0;
        musicElement.volume=Number($("musicVolume").value);
        await musicElement.play().catch(()=>{});
        audioStarted=true;
      }
    }
  }finally{
    if(musicElement)musicElement.pause();
    recorder.stop();
    await stopped;
    if(audioContext)await audioContext.close();
    stream.getTracks().forEach(t=>t.stop());
  }
  const blob=new Blob(chunks,{type:"video/webm"});
  if(!blob.size)throw new Error("Export failed. Please try again.");
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;link.download=filename;
  link.textContent="Download "+filename;
  $("exportDownloads").append(link);
}

$("exportBtn").onclick=async()=>{
  if(!clips.length)return alert("Add media to timeline first.");
  const btn=$("exportBtn");
  btn.disabled=true;btn.textContent="Exporting...";
  $("exportDownloads").innerHTML="";
  try{
    await renderVideo(clips,0,"moazzam-studio-video.webm");
  }catch(error){alert(error.message||"Export failed.");}
  btn.disabled=false;btn.textContent="Export Video";
};

$("saveProjectBtn").onclick=()=>{
  const data={version:1,clips:clips.map(c=>({...c}))};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="moazzam-studio-project.json";a.click();
  URL.revokeObjectURL(url);
};
$("loadProjectBtn").onclick=()=>$("projectInput").click();
$("projectInput").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    alert("Project settings loaded only when matching media is already in your current Media Library.");
    clips=data.clips.filter(c=>getItem(c));
    remember();renderTimeline();
  }catch{alert("Invalid project file.");}
};

$("bulkCreateBtn").onclick=async()=>{
  const files=[...$("bulkInput").files];
  if(!files.length)return alert("Upload images first.");
  const count=Math.max(1,Math.min(20,Number($("bulkCount").value)||1));
  const size=Math.max(1,Number($("groupSize").value)||3);
  const seconds=Math.max(1,Number($("bulkDuration").value)||3);
  const groups=Array.from({length:count},(_,i)=>files.slice(i*size,(i+1)*size)).filter(g=>g.length);
  $("bulkDownloads").innerHTML="";
  $("bulkStatus").textContent="Creating videos...";
  try{
    for(let i=0;i<groups.length;i++){
      const group=groups[i];
      const temp=group.map((file,j)=>{
        const item={id:"bulk-"+i+"-"+j,url:URL.createObjectURL(file),type:file.type,name:file.name};
        media.push(item);
        return {id:crypto.randomUUID(),itemId:item.id,name:item.name,type:item.type,start:0,end:seconds,duration:seconds};
      });
      await renderVideo(temp,0,`bulk-video-${i+1}.webm`);
    }
    $("bulkStatus").textContent="Bulk videos created. Download them below.";
  }catch(error){$("bulkStatus").textContent=error.message||"Bulk export failed.";}
};
remember();
