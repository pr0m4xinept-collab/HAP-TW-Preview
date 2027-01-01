# Checkpoint RC14 FIX1 — 30/12/2026
- Oficial A107: nenhuma alteração.
- Preview RC13: main preservada; commit base 3ea3fccaa8133e38e53c3ca038e171c27df5b09f.
- Backup GitHub: backup/A113-RC13-Tactical-Board.
- RC13 HTML SHA256: 687d6b8482b4157eafb2324a60891c70f627f1f3a0e3ca47b71fc3e8a3d6bc3c.
- RC13 Tampermonkey SHA256: 6a4abfefbff1732a1a7c57ecf2e1ed6b885c523be313bc64f2edcd74c08e979e.
- Candidato RC14: código servidor/portal local, configuração exemplo sem segredos, migrations D1, backup, guia, testes, CI sem publicação.
- Mapa privado gerado SHA256 ad12063240264572f7d275e49df745692ec887a91f7bc38928aa46b1c4cee363.
- 133 verificações HTTP passaram com SQLite e autenticação simulada. Testes locais de permissões, revisões, recuperação com TOTP, ponte do mapa em DOM simulado, geometria e restauro cifrado passaram. Ver TESTES.txt.
- Falta validar em navegador Chromium, Supabase real, SMTP, cookies entre origens, Workers e D1 reais, exportação remota, migração de dados locais e lançador Tampermonkey. Sem publicação. Manter a RC13 até validar em ambiente separado.
- Correção local FIX2 do mapa. Atualizar mapa, cópia anterior por mundo, correção de referência e padrão dourado por ID. Validar visualmente e com dados reais antes de publicar.

## Adenda — decisão de login (30/12/2026)
- Fluxo definido em RC14-LOGIN-DECISION.md; núcleo criptográfico USB e testes isolados adicionados. Sem ligação ao portal, sem alterações ao servidor, sem publicação.
- Próxima fase: OTP por e-mail e username único, consumo transacional dos desafios de recuperação, painel de segurança e rebase seguro sobre FIX6.

## Adenda — login independente e atualização aditiva (30/12/2026)
- Candidato local: username HAP/alternativa e-mail, password + OTP e-mail obrigatório (5 min), TOTP preservado, área da própria conta com atalho de alteração da password pelo fluxo de recuperação existente. O código de e-mail usa o fornecedor Supabase; ainda não foi enviado e-mail real.
- Migração 0003 aditiva: alias único, flag de e-mail no pending. Teste de duas identidades e reimport do Worker com sessões pré-migração, planos, ACL e revisões preservados. Sem cookies partilhados.
- A recuperação USB continua núcleo local não integrado. Pendentes: infraestrutura real Cloudflare/Supabase/SMTP, credenciais e chaves no ambiente privado, ligação USB, alteração de e-mail, rebase do mapa FIX6, teste Chromium e staging, aprovação antes de publicação. Nenhum deploy.

## RC14 — integração FIX6 / candidato GitHub (30/12/2026)
- Base Preview: main 267a0e4e8677cee3835e77785bc1684f5e0bbc4b, RC13 FIX6. HTML SHA256 525f50d892b9a770c6f0f0d3701235daa0c41cce6edba540dd309ebf433cc453; Tampermonkey SHA256 dffef9373baf411a213a4fff436b6d61a0d81bd28725ccf07cc7d8bbe736059a.
- Rebase sobre FIX6 sem reinjetar as correções de casa, atualização e diplomacia; mapa protegido gerado SHA256 6c33c9349812888c227b93fd9540b86cbed712d10d43bc350b02deda6aa346a7. assets/private.html é gerado, não precisa de ser controlado no Git.
- bash tests/run.sh: aprovado (178 verificações HTTP em SQLite com Supabase simulado; migração, isolamento, backups cifrados/restauro, regressões de mapa, geometria e halo aliado).
- Chromium local: não executado devido a binário inexistente no ambiente. Workflow GitHub Actions de validação sem deploy preparado.
- Supabase: projeto existente ativo, sem utilizadores Auth nem tabelas públicas à data da inspeção. Cloudflare: ligação de conta disponível, autorização atual insuficiente para Workers/D1. Não foi alterado nenhum recurso remoto de alojamento.
- Não é uma release publicada. Falta autenticação real de proprietário e convidado, SMTP e template OTP, D1 e Workers reais, teste no navegador protegido e auditoria de revogação/URLs alternativas. Recuperação USB apenas núcleo criptográfico testado, não integrada. Não guardar segredos, exportações ou dados privados no GitHub. Não ativar Pages nesta branch. Não alterar main nem A107.

