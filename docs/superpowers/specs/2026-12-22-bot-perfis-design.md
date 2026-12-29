# Bot do Project Club™: projeto da primeira versão

Data: 22/12/2026
Status: aprovado em 22/12/2026
Marcação: itens com **(proposta)** foram decididos por quem escreveu este documento e podem ser trocados.

## 1. Intenção

Um bot só do servidor Project Club™ que traz o clima das redes sociais antigas para dentro do Discord. Cada membro tem um perfil com a própria cara, e as pessoas voltam para visitar, deixar recado e escrever depoimentos.

Motivo entendido na conversa: dar vida ao servidor sem pedir que ninguém migre para outra plataforma.

### Objetivos

- Montar um perfil bonito em menos de 3 minutos, sem sair do Discord.
- Dois perfis lado a lado devem parecer de pessoas diferentes, não o mesmo cartão com outra cor.
- Dar motivos para visitar o perfil dos outros: recados, depoimentos e Top 8.

### Fora da primeira versão

- Comunidades, cutucadas, sorte do dia, quizzes, desafios e moedas.
- Site para ver ou editar perfis.
- Uso em mais de um servidor.
- Chat com IA e música em canal de voz.

### O que seria um fracasso

- Perfil difícil de editar, que só a staff personaliza.
- Bot que marca pessoas sem parar.
- Ferramenta fácil de usar para humilhar alguém.
- Perder o perfil de alguém em uma atualização.

## 2. Abordagens consideradas

| Abordagem | A favor | Contra |
|---|---|---|
| Mensagens comuns do Discord (embeds) | Simples e leve | Não muda fonte, fundo nem layout. Não entrega o "hipercustomizável". |
| **Perfil desenhado como imagem, com botões (escolhida)** | Liberdade visual e tudo dentro do Discord | O bot gasta mais memória, e o texto da imagem não pode ser copiado |
| Página web com perfis livres | Liberdade total | Tira as pessoas do Discord e dobra o trabalho |

Para compensar o texto dentro da imagem, todo perfil tem o botão **Ver em texto**.

## 3. O perfil

```
/perfil @alguem
┌────────────────────────────────────────┐
│ [fundo: imagem, cor ou padrão]         │
│ ┌──────┐  Nome de exibição             │
│ │ foto │  "frase de status"            │
│ └──────┘  Humor: ...                   │
│ ┌─ Sobre mim ─────┐ ┌─ Top 8 ────────┐ │
│ │ ...             │ │ [][][][]       │ │
│ └─────────────────┘ │ [][][][]       │ │
│ ┌─ Ouvindo ───────┐ └────────────────┘ │
│ │ ...             │ ┌─ Depoimento ───┐ │
│ └─────────────────┘ │ ...            │ │
│                     └────────────────┘ │
│ Visitas: 128                           │
└────────────────────────────────────────┘
[Recados] [Depoimentos] [Ver em texto] [Mais]
```

A mensagem do perfil é a mesma para todo mundo, então o Discord não permite um botão só para o dono. Ao clicar em **Mais**, o dono recebe Editar, Top 8, Avisos e Privacidade. Para os outros, em **Mais** ficam Escrever recado, Escrever depoimento, Bloquear e Denunciar.

### O que dá para personalizar (proposta)

| Item | Opções |
|---|---|
| Tema inicial | 6 temas prontos, que servem de ponto de partida |
| Fundo | Cor, degradê, padrão repetido ou imagem enviada |
| Cores | Texto, título, caixas e bordas, em código hexadecimal ou paleta pronta |
| Caixas | Transparência, canto reto ou arredondado, estilo da borda |
| Fontes | 10 fontes com licença livre, para título e para texto |
| Foto | A do Discord, com a moldura do tema |
| Blocos | Sobre mim, Ouvindo, Jogando, Top 8, Depoimento em destaque, Links |
| Layout | Cada bloco pode ser escondido, mudar de ordem e trocar de coluna |

Os temas lembram a época, mas são originais: nada de logotipos, nomes ou telas copiadas de redes reais.

- Se o texto ficar ilegível sobre o fundo, o editor avisa e sugere aumentar a opacidade da caixa. Ele não impede a escolha.
- Quem nunca editou recebe um perfil pronto com o tema padrão, a foto e o nome do Discord.

