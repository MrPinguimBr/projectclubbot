# Project Club Bot

Bot de Discord com perfis personalizados no estilo das redes sociais antigas: temas prontos, banner, Piclog, recados, depoimentos, amigos, clubes, conquistas, níveis e uma jukebox para as calls.

![Os seis temas prontos](docs/imagens/temas.jpg)

## 1. Criar o bot no Discord

1. Abra o [Discord Developer Portal](https://discord.com/developers/applications) e crie um aplicativo.
2. Em **Bot**, gere o token e ligue **Server Members Intent**. Ele serve para esconder o perfil de quem sai.
3. Desligue **Public Bot**. O bot é só do Project Club.
4. Convide o bot trocando `ID_DO_APP` neste endereço:

   `https://discord.com/oauth2/authorize?client_id=ID_DO_APP&scope=bot%20applications.commands&permissions=271633408`

   As permissões são: ver canais, enviar mensagens, inserir links, anexar arquivos, conectar, falar e gerenciar cargos (só para as cores).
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
| `/editar` | Abre o editor, com prévia |
| `/recado`, `/depoimento` | Escreve para alguém |
| `/amigos` | Escolhe os amigos que aparecem no perfil |
| `/conquistas` | Mostra as conquistas e destaca até 4 |
| `/clubes` | Mostra os clubes, entra, troca e sai. O dono do servidor também cria, edita e apaga |
| `/cores` | Escolhe a cor do nome no servidor, por cargo |
| `/loja` | Vende temas e cores por moedas e gemas, com prévia |
| `/tocar` | Toca uma música na sua call: nome, link do Audius ou um MP3 |
| `/jukebox` | Traz o painel da música para o fim do chat |
| `/ranking` | Mostra quem tem mais XP |
| `/avisos` | Recados novos e depoimentos para aceitar |
| `/privacidade` | Visitantes, bloqueios, baixar ou apagar os dados |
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

## 5. Project Net

`/projectnet ligar` escolhe um canal, e o bot manda nele um desenho do antigo Miiverse a cada 30 minutos. `/projectnet agora` manda um na hora e `/projectnet desligar` para. Só a staff usa.

São 402 desenhos, guardados em `src/projectnet` e vistos um a um antes de entrar. Quando acabam, a lista recomeça. Os créditos estão em `src/projectnet/CREDITOS.txt`. O bot precisa da permissão **Inserir links** no canal.

## 6. Música e níveis

**Música:** o bot precisa de **Conectar** e **Falar** na call, e de **Inserir links** no chat. As músicas vêm do [Audius](https://audius.co), que libera o uso em outros aplicativos, ou de um MP3 de até 25 MB enviado no comando. O YouTube e o YouTube Music não entram: os termos deles não permitem. Só quem está na call controla a música. O bot sai 1 minuto depois de ficar sozinho, ou 3 minutos depois de a fila acabar.

**XP:** de 15 a 25 por mensagem, no máximo uma vez por minuto, e 10 por minuto em call. A call só conta com outra pessoa junto, com o som ligado e fora do canal de ausentes. O bot conta as mensagens sem receber o texto delas. O nível e a barra aparecem no perfil. Cada pessoa pode desligar em `/privacidade`.

**Moedas e gemas:** aparecem no perfil. Cada nível rende 100 moedas, cada 5 níveis rendem 1 gema, cada conquista rende 1 gema e o bônus do dia, em `/loja`, dá 20 moedas. O dono também dá ou tira no painel web, em **Membros**. Preços e ganhos ficam em `src/loja.js`.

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
| `src/render` | Desenho do perfil; `catalogo.js` tem os temas e as peças para criar outros |
| `src/discord` | Comandos, telas e cliques |
| `src/musica` | Catálogo, conversão do som e fila da jukebox |
| `src/painel` | Site do dono: servidor e página |
| `src/imagens` | Confere e regrava as imagens enviadas |
| `src/banco` | Tabelas, migrações e backup |

O projeto completo está em [docs/superpowers/specs](docs/superpowers/specs/2026-12-22-bot-perfis-design.md).
