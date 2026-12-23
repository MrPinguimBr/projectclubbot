// Peças e temas do perfil, blocos e conquistas.
// Fontes, padrões, molduras, bordas e títulos são peças para montar temas; só os temas aparecem no editor.

export const FONTES = {
  inter: { nome: 'Limpa', pacote: 'inter', peso: 700, escala: 0.94 },
  lora: { nome: 'Livro', pacote: 'lora', peso: 700, escala: 0.98 },
  comic: { nome: 'Gibi', pacote: 'comic-neue', peso: 700, escala: 1.02 },
  pixel: { nome: 'Terminal', pacote: 'vt323', escala: 1.25 },
  arcade: { nome: 'Fliperama', pacote: 'press-start-2p', escala: 0.62 },
  pincel: { nome: 'Pincel', pacote: 'pacifico', escala: 0.98 },
  caderno: { nome: 'Caderno', pacote: 'caveat', peso: 700, escala: 1.25 },
  futuro: { nome: 'Futuro', pacote: 'orbitron', peso: 700, escala: 0.88 },
  maquina: { nome: 'Máquina de escrever', pacote: 'special-elite', escala: 0.98 },
  cartaz: { nome: 'Cartaz', pacote: 'bangers', escala: 1.12 },
};

export const PADROES = {
  estrelas: 'Estrelas', coracoes: 'Corações', pontos: 'Bolinhas',
  xadrez: 'Xadrez', listras: 'Listras', grade: 'Grade',
};

export const MOLDURAS = {
  simples: 'Simples', redonda: 'Redonda', polaroid: 'Foto instantânea', neon: 'Neon',
  pixel: 'Pixel', fita: 'Colada com fita', selo: 'Selo', dupla: 'Dupla',
};

export const BORDAS = {
  nenhuma: 'Sem borda', solida: 'Lisa', dupla: 'Dupla', tracejada: 'Tracejada',
  relevo: 'Relevo de janela', sombra: 'Sombra dura',
};

export const TITULOS = { barra: 'Barra', etiqueta: 'Etiqueta', linha: 'Linha' };

/**
 * `ganhou` recebe os números da pessoa (ver numerosDe em src/servicos/colecao.js).
 * Uma conquista ganha nunca é perdida. Não mude os códigos: eles ficam no banco.
 */
export const CONQUISTAS = {
  caranova: { nome: 'Cara nova', como: 'Publique o seu perfil', metal: 'bronze', arte: 'estrela', ganhou: (n) => n.publicou },
  retratista: { nome: 'Retratista', como: 'Coloque uma imagem no Piclog', metal: 'bronze', arte: 'camera', ganhou: (n) => n.piclog },
  clubista: { nome: 'Clubista', como: 'Entre em um clube', metal: 'bronze', arte: 'boton', ganhou: (n) => n.clube },
  falante: { nome: 'Falante', como: 'Deixe 10 recados', metal: 'bronze', arte: 'celular', ganhou: (n) => n.recadosFeitos >= 10 },
  tagarela: { nome: 'Tagarela', como: 'Deixe 100 recados', metal: 'ouro', arte: 'modem', ganhou: (n) => n.recadosFeitos >= 100 },
  popular: { nome: 'Popular', como: 'Receba 25 recados', metal: 'prata', arte: 'fone', ganhou: (n) => n.recadosRecebidos >= 25 },
  turma: { nome: 'Turma completa', como: 'Tenha 8 amigos no perfil', metal: 'prata', arte: 'controle', ganhou: (n) => n.amigos >= 8 },
  querido: { nome: 'Querido', como: 'Esteja nos amigos de 5 pessoas', metal: 'ouro', arte: 'coracao', ganhou: (n) => n.amigoDe >= 5 },
  poeta: { nome: 'Poeta', como: 'Tenha 3 depoimentos seus aceitos', metal: 'prata', arte: 'cassete', ganhou: (n) => n.depoimentosFeitos >= 3 },
  bemfalado: { nome: 'Bem falado', como: 'Aceite 5 depoimentos', metal: 'ouro', arte: 'flor', ganhou: (n) => n.depoimentosRecebidos >= 5 },
  vitrine: { nome: 'Na vitrine', como: 'Chegue a 50 visitas', metal: 'prata', arte: 'tv', ganhou: (n) => n.visitas >= 50 },
  famoso: { nome: 'Famoso', como: 'Chegue a 500 visitas', metal: 'ouro', arte: 'raio', ganhou: (n) => n.visitas >= 500 },
  veterano: { nome: 'Veterano', como: 'Esteja há 1 ano no servidor', metal: 'ouro', arte: 'lua', ganhou: (n) => n.diasNoServidor >= 365 },
};
export const MAX_DESTAQUES = 4;

