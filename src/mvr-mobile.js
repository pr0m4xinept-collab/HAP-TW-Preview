// Capability detection, not browser-name assumptions. Never request permissions automatically.
function mvrMobileDevice(){return matchMedia('(pointer:coarse) and (max-width:1100px)').matches;}
function mvrCaptureCaps(){
 const secure=window.isSecureContext===true, media=navigator.mediaDevices, recorder=typeof window.MediaRecorder==='function';
 return {screen:secure&&recorder&&typeof media?.getDisplayMedia==='function',audio:secure&&recorder&&typeof media?.getUserMedia==='function',folder:secure&&typeof window.showDirectoryPicker==='function',pip:!!window.documentPictureInPicture};
}
function mvrMobileRefresh(){
 const caps=mvrCaptureCaps(),mobile=mvrMobileDevice(),mode=$('mode').value;
 const blocked=mode==='video'?!caps.screen:!caps.audio;
 const show=mobile||!caps.screen;
 $('mvrMobileSupport').hidden=!show;
 $('mvrScreenOK').hidden=!caps.screen;
 $('mvrScreenUnavailable').hidden=caps.screen;
 $('mvrAudioUnavailable').hidden=caps.audio;
 $('mvrMobileBackground').hidden=!mobile;
 $('mvrDiskUnavailable').hidden=caps.folder;
 $('mvrPipUnavailable').hidden=caps.pip;
 $('mvrMobileAudio').disabled=!caps.audio||phase!=='idle'||busy||saveDiskBusy||assemblyPending||directPickerBusy||gifBusy;
 $('mvrMobileImport').disabled=!qualityCanRun();
 if(phase==='idle'&&blocked)$('choose').disabled=true;
 if(!caps.folder)$('directFolder').disabled=true;
 if(!caps.pip)$('floatingPolicy').disabled=true;
 // Keep the original video settings and stored profile intact; unavailable sources stay clearly disabled.
 if(mode==='video'&&!caps.screen){for(const id of ['captureType','cameraEnabled','cameraDevice','essentialCam','essentialSys','essentialBackground'])$(id).disabled=true;}
}
function mvrMobileBind(){
 $('mvrMobileImport').onclick=()=>$('edOpen').click();
 $('mvrMobileAudio').onclick=()=>{
  if(phase!=='idle'||!mvrCaptureCaps().audio||$('mvrMobileAudio').disabled)return;
  $('mode').value='audio';$('mic').checked=true;
  $('mode').dispatchEvent(new Event('change',{bubbles:true}));
  // A separate deliberate click on Select source triggers the browser microphone prompt.
  $('choose').scrollIntoView({block:'center'});$('choose').focus({preventScroll:true});
 };
 window.addEventListener('resize',()=>{if(phase==='idle')updateControls();},{passive:true});
}
