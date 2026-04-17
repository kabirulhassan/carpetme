export const SPEED_OF_SOUND = 343; // m/s at 20°C
export const SAMPLE_RATE = 44100;
export const CHIRP_START_FREQ = 1000; // 1 kHz
export const CHIRP_END_FREQ = 12000; // 12 kHz (more reliable on phone speakers/mics)
export const CHIRP_DURATION = 0.1; // 100ms
export const RECORDING_DURATION = 0.5; // 500ms to capture reflections
export const NUM_CHIRP_REPEATS = 10;
export const SILENCE_BETWEEN_CHIRPS = 0.3; // 300ms gap between chirps

// Peak detection thresholds
export const PEAK_THRESHOLD_RATIO = 0.2; // Ignore peaks below 20% of max
export const SHARPNESS_THRESHOLD = 0.5; // Threshold for hard vs soft surface
export const MIN_PEAK_DISTANCE_SAMPLES = 100; // Minimum samples between peaks
export const MAX_WALL_DISTANCE = 15; // Maximum expected room dimension in meters

// Derived constants
export const SAMPLES_PER_CHIRP = Math.floor(SAMPLE_RATE * CHIRP_DURATION);
export const SAMPLES_PER_RECORDING = Math.floor(SAMPLE_RATE * RECORDING_DURATION);
