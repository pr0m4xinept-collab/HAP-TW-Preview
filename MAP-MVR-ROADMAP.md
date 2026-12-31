# TW HAP Tactical Suite — Plano de continuidade: mapa e editor MVR

Checkpoint: A.113 RC14 Unified FIX7 publicada; FIX8 em desenvolvimento (31/12/2026).
Responsável do produto: Pr0m4xine. Objetivo: dois módulos sólidos, integrados, incrementais, sem sacrificar dados ou funções existentes.

## 1. Contrato de continuidade

- A107 oficial é intocável nesta fase. A Preview é o ambiente de validação; não confundir beta funcional com alojamento privado.
- Bases originais imutáveis: RC13 FIX6 (assets/index.html) e MVR V3.35 (modules/mvr/recorder.html), verificadas por SHA-256. Alterações por build aditivo, módulos pequenos e testes.
- Cada entrega tem checkpoint, lista de alterações e regressões, branch de backup da última Preview publicada e promoção explícita apenas após CI verde. Nunca apagar configurações, relações, anotações ou gravações para resolver um erro.
- Guardar o mapa e os vídeos localmente; nenhum envio de gravações ou planos privados para GitHub. Separar fontes do jogo, dados locais do jogador e dados partilhados.
- Distinguir resultados de testes sintéticos, observações de dados públicos e testes físicos de utilizadores. Não prometer atualização em tempo real, correção de glitches ou segurança de produção sem verificação.

## 2. Auditoria da arquitetura atual

| Área | Base existente | Limitação/prioridade |
|---|---|---|
| Mapa: origem | Parsing e validação de IDs/coordenadas, checksum e idade dos ficheiros do espelho, proteção por mundo, alternativa manual | P0: distinguir data de publicação de cada fonte, data da aquisição e atualização real; espelho pode estar desatualizado, não é uma API em tempo real |
| Mapa: identidade | Jogadores e aldeias por ID, atualização de propriedade, preservação das etiquetas e seleções locais | P0: comparação de filiação tribal por jogador entre snapshots, nunca inferir saída pela mera ausência |
| Mapa: histórico | Comparação de proprietários e pontos, importação de ficheiros anteriores | P1: histórico rotativo de snapshots validados; pré-refresh atualmente substitui o mesmo backup, não é histórico permanente |
| Mapa: desenho | Elementos vetoriais em coordenadas do mundo, zoom, estilos e persistência | P1: medir fluidez, edição por múltiplos objetos, camadas independentes, undo/redo e exportação com escala/legenda; preservar todos os desenhos |
| Mapa: desempenho | Índice espacial, desenho via requestAnimationFrame, cache do minimapa | P1: medir p95 de renderização, memória e latência de pesquisa com 10k/50k/100k aldeias sintéticas, depois com mundo público e hardware real; objetivo inicial p95 inferior a 33 ms no dispositivo de teste, não uma medição atual |
| Editor | Corte não destrutivo, sequência/reordenação, volume e velocidade por segmento, undo/redo, exportação em vários formatos de quadro | P0: projeto em memória perde-se ao recarregar ou fechar; projeto portátil com media incluído e restauração validada |
| Gravador | Captura nativa, composição quando necessária, perfil 720p/30 conservador, proteção de frames e contador de interrupções | P0: confirmar glitches/acoplamento A/V em capturas reais; testes atuais usam vídeo sintético |
| Exportação | MediaRecorder em tempo real, limite de duração e de memória | P1: aviso explícito sobre manter separador ativo, recuperação de interrupções, medição de A/V e frames em vídeos de 10/30 min; avaliar WebCodecs apenas com deteção de capacidade e alternativa compatível |
| Integração | Aparência e idioma partilhados, navegação reutiliza separador, créditos comuns | P2: exportação voluntária de plano/mapa para editor, sem envio automático; traduções ainda parciais |
| Segurança | Código de portal privado e testes simulados existentes | Bloqueio de beta privada: Supabase/Cloudflare, sessões, revogação, recuperação, alojamento real e rotina de backup ainda não validados na produção; Preview pública não implementa login efetivo |

## 3. FIX8 — primeiro incremento

- Histórico de mudança de tribo integrado no comparador: entradas, saídas, transferências e relações por confirmar; identidade por ID, deduplicação por jogador; perímetro usa aldeias de qualquer snapshot; não inventa eventos ou horários.
- Projeto local .mvrproject v1: manifest versionado, sequência, media original, recortes, velocidade, volume e parâmetros de exportação. Verificação SHA-256 de cabeçalho e conteúdo em blocos; tamanho máximo 512 MiB de media, 50 fontes, 500 segmentos. Abre somente após verificar todos os dados e metadados; confirma antes de substituir a sequência. Deteta corrupção acidental, não é autenticação nem cifragem. Conservar cópia privada. Não é autosave.
- Testes de importação após recarregar, corrupção de cabeçalho/conteúdo, exportação de vídeo sintético e histórico com fixture; confirmar CI antes de publicar.