### Tema fechado (pedido em 22/12/2026, vale no lugar da tabela acima)

- O tema é um pacote só: fundo, cores, fontes, moldura, caixas e formato da página. A pessoa escolhe o tema inteiro e não troca as peças.
- Continua sendo da pessoa: textos, Piclog, e ordem e visibilidade dos blocos.
- Peças soltas salvas por versões anteriores são ignoradas.

### Piclog e formatos (pedido em 22/12/2026)

- **Piclog:** uma imagem com legenda de até 80 caracteres, mostrada inteira em um bloco do perfil. Segue as mesmas regras das outras imagens enviadas. Uma nova substitui a anterior.
- **Páginas deitadas (pedido em 23/12/2026):** o Discord encolhe imagem alta, então os cartões vão para os lados. O bot reparte os cartões para a página ficar baixa. O lado escolhido em "Trocar de coluna" vale, menos quando deixaria a página bem mais alta (ver `src/render/colunas.js`).
- **Tamanho único (pedido em 23/12/2026):** toda imagem de perfil tem 1600 × 900, em qualquer tema. Com pouco conteúdo a letra cresce; com muito, diminui e depois corta linhas, que continuam em "Ver em texto".
- **Formatos de página:** Clássico (nome e nível em duas colunas, e mais duas ao lado), Ficha (foto e contadores, dados em tabela e duas colunas de cartões), Mensageiro (amigos, clube e links à esquerda; o Sobre mim como conversa no meio; Piclog e conquistas à direita) e Teatro (quatro colunas em um palco). O formato faz parte do tema.
- Os amigos aparecem sempre 4 por fileira, em até duas fileiras, em todos os formatos (pedido em 23/12/2026).
- O tema Mensageiro (pedido em 23/12/2026) lembra os programas de conversa dos anos 2000, também com desenho próprio e sem marcas.
- O tema Rede 2005 lembra as redes sociais dos anos 2000 com desenho próprio, sem nome, logotipo nem telas de redes reais.

### Editor

`/editar` abre um painel que só o dono vê, com a prévia e um menu: **Tema, Piclog, Textos, Blocos**.

- Cada mudança atualiza a prévia como rascunho.
- O perfil público só muda em **Salvar**. **Descartar** volta ao que estava.
- **Desfazer publicação** restaura a última versão salva.
- O rascunho dura 24 horas.

### Limites (proposta)

| Campo | Limite |
|---|---|
| Nome de exibição | 32 caracteres |
| Status e humor | 80 caracteres cada |
| Sobre mim | 500 caracteres |
| Ouvindo e Jogando | 80 caracteres cada, digitados pelo membro |
| Links | 3, mostrados como botões em **Ver em texto** |
| Imagem enviada | 8 MB; PNG, JPG ou WebP, sem animação |

## 4. Social

### Recados

- Até 300 caracteres, públicos, 5 por página, do mais novo para o mais antigo.
- O dono e o autor podem apagar.
- Limite de 5 recados a cada 10 minutos por pessoa e 1 por minuto para o mesmo perfil.

### Depoimentos

- Até 500 caracteres. Só aparecem depois que o dono aceita.
- Cada pessoa pode ter um depoimento por perfil. Um novo substitui o anterior e volta para aprovação.
- O dono pode destacar um no perfil. O autor pode retirar o seu quando quiser.

### Top 8

- O dono escolhe até 8 membros. Quem chega entra no fim, e um menu sobe cada pessoa uma posição.
- Quem entra no Top 8 é avisado. Quem sai não é.

### Clubes (pedido em 22/12/2026)

- Um clube tem nome (até 32 caracteres) e uma foto pequena, mostrada inteira, sem corte nem moldura.
- O clube pode ter uma **etiqueta**: uma imagem que aparece sempre ao lado do nome de quem participa, mesmo com o bloco Clube escondido. Sem etiqueta, aparece a foto do clube.
- A participação é leve: sem ranking, cargos nem obrigações. Cada pessoa participa de um clube só. Entrar em outro troca, com aviso antes.
- O perfil mostra o clube com a foto e o nome. O botão **Clube** abre a página dele.
- Por enquanto, só o dono do servidor cria, edita e apaga. A regra fica em um lugar só (`cuidaDosClubes`), para abrir aos membros depois.

