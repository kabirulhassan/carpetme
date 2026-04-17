'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { SonarVisualizer, ScanButton, ResultsCard } from '@/components';
import {
  AudioRecorder,
  createChirpBuffer,
  playChirpSequence,
  ChirpData,
} from '@/lib/audio';
import {
  computeImpulseResponse,
  detectPeaks,
  fitShoeboxRoom,
  applyBandpassFilter,
  RoomDimensions,
  Peak,
} from '@/lib/processing';
import {
  CHIRP_START_FREQ,
  CHIRP_END_FREQ,
  NUM_CHIRP_REPEATS,
  SILENCE_BETWEEN_CHIRPS,
  CHIRP_DURATION,
  SAMPLE_RATE,
} from '@/lib/constants';

type ScanState = 'idle' | 'initializing' | 'scanning' | 'processing' | 'complete' | 'error';
const MIN_RECORDING_RMS = 0.001;
type PermissionStateLabel = 'granted' | 'prompt' | 'denied' | 'unknown' | 'unsupported';

export default function Home() {
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [dimensions, setDimensions] = useState<RoomDimensions | null>(null);
  const [peaks, setPeaks] = useState<Peak[]>([]);
  const [impulseResponse, setImpulseResponse] = useState<Float32Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showDebug, setShowDebug] = useState(false);
  const [isSecureContextState, setIsSecureContextState] = useState<boolean>(false);
  const [hasMediaDevices, setHasMediaDevices] = useState<boolean>(false);
  const [hasGetUserMedia, setHasGetUserMedia] = useState<boolean>(false);
  const [micPermission, setMicPermission] = useState<PermissionStateLabel>('unknown');

  const recorderRef = useRef<AudioRecorder | null>(null);
  const chirpDataRef = useRef<ChirpData | null>(null);

  useEffect(() => {
    const secure = window.isSecureContext;
    const mediaDevices = typeof navigator !== 'undefined' && !!navigator.mediaDevices;
    const getUserMedia =
      mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function';

    setIsSecureContextState(secure);
    setHasMediaDevices(mediaDevices);
    setHasGetUserMedia(getUserMedia);

    if (!('permissions' in navigator) || typeof navigator.permissions.query !== 'function') {
      setMicPermission('unsupported');
      return;
    }

    navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((permissionStatus) => {
        const state = permissionStatus.state as PermissionStateLabel;
        setMicPermission(state);
        permissionStatus.onchange = () => {
          setMicPermission(permissionStatus.state as PermissionStateLabel);
        };
      })
      .catch(() => {
        setMicPermission('unsupported');
      });
  }, []);

  const readinessColor = (ok: boolean) => (ok ? 'text-green-400' : 'text-red-400');
  const permissionColor = (state: PermissionStateLabel) => {
    if (state === 'granted') return 'text-green-400';
    if (state === 'prompt') return 'text-yellow-400';
    if (state === 'denied') return 'text-red-400';
    return 'text-slate-400';
  };

  const handleScan = useCallback(async () => {
    try {
      setError(null);
      setScanState('initializing');
      setDimensions(null);
      setPeaks([]);
      setImpulseResponse(null);

      // Initialize recorder
      const recorder = new AudioRecorder();
      recorderRef.current = recorder;
      const audioContext = await recorder.initialize();

      // Generate chirp
      const chirpData = createChirpBuffer(audioContext);
      chirpDataRef.current = chirpData;

      setScanState('scanning');

      // Calculate total recording time
      const chirpCycleDuration = CHIRP_DURATION + SILENCE_BETWEEN_CHIRPS;
      const totalScanTime = NUM_CHIRP_REPEATS * chirpCycleDuration + 0.5; // Extra 500ms for final reflections
      const recordingDurationMs = totalScanTime * 1000;

      // Start recording
      const recordingPromise = recorder.record(recordingDurationMs);

      // Wait a bit for recording to start, then play chirps
      await new Promise((resolve) => setTimeout(resolve, 100));

      await playChirpSequence(
        audioContext,
        chirpData,
        NUM_CHIRP_REPEATS,
        SILENCE_BETWEEN_CHIRPS
      );

      // Wait for recording to complete
      const recording = await recordingPromise;
      if (recording.rms < MIN_RECORDING_RMS) {
        throw new Error(
          'Recorded audio level is too low. Increase phone volume, allow microphone permission, and keep device speaker unobstructed.'
        );
      }

      setScanState('processing');

      // Apply bandpass filter to remove noise
      const filteredSamples = applyBandpassFilter(
        recording.samples,
        SAMPLE_RATE,
        CHIRP_START_FREQ * 0.9,
        CHIRP_END_FREQ * 1.1
      );

      // Compute impulse response
      const ir = computeImpulseResponse(filteredSamples, chirpData.samples);
      setImpulseResponse(ir.samples);

      // Detect peaks
      const peakResult = detectPeaks(ir.samples, ir.maxIndex);
      setPeaks(peakResult.allPeaks);

      // Fit shoebox room
      const peaksForFitting =
        peakResult.wallPeaks.length >= 2
          ? peakResult.wallPeaks
          : peakResult.allPeaks.slice(0, 4);
      const roomDimensions = fitShoeboxRoom(peaksForFitting);
      if (roomDimensions.area <= 0) {
        throw new Error(
          'Could not detect stable wall reflections. Try a quieter room and place the phone flat at room center.'
        );
      }
      setDimensions(roomDimensions);

      setScanState('complete');

      // Cleanup
      recorder.stop();
    } catch (err) {
      console.error('Scan error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred during scanning');
      setScanState('error');

      if (recorderRef.current) {
        recorderRef.current.stop();
      }
    }
  }, []);

  const handleReset = useCallback(() => {
    setScanState('idle');
    setDimensions(null);
    setPeaks([]);
    setImpulseResponse(null);
    setError(null);
  }, []);

  const isScanning = scanState === 'scanning' || scanState === 'initializing';

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <header className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">
            <span className="text-green-400">Sonic</span>Carpet
          </h1>
          <p className="text-slate-400 text-lg">
            If you can hear the wall, you can measure the floor.
          </p>
        </header>

        {/* Mic Readiness Check */}
        <div className="mb-6 p-4 rounded-xl bg-slate-800/50 border border-slate-700">
          <h2 className="text-lg font-semibold text-white mb-3">Mic Readiness</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-slate-700/40">
              <div className="text-slate-400">Secure Context</div>
              <div className={`font-semibold ${readinessColor(isSecureContextState)}`}>
                {isSecureContextState ? 'Ready' : 'Not Secure'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-700/40">
              <div className="text-slate-400">Browser Audio API</div>
              <div className={`font-semibold ${readinessColor(hasMediaDevices && hasGetUserMedia)}`}>
                {hasMediaDevices && hasGetUserMedia ? 'Supported' : 'Not Supported'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-700/40">
              <div className="text-slate-400">Mic Permission</div>
              <div className={`font-semibold capitalize ${permissionColor(micPermission)}`}>
                {micPermission}
              </div>
            </div>
          </div>
          {(!isSecureContextState || !hasGetUserMedia || micPermission === 'denied') && (
            <p className="mt-3 text-xs text-yellow-300">
              If this is failing on phone, open the app in a normal browser tab using the HTTPS ngrok URL and allow microphone access for this site.
            </p>
          )}
        </div>

        {/* Instructions */}
        {scanState === 'idle' && (
          <div className="mb-8 p-4 rounded-xl bg-slate-800/50 border border-slate-700">
            <h2 className="text-lg font-semibold text-white mb-3">How to use:</h2>
            <ol className="space-y-2 text-slate-300">
              <li className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center text-sm font-bold">
                  1
                </span>
                <span>Place your device on the floor in the center of the room</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center text-sm font-bold">
                  2
                </span>
                <span>Ensure the room is quiet (minimize background noise)</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center text-sm font-bold">
                  3
                </span>
                <span>Tap &quot;Start Scan&quot; and stay still during the measurement</span>
              </li>
            </ol>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/20 border border-red-500/50 text-red-300">
            <p className="font-semibold">Error:</p>
            <p>{error}</p>
            <button
              onClick={handleReset}
              className="mt-3 px-4 py-2 bg-red-500/30 hover:bg-red-500/50 rounded-lg text-white text-sm transition-colors"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Sonar Visualizer */}
        <div className="mb-8">
          <SonarVisualizer
            isScanning={isScanning}
            peaks={peaks}
            impulseResponse={showDebug ? impulseResponse ?? undefined : undefined}
          />
        </div>

        {/* Status Text */}
        {scanState === 'processing' && (
          <div className="text-center mb-6 text-yellow-400 animate-pulse">
            Processing audio data...
          </div>
        )}

        {/* Scan Button */}
        <div className="flex justify-center mb-8">
          {scanState === 'complete' ? (
            <button
              onClick={handleReset}
              className="px-8 py-4 rounded-full font-semibold text-lg bg-slate-700 text-white hover:bg-slate-600 transition-colors"
            >
              Scan Again
            </button>
          ) : (
            <ScanButton
              onClick={handleScan}
              isScanning={isScanning || scanState === 'processing'}
              disabled={scanState === 'error'}
            />
          )}
        </div>

        {/* Results Card */}
        <ResultsCard dimensions={dimensions} isVisible={scanState === 'complete'} />

        {/* Debug Toggle */}
        <div className="mt-8 flex justify-center">
          <label className="flex items-center gap-2 text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showDebug}
              onChange={(e) => setShowDebug(e.target.checked)}
              className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500"
            />
            <span className="text-sm">Show impulse response graph</span>
          </label>
        </div>

        {/* Footer */}
        <footer className="mt-12 text-center text-slate-500 text-sm">
          <p>SonicCarpet uses FMCW Sonar technology to measure room dimensions.</p>
          <p className="mt-1">Best results in quiet rooms with hard walls.</p>
        </footer>
      </div>
    </main>
  );
}
