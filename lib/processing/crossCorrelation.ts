import { fft, ifft, complexMultiply, complexConjugate, nextPowerOf2, ComplexArray } from './fft';

export interface ImpulseResponse {
  samples: Float32Array;
  maxAmplitude: number;
  maxIndex: number;
}

export function crossCorrelate(
  signal: Float32Array,
  reference: Float32Array
): Float32Array {
  // Pad both signals to the same power-of-2 length for FFT
  const outputLength = signal.length + reference.length - 1;
  const fftLength = nextPowerOf2(outputLength);

  // Pad signals
  const paddedSignal = new Float32Array(fftLength);
  const paddedReference = new Float32Array(fftLength);
  paddedSignal.set(signal);
  paddedReference.set(reference);

  // Compute FFTs
  const signalFFT = fft(paddedSignal);
  const referenceFFT = fft(paddedReference);

  // Cross-correlation in frequency domain: IFFT(FFT(signal) * conj(FFT(reference)))
  const conjReference = complexConjugate(referenceFFT);
  const product = complexMultiply(signalFFT, conjReference);

  // Inverse FFT to get cross-correlation
  const correlation = ifft(product);

  // Return only the valid portion
  return correlation.slice(0, outputLength);
}

export function computeImpulseResponse(
  recording: Float32Array,
  chirp: Float32Array
): ImpulseResponse {
  const correlation = crossCorrelate(recording, chirp);

  // Find the maximum and normalize
  let maxAmplitude = 0;
  let maxIndex = 0;

  for (let i = 0; i < correlation.length; i++) {
    const abs = Math.abs(correlation[i]);
    if (abs > maxAmplitude) {
      maxAmplitude = abs;
      maxIndex = i;
    }
  }

  // Normalize the correlation
  const normalized = new Float32Array(correlation.length);
  if (maxAmplitude > 0) {
    for (let i = 0; i < correlation.length; i++) {
      normalized[i] = correlation[i] / maxAmplitude;
    }
  }

  return {
    samples: normalized,
    maxAmplitude,
    maxIndex,
  };
}

export function averageImpulseResponses(
  responses: ImpulseResponse[]
): ImpulseResponse {
  if (responses.length === 0) {
    throw new Error('No impulse responses to average');
  }

  const length = responses[0].samples.length;
  const averaged = new Float32Array(length);

  // Average all responses
  for (const response of responses) {
    for (let i = 0; i < length; i++) {
      averaged[i] += response.samples[i] / responses.length;
    }
  }

  // Find new max
  let maxAmplitude = 0;
  let maxIndex = 0;

  for (let i = 0; i < length; i++) {
    const abs = Math.abs(averaged[i]);
    if (abs > maxAmplitude) {
      maxAmplitude = abs;
      maxIndex = i;
    }
  }

  return {
    samples: averaged,
    maxAmplitude,
    maxIndex,
  };
}

export function applyBandpassFilter(
  samples: Float32Array,
  sampleRate: number,
  lowCutoff: number,
  highCutoff: number
): Float32Array {
  const fftLength = nextPowerOf2(samples.length);
  const padded = new Float32Array(fftLength);
  padded.set(samples);

  const spectrum = fft(padded);

  // Calculate bin frequencies
  const binWidth = sampleRate / fftLength;

  for (let i = 0; i < fftLength; i++) {
    const freq = i < fftLength / 2 ? i * binWidth : (fftLength - i) * binWidth;

    if (freq < lowCutoff || freq > highCutoff) {
      spectrum.real[i] = 0;
      spectrum.imag[i] = 0;
    }
  }

  const filtered = ifft(spectrum);
  return filtered.slice(0, samples.length);
}