### Amigos, conquistas e banner (pedido em 22/12/2026)

- O Top 8 passou a se chamar **Amigos**. As regras são as mesmas.
- **Conquistas:** 13, dadas sozinhas quando a pessoa cumpre a condição. Nunca são perdidas. A pessoa destaca até 4 no perfil.
- As artes são originais. Personagens de outras empresas não entram.
- **Visual do banner:** ele fica dentro do cartão do perfil, com a borda do tema, e cada tema trata a imagem do seu jeito: tom, textura e acabamento embaixo.
- **Banner:** o enviado pela pessoa ou, sem ele, o do Discord, lido no máximo a cada 10 minutos.

### Painel web (pedido em 22/12/2026)

- Site no mesmo processo do bot, com as mesmas regras de `src/servicos`. Só o dono entra, com a conta do Discord; a staff pode ganhar acesso depois.
- Proteções: dono conferido a cada pedido, sessão de 12 horas que não sai da memória, recusa de pedidos de outros sites, limite de acessos por minuto, imagens de até 4 megapixels no servidor e toda mudança no registro.

### Menos imagens (pedido em 22/12/2026)

- O álbum, as figurinhas e os adesivos saíram do bot.
- A foto e o banner do perfil são os do Discord, a não ser que a pessoa envie os seus (0.26.0).
- Ao salvar um Piclog novo, o antigo é apagado. "Voltar à versão anterior" troca textos e tema, e mantém a imagem atual.

### ClubNet, antes Project Net (pedido em 23/12/2026)

- Um desenho do Miiverse a cada 30 minutos, em embed, no canal que a staff escolher. Mostra comunidade, autor, data e o link do post no Archiverse.
- O Archiverse não aceita leitura automática e o Internet Archive não atendeu o bot, então os 402 desenhos vão dentro do código. Vêm de uma cópia pública do Miiverse no GitHub e foram revisados um a um.
- A hora do último e a posição na lista ficam no banco, para um reinício não repetir nem adiantar.

### Jukebox e níveis (pedido em 23/12/2026)

- **Jukebox:** uma mensagem com a música atual, que se atualiza a cada 15 segundos e tem botões de pausar, pular, parar, fila, volume e repetir. Fonte: Audius ou MP3 enviado. YouTube fora, pelos termos deles.
- **Níveis:** XP por mensagem (uma por minuto) e por minuto em call com companhia. O aviso de nível sai no canal onde a pessoa estava. O texto das mensagens não é lido, e quem desliga tem o XP apagado.

### Cores (pedido em 23/12/2026)

- `/cores` dá um cargo de cor, um por pessoa. São 5 grátis (Cereja, Tangerina, Limão, Oceano e Uva) e mais 5 na loja.
- O bot cria os cargos ao ligar, sem nenhuma permissão, e refaz os que forem apagados. Eles nascem no fim da lista, e o bot não os sobe: um cargo alto atrapalharia a moderação dessa pessoa.
- A cor vale para o nome no Discord. O perfil do Robbie continua com as cores do tema.

### Nível, moedas e gemas no perfil (pedido em 23/12/2026)

- O nível, a barra de XP, as moedas e as gemas ficam no perfil, em uma faixa abaixo do nome. No tema Rede 2005, ficam abaixo da foto. Não há comando de nível.
- Quem desliga o XP não mostra o nível.
- O dono dá e tira moedas e gemas pelo painel.

### Mudanças de 24/12/2026

Valem no lugar do que estiver diferente nas outras partes.

