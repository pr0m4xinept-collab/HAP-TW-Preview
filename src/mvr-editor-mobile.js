function editorCaps(){
 return {video:typeof window.MediaRecorder==='function'&&typeof MediaRecorder.isTypeSupported==='function'&&typeof HTMLCanvasElement.prototype.captureStream==='function',audio:typeof(window.AudioContext||window.webkitAudioContext)==='function'};
}
function editorMobileSync(){
 const caps=editorCaps(),mobile=mvrMobileDevice();
 E('edMobileTools').hidden=!mobile;
 E('edNoExport').hidden=caps.video;
 E('edNoAudio').hidden=!caps.video||caps.audio||E('edMute').checked;
 E('edMobileLight').disabled=working;
 E('edMobileSource').disabled=working||!clips[index]||!v.videoWidth||!v.videoHeight;
 if(!caps.video||(!caps.audio&&!E('edMute').checked))E('edExport').disabled=true;
}
E('edMobileLight').onclick=()=>{
 if(working)return;
 E('edSize').value='480';E('edFPS').value='24';E('edRate').value='2000000';clearProjectLink();render(false);
};
E('edMobileSource').onclick=()=>{
 if(working||!v.videoWidth||!v.videoHeight)return;
 const r=v.videoWidth/v.videoHeight;
 E('edAspect').value=r<.85?'9:16':r>1.18?'16:9':'1:1';clearProjectLink();render(false);
};
v.addEventListener('loadedmetadata',editorMobileSync);
E('edMute').addEventListener('change',()=>render(false));
let editorHiddenCancel=false;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&mvrMobileDevice()&&abort){editorHiddenCancel=true;abort.abort();}
});
