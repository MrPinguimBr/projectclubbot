// O Penguin Times: as partes de uma edição, os limites de cada campo e em que página cada parte cai.
// Um formulário do Discord aceita até 5 campos, contando a foto.
const c = (nome, max, extra = {}) => ({ nome, max, ...extra });
export const PARTES = {
  capa: { nome: 'Manchete', foto: 'Foto da manchete', campos: { titulo: c('Título', 60, { obrigatorio: true }), autor: c('Quem escreveu', 40), texto: c('Texto', 1000, { longo: true, obrigatorio: true }), legenda: c('Legenda da foto', 80) } },
  materia: { nome: 'Segunda matéria', foto: 'Foto', campos: { titulo: c('Título', 50, { obrigatorio: true }), autor: c('Quem escreveu', 40), texto: c('Texto', 700, { longo: true, obrigatorio: true }), legenda: c('Legenda da foto', 80) } },
  coluna: { nome: 'Coluna lateral', foto: 'Foto pequena, melhor quadrada', campos: { titulo: c('Título', 30, { obrigatorio: true, exemplo: 'Pergunte à staff' }), texto: c('Texto', 900, { longo: true, obrigatorio: true, exemplo: 'P: Quando tem evento?\nR: Todo sábado!\n\nComece com P: as perguntas, e elas ficam em destaque.' }) } },
  eventos: { nome: 'Próximos eventos', foto: 'Foto', campos: { texto: c('Um evento por linha, até 5', 500, { longo: true, obrigatorio: true, exemplo: 'Sábado | Noite de filmes | Às 20h, na call\nDia 31 | Festa de Ano Novo | Traga seu gorro' }), faixa: c('Recado na faixa azul', 90), legenda: c('Legenda da foto', 80) } },
  verso: { nome: 'Matéria do verso', foto: 'Foto', campos: { titulo: c('Título', 60, { obrigatorio: true }), autor: c('Quem escreveu', 40), texto: c('Texto', 700, { longo: true, obrigatorio: true }), legenda: c('Legenda da foto', 80) } },
  segredos: { nome: 'Segredos', foto: 'Foto', campos: { titulo: c('Título', 40, { obrigatorio: true }), texto: c('Texto', 500, { longo: true, obrigatorio: true }) } },
  piadas: { nome: 'Piadas', campos: { texto: c('Piadas', 700, { longo: true, obrigatorio: true, exemplo: 'P: O que o pinguim foi fazer no banco?\nR: Congelar a conta!' }) } },
};

export const limpar = (t, max) => String(t ?? '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max).trim();

export const lerEventos = (texto) => texto.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((l) => l.some(Boolean)).slice(0, 5)
  .map(([a, b, ...d]) => (b ? { quando: a, titulo: b, detalhe: d.join(' ').trim() } : { quando: '', titulo: a, detalhe: '' }));

/** Perguntas e respostas: linhas que começam com P: são perguntas. Devolve grupos de { pergunta, linhas }. */
export function lerConversa(texto) {
  const grupos = [];
  for (const linha of texto.split('\n')) {
    const p = /^P:\s*(.+)/i.exec(linha);
    if (p || !grupos.length) grupos.push({ pergunta: p?.[1] ?? null, linhas: [] });
    if (!p) grupos.at(-1).linhas.push(linha.replace(/^R:\s*/i, ''));
  }
  return grupos.map((g) => ({ pergunta: g.pergunta, resposta: g.linhas.join('\n').trim() }));
}

/** O que vai em cada página. O verso só existe com matéria ou segredos; sem ele, as piadas ficam na capa. */
export function paginas(dados) {
  const tem = (...ids) => ids.filter((id) => dados[id]);
  const verso = tem('verso', 'segredos');
  const frente = { principal: tem('capa', 'materia', 'eventos'), lateral: tem('coluna', ...(verso.length ? [] : ['piadas'])) };
  return verso.length ? [frente, { principal: verso, lateral: tem('piadas') }] : [frente];
}

export const temAlgo = (dados) => Object.keys(PARTES).some((id) => dados[id]);
export const dataPorExtenso = (d) => new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
