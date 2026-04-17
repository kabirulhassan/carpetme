import { SAMPLE_RATE, RECORDING_DURATION } from '../constants';

export interface RecordingResult {
  samples: Float32Array;
  sampleRate: number;
  duration: number;
  rms: number;
  peak: number;
}

export class AudioRecorder {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyserNode: AnalyserNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private isRecording = false;

  async initialize(): Promise<AudioContext> {
    if (this.audioContext) {
      return this.audioContext;
    }

    this.audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: SAMPLE_RATE,
        },
      });

      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyserNode = this.audioContext.createAnalyser();
      this.analyserNode.fftSize = 2048;
      this.sourceNode.connect(this.analyserNode);

      return this.audioContext;
    } catch (error) {
      throw new Error(`Microphone access denied: ${error}`);
    }
  }

  async record(durationMs?: number): Promise<RecordingResult> {
    if (!this.audioContext || !this.mediaStream) {
      await this.initialize();
    }

    const duration = durationMs ?? RECORDING_DURATION * 1000;
    const numSamples = Math.floor((duration / 1000) * SAMPLE_RATE);

    return new Promise((resolve, reject) => {
      if (!this.audioContext || !this.mediaStream) {
        reject(new Error('Audio context not initialized'));
        return;
      }

      this.isRecording = true;
      const samples: Float32Array[] = [];
      let totalSamples = 0;

      const scriptProcessor = this.audioContext.createScriptProcessor(4096, 1, 1);
      const source = this.audioContext.createMediaStreamSource(this.mediaStream);

      scriptProcessor.onaudioprocess = (event) => {
        if (!this.isRecording) return;

        const inputData = event.inputBuffer.getChannelData(0);
        const remaining = numSamples - totalSamples;

        if (remaining > 0) {
          const samplesToTake = Math.min(inputData.length, remaining);
          samples.push(new Float32Array(inputData.slice(0, samplesToTake)));
          totalSamples += samplesToTake;
        }

        if (totalSamples >= numSamples) {
          this.isRecording = false;
          scriptProcessor.disconnect();
          source.disconnect();

          const result = concatenateFloat32Arrays(samples);
          const { rms, peak } = analyzeAudioLevel(result);
          resolve({
            samples: result,
            sampleRate: SAMPLE_RATE,
            duration: duration / 1000,
            rms,
            peak,
          });
        }
      };

      source.connect(scriptProcessor);
      scriptProcessor.connect(this.audioContext.destination);
    });
  }

  getAnalyserNode(): AnalyserNode | null {
    return this.analyserNode;
  }

  getAudioContext(): AudioContext | null {
    return this.audioContext;
  }

  stop(): void {
    this.isRecording = false;
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
    }
    if (this.audioContext) {
      this.audioContext.close();
    }
    this.mediaStream = null;
    this.audioContext = null;
    this.analyserNode = null;
    this.sourceNode = null;
  }
}

function concatenateFloat32Arrays(arrays: Float32Array[]): Float32Array {
  const totalLength = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Float32Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}

function analyzeAudioLevel(samples: Float32Array): { rms: number; peak: number } {
  if (samples.length === 0) {
    return { rms: 0, peak: 0 };
  }

  let sumSquares = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sumSquares += v * v;
    const abs = Math.abs(v);
    if (abs > peak) {
      peak = abs;
    }
  }

  return {
    rms: Math.sqrt(sumSquares / samples.length),
    peak,
  };
}

export async function recordWithChirp(
  recorder: AudioRecorder,
  playChirpFn: () => Promise<void>,
  recordingDurationMs: number
): Promise<RecordingResult> {
  const recordingPromise = recorder.record(recordingDurationMs);
  
  await new Promise((resolve) => setTimeout(resolve, 50));
  await playChirpFn();
  
  return recordingPromise;
}