## RC14 — reforço de segurança / continuação (30/12/2026)
- O workflow GitHub da integração FIX6 anterior (run 52813400700, commit dac8e4228cec7afee53191a17a7e40126c9483a8) terminou com sucesso, incluindo os testes Chromium da aplicação e mapa protegido com dados sintéticos.
- Painel pessoal de sessões: consulta apenas as próprias, encerra uma ou outros dispositivos sem afetar outras contas, mantém a sessão atual e os seus acessos ao mapa. Cancelamento de autenticação invalida o desafio no servidor; logout limpa o desafio deste navegador. Convites expirados/revogados são rejeitados antes de alterar password ou criar TOTP. Limpeza do painel ao sair protege contra exposição acidental de conteúdo anterior.
- Diretório dedicado deploy-assets contém apenas private.html gerado; preflight rejeita configurações inseguras e placeholders antes do alojamento real. Não publica nem configura serviços.
- Testes: 213 verificações HTTP com Auth simulado e SQLite, preservação de planos/ACL, e os demais testes de regressão locais. Teste de browser do portal com fixture sintética adicionado ao workflow; resultado do novo workflow deve ser consultado no GitHub.
- Supabase consultado, zero utilizadores; Cloudflare recusou acesso e foi pedido ao proprietário reconectar o conector. Sem alterações nos serviços. USB continua pendente de integração segura real; SMTP/admin/Workers/D1 e autenticação real ainda não validados.

## RC14 — MVR V3.35 integrado (30/12/2026)
- MVR original fornecido pelo proprietário: SHA-256 c4bf0df0b6fb1986db7dcc462911234152205dcbffe3391e5c16d657e25cbceb, bytes preservados em modules/mvr/recorder.html.
- O gravador A95/A104 é removido apenas dos artefactos gerados. O HTML FIX6 e o Tampermonkey original permanecem intactos como base e backup. Menu principal e botão do mapa abrem MVR em separador independente; estado/controlo de gravação fica exclusivamente no MVR, sem simular estado no mapa.
- Build privado: deploy-assets/private.html e recorder.html; o segundo exige sessão app, permite câmara/microfone/captura apenas no próprio documento e bloqueia conexões de rede pela CSP. Novo acesso ao módulo exige sessão válida; gravação local já aberta pode ser terminada/guardada após expiração. Usar perfis de navegador separados por conta; não assumir isolamento de dados locais contra quem controla o dispositivo.
- Build público de pré-visualização: python tools/integrate-recorder.py gera recorder-preview/index.html e recorder.html; não contém camada privada; não publicar sem aprovação. Lançador Tampermonkey 0.2.0 abre portal com foco no MVR após autenticação. Sem captura automática.
- Testes locais completos: 221 verificações HTTP simuladas, regressões de mapa/backup, sintaxe de todas as secções JS do MVR, checksums e preflight. Teste Chromium de abertura do MVR adicionado ao workflow; captura física, áudio, webcam, exportação e recuperação de gravações reais ainda necessitam validação no navegador do proprietário. Não há migração automática de IndexedDB entre domínios; guardar/exportar gravações anteriores antes de trocar.
- Não houve publicação, alteração da main, alteração da A107 ou alojamento contratado. Configuração real de autenticação/Supabase/Cloudflare ainda pendente.

