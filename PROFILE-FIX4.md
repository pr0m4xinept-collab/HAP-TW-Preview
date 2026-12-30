# A.113 RC13 FIX4 — Perfil dinâmico e continuidade geográfica
Base FIX3 local (inclui correção de continentes) e FIX2 publicada.
- Atualiza tribo real por ID e aldeias a partir dos dados públicos validados.
- Quando existe uma única aldeia confirmada e a referência anterior deixa de pertencer ao jogador, o modo automático atualiza a referência sem alterar a vista. Pode ser desligado.
- Em caso de zero, múltiplas ou discrepâncias de contagem, não inventa coordenadas.
- Perfis guardados lista perfis do mesmo mundo e permite reabrir cada um sem copiar dados ou os apagar. No Tampermonkey a troca de perfil continua condicionada pela identidade do jogo.
- A tribo principal automática acompanha o jogador. Para fixar uma tribo no destaque, desativar a opção de jogador automático no editor. A associação original permanece guardada.
- Sem alterações à origem pública nem aos backups do utilizador. Não recupera dados que foram efetivamente eliminados.
- Testes: decisões com dados sintéticos, inventário read-only, geometria 1M coordenadas, regressões de desenho, sintaxe 25 scripts, igualdade de HTML no Tampermonkey. Testes de navegador e validação em perfis reais ainda pendentes.
- Não publicada. 