- Os blocos Ouvindo, Jogando e Depoimento saíram do perfil, junto com o contador de depoimentos. O `/depoimento` e o botão Depoimentos continuam.
- O `/amigos` virou a aba **Amigos** do `/editar`. Ela muda na hora, sem Salvar.
- Os temas Locadora 1996 e Biblioteca antiga saíram. Quem comprou recebe as moedas de volta e um aviso; quem usava volta para o Janela 2002.
- A loja é uma imagem: vitrine com o perfil da própria pessoa em cada tema e latas de tinta para as cores. Cada item abre em um balcão, com preço e saldo.
- Os clubes são imagens: um mural com todos e a página de cada um, na cor do ícone, com as fotos de quem participa.
- Loja e clubes usam Components V2. Uma mensagem V2 não volta a ser comum, então o editor e as cores abrem em outra resposta.
- O Project Net agora se chama **ClubNet**, e o comando é `/clubnet`. No código e no banco, o nome antigo continua.

- Cada clube tem uma imagem só: ela aparece na página do clube, no mural e ao lado do nome de quem participa. A etiqueta separada saiu, e o banco guarda as antigas sem usar.
- Os links saíram do perfil, do editor e do "Ver em texto".

### Suporte (pedido em 24/12/2026)

- Painel com botão no canal de suporte. Cada pedido vira um tópico privado ali, com número, assunto e nome.
- Seis assuntos: Dúvida, Problema no servidor, Problema com o Robbie, Denúncia, Sugestão e Outro assunto.
- Um atendimento aberto por pessoa. Quem está suspenso no bot também pode abrir: pode querer recorrer.
- A staff recebe o aviso no canal dela, com Atender e Fechar. Fechar arquiva e tranca o tópico; a staff pode reabrir.
- O texto do pedido e a conversa não vão para o banco.

### Loja (pedida em 23/12/2026)

- `/loja` vende temas e cores. O que já existia continua grátis: só itens novos têm preço, em `src/loja.js`.
- Temas: Fliperama por 400 moedas; Teatro de Papel por 5 gemas. Cores: Menta, Algodão-doce e Gelo por 150 moedas; Rubi e Ouro por 2 gemas.
- Antes de comprar, a pessoa vê o próprio perfil no tema. A compra é para sempre e não tem troca.
- Ganhos: 100 moedas por nível, 1 gema a cada 5 níveis, 1 gema por conquista e 20 moedas de bônus por dia. Cada nível paga uma vez só, mesmo que a pessoa desligue e ligue o XP.
- Quem já tinha conquistas e níveis recebe por eles: as conquistas na atualização, os níveis ao abrir a loja.
- O tema Teatro de Papel tem formato próprio: palco com cortinas, cartões recortados e plateia. A ideia é o teatro de papel em geral, sem personagens, nomes ou símbolos de jogos.

### Visitas

- O contador soma no máximo uma visita por pessoa por dia e ignora o próprio dono.
- **Visitantes recentes** mostra os últimos 10, e só o dono vê. Só aparece ali quem ativou essa opção, e só quem ativou pode ver a lista. Vem desligado. (proposta)

### Avisos

- Os avisos ficam em `/avisos`, visível só para a pessoa.
- Mensagem direta é opcional e vem desligada, com no máximo um resumo por dia.
- O bot nunca marca `@everyone`, cargos ou pessoas a partir de um texto escrito por membros.

## 5. Comandos

| Comando | Faz |
|---|---|
| `/perfil [membro]` | Mostra o perfil |
| `/editar` | Abre o editor |
| `/recado membro` | Escreve um recado |
| `/depoimento membro` | Escreve um depoimento |
| `/top8` | Edita o Top 8 |
| `/avisos` | Mostra avisos e depoimentos pendentes |
| `/privacidade` | Visitantes, mensagens diretas, bloqueios, baixar ou apagar os dados |
| `/mod` | Painel da staff |

Clicar com o botão direito em alguém também oferece **Ver perfil** em Apps.

## 6. Segurança e moderação

- **Bloqueio:** a pessoa bloqueada não deixa recado nem depoimento e não coloca quem a bloqueou no Top 8. Ela não recebe aviso do bloqueio.
- **Denúncia:** vai para um canal privado da staff com o conteúdo, o autor e os botões Remover, Ignorar e Suspender.
- **Imagens:** toda imagem enviada aparece no canal da staff com o botão Remover. Para quem está no servidor há menos de 7 dias, ela só é publicada depois de aprovada. (proposta)
- **Suspensão:** impede de editar e escrever por 1, 7 ou 30 dias, ou até a staff liberar. Quem está suspenso ainda pode denunciar.
- **Apagar os dados não limpa a ficha:** bloqueios recebidos, suspensões e denúncias continuam valendo.
- **Registro:** toda ação da staff guarda quem fez, quando e por quê.
- **Palavras proibidas:** lista editável em `/mod`, aplicada a todos os textos.
- **Permissões:** o bot não pede Administrador. Precisa ver canais, enviar mensagens, anexar arquivos e usar comandos. O cargo da staff é definido na configuração.