## RC14 MVR i18n — development candidate (not published)
- Single language setting: fixed MVR UI catalogue added to the existing Suite translation/export/import flow, including automatic world language.
- Same-origin, path-scoped localStorage packet contains only fixed UI text; existing MVR media engine and source bytes are unchanged.
- Partial built-in English MVR pack plus existing Suite dictionaries, with original Portuguese fallback when no translation exists; not a claim of full 25-language coverage. Native browser translation availability varies. Floating panel and changing status strings require further coverage/physical testing.
- Release gate: check round-trip language switching, existing settings and media option values, MVR original checksum and full regression suite; do not deploy automatically.

## RC14 MVR Unified Appearance — candidate (not published)
- Single appearance control in Suite settings: 13 themes (original 12 MVR themes plus Tribal Wars Classic), decorative effects and motion; shared path-scoped preference synchronizes open tabs without reloading the recorder.
- Common compact HAP header and typography-based Pr0m4xine credit. Original source header/logo retained in the untouched base and the generated document; only integrated presentation changes. The active module link never reloads a running recorder; returning to Suite opens a separate tab.
- The Suite shares the original CSS living wallpapers, and map/report UI chrome follows the palette; map canvas and diplomacy/marker colours untouched. Report remains sandboxed (only theme ID message).
- Default is Tribal Wars Classic to match the currently published Suite; existing standalone MVR theme preference is not overwritten. Original FX/motion preferences used when no shared preference yet.
- Visual/physical validation and full i18n coverage remain release gates. No main changes or private deployment.

## RC14 Unified public Preview release preparation
- Owner requested publication to the existing GitHub Preview page. Backup branch of the currently published RC14 MVR is retained. The official A107 repository remains untouched. Prepare a release branch only after the generated files pass regressions and Chromium tests; promote Preview main by compare-and-swap only after verifying the exact release commit. Private login, full translation coverage and physical recording still remain separate validation tasks.

- Unified FIX1: version-pinned cross-module navigation to prevent stale deployed pages; browser regression asserts URLs and unchanged shared preference scope.

- Unified FIX2: contextual navigation, original Credits still emblem, visible common footer/Credits links, map chrome palette and contrast regression tests for 13 themes. No map data, recorder capture or storage changes.

- Unified FIX3: map outer window bar and controls in parent document, diplomacy group labels/chips and overview hint inside iframe. Check actual palette backgrounds and contrast on populated groups, not canvas; preserve relationship stripes, map data, drawings and recorder.

- FIX3 validation retry: dark-theme group background transition removed (drag target shadow retained); drag handle contrast now included. First candidate not promoted because one browser run caught intermediate group background.

- Browser fixture seeded with two selected synthetic tribes so the non-own tribe drag grip is actually present; the own tribe intentionally has no grip.

- Unified FIX4 scope: all 13 theme palettes, missing legacy surfaces in calculators, planning, settings, help, credits, map, report and MVR; focus and control contrast. Scoped text-only contrast fallback for dynamic UI, no source RC13/MVR or data changes. Preserve FIX3 before promotion; run browser and full regressions in CI, including actual visible text across views and all theme choices. No physical capture or game-account testing.

- Unified FIX5: theme palette coverage for inline quick guides and actual sandboxed report step/fold surfaces. Editor: timeline with duration and segment navigation; duplicate, mark in/out from playhead, clip gain with existing undo/redo, aspect ratio/fit/fps/bitrate settings; default export remains unchanged. Media is local/in-memory and original files unchanged. Added test for actual synthetic clip export dimensions and report iframe surface colours. Preserve FIX4 and A107.

- Unified FIX6 candidate: theme diagnosis metrics/action cards and forum voice folds now use the selected palette; other legacy table/sizing panels covered; neutral legacy brown text aligns with palette where contrast permits. Suite/MVR navigation reuses a same-origin named companion tab without reloading it (including appearance and credits). Browser regression repeats 10 round trips and checks both live document instances and unsaved recorder text; preserves external link isolation and original assets. Backup branch before FIX6 at exact FIX5 Preview main; no A107 change. Physical capture still requires real browser permission testing.

