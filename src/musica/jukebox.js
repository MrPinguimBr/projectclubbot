import {
  AudioPlayerStatus, NoSubscriberBehavior, StreamType, VoiceConnectionStatus, createAudioPlayer, createAudioResource, entersState, joinVoiceChannel,
} from '@discordjs/voice';
import { pipeline } from 'node:stream';
import { ErroUsuario } from '../erros.js';
import { Mp3ParaPcm } from './som.js';

export const MAX_FILA = 50;
export const REPETIR = ['nada', 'música', 'fila'];
const SAIR_SEM_MUSICA = 3 * 60_000;
const SAIR_SOZINHO = 60_000;

async function entrarNaSala(sala) {
  const c = joinVoiceChannel({ channelId: sala.id, guildId: sala.guild.id, adapterCreator: sala.guild.voiceAdapterCreator, selfDeaf: true });
  c.on('error', (erro) => console.error('[música] conexão:', erro.message));
  try {
    await entersState(c, VoiceConnectionStatus.Ready, 20_000);
    return c;
  } catch (erro) {
    console.error('[música] não entrei na call:', erro.message);
    if (c.state.status !== VoiceConnectionStatus.Destroyed) c.destroy();
    throw new ErroUsuario('Não consegui entrar na call. Tente de novo; se continuar, a hospedagem pode estar bloqueando voz.');
  }
}

/** A fila de músicas do servidor. `mudou(motivo)`: 'faixa' (começou outra), 'estado' ou 'fim'. */
export function criarJukebox({ mudou = () => {}, entrar = entrarNaSala } = {}) {
  let conexao = null;
  let sala = null;
  let atual = null;
  let recurso = null;
  let fila = [];
  let volume = 100;
  let repetir = 'nada';
  let trocando = false;
  let pulou = false;
  let quebrou = false;
  let relogio = null;
  let sozinho = null;
  let vez = Promise.resolve();

  const player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause, maxMissedFrames: 250 } });
  player.on('error', (erro) => { console.error('[música] parei a faixa:', erro.message); quebrou = true; });
  player.on('stateChange', (antes, depois) => {
    if (depois.status === AudioPlayerStatus.Idle && antes.status !== AudioPlayerStatus.Idle && !trocando) proxima();
  });

  const estado = () => ({
    atual, fila: [...fila], volume, repetir, sala, pausada: player.state.status === AudioPlayerStatus.Paused,
    segundos: Math.floor((recurso?.playbackDuration ?? 0) / 1000),
  });

  async function proxima() {
    if (trocando) return;
    trocando = true;
    const c = conexao;
    try {
      clearTimeout(relogio);
      if (atual && !quebrou && repetir === 'fila') fila.push(atual);
      else if (atual && !quebrou && !pulou && repetir === 'música') fila.unshift(atual);
      pulou = false;
      quebrou = false;
      atual = null;
      recurso = null;
      while (conexao && conexao === c && fila.length && !recurso) {
        const f = fila.shift();
        try {
          const som = new Mp3ParaPcm();
          const mp3 = await f.abrir();
          pipeline(mp3, som, () => {}); // quem lê `som` recebe o erro
          if (conexao !== c) { som.destroy(); break; }
          recurso = createAudioResource(som, { inputType: StreamType.Raw, inlineVolume: true });
          recurso.volume.setVolumeLogarithmic(volume / 100);
          atual = f;
          player.play(recurso);
        } catch (erro) {
          recurso = null;
          console.error(`[música] pulei "${f.titulo}": ${erro.message}`);
        }
      }
    } finally { trocando = false; }
    if (!conexao) return;
    if (conexao !== c) return proxima(); // pararam e pediram outra enquanto esta carregava
    if (!atual) relogio = setTimeout(parar, SAIR_SEM_MUSICA).unref();
    mudou(atual ? 'faixa' : 'fim');
  }

  function vigiar(c) {
    c.on('stateChange', async (_antes, depois) => {
      if (c !== conexao) return;
      if (depois.status === VoiceConnectionStatus.Destroyed) return parar();
      if (depois.status !== VoiceConnectionStatus.Disconnected) return;
      // Mudar o bot de canal também passa por aqui: espera para ver se ele volta sozinho.
      try {
        await Promise.race([entersState(c, VoiceConnectionStatus.Signalling, 5000), entersState(c, VoiceConnectionStatus.Connecting, 5000)]);
      } catch { if (c === conexao) parar(); }
    });
  }

  /** Coloca na fila e entra na call se preciso. Devolve quantas músicas vêm antes. */
  function adicionar(canal, faixa) {
    const feito = vez.then(async () => {
      if (conexao && sala.id !== canal.id) throw new ErroUsuario(`Já estou tocando em <#${sala.id}>. Entre lá para pedir música.`);
      if (fila.length >= MAX_FILA) throw new ErroUsuario(`A fila está cheia, com ${MAX_FILA} músicas.`);
      if (!conexao) {
        const c = await entrar(canal);
        conexao = c;
        sala = canal;
        vigiar(c);
        c.subscribe(player);
      }
      fila.push(faixa);
      const antes = atual || trocando ? fila.length : 0;
      if (!antes) await proxima(); else mudou('estado');
      return antes;
    });
    vez = feito.catch(() => {});
    return feito;
  }

  const tocando = () => { if (!atual) throw new ErroUsuario('Não tem nada tocando agora.'); };
  function alternar() {
    tocando();
    if (player.state.status === AudioPlayerStatus.Paused) player.unpause(); else player.pause();
    mudou('estado');
  }
  function pular() {
    tocando();
    pulou = true;
    player.stop(true);
  }
  function parar() {
    if (!conexao) return;
    const c = conexao;
    conexao = null;
    clearTimeout(relogio);
    clearTimeout(sozinho);
    sozinho = null;
    [atual, recurso, fila, sala, repetir, pulou, quebrou] = [null, null, [], null, 'nada', false, false];
    player.stop(true);
    if (c.state.status !== VoiceConnectionStatus.Destroyed) c.destroy();
    mudou('fim');
  }
  function mudarVolume(v) {
    if (!Number.isInteger(v) || v < 0 || v > 150) throw new ErroUsuario('O volume vai de 0 a 150.');
    volume = v;
    recurso?.volume.setVolumeLogarithmic(v / 100);
    mudou('estado');
  }
  function trocarRepeticao() {
    tocando();
    repetir = REPETIR[(REPETIR.indexOf(repetir) + 1) % REPETIR.length];
    mudou('estado');
  }
  /** canal: onde o bot está agora, ou null. Sai se ficar sem ninguém. */
  function conferirSala(canal) {
    if (!conexao) return;
    if (canal) sala = canal;
    const gente = canal?.members.some((m) => !m.user.bot);
    if (gente) { clearTimeout(sozinho); sozinho = null; } else sozinho ??= setTimeout(parar, SAIR_SOZINHO).unref();
  }
  return { adicionar, alternar, pular, parar, mudarVolume, trocarRepeticao, conferirSala, estado };
}
