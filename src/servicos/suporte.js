import { ErroUsuario } from '../erros.js';

/** Assuntos do atendimento. O código vai para o banco: não mude os que já existem. */
export const ASSUNTOS = {
  duvida: 'Dúvida',
  servidor: 'Problema no servidor',
  robbie: 'Problema com o Robbie',
  denuncia: 'Denúncia',
  ideia: 'Sugestão',
  outro: 'Outro assunto',
};

/** Onde fica o painel e quem está sendo atendido. */
export function criarServicosDoSuporte(bd, { um, agora, registrar }) {
  const lerSuporte = async () => ({ canal: null, mensagem: null, ...(await um(bd.q, "select valor from configuracao where chave = 'suporte'"))?.valor });
  const guardar = (valor) => bd.q("insert into configuracao (chave, valor) values ('suporte', $1::jsonb) on conflict (chave) do update set valor = $1::jsonb", [JSON.stringify(valor)]);

  async function ligarSuporte(staff, canal, mensagem) {
    await guardar({ canal, mensagem });
    await registrar(staff, 'ligou o suporte', 'servidor', `Canal ${canal}`);
  }
  async function desligarSuporte(staff) {
    const antes = await lerSuporte();
    if (!antes.canal) return null;
    await guardar({ canal: null, mensagem: null });
    await registrar(staff, 'desligou o suporte', 'servidor', `Canal ${antes.canal}`);
    return antes;
  }

  const ticketAberto = (membro) => um(bd.q, 'select * from tickets where membro = $1 and aberto', [membro]);
  const ticketsAbertos = () => bd.q('select t.*, m.nome from tickets t left join membros m on m.id = t.membro where t.aberto order by t.id');
  async function lerTicket(id) {
    const t = await um(bd.q, 'select * from tickets where id = $1', [Number(id) || 0]);
    if (!t) throw new ErroUsuario('Esse atendimento não existe mais.');
    return t;
  }
  const jaTemUm = (erro) => {
    if (erro.code === '23505') throw new ErroUsuario('Essa pessoa já tem um atendimento aberto.');
    throw erro;
  };

  async function abrirTicket(membro, assunto) {
    if (!Object.hasOwn(ASSUNTOS, assunto)) throw new ErroUsuario('Escolha um dos assuntos da lista.');
    return um(bd.q, 'insert into tickets (membro, assunto, criado_em) values ($1, $2, $3) returning *', [membro, assunto, agora()]).catch(jaTemUm);
  }
  const ligarTopico = (id, topico) => bd.q('update tickets set topico = $2 where id = $1', [id, topico]);
  /** Para quando o Discord não deixou criar o tópico. */
  const cancelarTicket = (id) => bd.q('delete from tickets where id = $1', [id]);

  /** Devolve true para quem chegou primeiro. */
  const atenderTicket = async (id, staff) => (await bd.q('update tickets set atendente = $2 where id = $1 and aberto and atendente is null returning 1', [id, staff])).length > 0;

  async function fecharTicket(id, quem) {
    const t = await um(bd.q, 'update tickets set aberto = false, fechado_em = $2, fechado_por = $3 where id = $1 and aberto returning *', [Number(id) || 0, agora(), quem]);
    if (!t) throw new ErroUsuario('Esse atendimento já foi fechado.');
    if (quem !== t.membro) await registrar(quem, 'fechou atendimento', t.membro ?? 'servidor', `Número ${t.id}`);
    return t;
  }
  async function reabrirTicket(id, staff) {
    const t = await um(bd.q, 'update tickets set aberto = true, fechado_em = null, fechado_por = null where id = $1 and not aberto returning *', [Number(id) || 0]).catch(jaTemUm);
    if (!t) throw new ErroUsuario('Esse atendimento já está aberto.');
    await registrar(staff, 'reabriu atendimento', t.membro ?? 'servidor', `Número ${t.id}`);
    return t;
  }
  /** Alguém apagou o tópico direto no Discord. */
  const topicoSumiu = (topico) => bd.q('update tickets set aberto = false, fechado_em = $2 where topico = $1 and aberto', [topico, agora()]);

  return { lerSuporte, ligarSuporte, desligarSuporte, ticketAberto, ticketsAbertos, lerTicket, abrirTicket, ligarTopico, cancelarTicket, atenderTicket, fecharTicket, reabrirTicket, topicoSumiu };
}