- Unified FIX7 candidate: optional stability profile 720p/30 direct (no mask/webcam; explicit selection), native source interruptions counter, decoded-frame readiness guard, manual completed-frame submission in compatible canvas fallback, preserving explicit privacy fail-closed behavior; editor speed per segment, seek slider and reset segment integrated in undo/redo and export duration. Real synthetic MediaRecorder file decoded in direct and fallback composition tests; no physical GPU or OS capture validation. Keep RC14 FIX6 backup and official A107 unchanged. Controlled beta only, no claim of private login on public Preview.

- Unified FIX8 em desenvolvimento (31/12/2026): plano de continuidade MAP-MVR-ROADMAP.md; comparação de filiação tribal por IDs e datas de publicação com estados desconhecidos explícitos; arquivo portátil de edição MVR não destrutivo com media e hashes, importação transacional após validação e confirmação. Não é autosave, cifragem ou autenticação. Bases e chaves legadas preservadas; validação física captura e beta privada ainda pendentes. Publicação dependente de CI.

- Unified FIX9: exportação MVR até 2000p (3556 × 2000 em 16:9), 1440p (QHD), opções anteriores e proporções mantidas. Validação da resolução no vídeo codificado, preferência por WebM acima de 1080p e projeto portátil compatível. FIX8 passou ambos os workflows e está preservada. Testes físicos em hardware real continuam pendentes.

## FIX10 — mobile map candidate
Base published FIX9: 4ba9239d7bf9518cd2657ee82d5d3dc78cd1135e.
Full-screen map on phones, compact scrollable tools, default single map, mobile-specific layout/crop and touch pan/pinch in world coordinates. Desktop layout and original map data, annotation and recording keys remain unchanged. Candidate requires full regression suite and Chromium mobile emulation; physical phones are subsequently required for real-device validation. Official A107 remains untouched.

## FIX11 — Mobile Suite & MVR compatibility
Base published FIX10: 180f77d1f817c81e13921e2fc8ca4abac702cd14, development 23a192205e67e0b313643fcfcf6575d439044600. Official A107 remains untouched.
Mobile navigation shortcuts, long-press village menu, compact controls, table scrolling, MVR capability detection (no fabricated screen capture), native-screen-recording import, explicit voice preparation, safe automatic quality on mobile, lightweight editor settings and optional source aspect, actual encoded-dimension verification, cancel mobile export on hidden tab without losing project. All original storage, media, map, backup and high-resolution settings preserved. Browser emulation and synthetic media tests do not establish physical Android/iOS device support. Chrome Android does not expose screen capture in the web platform; on supported browsers user consent remains required.

## FIX12 — performance and usability audit
Base published FIX11: 1cf54a3afd9727f38446fcf81879eec5524107a1; development a927f6c725435d9b5cba126111f619c6b395ced1. Keep A107 official and FIX11 backup unchanged.
- Map: stable hot-path control lookup, nearest-village geometric rejection with exact stable ties and maximum actual symbol radius, fewer repeated status writes, avoid geometry reads when the annotation overlay is inactive. Synthetic 120-query tests with 10k/50k/100k villages compare against original nearest-distance algorithm; at 100k 94,681 to 8,003 candidate evaluations, 94,681 to 556 visibility calls. Not a real phone frame-rate benchmark.
- Suite: underline bounded/rounded numeric input with the actual value used; no formulas changed. Reuse luminance calculation in contrast fallback without changing color thresholds.
- MVR: unsaved-edit unload protection, explicit saved-file confirmation (preparing a download is not proof of saving), partial/invalid import feedback, project segment limits and hoisted unchanged duration calculation. Recovery restores clean state; import/export remains local; 2000p preserved. Not automatic recovery on mobile OS kill, physical capture still requires device tests.
- Run all existing and new tests, promote only verified candidate to Preview, compare exact hashes and Pages status.

