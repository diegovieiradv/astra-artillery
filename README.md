# Astra Artillery

Jogo autoral de estratégia 2D por turnos, com visual cartoon e partidas no navegador. Escolha um herói, considere o vento e ajuste o ângulo e a potência de cada disparo para recuperar os Núcleos Astrais.

**[Jogar no navegador](https://astra-artillery.vercel.app/)** · [Ver no portfólio](https://portfolio-diego-vieira.vercel.app/projetos/astra-artillery)

![Capa ilustrada de Astra Artillery, jogo de estratégia 2D com visual cartoon](https://raw.githubusercontent.com/diegovieiradv/portfolio-diego-vieira/HEAD/public/projects/astra-artillery-cover.webp)

*Capa ilustrada do projeto; não é uma captura da interface.*

## Como jogar

- **Primeiro acesso:** digite seu nome e escolha um dos dez emblemas para liberar **Jogar**. A mesma identidade aparece na campanha e na sala online, mas não determina o herói. Seu primeiro acesso à sala liga esse perfil a um código de seis dígitos; editar nome ou emblema não muda o código.
- **Campanha:** 24 fases com adversários originais e 6 batalhas contra chefes, com dez heróis jogáveis. As arenas mantêm os três obstáculos interativos; veja as marcas de cobertura frágil, cobertura resistente e superfície de ricochete. Os seis chefes revelam a área dos golpes especiais antes de atacar.
- **Oficina e arsenal:** personalize seu herói e monte seu equipamento para as batalhas.
- **Presets:** salve uma combinação de herói e projétil. Use **Equipar** e **Usar na campanha**; a seleção fica salva no navegador e não altera sua Oficina nem os duelos.
- **Projéteis e apoio:** na campanha, o Saltitante quica uma vez, o Explosivo se divide em três e o Perfurante passa por uma cobertura frágil. Escolha no mapa Escudo, Reparo ou Impulso, com uma carga por batalha.
- **Objetivos opcionais:** confira os desafios e suas recompensas na ficha da fase. Vencer libera a etapa seguinte mesmo sem cumprir o desafio.
- **Outros modos:** Desafio Diário, Torneio local, Missões, Sandbox e Treinamento, que inclui exercícios de cobertura, ricochete e reposicionamento.
- **Duelo online (beta):** convide um amigo pelo código de seis dígitos do perfil. Após o aceite, cada jogador escolhe seu herói e disputa uma partida privada de 1 contra 1. Depois do resultado, os dois podem confirmar uma revanche e trocar de herói sem refazer o convite. O duelo precisa de internet e não altera as fases desbloqueadas da campanha.

| Ação | Teclado | Toque |
| --- | --- | --- |
| Mover | `A` / `D` ou `←` / `→` | Setas horizontais |
| Mirar | `W` / `S` ou `↑` / `↓` | Setas verticais |
| Carregar e disparar | Segure e solte `Espaço` | Segure e solte o botão de disparo |
| Usar habilidade | `Shift` | Botão de habilidade |
| Usar apoio na campanha | `T` | Botão de apoio |

A abertura tem uma trilha elétrica original, e cada uma das 30 arenas tem seu próprio arranjo. O navegador pode exigir um toque ou clique antes de permitir o áudio.

No celular, navegue pelos menus em pé ou deitado. Na arena da campanha e dos modos locais, use a tela deitada para liberar os controles.

No navegador compatível, use **Instalar jogo** para adicionar a PWA. O primeiro acesso precisa de internet. O modo offline depende de a versão atual e seus recursos já terem sido carregados; não inclui o duelo online.

## Arquitetura

- **Next.js, React e TypeScript:** páginas, menus, perfil e interface da partida.
- **Phaser 3:** arena, física arcade, colisões, terreno e combate.
- **Zustand:** preferências e progresso local, separado da sessão de duelo.
- **Supabase:** persistência do duelo online por meio da API do jogo. A credencial do banco fica apenas no servidor.
- **Service worker:** instalação e cache dos recursos da PWA.

A interface e a navegação ficam em `src/app` e `src/components`; cenários, personagens e regras de combate ficam em `src/game`.

## Executar localmente

Com Node.js 20+ e npm:

```bash
git clone https://github.com/diegovieiradv/astra-artillery.git
cd astra-artillery
npm ci
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

No modo de desenvolvimento, a sala funciona com um armazenamento temporário sem credenciais. Para implantar o duelo, aplique [a migração SQL](docs/astra-online.sql) no projeto Supabase e defina `SUPABASE_URL` e `SUPABASE_SECRET_KEY` na Vercel (ou as variáveis privadas `ASTRA_ONLINE_SUPABASE_URL` e `ASTRA_ONLINE_SUPABASE_SERVICE_ROLE_KEY`). Não use prefixo `NEXT_PUBLIC_` na chave secreta. O código de convite é vinculado ao perfil no navegador; limpar os dados do site ou trocar de navegador não restaura a sessão.

## Verificar antes de publicar

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

O Vitest cobre regras e componentes; o Playwright verifica os fluxos no navegador. Para validar o duelo, abra dois perfis independentes e teste o convite, o aceite, a seleção de heróis e a partida até o resultado. Confirme que a recompensa não duplica após recarregar e que o progresso da campanha não muda.

## Créditos e licença

Código sob a [licença MIT](LICENSE). As artes, a narrativa e a interface foram desenvolvidas para o projeto. O processo e as licenças das vozes estão na [documentação de produção de áudio](docs/voice-production.md).
