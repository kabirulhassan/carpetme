import { Peak } from './peakDetection';

export interface RoomDimensions {
  length: number; // meters (larger dimension)
  breadth: number; // meters (smaller dimension)
  area: number; // square meters
  confidence: number; // 0-1 confidence score
  lengthPeaks: Peak[];
  breadthPeaks: Peak[];
}

export function fitShoeboxRoom(wallPeaks: Peak[]): RoomDimensions {
  if (wallPeaks.length === 0) {
    return {
      length: 0,
      breadth: 0,
      area: 0,
      confidence: 0,
      lengthPeaks: [],
      breadthPeaks: [],
    };
  }
  if (wallPeaks.length === 1) {
    const inferred = wallPeaks[0].distance * 2;
    return {
      length: inferred,
      breadth: inferred,
      area: inferred * inferred,
      confidence: 0.25,
      lengthPeaks: [wallPeaks[0]],
      breadthPeaks: [wallPeaks[0]],
    };
  }

  // Get distances from peaks
  const distances = wallPeaks.map((p) => p.distance);

  // For a rectangular room with the phone in the center:
  // We expect 4 peaks representing distances to 4 walls
  // Opposite walls should have similar distances (sum to room dimension)

  let bestFit: RoomDimensions;

  if (wallPeaks.length >= 4) {
    // Try to find two pairs of opposing walls
    bestFit = findBestPairing(wallPeaks);
  } else if (wallPeaks.length >= 2) {
    // With limited peaks, estimate dimensions from available data
    bestFit = estimateFromLimitedPeaks(wallPeaks);
  } else {
    bestFit = {
      length: distances[0] * 2,
      breadth: distances[0] * 2,
      area: distances[0] * 2 * distances[0] * 2,
      confidence: 0.2,
      lengthPeaks: [wallPeaks[0]],
      breadthPeaks: [],
    };
  }

  return bestFit;
}

function findBestPairing(peaks: Peak[]): RoomDimensions {
  const n = peaks.length;
  let bestScore = Infinity;
  let bestDimensions: RoomDimensions = {
    length: 0,
    breadth: 0,
    area: 0,
    confidence: 0,
    lengthPeaks: [],
    breadthPeaks: [],
  };

  // Try all possible pairings of peaks into two groups
  // For 4 peaks, we need to find which 2 belong to length and which 2 to breadth
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      // Peaks i and j are one pair (opposite walls)
      const pair1 = [peaks[i], peaks[j]];
      const pair2 = peaks.filter((_, idx) => idx !== i && idx !== j);

      if (pair2.length < 1) continue;

      // Calculate dimensions from pairs
      const dim1 = pair1[0].distance + pair1[1].distance;
      const dim2 =
        pair2.length >= 2
          ? pair2[0].distance + pair2[1].distance
          : pair2[0].distance * 2;

      // Score based on how "rectangular" this pairing is
      // Good pairing: peaks in same pair have similar distances
      const variance1 = Math.abs(pair1[0].distance - pair1[1].distance);
      const variance2 =
        pair2.length >= 2 ? Math.abs(pair2[0].distance - pair2[1].distance) : 0;
      const score = variance1 + variance2;

      if (score < bestScore) {
        bestScore = score;
        const length = Math.max(dim1, dim2);
        const breadth = Math.min(dim1, dim2);

        bestDimensions = {
          length,
          breadth,
          area: length * breadth,
          confidence: calculateConfidence(pair1, pair2, score),
          lengthPeaks: dim1 >= dim2 ? pair1 : pair2.slice(0, 2),
          breadthPeaks: dim1 < dim2 ? pair1 : pair2.slice(0, 2),
        };
      }
    }
  }

  return bestDimensions;
}

function estimateFromLimitedPeaks(peaks: Peak[]): RoomDimensions {
  // Sort by distance
  const sorted = [...peaks].sort((a, b) => a.distance - b.distance);

  // Use k-means style clustering to group into 2 clusters
  const clusters = clusterDistances(sorted.map((p) => p.distance), 2);

  const dim1 = clusters[0].reduce((a, b) => a + b, 0);
  const dim2 = clusters[1].reduce((a, b) => a + b, 0);

  const length = Math.max(dim1, dim2) || sorted[sorted.length - 1].distance * 2;
  const breadth = Math.min(dim1, dim2) || sorted[0].distance * 2;

  // Assign peaks to dimensions
  const breadthThreshold = breadth / 2 + (length - breadth) / 4;
  const lengthPeaks = sorted.filter((p) => p.distance > breadthThreshold);
  const breadthPeaks = sorted.filter((p) => p.distance <= breadthThreshold);

  return {
    length,
    breadth,
    area: length * breadth,
    confidence: Math.min(0.7, peaks.length * 0.2),
    lengthPeaks,
    breadthPeaks,
  };
}

function clusterDistances(distances: number[], k: number): number[][] {
  if (distances.length <= k) {
    return distances.map((d) => [d]);
  }

  // Simple k-means clustering
  const sorted = [...distances].sort((a, b) => a - b);

  // Initialize centroids at min and max
  let centroids = [sorted[0], sorted[sorted.length - 1]];

  for (let iter = 0; iter < 10; iter++) {
    // Assign to clusters
    const clusters: number[][] = [[], []];

    for (const d of distances) {
      const dist0 = Math.abs(d - centroids[0]);
      const dist1 = Math.abs(d - centroids[1]);
      clusters[dist0 < dist1 ? 0 : 1].push(d);
    }

    // Update centroids
    const newCentroids = clusters.map((c) =>
      c.length > 0 ? c.reduce((a, b) => a + b, 0) / c.length : 0
    );

    // Check convergence
    if (
      Math.abs(newCentroids[0] - centroids[0]) < 0.01 &&
      Math.abs(newCentroids[1] - centroids[1]) < 0.01
    ) {
      return clusters;
    }

    centroids = newCentroids;
  }

  // Return final clusters
  const clusters: number[][] = [[], []];
  for (const d of distances) {
    const dist0 = Math.abs(d - centroids[0]);
    const dist1 = Math.abs(d - centroids[1]);
    clusters[dist0 < dist1 ? 0 : 1].push(d);
  }

  return clusters;
}

function calculateConfidence(
  pair1: Peak[],
  pair2: Peak[],
  score: number
): number {
  // Base confidence on:
  // 1. Number of peaks (more = better)
  // 2. Variance within pairs (lower = better)
  // 3. Amplitude of peaks (stronger = better)

  const numPeaks = pair1.length + pair2.length;
  const peakBonus = Math.min(1, numPeaks / 4);

  const variancePenalty = Math.exp(-score);

  const avgAmplitude =
    [...pair1, ...pair2].reduce((sum, p) => sum + p.amplitude, 0) /
    (pair1.length + pair2.length);
  const amplitudeBonus = Math.min(1, avgAmplitude);

  return peakBonus * 0.4 + variancePenalty * 0.4 + amplitudeBonus * 0.2;
}

export function calculateCarpetRollWaste(
  length: number,
  breadth: number,
  rollWidth: number = 4
): { strips: number; wastePercentage: number; totalArea: number } {
  // Calculate how many strips of carpet are needed
  const strips = Math.ceil(breadth / rollWidth);
  const totalCarpetWidth = strips * rollWidth;
  const totalArea = length * totalCarpetWidth;
  const actualArea = length * breadth;
  const wastePercentage = ((totalArea - actualArea) / totalArea) * 100;

  return {
    strips,
    wastePercentage,
    totalArea,
  };
}