## 4. Fases e critérios de aceitação

### P0 — estabilizar
1. FIX8 e testes de regressão. Paridade de funcionalidades; preservação de dados e originais.
2. Captura física: no portátil de referência Windows 10/GTX 1050 Ti, Edge/Chrome e Opera GX; 10 e 30 minutos, captura nativa de janela/aba/ecrã e composição com áudio, micro e webcam quando disponíveis. Fazer gravação da navegação e zoom do mapa. Registar modo, resolução, fps solicitados, resolução efetiva, estado de tracks, frames observados, interrupções, duração, uso de CPU/memória e erros; comparar o vídeo final, áudio e sincronização. Se falhar, preservar gravação utilizável e devolver diagnóstico; nunca afirmar que foi corrigido sem validar.
3. Verificar no mundo PTc1 e num outro mundo: informação real recente, troca de aldeia, tribo e mundo, manter relações, cores e notas, offline e quota cheia. Teste manual com cópia de dados públicos e backup do utilizador, nunca dados privados como fixture.

### P1 — mapa de inteligência persistente
- Histórico local limitado com retenção configurável, pelo menos último snapshot validado e um anterior, rotação atómica e recuperação offline. Estado de cada ficheiro (aldeias, jogadores, tribos, conquistas), mesma origem/mundo, instante e validade. Identificar atualizações antigas, incompletas e relógios incoerentes sem substituir snapshot bom.
- Painel de mudanças por jogador/aldeia/tribo (donos, pontos, entradas/saídas) e filtros explícitos por período e continente. Articular as estatísticas com o perfil principal, sem alterar a intenção diplomática definida pelo utilizador.
- UX de seleção individual, localização da aldeia atual, pesquisa rápida e camadas estratégicas editáveis. Exportação/importação e backup de estratégia com preview, sem destruir bases existentes e sem misturar mundos.
- Benchmark de pan, zoom, minimapa, filtro e memória; limitar renderizações e trabalho de pesquisa síncrono de acordo com medições; validar precisão dos continentes e coordenadas. Não alterar símbolos de aldeias/diplomacia como consequência da aparência.

### P1 — editor de vídeo sólido
- Próximo incremento após projeto portátil: reprodução contínua da sequência (transições entre segmentos e playhead global), reordenação por arrastar com alternativa de teclado, marcações de tempo, atalhos, recuperação de projeto local opcional com quota e rotação. Exportação local continua independente da captura.
- Medir saída/frames e A/V em cada combinação de fps, taxa de bits, velocidade e resolução; tratar erros de decodificação ou falta de recursos, pausar/cancelar exportação com segurança. Limites e progressos visíveis; não sobrescrever fontes.
- Autoguardado do projeto distinto das gravações existentes em IndexedDB; confirmar recuperação real antes de habilitar por defeito, nunca remover biblioteca de gravações.

### P2 — aprofundamento, após P0/P1
- Editor: texto/legendas, formas/setas, fades/transições, formas de onda e faixas de áudio, correção de cor ajustável, mosaico/ocultação local de informação sensível, exportação compatível com codecs disponíveis. Cada função deve beneficiar de preview, undo e projeto versionado; suporte a camadas deve preceder adição de filtros arbitrários.
- Mapa: captura de vista estratégica/exportação de plano no editor, legenda, anotações e enquadramento escolhido; partilha manual consciente. Eventual colaboração com permissões e poupança de dados só após autenticação real e confirmação de autorizações.
- Tampermonkey está preservado como backup FIX6 na Preview; portabilidade destas melhorias específicas precisa de uma etapa própria e validação no Tribal Wars. Não confundir versão web e userscript.

## 5. Portas de qualidade e beta

1. Imutabilidade: hashes das bases e backup publicado, sem alterações de chaves de armazenamento legadas.
2. Testes automatizados: parsing, mundos e IDs, atualização/backup, desenhos e geometria, renderização, comparação de snapshots, segurança simulada, 13 temas em DOM real, editor não destrutivo, arquivo de projeto corrompido, saída real de vídeo sintético, captura sintética direta/composta, navegação entre módulos.
3. CI verifica exatamente os ficheiros candidatos; SHA256SUMS compara artefacto testado com release. Main oficial nunca é alvo.
4. Beta pequena controlada: 3–5 utilizadores primeiro, backup inicial de mapas e gravações, roteiro e recolha de problemas (navegador, módulo, versão, ação, resultado esperado/real, diagnóstico voluntário). Sem informação estratégica privada na Preview pública.
5. Beta privada (até 60 jogadores) somente após testes do alojamento real e ciclo convite/sessão/revogação/recuperação, proteção do backend e backups. Sem custos contratados sem autorização.
6. Promoção: manter backup, verificar o resultado no endereço publicado e reversão caso necessário. Falhas bloqueiam a publicação; preservar FIX7.
