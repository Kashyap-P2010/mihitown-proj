// generates sounds/crunch-1.wav .. crunch-3.wav — one-shot chocolate "ts + crunch" samples
const fs = require("fs");
const path = require("path");

const SR = 44100;
const LEN = Math.floor(SR * 1.1); // 1.1s samples
const outDir = path.join(__dirname, "sounds");
fs.mkdirSync(outDir, { recursive: true });

function noiseChunk(dur, attackPow) {
  const n = Math.floor(SR * dur);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, attackPow);
  return d;
}
// crude bandpass via moving average of noise, with per-chunk random gain
function grit(chunk, freqFactor) {
  const out = new Float32Array(chunk.length);
  let acc = 0;
  const win = Math.max(2, Math.floor(SR * 0.004 * freqFactor)); // ~4ms window
  for (let i = 0; i < chunk.length; i++) {
    acc += chunk[i];
    if (i >= win) acc -= chunk[i - win];
    out[i] = (acc / win) * 3.2;
  }
  return out;
}

for (let v = 1; v <= 3; v++) {
  const buf = new Float32Array(LEN);
  const place = (startSec, sample, gain) => {
    const s = Math.floor(startSec * SR);
    for (let i = 0; i < sample.length && s + i < LEN; i++) buf[s + i] += sample[i] * gain;
  };

  // 1) "ts" crack at t=0: short, high noise burst
  place(0.0, grit(noiseChunk(0.06, 3.5), 0.5), 0.55);

  // 2) gritty crunch body from ~0.05s to ~1.0s, decaying chunk by chunk
  const nChunks = 12;
  const chunkDur = 0.07;
  for (let c = 0; c < nChunks; c++) {
    const start = 0.05 + c * chunkDur * 0.85;
    const decay = Math.pow(1 - c / nChunks, 1.6);
    place(start, grit(noiseChunk(chunkDur, 2.2), 1 + Math.random() * 0.8), 0.4 * decay + 0.06);
  }

  // 3) final settle tick
  place(0.95, grit(noiseChunk(0.08, 3.0), 1.5), 0.12);

  // normalize to ~ -1 dB
  let peak = 0;
  for (let i = 0; i < LEN; i++) peak = Math.max(peak, Math.abs(buf[i]));
  const scale = peak > 0 ? 0.9 / peak : 1;
  for (let i = 0; i < LEN; i++) buf[i] *= scale;

  // write 16-bit PCM WAV
  const dataLen = LEN * 2;
  const wav = Buffer.alloc(44 + dataLen);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + dataLen, 4); wav.write("WAVE", 8);
  wav.write("fmt ", 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(dataLen, 40);
  for (let i = 0; i < LEN; i++) {
    let s = Math.max(-1, Math.min(1, buf[i]));
    wav.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(outDir, `crunch-${v}.wav`), wav);
  console.log(`wrote crunch-${v}.wav (${((44 + dataLen) / 1024).toFixed(0)} KB)`);
}
