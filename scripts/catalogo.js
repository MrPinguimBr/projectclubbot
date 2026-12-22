// Gera a página do catálogo do Robbie a partir do próprio código: npm run catalogo -- pasta
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { COMANDOS } from '../src/discord/comandos.js';
import { LIMITES, aplicarTema, normalizar, perfilPadrao } from '../src/perfil.js';
import { ADESIVOS, BLOCOS, BORDAS, CONQUISTAS, FIGURINHAS, FONTES, MAX_ADESIVOS, MOLDURAS, PADROES, PALETAS, POSICOES, RARIDADES, SERIES, TEMAS, TITULOS } from '../src/render/catalogo.js';
import { desenharMedalha } from '../src/render/colecao.js';
import { desenharAdesivo, desenharCaixa, desenharFoto, desenharFundo, desenharTitulo } from '../src/render/enfeites.js';
import { carregarFontes, fonte } from '../src/render/fontes.js';
import { desenharPerfil } from '../src/render/index.js';

const pasta = process.argv[2] ?? 'catalogo';
mkdirSync(`${pasta}/img`, { recursive: true });
carregarFontes();
const exemplo = createCanvas(220, 72);
{
  const x = exemplo.getContext('2d');
  carregarFontes();
  x.fillStyle = '#ffd23f'; x.beginPath(); x.roundRect(2, 2, 216, 68, 16); x.fill();
  x.strokeStyle = '#111111'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#111111'; x.font = fonte('cartaz', 44); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('VINIL', 110, 38);
}
const etiqueta = exemplo.toBuffer('image/png');
/** Foto de exemplo para o Piclog: um pôr do sol desenhado. */
const cena = createCanvas(640, 400);
{
  const x = cena.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 270);
  g.addColorStop(0, '#5b4b9a'); g.addColorStop(1, '#ff9d6c');
  x.fillStyle = g; x.fillRect(0, 0, 640, 400);
  x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(430, 225, 62, 0, 7); x.fill();
  x.fillStyle = '#3c3a6e'; x.beginPath(); x.moveTo(0, 270); x.quadraticCurveTo(140, 120, 290, 270); x.quadraticCurveTo(470, 190, 640, 270); x.lineTo(640, 400); x.lineTo(0, 400); x.fill();
  x.fillStyle = '#25305c'; x.fillRect(0, 290, 640, 110);
}
const piclog = cena.toBuffer('image/png');
/** Banner de exemplo. */
const faixa = createCanvas(1000, 400);
{
  const x = faixa.getContext('2d');
  x.fillStyle = '#17324d'; x.fillRect(0, 0, 1000, 400);
  ['#e23d80', '#ff7a3d', '#ffd23f', '#19c2c9'].forEach((cor, i) => {
    x.strokeStyle = cor; x.lineWidth = 34; x.beginPath(); x.arc(760, 430, 380 - i * 48, 0, 7); x.stroke();
  });
}
const banner = faixa.toBuffer('image/png');
const base = perfilPadrao('Robbie');

async function peca(nome, w, h, desenhar) {
  const c = createCanvas(w * 2, h * 2);
  const x = c.getContext('2d');
  x.scale(2, 2);
  desenhar(x, w, h);
  writeFileSync(`${pasta}/img/${nome}.webp`, await c.encode('webp', 88));
}
const chao = (x, w, h, cor = '#cfe9e6') => { x.fillStyle = cor; x.fillRect(0, 0, w, h); };