## FIX13 — PC/mobile end-to-end usability (01/01/2027)
Base published FIX12: 8210816d378bfc2959f0af8c7bf24a03e3b07648; development f926076e03877492d30ac1c08960c123d4579137. Preserve FIX12 backup; official A107 unchanged.
- Editor: WebM capture with unspecified initial duration is inspected at EOF; accept only a finite duration confirmed by the browser; recovered projects use the same probe. Source bytes unchanged. Preview the full sequence with speed and gain, stop cleanly when editing or closing. Directly edit a video from the existing result or disk player; hide this action for audio-only files.
- Export: cancel on hidden tab on both PC and phone rather than risk a silently broken realtime export; keep original project. Independent timeout on stalled segment even if frame callback stops. Original export choices through 2000p retained.
- Mobile map: directly open individual village selection; a second pointer cannot replace or commit another pointer's annotation draft. Mouse operations, map geometry and storage unchanged.
- All existing regressions plus actual browser-recording to editor and complete sequence preview, mobile controls; physical hardware and real account still unverified.

## FIX14 — Advanced Video Studio (01/01/2027)
Base published FIX13: 046375def92d9ef423e323ea9d631c0cfc3e6d60; development 810ad185771784ba673c6d547424333f005681b1. Preserve exact FIX13 backup and official A107.
- Per-segment rotation, mirror, zoom, brightness/contrast/saturation, bounded text overlay with adjustable position/size/color, visual and audio fades to/from black (not overlapping crossfades). No original media is changed. Same canvas painter for optional lightweight preview and actual export; no per-frame pixel readback; rate-gate expensive export paints, throttle progress, and stop preview when idle. Output choices through 2000p and existing limits retained; quality presets and 12/20/32 Mbps options, estimated file size (not exact).
- Global timeline seek accounts for clip speed; native desktop drag reorder and original mobile move buttons; keyboard split and undo/redo when not editing inputs. Effects use original undo snapshots and portable project v2, preserve v1 import, reject malformed effects and old readers reject v2 rather than lose changes.
- Full previous CI, new effect unit tests and actual browser encoded pixel verification; real hardware, long recordings, multi-track editor and private deployment remain unverified/unimplemented.

## FIX15 — PC and mobile workflow consolidation (01/01/2027)
Base published FIX14: 664dc1641e8d5bb13f009dabae55b9123a79eaf4; development e433869964b1f03fbff53ab7563f617a8ebfb5ad.
- Compact mobile nav preserves Home, Map, My Village and searchable access to every original route. Desktop keeps existing full navigation; searchable native dialog supports accent-insensitive aliases, current route, keyboard and empty result. Original handlers and all world/map/storage logic remain unchanged.
- Editor sections for montage, effects, project and output; quick jumps, preview hide action; preserve the previous export with a visible out-of-date notice instead of misleading the user or deleting the copy. Derive preset from actual size/fps/bitrate and keep timeline nodes and drag support on settings changes. No change to source media, project manifests, original options or resolution ceiling.
- Cache per-document map/report appearance synchronisation to avoid repeated style and postMessage writes on ordinary clicks. Load/theme changes still synchronise. No change to village freshness or diplomacy data.
- Browser gate covers keyboard, touch and real routes, previous-export notice, active preset, drag reorder after manual settings, all prior capture, 13-theme and data regression checks. Physical Android/iOS and hardware capture are still pending. Do not publish without both CI workflows succeeding; retain FIX14 backup and official A107.