### Dados das pessoas

- O bot guarda ID do Discord, conteúdo do perfil, recados, depoimentos, preferências e visitas. Ele não guarda as conversas do servidor. Desde a 0.30.0, com o Message Content Intent ligado, lê a mensagem só para reconhecer os comandos com ponto da staff.
- Visitas detalhadas são apagadas após 30 dias; o total continua.
- `/privacidade` permite baixar e apagar tudo. Apagar remove também os textos que a pessoa escreveu em outros perfis.
- Quem sai do servidor tem o perfil escondido na hora e apagado após 30 dias. Se voltar antes, recupera tudo.
- O registro da staff fica por 180 dias, mesmo depois de um pedido de exclusão, para que ninguém apague os dados só para fugir de uma suspensão. (proposta)

## 7. Como funciona por dentro

| Parte | Escolha | Motivo |
|---|---|---|
| Linguagem | JavaScript, Node.js 22 | Escolha do Yuri; versão usada na checagem |
| Discord | discord.js 14 | Já tem envio de arquivo e listas de opções em formulários |
| Imagem | `@napi-rs/canvas` | Desenha sem abrir um navegador, o que poupa memória |
| Banco | PostgreSQL | A Shard Cloud oferece como serviço, e um site futuro pode usar o mesmo |
| Banco no PC | PGlite | É PostgreSQL embutido: não precisa instalar nada para testar |

### Módulos

- `comandos/` e `interacoes/`: recebem cliques e comandos e chamam os serviços. Não têm regras próprias.
- `servicos/`: regras de perfil, recados, depoimentos, Top 8, avisos e moderação. Não dependem do Discord.
- `render/`: recebe os dados de um perfil e devolve um PNG. Não acessa o banco.
- `banco/`: consultas e migrações numeradas.
- `imagens/`: valida, reduz e regrava o que as pessoas enviam.

### Dados principais

`membros`, `perfis` (versão publicada, anterior e rascunho), `imagens`, `recados`, `depoimentos`, `top8`, `visitas`, `bloqueios`, `avisos`, `denuncias`, `suspensoes`, `envios` (limite de recados), `registro_staff`, `configuracao`.

### Regras técnicas

- O Discord exige resposta em 3 segundos. O bot confirma na hora e envia a imagem quando ela ficar pronta.
- Uma imagem é desenhada por vez, em cerca de 0,3 s. As demais esperam na fila. Com 2, a memória passava de 440 MB.
- Perfis prontos ficam em cache até algo mudar, com limite de 50.
- Imagem final com 1000 px de largura e altura de até 2224 px, contando o banner.
- Imagens enviadas são verificadas pelo conteúdo, não pela extensão. São recusadas acima de 25 megapixels, reduzidas para no máximo 1200 px e regravadas em WebP, o que remove localização e outros metadados.
- As imagens ficam no banco, junto com o resto, e entram no mesmo backup.
- O bot só baixa arquivos enviados pelo próprio Discord. Não aceita endereço de imagem.
- Todo botão confere no servidor quem clicou, porque o identificador do botão não é prova de permissão.

### Quando algo falha

- **O desenho falha:** o perfil aparece na versão em texto, com aviso, e o erro vai para o log.
- **Uma imagem está corrompida:** o perfil usa a cor do tema no lugar.
- **O banco cai:** o bot responde que está em manutenção e tenta reconectar.
- **Mensagem direta fechada:** o aviso continua em `/avisos`.

## 8. Hospedagem

