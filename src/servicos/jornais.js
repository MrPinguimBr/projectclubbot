import { randomUUID } from 'node:crypto';
import { ErroUsuario } from '../erros.js';
import { PARTES, lerEventos, limpar, temAlgo } from '../jornal.js';

/** Edições do Penguin Times. Quem pode mexer é conferido no Discord, antes de chegar aqui. */
export function criarServicosDoJornal(bd, { um, agora, registrar }) {
  const SUMIU = 'Essa edição não existe mais. Abra /jornal criar de novo.';
  const proximo = async (q = bd.q) => (await um(q, 'select coalesce(max(numero), 0)::int + 1 as n from jornais')).n;
  const montar = async (l) => ({ ...l, postado: l.numero !== null, numero: l.numero ?? await proximo(), data: l.postado_em ?? agora() });

  async function rascunhoDoJornal() {
    // Já vem com o canal da última edição.
    await bd.q('insert into jornais (criado_em, destino) values ($1, (select canal from jornais where numero is not null order by numero desc limit 1)) on conflict do nothing', [agora()]);
    return montar(await um(bd.q, 'select * from jornais where numero is null'));
  }
  async function lerJornal(id) {
    const l = Number.isSafeInteger(Number(id)) && await um(bd.q, 'select * from jornais where id = $1', [Number(id)]);
    if (!l) throw new ErroUsuario(SUMIU);
    return montar(l);
  }
  async function jornalDeNumero(numero) {
    const l = await um(bd.q, 'select * from jornais where numero = $1', [numero]);
    if (!l) throw new ErroUsuario(`A edição nº ${numero} não existe.`);
    return montar(l);
  }

  /** Muda a edição com a linha travada e apaga as fotos que sobraram. */
  const mudar = (id, fn) => bd.tx(async (q) => {
    const l = await um(q, 'select * from jornais where id = $1 for update', [Number(id)]);
    if (!l) throw new ErroUsuario(SUMIU);
    const dados = await fn(l.dados, q, l);
    await q('update jornais set dados = $2::jsonb where id = $1', [l.id, JSON.stringify(dados)]);
    await q('delete from jornal_imagens where jornal = $1 and not id = any($2::text[])', [l.id, Object.values(dados).map((p) => p.foto).filter(Boolean)]);
  });

  /** `foto` são os bytes já conferidos, ou null para manter a que estava. */
  const escreverNoJornal = (id, parte, campos, foto) => mudar(id, async (dados, q, l) => {
    const p = Object.hasOwn(PARTES, parte) && PARTES[parte];
    if (!p) throw new ErroUsuario('Essa parte do jornal não existe.');
    const novo = {};
    for (const [k, x] of Object.entries(p.campos)) {
      novo[k] = limpar(campos[k], x.max);
      if (x.obrigatorio && !novo[k]) throw new ErroUsuario(`Faltou preencher: ${x.nome}.`);
    }
    if (parte === 'eventos' && !lerEventos(novo.texto).length) throw new ErroUsuario('Escreva pelo menos um evento.');
    novo.foto = dados[parte]?.foto ?? null;
    if (foto && p.foto) {
      novo.foto = randomUUID();
      await q('insert into jornal_imagens (id, jornal, dados) values ($1, $2, $3)', [novo.foto, l.id, foto]);
    }
    return { ...dados, [parte]: novo };
  });

  /** alvo: 'capa' tira a parte inteira; 'capa.foto' tira só a foto. */
  const tirarDoJornal = (id, alvo) => mudar(id, (dados) => {
    const [parte, foto] = String(alvo).split('.');
    if (!Object.hasOwn(dados, parte)) return dados;
    if (foto) return { ...dados, [parte]: { ...dados[parte], foto: null } };
    const { [parte]: _fora, ...resto } = dados;
    return resto;
  });

  const fotosDoJornal = async (id) => Object.fromEntries((await bd.q('select id, dados from jornal_imagens where jornal = $1', [id])).map((l) => [l.id, Buffer.from(l.dados)]));

  /** Dá o número antes de enviar, para dois cliques não postarem duas vezes. Se o envio falhar, volta a ser rascunho. */
  async function postarJornal(quem, id, canal, enviar) {
    const antes = await lerJornal(id);
    if (!temAlgo(antes.dados)) throw new ErroUsuario('O jornal ainda está vazio. Escreva pelo menos uma parte.');
    if (!antes.postado) {
      const pego = await bd.tx(async (q) => {
        await q('lock table jornais in share row exclusive mode');
        return q('update jornais set numero = $2, postado_em = $3 where id = $1 and numero is null returning id', [antes.id, await proximo(q), agora()]);
      });
      if (!pego.length) throw new ErroUsuario('Essa edição já está sendo postada.');
    }
    const j = await lerJornal(id);
    let mensagem;
    try {
      mensagem = await enviar(j);
    } catch (erro) {
      if (!antes.postado) {
        // Se outro rascunho nasceu nesse meio tempo, a edição fica com o número e pode ser postada por /jornal corrigir.
        await bd.q('update jornais set numero = null, postado_em = null where id = $1 and not exists (select 1 from jornais where numero is null)', [j.id]);
      }
      throw erro;
    }
    await bd.q('update jornais set canal = $2, mensagem = $3 where id = $1', [j.id, canal, mensagem]);
    await registrar(quem, antes.postado ? 'postou de novo o jornal' : 'postou o jornal', 'servidor', `Edição nº ${j.numero}`);
    return j;
  }

  const destinoDoJornal = (id, canal) => bd.q('update jornais set destino = $2 where id = $1', [Number(id), canal]);

  async function descartarJornal(id) {
    if (!(await bd.q('delete from jornais where id = $1 and numero is null returning 1', [Number(id)])).length) throw new ErroUsuario('Só dá para descartar um rascunho.');
  }
  return { rascunhoDoJornal, lerJornal, jornalDeNumero, escreverNoJornal, tirarDoJornal, fotosDoJornal, postarJornal, destinoDoJornal, descartarJornal };
}