for (const id of Object.keys(TEMAS)) {
  const png = await desenharPerfil({
    perfil: normalizar(aplicarTema({ ...base, status: 'online até o modem cair', humor: 'nostálgico 📼', sobre: 'Coleciono consoles esquecidos e aceito indicação de banda que ninguém conhece.', ouvindo: 'uma demo gravada em garagem', jogando: 'um RPG de 1998', piclog: 'exemplo', legenda: 'fim de tarde na serra' }, id)),
    foto: null, fundo: null, avatar: null, visitas: 128, top8: ['Bia', 'Caio', 'Duda', 'Enzo', 'Fê', 'Gui', 'Hel', 'Ivo'].map((nome) => ({ nome, avatar: null })),
    banner, conquistas: ['caranova', 'turma', 'bemfalado', 'albumcheio'], piclog, contagem: { recados: 42, depoimentos: 7 }, clube: { nome: 'Clube do Vinil', foto: null, etiqueta },
    depoimento: { autor: 'Duda', texto: 'Gente boa demais.' },
  });
  const img = await loadImage(png);
  const c = createCanvas(700, Math.round(img.height * 0.7));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  writeFileSync(`${pasta}/img/tema-${id}.webp`, await c.encode('webp', 86));
}
for (const id of Object.keys(FONTES)) {
  await peca(`fonte-${id}`, 260, 120, (x, w, h) => {
    chao(x, w, h, '#ffffff');
    x.fillStyle = '#0c2b2e';
    x.font = fonte(id, 34, true); x.fillText('Coração', 16, 52);
    x.font = fonte(id, 19); x.fillText('Deixa um recado aí!', 16, 90);
  });
}
for (const id of Object.keys(MOLDURAS)) {
  await peca(`moldura-${id}`, 200, 200, (x, w, h) => { chao(x, w, h); desenharFoto(x, null, 26, 26, 148, 'Robbie', { ...base, moldura: id, cores: { ...base.cores, destaque: '#e23d80', borda: '#0c6468' } }); });
}
for (const id of Object.keys(ADESIVOS)) {
  await peca(`adesivo-${id}`, 150, 150, (x, w, h) => { chao(x, w, h); desenharAdesivo(x, { id, pos: 'meio' }, w, h); });
}
for (const id of Object.keys(PADROES)) await peca(`padrao-${id}`, 260, 140, (x, w, h) => desenharFundo(x, w, h, { tipo: 'padrao', padrao: id, cor: '#ffe27a', cor2: '#f6a93b' }));
const cores = { ...base.cores, caixa: '#ffffff', borda: '#0c6468', destaque: '#e23d80', titulo: '#0c6468' };
for (const id of Object.keys(BORDAS)) await peca(`borda-${id}`, 260, 130, (x, w, h) => { chao(x, w, h); desenharCaixa(x, 24, 22, w - 54, h - 50, { cores, caixa: { opacidade: 1, raio: 8, borda: id } }); });
for (const id of Object.keys(TITULOS)) {
  await peca(`titulo-${id}`, 260, 130, (x, w, h) => {
    const p = { cores, fonteTitulo: 'inter', caixa: { opacidade: 1, raio: 6, borda: 'solida', titulo: id } };
    chao(x, w, h); desenharCaixa(x, 20, 24, w - 40, h - 44, p); desenharTitulo(x, 20, 24, w - 40, 'Sobre mim', 19, p);
  });
}

