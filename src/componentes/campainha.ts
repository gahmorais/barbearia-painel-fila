/**
 * Campainha de chamada: chime de 2 notas via WebAudio sintetizado
 * (sem asset binário). Toca só para o evento `ficha_chamada` — é o único
 * evento que a TV existe para comunicar.
 *
 * Nota operacional: navegadores bloqueiam áudio sem gesto do usuário. O
 * kiosk desta TV deve abrir com `--autoplay-policy=no-user-gesture-required`
 * (ver README).
 */

let contextoAudio: AudioContext | null = null;

function obterContexto(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!contextoAudio) {
    contextoAudio = new Ctor();
  }
  return contextoAudio;
}

function tocarNota(ctx: AudioContext, frequencia: number, inicioEm: number, duracao: number) {
  const oscilador = ctx.createOscillator();
  const ganho = ctx.createGain();
  oscilador.type = 'sine';
  oscilador.frequency.value = frequencia;

  const tempoInicio = ctx.currentTime + inicioEm;
  ganho.gain.setValueAtTime(0, tempoInicio);
  ganho.gain.linearRampToValueAtTime(0.4, tempoInicio + 0.02);
  ganho.gain.exponentialRampToValueAtTime(0.001, tempoInicio + duracao);

  oscilador.connect(ganho);
  ganho.connect(ctx.destination);
  oscilador.start(tempoInicio);
  oscilador.stop(tempoInicio + duracao + 0.05);
}

/** Chime de duas notas ascendentes — sinal de "é a sua vez". */
export function tocarCampainha(): void {
  const ctx = obterContexto();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  tocarNota(ctx, 880, 0, 0.25);
  tocarNota(ctx, 1318.5, 0.18, 0.35);
}
