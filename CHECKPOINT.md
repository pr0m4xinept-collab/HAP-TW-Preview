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
