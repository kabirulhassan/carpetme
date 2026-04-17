import {
  SPEED_OF_SOUND,
  SAMPLE_RATE,
  PEAK_THRESHOLD_RATIO,
  SHARPNESS_THRESHOLD,
  MIN_PEAK_DISTANCE_SAMPLES,
  MAX_WALL_DISTANCE,
} from '../constants';

export interface Peak {
  sampleIndex: number;
  amplitude: number;
  distance: number; // in meters
  timeMs: number;
  sharpness: number;
  isHard: boolean; // true = wall, false = furniture/soft surface
}

export interface PeakDetectionResult {
  allPeaks: Peak[];
  wallPeaks: Peak[];
  furniturePeaks: Peak[];
}

export function detectPeaks(
  impulseResponse: Float32Array,
  directPeakIndex: number = 0
): PeakDetectionResult {
  const peaks: Peak[] = [];

  // Find maximum amplitude for threshold calculation
  let maxAmp = 0;
  for (let i = 0; i < impulseResponse.length; i++) {
    if (Math.abs(impulseResponse[i]) > maxAmp) {
      maxAmp = Math.abs(impulseResponse[i]);
    }
  }

  const threshold = maxAmp * PEAK_THRESHOLD_RATIO;
  const maxSampleDistance = (MAX_WALL_DISTANCE * 2 * SAMPLE_RATE) / SPEED_OF_SOUND;

  // Start searching after the direct peak (skip the initial burst)
  const startIndex = directPeakIndex + MIN_PEAK_DISTANCE_SAMPLES;
  const endIndex = Math.min(
    impulseResponse.length - 1,
    directPeakIndex + Math.floor(maxSampleDistance)
  );

  for (let i = startIndex; i < endIndex; i++) {
    const prev = Math.abs(impulseResponse[i - 1]);
    const curr = Math.abs(impulseResponse[i]);
    const next = Math.abs(impulseResponse[i + 1]);

    // Check if this is a local maximum above threshold
    if (curr > threshold && curr > prev && curr > next) {
      // Calculate sharpness (how quickly the peak falls off)
      const sharpness = calculateSharpness(impulseResponse, i);

      // Calculate distance from time
      const timeSamples = i - directPeakIndex;
      const timeSeconds = timeSamples / SAMPLE_RATE;
      const distance = (timeSeconds * SPEED_OF_SOUND) / 2; // Divide by 2 for round-trip

      // Skip if distance is unreasonable
      if (distance < 0.1 || distance > MAX_WALL_DISTANCE) {
        continue;
      }

      peaks.push({
        sampleIndex: i,
        amplitude: curr,
        distance,
        timeMs: timeSeconds * 1000,
        sharpness,
        isHard: sharpness > SHARPNESS_THRESHOLD,
      });
    }
  }

  // Sort by amplitude (strongest first)
  peaks.sort((a, b) => b.amplitude - a.amplitude);

  // Apply minimum distance filtering (non-maximum suppression)
  const filteredPeaks = nonMaximumSuppression(peaks, MIN_PEAK_DISTANCE_SAMPLES);

  // Separate wall peaks from furniture peaks
  const wallPeaks = filteredPeaks.filter((p) => p.isHard);
  const furniturePeaks = filteredPeaks.filter((p) => !p.isHard);

  return {
    allPeaks: filteredPeaks,
    wallPeaks,
    furniturePeaks,
  };
}

function calculateSharpness(samples: Float32Array, peakIndex: number): number {
  const windowSize = 10;
  const peakAmp = Math.abs(samples[peakIndex]);

  if (peakAmp === 0) return 0;

  let leftDecay = 0;
  let rightDecay = 0;

  // Calculate left-side decay
  for (let i = 1; i <= windowSize && peakIndex - i >= 0; i++) {
    leftDecay += peakAmp - Math.abs(samples[peakIndex - i]);
  }

  // Calculate right-side decay
  for (let i = 1; i <= windowSize && peakIndex + i < samples.length; i++) {
    rightDecay += peakAmp - Math.abs(samples[peakIndex + i]);
  }

  // Normalize by peak amplitude and window size
  const avgDecay = (leftDecay + rightDecay) / (2 * windowSize * peakAmp);

  return Math.min(1, avgDecay * 2); // Scale to 0-1 range
}

function nonMaximumSuppression(peaks: Peak[], minDistance: number): Peak[] {
  const filtered: Peak[] = [];

  for (const peak of peaks) {
    let isSuppressed = false;

    for (const existing of filtered) {
      if (Math.abs(peak.sampleIndex - existing.sampleIndex) < minDistance) {
        isSuppressed = true;
        break;
      }
    }

    if (!isSuppressed) {
      filtered.push(peak);
    }
  }

  return filtered;
}

export function getTopWallPeaks(peaks: Peak[], count: number = 4): Peak[] {
  // Get the strongest wall peaks
  const wallPeaks = peaks.filter((p) => p.isHard);

  // Sort by amplitude
  wallPeaks.sort((a, b) => b.amplitude - a.amplitude);

  // Return top N
  return wallPeaks.slice(0, count);
}

export function sampleIndexToDistance(sampleIndex: number, directPeakIndex: number = 0): number {
  const timeSamples = sampleIndex - directPeakIndex;
  const timeSeconds = timeSamples / SAMPLE_RATE;
  return (timeSeconds * SPEED_OF_SOUND) / 2;
}
