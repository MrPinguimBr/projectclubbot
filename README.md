# Project Club Bot

Bot de Discord com perfis personalizados no estilo das redes sociais antigas: temas prontos, foto, banner e fundo próprios, Piclog, recados, depoimentos, amigos, clubes, conquistas, níveis e uma jukebox para as calls.

![Os dez temas](docs/imagens/temas.jpg)

## 1. Criar o bot no Discord

1. Abra o [Discord Developer Portal](https://discord.com/developers/applications) e crie um aplicativo.
2. Em **Bot**, gere o token e ligue **Server Members Intent**. Ele serve para dar os cargos de entrada, receber quem chega e esconder o perfil de quem sai. Ligue também **Message Content Intent**, para os comandos com ponto da staff. Sem ele, o resto funciona igual.
3. Desligue **Public Bot**. O bot é só do Project Club.
4. Convide o bot trocando `ID_DO_APP` neste endereço:

   `https://discord.com/oauth2/authorize?client_id=ID_DO_APP&scope=bot%20applications.commands&permissions=361048951808`

   As permissões são: ver canais, enviar mensagens, inserir links, anexar arquivos, ver histórico, conectar, falar, gerenciar cargos (para as cores e os cargos de entrada e de estrelas) e criar, usar e gerenciar tópicos (para o suporte).
5. Crie um canal privado para a staff e dê acesso ao bot. As denúncias e as imagens enviadas chegam lá.

Teste primeiro em um servidor de teste, com outro aplicativo.

## 2. Rodar no PC

Precisa do Node.js 22.9 ou mais novo.

```bash
git clone https://github.com/MrPinguimBr/projectclubbot.git
cd projectclubbot
npm install
cp .env.example .env
```

Preencha o `.env`. Para copiar os IDs, ligue o modo desenvolvedor no Discord, clique com o botão direito no servidor, no cargo da staff e no canal, e escolha **Copiar ID**. Depois:

```bash
npm start
```

O banco fica na pasta `dados/`. Não precisa instalar PostgreSQL.

**O token nunca vai para o GitHub.** Se ele vazar, gere outro no Developer Portal na hora.

## Comandos

| Comando | Faz |
|---|---|
| `/perfil` | Mostra um perfil |
| `/editar` | Abre o editor, com prévia: tema, foto, banner e fundo, Piclog, textos, amigos e blocos |
| `/recado`, `/depoimento` | Escreve para alguém |
| `/conquistas` | Mostra as conquistas e destaca até 4 |
| `/clubes` | Mostra os clubes, entra, troca e sai. O dono do servidor também cria, edita e apaga |
| `/cores` | Escolhe a cor do nome no servidor, por cargo |
| `/loja` | Vende temas e cores por moedas e gemas, com prévia |
| `/bau-diario` | Um baú por dia, com moedas e gemas, e um mega-baú a cada 5 dias seguidos |
| `/jornal criar`, `/jornal corrigir` | Só o dono: monta, posta e corrige o Penguin Times |
| `/missoes` | Missões do dia, da semana e da comunidade |
| `/minigames` | Caça ao tesouro, palavra secreta, jogo da memória e blackjack, valendo moedas |
| `/tocar` | Toca uma música na sua call: nome, link do Audius ou um MP3 |
| `/jukebox` | Traz o painel da música para o fim do chat |
| `/ranking` | Mostra quem tem mais XP |
| `/avisos` | Recados novos e depoimentos para aceitar |
| `/privacidade` | Visitantes, bloqueios, baixar ou apagar os dados |
| `/entrada` | Para quem gerencia cargos: escolhe até dois cargos que todo mundo recebe ao entrar e dá para quem não tem |
| `/estrelas` | Para quem gerencia cargos: dá os cargos de estrelas por nível e muda o nível de cada um |
| `/suporte` | Só para a staff: liga e desliga o painel de atendimento e lista os abertos |
| `/mod` | Suspender, liberar, palavras proibidas e registro da staff |

`/mod` funciona para quem tem o cargo da staff ou Gerenciar Servidor. O Discord só mostra o comando para quem tem **Moderar membros**; dá para mudar em Configurações do Servidor > Integrações.

## 3. Colocar na Shard Cloud

1. Crie um PostgreSQL no painel e copie o endereço de conexão.
2. Envie o projeto. O arquivo `.shardcloud` já reserva 512 MB.
3. Nas variáveis de ambiente do painel, preencha `DISCORD_TOKEN`, `GUILD_ID`, `STAFF_ROLE_ID`, `STAFF_CHANNEL_ID` e `DATABASE_URL`. **Não use `BANCO_LOCAL` na nuvem.** `DONO_ID` é opcional: preencha só se quem cria os clubes não for o dono do servidor.
4. Não deixe o mesmo bot ligado no PC e na nuvem ao mesmo tempo.

## 4. Painel web

Um site só para o dono do servidor (ou quem estiver em `DONO_ID`), no mesmo aplicativo do bot: cuidar dos clubes, aprovar imagens, resolver denúncias, suspender e ver o registro.

1. O `.shardcloud` pede o endereço `painelrobbie.shardweb.app`. Se quiser outro, mude `SUBDOMAIN`.
2. No Discord Developer Portal, abra o aplicativo > **OAuth2**. Em **Redirects**, adicione `https://painelrobbie.shardweb.app/voltar` e salve.
3. Na mesma página, copie o **Client Secret** (Reset Secret).
4. Nas variáveis da Shard Cloud, preencha `DISCORD_CLIENT_SECRET` com ele e `PAINEL_URL` com `https://painelrobbie.shardweb.app`. Reinicie.

O Client Secret é uma senha: só vai nas variáveis de ambiente. Sem essas duas variáveis, o bot funciona igual e o painel só mostra o que falta.

No PC, use `PAINEL_URL=http://localhost:3000` e adicione `http://localhost:3000/voltar` nos Redirects.

## 5. ClubNet

`/clubnet ligar` escolhe um canal, e o bot manda nele um desenho do antigo Miiverse a cada 30 minutos. `/clubnet agora` manda um na hora e `/clubnet desligar` para. Só a staff usa.

São 402 desenhos, guardados em `src/projectnet` e vistos um a um antes de entrar. Quando acabam, a lista recomeça. Os créditos estão em `src/projectnet/CREDITOS.txt`. O bot precisa da permissão **Inserir links** no canal.

## 6. Música e níveis

**Música:** o bot precisa de **Conectar** e **Falar** na call, e de **Inserir links** no chat. As músicas vêm do [Audius](https://audius.co), que libera o uso em outros aplicativos, ou de um MP3 de até 25 MB enviado no comando. O YouTube e o YouTube Music não entram: os termos deles não permitem. Só quem está na call controla a música. O bot sai 1 minuto depois de ficar sozinho, ou 3 minutos depois de a fila acabar.

**XP:** de 15 a 25 por mensagem, no máximo uma vez por minuto, e 10 por minuto em call. A call só conta com outra pessoa junto, com o som ligado e fora do canal de ausentes. O bot não guarda o texto das mensagens: só procura os comandos com ponto da staff. O nível e a barra aparecem no perfil. Cada pessoa pode desligar em `/privacidade`.

**Moedas e gemas:** aparecem no perfil. Cada nível rende 100 moedas, cada 5 níveis rendem 1 gema, cada conquista rende 1 gema e o bônus do dia, em `/loja`, dá 20 moedas. O dono também dá ou tira no painel web, em **Membros**. Preços e ganhos ficam em `src/loja.js`.

**Baú diário:** `/bau-diario` abre um baú por dia, de graça, em seis raridades. Abrir 5 dias seguidos rende um mega-baú, que também sorteia raridade e fica guardado até a pessoa abrir. Pular um dia recomeça a contagem. Chances e prêmios ficam em `src/baus.js`, e as artes em `src/render/baus`.

**Penguin Times:** `/jornal criar` abre um editor que só o dono do servidor (ou `DONO_ID`) usa. Cada botão é uma parte do jornal: manchete, segunda matéria, coluna lateral, próximos eventos, matéria do verso, segredos e piadas. O que ficar vazio não aparece. Escolha o canal em **Onde postar** e clique em **Postar**; o robô precisa de Ver canal, Enviar mensagens e Anexar arquivos ali. O número e a data entram sozinhos. `/jornal corrigir` muda uma edição que já saiu, na mesma mensagem. Partes e limites ficam em `src/jornal.js`.

**Comandos com ponto (staff):** `.painel` mostra os comandos e os botões. `.boasvindas @pessoa` manda o cartão no canal, `.boasvindas ligar` recebe sozinho quem entrar, no canal em que for escrito, e `.boasvindas desligar` para. Quem não é da staff não recebe resposta.

Também funcionam com ponto: `.jornal` e `.jornal corrigir 3`; `.suporte`, `.clubnet`, `.entrada` e `.estrelas`, com as mesmas opções do `/`; `.suspender @pessoa 7 motivo`, `.liberar @pessoa motivo`, `.palavras` e `.registro`. Valem as mesmas permissões. O que é só da staff ou do dono abre por um botão, para não aparecer no canal. Sem o **Message Content Intent**, use `/mod painel` ou marque o robô antes: `@Robbie .painel`.

A mensagem muda em **Mudar a mensagem** e aceita `{pessoa}`, `{servidor}`, `{numero}` e `{regras}`. O dono troca a fonte do cartão em **Trocar a fonte**. O arquivo fica no banco, fora do GitHub, porque fontes pagas não podem ser distribuídas aqui. O fundo é `src/render/fundos/boasvindas.webp`.

**Missões:** `/missoes` mostra 5 diárias, 4 semanais e 1 da comunidade. Todas pagam moedas. Fechar as 5 do dia dá 1 gema, e as 4 da semana, 2 gemas. Elas se revezam sozinhas: as diárias mudam à meia-noite e as semanais na segunda-feira, no horário de Brasília. O prêmio cai sem precisar resgatar. Mensagens e call contam igual ao XP, então quem desligou o XP não avança nessas duas.

Na missão da comunidade, a meta cresce com quantas pessoas participaram na semana anterior. Cada pessoa conta até um quarto da meta, então ninguém cumpre sozinho, e quem fez a parte mínima ganha 100 moedas e 1 gema. Missões, metas e prêmios ficam em `src/missoes.js`.

**Minigames:** `/minigames` abre um menu só para quem usou o comando. Na caça ao tesouro, são 4 pás em um mapa de 25 casas, com pistas de distância: 15 moedas, mais 3 por pá que sobrar. Na palavra secreta, cada letra errada estoura um dos 6 balões: 10 moedas, mais 1 por balão que sobrar. No jogo da memória, são 8 pares e o oitavo erro acaba a partida: 10 moedas, mais 1 por chance que sobrar. O blackjack é contra o Robbie, que para no 17: 10 moedas, ou 15 com 21 nas duas primeiras cartas. Ninguém aposta: perder não custa nada. Os prêmios somam até 60 moedas por dia. A partida fica guardada, então dá para fechar e continuar. Prêmios, limite e regras ficam em `src/jogos.js`, e as palavras em `src/palavras.js`.

## Backup

```bash
npm run backup
npm run restaurar -- backups/arquivo.json.gz
```

Com o banco local, pare o bot antes. Para copiar o banco da nuvem, preencha `DATABASE_URL` no `.env` do PC. A restauração só aceita um banco vazio. O arquivo tem dados pessoais: guarde em lugar seguro.

## Desenvolvimento

```bash
npm test          # testes
npm run previa    # desenha os temas na pasta previas/
```

| Pasta | O que tem |
|---|---|
| `src/servicos` | Regras do bot, sem nada do Discord |
| `src/loja.js`, `src/cores.js` | O que a loja vende, preços, ganhos e as cores |
| `src/estrelas.js` | Níveis de cada cargo de estrelas |
| `src/baus.js` | Raridades, chances e prêmios dos baús |
| `src/jornal.js` | Partes e limites do Penguin Times |
| `src/boasvindas.js` | Texto padrão das boas-vindas |
| `src/missoes.js` | Missões, metas e prêmios |
| `src/jogos.js`, `src/palavras.js` | Regras, prêmios e limite dos minigames, e as palavras |
| `src/render` | Desenho do perfil; `catalogo.js` tem os temas e as peças para criar outros |
| `src/discord` | Comandos, telas e cliques |
| `src/musica` | Catálogo, conversão do som e fila da jukebox |
| `src/painel` | Site do dono: servidor e página |
| `src/imagens` | Confere e regrava as imagens enviadas |
| `src/banco` | Tabelas, migrações e backup |

O projeto completo está em [docs/superpowers/specs](docs/superpowers/specs/2026-12-22-bot-perfis-design.md).

## 7. Suporte

`/suporte ligar` põe um painel no canal que tem "suporte" no nome; dá para escolher outro na opção **canal**. A pessoa clica em **Abrir atendimento**, escolhe o assunto e conta o que houve. O bot abre um tópico privado naquele canal e avisa no canal da staff, com o botão **Atender**.

- Cada pessoa tem um atendimento aberto por vez. Quem abriu e a staff podem fechar, e a staff pode reabrir.
- No canal de suporte, o bot precisa de: Ver canal, Enviar mensagens, Anexar arquivos, Ver histórico, Criar tópicos privados, Enviar mensagens em tópicos e Gerenciar tópicos.
- O @everyone precisa de **Enviar mensagens em tópicos** para responder. Pode ficar sem **Enviar mensagens**, para o painel não subir.
- Quem tem **Gerenciar tópicos** vê todos os atendimentos. O resto da staff entra pelo botão **Atender**.
- O banco guarda só o assunto, as datas e quem atendeu. A conversa fica no Discord.