for (const [id, f] of Object.entries(FIGURINHAS)) {
  await peca(`figurinha-${id}`, 150, 150, (x, w, h) => {
    chao(x, w, h, { comum: '#e3eaf0', rara: '#bfe0fa', lendaria: '#ffe39a' }[f.raridade]);
    x.strokeStyle = RARIDADES[f.raridade].cor; x.lineWidth = 8; x.strokeRect(0, 0, w, h);
    desenharAdesivo(x, { id, pos: 'meio' }, w, h);
  });
}
for (const id of Object.keys(CONQUISTAS)) await peca(`conquista-${id}`, 150, 150, (x, w, h) => { chao(x, w, h); desenharMedalha(x, id, w / 2, h / 2, 128); });

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const DETALHE = {
  perfil: 'Sem escolher ninguém, mostra o seu. Conta uma visita por pessoa por dia.',
  editar: 'Só você vê o editor. Tem abas para tema, fundo, cores, caixas, fontes, foto, banner, Piclog, textos, blocos e adesivos. Nada é publicado antes de Salvar, e dá para voltar à versão anterior.',
  recado: `Até ${LIMITES.recado} caracteres, público. Um por minuto no mesmo perfil e 5 a cada 10 minutos.`,
  depoimento: `Até ${LIMITES.depoimento} caracteres. Só aparece se a pessoa aceitar.`,
  amigos: 'Escolha até 8 pessoas e suba cada uma de posição.',
  conquistas: 'Mostra as que você tem e o que falta para ganhar as outras. Destaque até 4 no perfil.',
  album: 'Um pacote grátis por dia, com 3 figurinhas, e um a cada conquista. Troque 5 repetidas por outro pacote.',
  clubes: 'Cada pessoa participa de um clube só, e entrar em outro troca. A etiqueta do clube aparece ao lado do nome no perfil. Só o dono do servidor cria, edita e apaga clubes.',
  avisos: 'Recados novos, conquistas, quem colocou você nos amigos e depoimentos para aceitar ou recusar.',
  privacidade: 'Liga visitantes recentes e resumo por mensagem, desbloqueia pessoas, baixa ou apaga os seus dados.',
  'Ver perfil': 'Clique com o botão direito em alguém e abra Apps.',
  'mod suspender': 'Por 1, 7 ou 30 dias, ou até a staff liberar. A pessoa vê o motivo.',
  'mod liberar': 'Encerra a suspensão antes do prazo.',
  'mod palavras': 'Vale a palavra inteira, com ou sem acento.',
  'mod registro': 'Mostra as últimas 15 ações, com quem fez e por quê.',
};
const comandos = COMANDOS.flatMap((c) => (c.name === 'mod'
  ? c.options.map((o) => ({ nome: `mod ${o.name}`, desc: o.description, ops: o.options ?? [], staff: true }))
  : [{ nome: c.name, desc: c.description || 'Abre o perfil da pessoa.', ops: c.options ?? [], menu: c.type === 2 }]));
const linhaComando = (c) => `<li class=item data-b="${esc(`${c.nome} ${c.desc} ${DETALHE[c.nome] ?? ''}`)}"><h3>${c.menu ? '' : '/'}${esc(c.nome)}${c.ops.map((o) => ` <i>${esc(o.name)}${o.required ? '' : ' (opcional)'}</i>`).join(',')}</h3><p><b>${esc(c.desc)}</b> ${esc(DETALHE[c.nome] ?? '')}</p></li>`;
const galeria = (tipo, itens, extra = '') => `<ul class="grade ${extra}">${Object.entries(itens).map(([id, v]) => {
  const nome = typeof v === 'string' ? v : v.nome;
  return `<li class=item data-b="${esc(`${tipo} ${nome} ${id}`)}"><img src="img/${tipo}-${id}.webp" alt="${esc(nome)}"${tipo === 'tema' ? '' : ' loading=lazy'}><b>${esc(nome)}</b><code>${id}</code></li>`;
}).join('')}</ul>`;
const conta = (o) => Object.keys(o).length;
const secao = (id, titulo, texto, corpo) => `<section id=${id}><h2>${titulo}</h2>${texto ? `<p class=nota>${texto}</p>` : ''}${corpo}</section>`;
const BOTOES = [
  ['No perfil', 'Recados, Depoimentos, Clube, Ver em texto, Mais, Conquistas, Álbum'],
  ['Em Mais, no perfil dos outros', 'Escrever recado, Escrever depoimento, Bloquear, Denunciar'],
  ['Em Mais, no seu perfil', 'Editar perfil, Amigos, Avisos, Privacidade'],
  ['Dentro de um clube', 'Entrar, Trocar ou Sair, Ver todos. Para o dono do servidor: Editar e Apagar'],
  ['No canal da staff', 'Aprovar ou Remover imagem; Remover, Ignorar ou Suspender em uma denúncia'],
];
const LIM = [
  ['Nome no perfil', `${LIMITES.nome} caracteres`], ['Status, humor, ouvindo e jogando', `${LIMITES.status} caracteres cada`], ['Sobre mim', `${LIMITES.sobre} caracteres`],
  ['Banner', 'O do Discord, uma imagem enviada ou nenhum'],
  ['Conquistas em destaque', '4'],
  ['Piclog', `Uma imagem, com legenda de até ${LIMITES.legenda} caracteres`],
  ['Nome do clube', `${LIMITES.clube} caracteres, sem repetir`],
  ['Etiqueta do clube', 'PNG, JPG ou WebP até 8 MB, reduzida para caber em 480 x 120 px'],
  ['Links', `${LIMITES.links}, sempre com https`], ['Adesivos', `${MAX_ADESIVOS} por perfil, em ${conta(POSICOES)} posições`], ['Imagem enviada', '8 MB; PNG, JPG ou WebP parado'],
  ['Blocos do perfil', Object.values(BLOCOS).join(', ')],
];
const IDEIAS = [
  ['Clubes criados pelos membros', 'Hoje só o dono do servidor cria.'], ['Cutucadas', 'Um oi rápido no perfil de alguém.'], ['Sorte do dia', 'Uma frase nova por dia.'],
  ['Enquetes e quizzes', 'Criados pelos próprios membros.'], ['Desafio semanal', 'Uma atividade para o servidor inteiro.'], ['Troca de figurinhas', 'Entre duas pessoas, com as duas confirmando.'], ['Moedas', 'Ganhas ao participar, para desbloquear molduras e temas.'],
];
const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const cosmeticos = [TEMAS, PALETAS, FONTES, MOLDURAS, ADESIVOS, PADROES, BORDAS, TITULOS].reduce((n, o) => n + conta(o), 0);

