// Dirty-state warning is local and only active while a project is at risk.
// A download link is not evidence that the file has been saved to disk.
let editorDirty=false,editorWarnBound=false;
function editorLeave(e){if(working||(editorDirty&&clips.length)){e.preventDefault();e.returnValue='';}}
function editorSafetySync(){
 const needs=!!(working||(editorDirty&&clips.length));
 if(needs!==editorWarnBound){editorWarnBound=needs;window[needs?'addEventListener':'removeEventListener']('beforeunload',editorLeave);}
 const state=E('edProjectState'),message=!clips.length?'Sem projeto na sequência.':editorDirty?'Alterações ainda não guardadas.':'Projeto guardado ou recuperado de um ficheiro.';
 if(state.textContent!==message)state.textContent=message;
 E('edProjectConfirm').disabled=working;
}
function editorEdited(){editorDirty=true;E('edProjectConfirm').hidden=true;editorSafetySync();}
function editorRecovered(){editorDirty=false;E('edProjectConfirm').hidden=true;editorSafetySync();}
E('edProjectDownload').addEventListener('click',()=>{if(projectURL&&!working)E('edProjectConfirm').hidden=false;});
E('edProjectConfirm').onclick=()=>{if(!projectURL||working)return;editorRecovered();status('Cópia confirmada pelo utilizador.');};
