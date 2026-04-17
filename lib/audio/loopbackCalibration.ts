import { SAMPLE_RATE } from '../constants';

export interface CalibrationResult {
  latencySamples: number;
  latencyMs: number;
  confidence: number;
}

export async function measureLoopbackLatency(
  audioContext: AudioContext,
  recorder: { record: (duration: number) => Promise<{ samples: Float32Array }> }
): Promise<CalibrationResult> {
  const clickDuration = 0.01; // 10ms click
  const clickSamples = Math.floor(SAMPLE_RATE * clickDuration);
  const recordDuration = 100; // 100ms recording

  const clickBuffer = audioContext.createBuffer(1, clickSamples, SAMPLE_RATE);
  const clickData = clickBuffer.getChannelData(0);
  
  // Generate a sharp click (impulse)
  for (let i = 0; i < clickSamples; i++) {
    const envelope = Math.exp(-i / (clickSamples * 0.1));
    clickData[i] = envelope * Math.sin(2 * Math.PI * 1000 * i / SAMPLE_RATE);
  }

  const source = audioContext.createBufferSource();
  source.buffer = clickBuffer;
  source.connect(audioContext.destination);

  const recordingPromise = recorder.record(recordDuration);
  
  await new Promise((resolve) => setTimeout(resolve, 10));
  source.start();

  const recording = await recordingPromise;
  const samples = recording.samples;

  // Find the first significant peak in the recording
  const threshold = findMaxAbsolute(samples) * 0.3;
  let latencySamples = 0;
  
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) > threshold) {
      latencySamples = i;
      break;
    }
  }

  const latencyMs = (latencySamples / SAMPLE_RATE) * 1000;
  const confidence = latencySamples > 0 && latencySamples < SAMPLE_RATE * 0.05 ? 1.0 : 0.5;

  return {
    latencySamples,
    latencyMs,
    confidence,
  };
}

function findMaxAbsolute(samples: Float32Array): number {
  let max = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > max) max = abs;
  }
  return max;
}

export function applyLatencyCorrection(
  samples: Float32Array,
  latencySamples: number
): Float32Array {
  if (latencySamples <= 0 || latencySamples >= samples.length) {
    return samples;
  }
  return samples.slice(latencySamples);
}
