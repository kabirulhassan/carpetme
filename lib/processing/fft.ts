// Cooley-Tukey FFT implementation
// Based on the radix-2 decimation-in-time algorithm

export interface ComplexArray {
  real: Float32Array;
  imag: Float32Array;
}

export function fft(input: Float32Array): ComplexArray {
  const n = input.length;
  const paddedLength = nextPowerOf2(n);
  
  const real = new Float32Array(paddedLength);
  const imag = new Float32Array(paddedLength);
  
  real.set(input);
  
  return fftComplex({ real, imag });
}

export function fftComplex(input: ComplexArray): ComplexArray {
  const n = input.real.length;
  
  if (n <= 1) {
    return {
      real: new Float32Array(input.real),
      imag: new Float32Array(input.imag),
    };
  }
  
  const real = new Float32Array(input.real);
  const imag = new Float32Array(input.imag);
  
  // Bit-reversal permutation
  bitReversePermutation(real, imag);
  
  // Cooley-Tukey iterative FFT
  for (let size = 2; size <= n; size *= 2) {
    const halfSize = size / 2;
    const angle = -2 * Math.PI / size;
    
    for (let i = 0; i < n; i += size) {
      for (let j = 0; j < halfSize; j++) {
        const theta = angle * j;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        
        const evenIdx = i + j;
        const oddIdx = i + j + halfSize;
        
        const tReal = cos * real[oddIdx] - sin * imag[oddIdx];
        const tImag = sin * real[oddIdx] + cos * imag[oddIdx];
        
        real[oddIdx] = real[evenIdx] - tReal;
        imag[oddIdx] = imag[evenIdx] - tImag;
        real[evenIdx] = real[evenIdx] + tReal;
        imag[evenIdx] = imag[evenIdx] + tImag;
      }
    }
  }
  
  return { real, imag };
}

export function ifft(input: ComplexArray): Float32Array {
  const n = input.real.length;
  
  // Conjugate the input
  const conjImag = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    conjImag[i] = -input.imag[i];
  }
  
  // Apply FFT
  const result = fftComplex({ real: new Float32Array(input.real), imag: conjImag });
  
  // Conjugate and scale the output
  const output = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    output[i] = result.real[i] / n;
  }
  
  return output;
}

function bitReversePermutation(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  const bits = Math.log2(n);
  
  for (let i = 0; i < n; i++) {
    const j = reverseBits(i, bits);
    if (j > i) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
  }
}

function reverseBits(n: number, bits: number): number {
  let result = 0;
  for (let i = 0; i < bits; i++) {
    result = (result << 1) | (n & 1);
    n >>= 1;
  }
  return result;
}

export function nextPowerOf2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

export function complexMultiply(
  a: ComplexArray,
  b: ComplexArray
): ComplexArray {
  const n = a.real.length;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  
  for (let i = 0; i < n; i++) {
    real[i] = a.real[i] * b.real[i] - a.imag[i] * b.imag[i];
    imag[i] = a.real[i] * b.imag[i] + a.imag[i] * b.real[i];
  }
  
  return { real, imag };
}

export function complexConjugate(input: ComplexArray): ComplexArray {
  const n = input.real.length;
  const imag = new Float32Array(n);
  
  for (let i = 0; i < n; i++) {
    imag[i] = -input.imag[i];
  }
  
  return { real: new Float32Array(input.real), imag };
}
