// Sound without sound files: a few WebAudio oscillator blips and a noise burst.
// The context is created on the first user gesture, so autoplay rules never block
// the game; M toggles mute.
export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context !== null) return context;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    const length = Math.floor(context.sampleRate * 0.25);
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    return context;
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function noise(duration, volume) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || noiseBuffer === null) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = noiseBuffer;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(gain).connect(ctx.destination);
    source.start();
    source.stop(ctx.currentTime + duration);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone(720, 0.07, 'square', 0.05, 320);
    },
    rockBreak() {
      noise(0.18, 0.16);
      tone(140, 0.16, 'triangle', 0.1, 60);
    },
    shard() {
      tone(880, 0.09, 'sine', 0.09, 1320);
    },
    hit() {
      noise(0.35, 0.25);
      tone(220, 0.3, 'sawtooth', 0.12, 50);
    },
    powerup() {
      tone(523, 0.08, 'sine', 0.09);
      setTimeout(() => tone(784, 0.1, 'sine', 0.09), 70);
    },
    wave() {
      [523, 659, 784].forEach((freq, i) => setTimeout(() => tone(freq, 0.12, 'triangle', 0.09), i * 90));
    },
    over() {
      [392, 330, 262, 196].forEach((freq, i) => setTimeout(() => tone(freq, 0.22, 'triangle', 0.1), i * 160));
    },
  };
}