- **Desenvolvimento:** no PC, em um servidor de teste e com um bot de teste separado.
- **Produção:** Shard Cloud, com 512 MB para o bot. O consumo real será medido antes de ir ao ar.
- **Segredos:** `DISCORD_TOKEN` e `DATABASE_URL` ficam em variáveis de ambiente. O `.env` fica fora do Git, e o repositório traz só um `.env.example`.
- **Backup:** a documentação da Shard Cloud cita backup com um clique, até 8 por banco, e automático diário só no Pro ou superior. No Core, o comando `npm run backup` salva uma cópia no PC. O arquivo tem dados pessoais e não vai para o GitHub.
- **Atualização:** toda migração do banco é testada em uma cópia. Antes de atualizar a produção, faz-se um backup.

A confirmar com a Shard Cloud: se o Core inclui PostgreSQL e quanta memória o banco usa.

## 9. Pronto quando

1. Uma pessoa nova personaliza e publica o perfil em menos de 3 minutos.
2. Os 6 temas ficam legíveis com textos no tamanho máximo, acentos e emojis.
3. Reiniciar ou atualizar o bot não perde nenhum dado publicado.
4. Bloqueio, suspensão, aprovação de depoimento e exclusão de dados têm testes automáticos.
5. Tentar usar o botão de outra pessoa não altera nada.
6. Com 10 pedidos de perfil ao mesmo tempo, o bot continua respondendo e fica abaixo de 512 MB.
7. Um backup foi restaurado com sucesso pelo menos uma vez.

## 10. Ordem de construção

1. Base: projeto, banco, migrações e conexão com o Discord.
2. Desenho do perfil e os 6 temas.
3. Editor com rascunho e envio de imagens.
4. Moderação e bloqueio, antes de abrir recados.
5. Recados, depoimentos, Top 8, visitas e avisos.
6. Privacidade, backup e ida ao ar.

Depois da primeira versão, em projetos separados: comunidades, atividades, e moedas com molduras para desbloquear.

## 11. Decisões de quem constrói

Nomes de arquivos e tabelas, desenho exato dos temas e das molduras, quais fontes livres usar e os textos de botões e mensagens, sempre em português do Brasil.

## Minigames (0.21.0)

- `/minigames` abre um menu em imagem, só para quem usou, com caça ao tesouro e blackjack.
- Sem aposta: perder não custa nada. Vitória rende moedas, até 60 por dia somando os dois jogos.
- Caça ao tesouro: mapa 5 × 5, 4 pás, pistas pela distância em passos. Simulação: quem segue as pistas ganha perto de 93%; no chute, 16%.
- Blackjack: baralho novo por partida, o Robbie compra até 17, ás vale 1 ou 11.
- Uma partida por jogo e por pessoa, guardada no banco. O baú e a carta virada nunca vão para a tela, para o texto alternativo nem para o arquivo de dados antes do fim.

### Mais dois jogos (0.22.0)

- Palavra secreta: 92 palavras em 6 assuntos, 23 botões de letra (sem K, W e Y), 6 balões no lugar do boneco da forca. A mesma palavra não sai duas vezes seguidas.
- Jogo da memória: 16 cartas, 8 pares, 8 erros. Um par errado fica à vista até a próxima jogada. Simulação: quem lembra das últimas 4 cartas ganha perto de 64%.
- O limite de 60 moedas por dia vale para os quatro jogos juntos.

## Missões (0.23.0)

- `/missoes`: 5 diárias, 4 semanais e 1 da comunidade, em uma imagem só para quem usou.
- As missões saem da data, sem sorteio guardado: todo mundo tem as mesmas. Mensagens e minigames aparecem todo dia; as outras três se revezam.
- Prêmio automático. `missoes_premios` tem uma linha por prêmio pago e impede pagar duas vezes.
- O que conta: mensagem e call pela mesma régua do XP, partida terminada, vitória, recado, primeira visita do dia a um perfil e bônus da loja.
- Comunidade: a meta é decidida no começo da semana e não muda; cada pessoa conta até 25% dela; só ganha quem fez o mínimo, inclusive depois de batida, na mesma semana.
- O progresso é apagado depois de 30 dias.

## Cargos de entrada (0.24.0)

- `/entrada ligar` guarda até dois cargos, dá para quem não tem e passa a dar para quem entra. O bot confere de novo quando liga.
- Recusa cargo com poder de staff, de integração, acima do Robbie ou acima de quem usou o comando. Bots não recebem.
- Com a triagem de regras do Discord ligada, a pessoa recebe quando aceita as regras: dar antes pularia essa etapa.