export const BLOCOS = {
  sobre: 'Sobre mim', piclog: 'Piclog', conquistas: 'Conquistas', top8: 'Amigos', ouvindo: 'Ouvindo', jogando: 'Jogando',
  depoimento: 'Depoimento', clubes: 'Clube', links: 'Links',
};

/**
 * Cada tema é um pacote fechado: quem usa escolhe o tema inteiro, nunca uma peça.
 * banner: como a imagem da pessoa combina com o tema (ver src/render/banner.js).
 * formato: 'classico' (padrão), 'ficha' (três colunas), 'mensageiro' (janela de conversa) ou 'teatro' (palco de papel).
 * Os temas com preço em src/loja.js só aparecem no editor de quem comprou.
 * Trocar de tema não mexe nos textos, nos blocos nem nas imagens da pessoa.
 */
export const TEMAS = {
  janela: {
    nome: 'Janela 2002',
    banner: { tinta: 0.12, efeito: 'vidro', fim: 'linha' },
    fundo: { tipo: 'degrade', cor: '#3f8fc4', cor2: '#9ed8c6' },
    cores: { texto: '#1c2733', titulo: '#0f3f66', caixa: '#eef3f4', borda: '#7f97a6', destaque: '#1f6fb2' },
    caixa: { opacidade: 1, raio: 4, borda: 'relevo', titulo: 'barra' },
    fonteTitulo: 'inter', fonteTexto: 'inter', moldura: 'simples',
  },
  comunidade: {
    nome: 'Vizinhança',
    banner: { tinta: 0.25, fim: 'fusao' },
    fundo: { tipo: 'padrao', padrao: 'pontos', cor: '#d9e2f5', cor2: '#c5d2ee' },
    cores: { texto: '#33394d', titulo: '#a02f6f', caixa: '#ffffff', borda: '#b5c3e3', destaque: '#d4578f' },
    caixa: { opacidade: 1, raio: 14, borda: 'solida', titulo: 'linha' },
    fonteTitulo: 'comic', fonteTexto: 'comic', moldura: 'redonda',
  },
  terminal: {
    nome: 'Terminal',
    banner: { tinta: 1, efeito: 'monitor', fim: 'linha' },
    fundo: { tipo: 'padrao', padrao: 'grade', cor: '#06110a', cor2: '#0d2616' },
    cores: { texto: '#8dfcae', titulo: '#d6ffe1', caixa: '#030a06', borda: '#2f8f50', destaque: '#46e07c' },
    caixa: { opacidade: 0.92, raio: 0, borda: 'tracejada', titulo: 'linha' },
    fonteTitulo: 'pixel', fonteTexto: 'pixel', moldura: 'pixel',
  },
  zine: {
    nome: 'Zine de porão',
    banner: { tinta: 1, cor: '#808080', efeito: 'reticula', fim: 'linha' },
    fundo: { tipo: 'padrao', padrao: 'xadrez', cor: '#d8d4c9', cor2: '#c9c4b6' },
    cores: { texto: '#161616', titulo: '#161616', caixa: '#fffdf5', borda: '#161616', destaque: '#d8261c' },
    caixa: { opacidade: 1, raio: 0, borda: 'sombra', titulo: 'etiqueta' },
    fonteTitulo: 'cartaz', fonteTexto: 'maquina', moldura: 'fita',
  },
  madrugada: {
    nome: 'Madrugada online',
    banner: { tinta: 0.6, cor: '#8f5bff', efeito: 'noite', fim: 'fusao' },
    fundo: { tipo: 'padrao', padrao: 'estrelas', cor: '#170f2e', cor2: '#4b3a8c' },
    cores: { texto: '#f0e8ff', titulo: '#ff9be3', caixa: '#0d0820', borda: '#8f5bff', destaque: '#ff4fc8' },
    caixa: { opacidade: 0.82, raio: 18, borda: 'dupla', titulo: 'linha' },
    fonteTitulo: 'futuro', fonteTexto: 'inter', moldura: 'neon',
  },
  diario: {
    nome: 'Diário secreto',
    banner: { tinta: 0.45, cor: '#e0558e', efeito: 'papel', fim: 'fusao' },
    fundo: { tipo: 'padrao', padrao: 'coracoes', cor: '#ffd9e4', cor2: '#ffc2d4' },
    cores: { texto: '#5a2340', titulo: '#c2256b', caixa: '#fff8ec', borda: '#e58aae', destaque: '#c2256b' },
    caixa: { opacidade: 0.96, raio: 10, borda: 'tracejada', titulo: 'etiqueta' },
    fonteTitulo: 'pincel', fonteTexto: 'caderno', moldura: 'polaroid',
  },
  rede2005: {
    nome: 'Rede 2005',
    banner: { tinta: 0.3, cor: '#6d7fd0', efeito: 'vidro', fim: 'linha' },
    formato: 'ficha',
    fundo: { tipo: 'degrade', cor: '#c9d9f2', cor2: '#e3d6f1' },
    cores: { texto: '#2f3550', titulo: '#34549c', caixa: '#ffffff', borda: '#aebfe0', destaque: '#a83f8c' },
    caixa: { opacidade: 1, raio: 8, borda: 'solida', titulo: 'linha' },
    fonteTitulo: 'inter', fonteTexto: 'inter', moldura: 'simples',
  },
  mensageiro: {
    nome: 'Mensageiro',
    banner: { tinta: 0.15, cor: '#2f74bd', efeito: 'vidro', fim: 'linha' },
    formato: 'mensageiro',
    fundo: { tipo: 'degrade', cor: '#7fb4e6', cor2: '#bfe3d0' },
    cores: { texto: '#1d2b3d', titulo: '#174f8f', caixa: '#ffffff', borda: '#8fb3d9', destaque: '#1c5ca6' },
    caixa: { opacidade: 1, raio: 8, borda: 'solida', titulo: 'linha' },
    fonteTitulo: 'inter', fonteTexto: 'inter', moldura: 'simples',
  },
  teatro: {
    nome: 'Teatro de Papel',
    banner: { tinta: 0.18, cor: '#e0902f', fim: 'linha' },
    formato: 'teatro',
    fundo: { tipo: 'degrade', cor: '#9fd6e8', cor2: '#ffe9bd' },
    cores: { texto: '#43241a', titulo: '#9c1c2e', caixa: '#fff6e2', borda: '#d9a441', destaque: '#b3202f' },
    caixa: { opacidade: 1, raio: 12, borda: 'solida', titulo: 'etiqueta' },
    fonteTitulo: 'cartaz', fonteTexto: 'comic', moldura: 'polaroid',
  },
  fliperama: {
    nome: 'Fliperama',
    banner: { tinta: 0.5, cor: '#19c2c9', efeito: 'monitor', fim: 'linha' },
    fundo: { tipo: 'padrao', padrao: 'grade', cor: '#120a2a', cor2: '#2b1a5c' },
    cores: { texto: '#e8f7ff', titulo: '#ffe14d', caixa: '#0b0720', borda: '#19c2c9', destaque: '#ff3d81' },
    caixa: { opacidade: 0.94, raio: 0, borda: 'dupla', titulo: 'barra' },
    fonteTitulo: 'arcade', fonteTexto: 'pixel', moldura: 'pixel',
  },
  locadora: {
    nome: 'Locadora 1996',
    banner: { tinta: 0.35, cor: '#f2b705', efeito: 'vidro', fim: 'linha' },
    fundo: { tipo: 'padrao', padrao: 'listras', cor: '#15327a', cor2: '#1b3d92' },
    cores: { texto: '#17213d', titulo: '#15327a', caixa: '#fffbe9', borda: '#0b1a45', destaque: '#ffc61a' },
    caixa: { opacidade: 1, raio: 6, borda: 'sombra', titulo: 'barra' },
    fonteTitulo: 'cartaz', fonteTexto: 'inter', moldura: 'dupla',
  },
  biblioteca: {
    nome: 'Biblioteca antiga',
    banner: { tinta: 0.7, cor: '#8a5a34', fim: 'fusao' },
    fundo: { tipo: 'degrade', cor: '#3c2a1e', cor2: '#1f3a2e' },
    cores: { texto: '#33261b', titulo: '#6b2f1a', caixa: '#f5ead1', borda: '#a37b45', destaque: '#2f5d47' },
    caixa: { opacidade: 1, raio: 3, borda: 'dupla', titulo: 'linha' },
    fonteTitulo: 'lora', fonteTexto: 'lora', moldura: 'selo',
  },
};
