import {
  CHIRP_START_FREQ,
  CHIRP_END_FREQ,
  CHIRP_DURATION,
  SAMPLE_RATE,
  SAMPLES_PER_CHIRP,
} from '../constants';

export interface ChirpData {
  buffer: AudioBuffer;
  samples: Float32Array;
}

export function generateChirpSamples(): Float32Array {
  const samples = new Float32Array(SAMPLES_PER_CHIRP);
  const freqSlope = (CHIRP_END_FREQ - CHIRP_START_FREQ) / CHIRP_DURATION;

  for (let i = 0; i < SAMPLES_PER_CHIRP; i++) {
    const t = i / SAMPLE_RATE;
    // Instantaneous frequency: f(t) = f_start + slope * t
    // Phase: φ(t) = 2π * ∫f(t)dt = 2π * (f_start * t + 0.5 * slope * t²)
    const phase =
      2 * Math.PI * (CHIRP_START_FREQ * t + 0.5 * freqSlope * t * t);
    // Apply Hann window to reduce spectral leakage
    const window = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (SAMPLES_PER_CHIRP - 1)));
    samples[i] = Math.sin(phase) * window;
  }

  return samples;
}

export function createChirpBuffer(audioContext: AudioContext): ChirpData {
  const samples = generateChirpSamples();
  const buffer = audioContext.createBuffer(1, SAMPLES_PER_CHIRP, SAMPLE_RATE);
  buffer.copyToChannel(new Float32Array(samples.buffer) as Float32Array<ArrayBuffer>, 0);

  return { buffer, samples };
}

export function playChirp(
  audioContext: AudioContext,
  chirpData: ChirpData,
  startTime?: number
): AudioBufferSourceNode {
  const source = audioContext.createBufferSource();
  source.buffer = chirpData.buffer;
  source.connect(audioContext.destination);
  source.start(startTime ?? audioContext.currentTime);
  return source;
}

export async function playChirpSequence(
  audioContext: AudioContext,
  chirpData: ChirpData,
  numRepeats: number,
  silenceDuration: number
): Promise<void> {
  const totalChirpTime = CHIRP_DURATION + silenceDuration;

  for (let i = 0; i < numRepeats; i++) {
    const startTime = audioContext.currentTime + i * totalChirpTime;
    playChirp(audioContext, chirpData, startTime);
  }

  const totalDuration = numRepeats * totalChirpTime;
  return new Promise((resolve) => {
    setTimeout(() => resolve(), totalDuration * 1000);
  });
}