writeFileSync(`${pasta}/index.html`, `<!DOCTYPE html>
<html lang=pt-BR><head><meta charset=utf-8><meta name=viewport content="width=device-width">
<title>Catálogo do Robbie</title>
<meta name="claude:search" content="Catálogo do Robbie, um bot de Discord com perfis no estilo das redes sociais antigas. Lista comandos, botões e limites e mostra desenhados os temas, paletas, fontes, molduras, adesivos, fundos, caixas, figurinhas do álbum e conquistas. Tem busca por nome. Visual azul-petróleo, amarelo e rosa. Também chamado de lista de comandos ou wiki do bot.">
<link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Bangers&family=Inter:wght@400;700&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#071f21);--ink:light-dark(#0c2b2e,#e4f6f4);--sub:light-dark(#3d5f62,#a5c9c7);--sol:light-dark(#ffd23f,#ffd23f);--rosa:light-dark(#c01f64,#ff86b7);--fio:light-dark(#bcd9d7,#1f4a4d)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:72px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
h1,h2{font-family:Bangers,Impact,sans-serif;font-weight:400;line-height:1.05;margin:0;letter-spacing:.02em}h2{font-size:clamp(32px,4.5vw,44px)}h3{font-size:18px;margin:0}
ul{list-style:none;margin:0;padding:0}p{margin:0}img{display:block;max-width:100%}
header,nav,main,footer{padding-inline:max(16px,calc(50vw - 620px),4vw)}
:focus-visible{outline:3px solid var(--rosa);outline-offset:2px}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style></head><body>
<style>
header{background:#0c6468;color:#fff;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:24px;align-items:center;overflow:hidden;height:clamp(330px,46vw,470px)}
h1{font-size:clamp(40px,6vw,52px)}header p{margin-top:12px;max-width:36ch}
.pilha{position:relative;height:100%}.pilha img{position:absolute;width:46%;box-shadow:0 10px 0 #07484b;border:4px solid #fff}
.pilha img:nth-child(1){left:0;top:16%;transform:rotate(-6deg)}.pilha img:nth-child(2){right:0;top:12%;transform:rotate(6deg)}.pilha img:nth-child(3){left:27%;top:6%}
@media(max-width:600px){header{height:auto;grid-template-columns:minmax(0,1fr);padding-top:28px;gap:0}.pilha{height:260px;margin-top:20px}}
</style>
<header><div><h1>Tudo o que o Robbie faz</h1><p>${comandos.length} comandos e ${cosmeticos} cosméticos para deixar cada perfil com a cara do dono, mais ${conta(FIGURINHAS)} figurinhas e ${conta(CONQUISTAS)} conquistas para colecionar.</p><p>Atualizado em ${hoje}.</p></div>
<div class=pilha>${['terminal', 'diario', 'zine'].map((t) => `<img src="img/tema-${t}.webp" alt="Perfil no tema ${esc(TEMAS[t].nome)}">`).join('')}</div></header>
<style>
nav{background:var(--sol);color:#0c2b2e;position:sticky;top:0;z-index:2;display:flex;gap:16px;align-items:center;padding-block:8px}
nav div{display:flex;gap:4px;overflow-x:auto;flex:1}nav a{color:inherit;font-weight:700;text-decoration:none;padding:10px;flex:none}nav a:hover{text-decoration:underline}
#busca{flex:0 1 220px;font:inherit;height:44px;padding:0 12px;border:2px solid #0c2b2e;background:#fff;color:#0c2b2e;border-radius:0}#busca::placeholder{color:#4a6264}
@media(max-width:600px){nav{flex-wrap:wrap;gap:4px}nav div{flex-basis:100%}#busca{flex:1 1 100%}}
</style>
<nav><div>${[['comandos', 'Comandos'], ['temas', 'Temas'], ['cores', 'Cores'], ['fontes', 'Fontes'], ['molduras', 'Molduras'], ['adesivos', 'Adesivos'], ['figurinhas', 'Figurinhas'], ['conquistas', 'Conquistas'], ['fundos', 'Fundos'], ['caixas', 'Caixas'], ['limites', 'Limites'], ['proximos', 'Próximos']].map(([i, n]) => `<a href="#${i}">${n}</a>`).join('')}</div><input id=busca type=search placeholder="Buscar" aria-label="Buscar comando ou cosmético"></nav>
<style>
main{padding-block:8px 40px}section{padding-block:36px 12px}.nota{color:var(--sub);margin:6px 0 0;max-width:68ch}h2+ul,.nota+ul,.nota+dl,h2+dl{margin-top:20px}
.lista{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));column-gap:40px}.lista li{padding:14px 0;border-top:2px solid var(--fio)}
.lista i{font-style:normal;font-weight:400;color:var(--rosa)}.lista p{color:var(--sub)}.lista p b{color:var(--ink);display:block}
.sub{font-size:20px;margin:28px 0 12px}
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(46%,190px),1fr));gap:20px 16px}.grade li{display:grid;align-content:start}.grade img{width:100%;margin-bottom:8px;border:1px solid var(--fio)}
.grade code{font-size:14px;color:var(--sub)}.temas{grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr))}.mini{grid-template-columns:repeat(auto-fill,minmax(min(30%,140px),1fr))}
.faixa{display:flex;height:72px;margin-bottom:8px;border:1px solid var(--fio)}.faixa span{flex:1}
dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);margin:0}dt,dd{margin:0;padding:12px 0;border-top:2px solid var(--fio)}dt{font-weight:700;padding-right:16px}
[hidden]{display:none!important}#nada{padding:40px 0;font-size:18px}
footer{background:#0c6468;color:#fff;padding-block:24px}
</style>
<main>
<p id=nada hidden>Nada com esse nome. Tente outra palavra.</p>
${secao('comandos', 'Comandos', 'Digite no servidor. O que aparece em rosa é o que o comando pede.', `<ul class=lista>${comandos.filter((c) => !c.staff).map(linhaComando).join('')}</ul><h3 class=sub>Só para a staff</h3><ul class=lista>${comandos.filter((c) => c.staff).map(linhaComando).join('')}</ul><h3 class=sub>Botões</h3><ul class=lista>${BOTOES.map(([a, b]) => `<li class=item data-b="botao ${esc(a + b)}"><h3>${a}</h3><p>${b}</p></li>`).join('')}</ul>`)}
${secao('temas', 'Temas', 'Um ponto de partida: trocar de tema muda só a aparência, nunca os textos nem as fotos. O tema <code>rede2005</code> usa o formato Ficha, em três colunas; os outros usam o Clássico. Dá para combinar qualquer tema com qualquer formato. As pessoas das imagens são exemplos.', galeria('tema', TEMAS, 'temas'))}
${secao('cores', 'Paletas de cores', 'Também dá para escolher cada cor por código, como #ff66cc.', `<ul class=grade>${Object.entries(PALETAS).map(([id, p]) => `<li class=item data-b="paleta cores ${esc(p.nome)}"><div class=faixa>${Object.values(p.cores).map((c) => `<span style="background:${c}"></span>`).join('')}</div><b>${p.nome}</b><code>${id}</code></li>`).join('')}</ul>`)}
${secao('fontes', 'Fontes', 'Uma para os títulos e outra para os textos.', galeria('fonte', FONTES))}
${secao('molduras', 'Molduras da foto', '', galeria('moldura', MOLDURAS, 'mini'))}
${secao('adesivos', 'Adesivos', `Até ${MAX_ADESIVOS} por perfil, um em cada posição: ${Object.values(POSICOES).map((p) => p.toLowerCase()).join('; ')}.`, galeria('adesivo', ADESIVOS, 'mini'))}
${secao('figurinhas', 'Álbum de figurinhas', `As raras têm borda holográfica e as lendárias são inteiras em foil. Chance de cada figurinha do pacote: ${Object.values(RARIDADES).map((r) => `${r.nome.toLowerCase()} ${r.peso}%`).join(', ')}. As que a pessoa tem também servem de adesivo no perfil.`, Object.values(SERIES).map((s) => `<h3 class=sub>${esc(s.nome)}</h3><ul class="grade mini">${s.itens.map((i) => `<li class=item data-b="figurinha ${esc(`${i.nome} ${i.id} ${RARIDADES[i.raridade].nome} ${s.nome}`)}"><img src="img/figurinha-${i.id}.webp" alt="${esc(i.nome)}" loading=lazy><b>${esc(i.nome)}</b><span>${RARIDADES[i.raridade].nome}</span><code>${i.id}</code></li>`).join('')}</ul>`).join(''))}
${secao('conquistas', 'Conquistas', 'Cada uma dá um pacote de figurinhas, uma vez só, e nunca é perdida.', `<ul class="grade mini">${Object.entries(CONQUISTAS).map(([id, q]) => `<li class=item data-b="conquista ${esc(`${q.nome} ${id} ${q.como} ${q.metal}`)}"><img src="img/conquista-${id}.webp" alt="${esc(q.nome)}" loading=lazy><b>${esc(q.nome)}</b><span>${esc(q.como)}</span><code>${id}</code></li>`).join('')}</ul>`)}
${secao('fundos', 'Desenhos de fundo', 'As duas cores são livres. O fundo também pode ser cor lisa, degradê ou uma imagem enviada.', galeria('padrao', PADROES))}
${secao('caixas', 'Caixas', 'Bordas com canto reto ou redondo, e transparência de caixa cheia até sem caixa.', `${galeria('borda', BORDAS)}<h3 class=sub>Título da caixa</h3>${galeria('titulo', TITULOS)}`)}
${secao('limites', 'Limites', '', `<dl>${LIM.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`)}
${secao('proximos', 'Próximos', 'Ainda não existem no bot. São as ideias do projeto para as próximas versões.', `<ul class=lista>${IDEIAS.map(([a, b]) => `<li class=item data-b="${esc(a + b)}"><h3>${a}</h3><p>${b}</p></li>`).join('')}</ul>`)}
</main>
<footer>As imagens foram desenhadas pelo próprio Robbie.</footer>
<script>{
const limpar=t=>t.toLowerCase().normalize('NFD').replace(/\\p{M}/gu,''),q=document.getElementById('busca'),itens=[...document.querySelectorAll('.item')];
const filtrar=()=>{const t=limpar(q.value.trim().replace(/^\\//,''));
for(const i of itens)i.hidden=!limpar(i.dataset.b).includes(t);
for(const u of document.querySelectorAll('main ul')){u.hidden=!u.querySelector('.item:not([hidden])');const p=u.previousElementSibling;if(p?.matches('.sub'))p.hidden=u.hidden}
for(const s of document.querySelectorAll('section'))s.hidden=!!t&&!s.querySelector('.item:not([hidden])');
document.getElementById('nada').hidden=itens.some(i=>!i.hidden)};
q.addEventListener('input',()=>{filtrar();window.claude?.hot?.snapshot(()=>({b:q.value}))});
window.claude?.hot?.ready?.(d=>{if(d?.b){q.value=d.b;filtrar()}});
}</script></body></html>`);
console.log(`${comandos.length} comandos, ${cosmeticos} cosméticos`);