## FIX16 — Professional Studio & local recovery (01/01/2027)
Base published FIX15: 680073cc2d0ebd9c44de2c3040975066cec00a35; development dc4551cd4c8b0d0503c2c877dca1ba8eb7736d06. Keep exact FIX15 backup and A107 unchanged.
- Responsive desktop split workspace with persistent preview; mobile stacked workflow. Timeline zoom 1x/2x/4x and clip names; non-destructive image presets, apply color/volume to all, copy/paste image adjustments (does not copy titles), approximate frame-interval stepping aligned with output FPS and clip speed. Existing trim, rotation, fades, size, format, project and recording options retained.
- Opt-in local IndexedDB draft up to 128 MiB of originals, atomic single-slot write with optimistic concurrency revision check; user can restore, explicitly update or delete. No auto-upload; no automatic enable after reload; browser clearing/eviction may delete draft. No promise of saving on power loss during a write. Portable 512 MiB project file still recommended.
- Reuse the same verified portable v2 container and cache SHA-256 of immutable original blobs. Browser test uses synthetic clips, real IDB, actual close/reopen, multi-tab contention and explicit deletion. Full previous regressions and themes required before Preview promotion. Physical PC/phone performance and multi-track audio/video remain pending.
- Studio polish: compact ordinary dropdowns, 4.5-second idle recovery debounce to limit repeated large IDB writes, and explicit local same-profile privacy warning.

## FIX17 — Multitrack, captions and recording health (01/01/2027)
Base published FIX16: 2dcd2677c3100a8319cbd0de30496a841c7283f7; development 7d17a4ebbc9e233f703f1e9dbc6e04f0229c9935. Keep exact FIX16 backup; official A107 unchanged.
- Main video sequence plus one timed, silent picture-in-picture video, two independent timed audio files, and timed caption lane; independent source in/out, timeline start, volume and audio fades. Duration remains governed by main video; extra elements outside it do not extend output. Lanes show placement; editing through inputs supports touch. Each auxiliary file max 128 MiB / 30 minutes, up to 100 captions of 240 characters. Optional EQ (low/high), master volume and compressor on export, not EQ/compressor in native preview.
- Non-overlapping entry transitions: direct cut, fade from black, dissolve or wipe a held last frame (not a true two-live-video crossfade); existing clip fades maintained. Fonts, title background color and opacity, timed caption styles, SRT import/export. Pixel composition local only.
- Extended metadata included in undo/redo and verified portable project v3/opt-in local draft; unchanged projects continue v2, v1/v2 import supported. No modification to original media or map storage.
- Long capture health: last nonempty MediaRecorder chunk age and additional checkpoint request after sustained delays, rate-limited with queue pressure checks; optional screen wake lock where permitted, released on stop/visibility changes. Existing local archive/direct disk/fail-safe limits preserved. Not a guarantee against OS, browser or GPU glitches, sleep, background tab throttling or quota eviction.
- New synthetic media browser test and pure validation alongside all existing CI. No publication before both workflows and hashes pass. Real hardware and long physical capture still pending.

## FIX18 — Reliable village intelligence (01/01/2027)
Preserve FIX17 published commit 86c529351597a9d200f46e6e8487d2072b887550 and backup branch; official A107 untouched.
- Hover contains available evidence only, no guessed activity/login/attack or redundant unknown fields. Point deltas are comparison intervals tied to the same snapshot hash and known publication endpoint when available, not estimated event times. Current public player military scores are separate from village events; missing scores omitted, valid zero retained. Confirmed conquest and manually entered attack/noble records shown only when present and clearly distinguished. Full records, graphs, filters and notes retained.
- Footer publication age uses the oldest of the three core source timestamps, not the moment of collection. Unconfirmed source timestamp explicitly indicated; collection remains separate in full status. No storage keys, map annotation data, MVR functionality or legacy Tampermonkey changes.

## FIX19 — Growth evidence (01/01/2027)
Preserve FIX18 published commit 9b2b19d4b54a17b15aea8a534306907b5a8e716f and backup branch backup/A113-RC14-FIX18-before-FIX19; official A107 untouched.
- The map reports village, player and tribe point growth as a signed delta plus points/day only when two compatible public snapshots contain a valid interval. With enough identical readings, it reports “sem crescimento observado” with duration and reading count. It never labels this as online/offline status.
- Existing source publication age, local collection time, conquests, military totals, manual battle/noble records, maps, marks, settings and MVR recordings remain unchanged. No public file is used to infer login time, attack time, troops or buildings of another player.