## Cargos de estrelas (0.25.0)

- 11 cargos do servidor, achados pelo desenho do nome. Começam nos níveis 1, 5, 10, 21, 40, 60, 80, 91, 96, 100 e 200, e cada um vale até o próximo.
- Os níveis 91 e 96 são escolha minha: o dono deixou esses dois em branco. `/estrelas nivel` muda qualquer um.
- Um cargo por pessoa. O bot não rebaixa quem tem um cargo acima do nível, dado à mão. Desligar o XP apaga o nível e tira o cargo.

## Foto, banner e fundo próprios (0.26.0)

- Em `/editar`, a aba **Foto, banner e fundo** recebe uma imagem de cada. Valem as regras do Piclog: até 8 MB, a staff vê, quem entrou há menos de 7 dias espera aprovação, e a imagem trocada é apagada ao salvar.
- O fundo não é uma peça solta do tema: ele passa pelo mesmo tratamento do banner (tom, retícula, linhas de monitor), ganha a cor do tema por cima (`veu`, em `src/render/catalogo.js`) e a estampa. Ao trocar de tema, a mesma foto muda de cara.
- No Mensageiro, vira papel de parede da conversa. No Teatro, vira o cenário do palco.
- A foto própria aparece no perfil da pessoa e na lista de amigos dos outros. Nos clubes e na loja, continua a do Discord.

## Baú diário (0.28.0)

- `/bau-diario`: um baú por dia, de graça, em seis raridades. O prêmio cai na carteira antes de a tela mostrar o baú fechado e, 1,8 segundo depois, aberto.
- 5 dias seguidos rendem um mega-baú, com raridade própria e prêmios maiores. Ele fica guardado. Pular um dia volta a trilha ao começo.
- As chances aparecem na própria tela e em **Chances e prêmios**. Baú não se compra.
- As artes são do dono do servidor, reduzidas para 640 por 640.

## Penguin Times (0.29.0)

- `/jornal criar` e `/jornal corrigir`: só o dono do servidor (ou `DONO_ID`), conferido em cada clique. Existe um rascunho por vez, e ele fica salvo.
- Sete partes, todas opcionais, em até duas páginas. O verso só existe com matéria do verso ou segredos; sem ele, as piadas vão para a capa.
- A organização segue os jornais do Club Penguin que o dono mandou de referência. O desenho, o nome e o pinguim são próprios: nada do logo nem dos personagens originais.
- O número da edição é dado ao postar. Se o envio falhar, ela volta a ser rascunho e o número não é gasto.
- A mensagem não marca ninguém e tem o botão **Ler em texto**, que responde só para quem clicou.
- As fotos ficam em `jornal_imagens`, separadas das imagens de perfil, e a foto trocada é apagada na hora.

## Boas-vindas e comandos com ponto (0.30.0)

- `.boasvindas`: cartão com o fundo enviado pelo dono, a foto da pessoa e "Boas-Vindas". Começa desligado; `.boasvindas ligar` escolhe o canal.
- `.painel` e `/mod painel`: a mesma tela, com botões. Cada clique confere de novo se a pessoa é da staff.
- Antes de entrar, o bot pergunta ao Discord se o Message Content Intent está ligado e só então o pede. Pedir sem estar ligado impediria o bot de entrar.
- Sair e voltar em menos de 10 minutos não repete o cartão. Bots não recebem.
- A fonte do cartão é enviada pelo dono e fica no banco. Sem ela, vale a Fira Sans Black.

## Todos os comandos da staff com ponto (0.31.0)

- `.jornal`, `.suporte`, `.clubnet`, `.entrada`, `.estrelas`, `.suspender`, `.liberar`, `.palavras` e `.registro` chamam o mesmo código do `/`, com as mesmas permissões.
- Uma resposta a mensagem comum é pública. Por isso, o editor do jornal, as palavras, o registro e a lista de atendimentos abrem por um botão, só para quem clica.
- `.painel` mostra o estado de cada função e tem botões que fazem o mesmo.
