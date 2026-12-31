"""Add local unsaved-work protection and bound editor work."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(out):
    def one(a,b):
        nonlocal out
        assert out.count(a)==1,a[:150]
        out=out.replace(a,b,1)
    one("let editorHiddenCancel=false;",(ROOT/'src/mvr-editor-safety.js').read_text()+"\nlet editorHiddenCancel=false;")
    one("renderExtras();editorMobileSync();}","renderExtras();editorMobileSync();editorSafetySync();}")
    one("function checkpoint(){clearProjectLink();undo.push(copy());","function checkpoint(){clearProjectLink();editorEdited();undo.push(copy());")
    one("if(undo.length){clearProjectLink();redo.push(copy());","if(undo.length){clearProjectLink();editorEdited();redo.push(copy());")
    one("if(redo.length){clearProjectLink();undo.push(copy());","if(redo.length){clearProjectLink();editorEdited();undo.push(copy());")
    one("for(const id of [...projectConfigIds,'edMute'])E(id).addEventListener('change',clearProjectLink);","for(const id of [...projectConfigIds,'edMute'])E(id).addEventListener('change',()=>{clearProjectLink();editorEdited();});")
    one("E('edRate').value='2000000';clearProjectLink();render(false);","E('edRate').value='2000000';clearProjectLink();editorEdited();render(false);")
    one("E('edAspect').value=r<.85?'9:16':r>1.18?'16:9':'1:1';clearProjectLink();render(false);","E('edAspect').value=r<.85?'9:16':r>1.18?'16:9':'1:1';clearProjectLink();editorEdited();render(false);")
    one("clearProjectLink();status('Projeto verificado e recuperado.');","clearProjectLink();editorRecovered();status('Projeto verificado e recuperado.');")
    one("projectURL=null;const a=E('edProjectDownload');","projectURL=null;E('edProjectConfirm').hidden=true;const a=E('edProjectDownload');")
    # Keep partial-import failure visible instead of overwriting with a success message.
    one("let added=[];try{for(const f of files){if(assets.length>=50)throw Error('Limite de 50 ficheiros por sessão.');","let added=[],rejected=0;try{for(const f of files){if(assets.length>=50||clips.length+added.length>=500){rejected+=files.length-added.length-rejected;break;}")
    one("URL.revokeObjectURL(url);status(e.message);","URL.revokeObjectURL(url);rejected++;status(e.message);")
    one("status(`${added.length} vídeo(s) importado(s).`);}working=false;render();","status(`${added.length} vídeo(s) importado(s).`+(rejected?' · '+rejected+' ficheiro(s) recusado(s); formato inválido ou limite atingido.':''));}else if(rejected)status('Nenhum vídeo importado. Verifica o formato ou o limite de ficheiros.');working=false;render();")
    one("if(working||!clips[index])return;checkpoint();clips.splice(index+1,0,","if(working||!clips[index])return;if(clips.length>=500)return status('Limite de 500 segmentos por projeto.');checkpoint();clips.splice(index+1,0,")
    one("const c=clips[index],t=v.currentTime;if(!c||!validRange", "const c=clips[index],t=v.currentTime;if(clips.length>=500)return status('Limite de 500 segmentos por projeto.');if(!c||v.src!==c.asset.url||v.readyState<1||!validRange")
    # Duration does not change while editing controls are disabled during export.
    one("if(working||!clips.length)return;if(duration()>1800)", "if(working||!clips.length)return;const totalDuration=duration();if(totalDuration>1800)")
    one("(done+Math.max(0,player.currentTime-c.start)/(c.speed??1))/duration()", "(done+Math.max(0,player.currentTime-c.start)/(c.speed??1))/totalDuration")
    return out
