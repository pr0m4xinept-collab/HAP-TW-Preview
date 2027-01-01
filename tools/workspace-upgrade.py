"""Add labelled editor sections and preserve previous exports as clearly labelled copies."""
def recorder(out):
    def one(a,b):
        nonlocal out
        assert out.count(a)==1,(a[:120],out.count(a))
        out=out.replace(a,b,1)
    # Reorder intact controls: clips first, effects next, output last. No changes to handlers.
    a=out.index('<details id="edFxPanel"')
    b=out.index('</details>',a)+len('</details>')
    effects=out[a:b]
    out=out[:a]+out[b:]
    one('<div class="ed-timeline-block">','<div class="ed-workspace-nav" aria-label="Áreas do editor"><button type="button" data-ed-go="edWorkspaceClips">Segmentos</button><button type="button" data-ed-go="edFxPanel">Imagem e texto</button><button type="button" data-ed-go="edWorkspaceProject">Projeto</button><button type="button" data-ed-go="edWorkspaceOutput">Exportação</button></div><div class="ed-workspace-section" id="edWorkspaceClips"><h3>Montagem e cortes</h3><div class="ed-timeline-block">')
    # Extract the portable-project controls and move them into their own section.
    a=out.index('<div class="edrow ed-tools-extra">\n <button type="button" id="edProjectSave">')
    b=out.index('</div>',a)+len('</div>')
    projects=out[a:b]
    out=out[:a]+out[b:]
    # Move mobile quality helpers and capability notes to output, not the clip controls.
    a=out.index('<div id="edCapability"')
    b=out.index('<label for="edList">',a)
    caps=out[a:b]
    out=out[:a]+out[b:]
    marker='<div class="edrow"><label>Resolução <select id="edSize"'
    one(marker,'</div>'+effects+'<div class="ed-workspace-section" id="edWorkspaceProject"><h3>Guardar e recuperar projeto</h3>'+projects+'</div><div class="ed-workspace-section" id="edWorkspaceOutput"><h3>Exportar vídeo</h3>'+caps+marker)
    one('<a id="edDownload" hidden>Descarregar resultado</a>','<p id="edPreviousExport" hidden role="status">O vídeo abaixo é da exportação anterior. Exporta novamente para incluir as alterações.</p><a id="edDownload" hidden>Descarregar resultado</a></div>')
    one("function editorEdited(){editorDirty=true;","function editorEdited(){if(outURL)E('edPreviousExport').hidden=false;editorDirty=true;")
    one("a.hidden=false;E('edProgress').value=1;status('Exportação concluída.","a.hidden=false;E('edPreviousExport').hidden=true;E('edProgress').value=1;status('Exportação concluída.")
    one("outURL=null;E('edDownload').hidden=true;","outURL=null;E('edPreviousExport').hidden=true;E('edDownload').hidden=true;")
    one("E('edExport').onclick=()=>{E('edProgress')","dialog.querySelectorAll('[data-ed-go]').forEach(b=>b.onclick=()=>{const dest=E(b.dataset.edGo);if(dest.tagName==='DETAILS')dest.open=true;dest.scrollIntoView({block:'start',behavior:'instant'});});\nE('edExport').onclick=()=>{E('edProgress')")
    return out
