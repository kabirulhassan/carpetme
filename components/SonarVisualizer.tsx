'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Peak } from '@/lib/processing';
import { MAX_WALL_DISTANCE } from '@/lib/constants';

interface SonarVisualizerProps {
  isScanning: boolean;
  peaks?: Peak[];
  impulseResponse?: Float32Array;
  onScanProgress?: (progress: number) => void;
}

export function SonarVisualizer({
  isScanning,
  peaks = [],
  impulseResponse,
  onScanProgress,
}: SonarVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | undefined>(undefined);
  const [scanProgress, setScanProgress] = useState(0);
  const startTimeRef = useRef<number>(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const maxRadius = Math.min(width, height) / 2 - 20;

    // Clear canvas with dark background
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, width, height);

    // Draw grid circles
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.2)';
    ctx.lineWidth = 1;

    for (let i = 1; i <= 5; i++) {
      const radius = (maxRadius * i) / 5;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Distance labels
      const distance = (MAX_WALL_DISTANCE * i) / 5;
      ctx.fillStyle = 'rgba(34, 197, 94, 0.5)';
      ctx.font = '10px monospace';
      ctx.fillText(`${distance.toFixed(1)}m`, centerX + radius + 5, centerY);
    }

    // Draw crosshairs
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.3)';
    ctx.beginPath();
    ctx.moveTo(centerX - maxRadius, centerY);
    ctx.lineTo(centerX + maxRadius, centerY);
    ctx.moveTo(centerX, centerY - maxRadius);
    ctx.lineTo(centerX, centerY + maxRadius);
    ctx.stroke();

    // Draw scanning sweep if active
    if (isScanning) {
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      const sweepAngle = (elapsed * Math.PI * 2) % (Math.PI * 2);

      // Radar sweep gradient
      const gradient = ctx.createConicGradient(sweepAngle, centerX, centerY);
      gradient.addColorStop(0, 'rgba(34, 197, 94, 0.4)');
      gradient.addColorStop(0.1, 'rgba(34, 197, 94, 0.1)');
      gradient.addColorStop(0.5, 'rgba(34, 197, 94, 0)');
      gradient.addColorStop(1, 'rgba(34, 197, 94, 0)');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, maxRadius, 0, Math.PI * 2);
      ctx.fill();

      // Expanding rings
      const ringProgress = (scanProgress % 100) / 100;
      for (let i = 0; i < 3; i++) {
        const ringPhase = (ringProgress + i * 0.33) % 1;
        const ringRadius = ringPhase * maxRadius;
        const opacity = 1 - ringPhase;

        ctx.strokeStyle = `rgba(34, 197, 94, ${opacity * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Draw peaks
    peaks.forEach((peak, index) => {
      const normalizedDistance = peak.distance / MAX_WALL_DISTANCE;
      const radius = normalizedDistance * maxRadius;

      // Distribute peaks around the circle based on index
      const angle = (index / Math.max(peaks.length, 4)) * Math.PI * 2 - Math.PI / 2;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;

      // Color based on wall vs furniture
      const color = peak.isHard ? '#22c55e' : '#ef4444';
      const glowColor = peak.isHard ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)';

      // Glow effect
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 15;

      // Draw peak point
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();

      // Reset shadow
      ctx.shadowBlur = 0;

      // Draw line to center
      ctx.strokeStyle = `${color}40`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(x, y);
      ctx.stroke();

      // Label
      ctx.fillStyle = color;
      ctx.font = '11px monospace';
      ctx.fillText(`${peak.distance.toFixed(2)}m`, x + 10, y - 5);
    });

    // Draw center point
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Draw impulse response graph (if available)
    if (impulseResponse && impulseResponse.length > 0) {
      drawImpulseResponseGraph(ctx, impulseResponse, width, height);
    }
  }, [isScanning, peaks, impulseResponse, scanProgress]);

  useEffect(() => {
    if (isScanning) {
      startTimeRef.current = Date.now();

      const animate = () => {
        const elapsed = Date.now() - startTimeRef.current;
        const progress = Math.min(100, (elapsed / 5000) * 100); // 5 second scan
        setScanProgress(progress);
        onScanProgress?.(progress);

        draw();
        animationRef.current = requestAnimationFrame(animate);
      };

      animate();
    } else {
      draw();
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isScanning, draw, onScanProgress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
      const container = canvas.parentElement;
      if (container) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientWidth; // Keep it square
        draw();
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [draw]);

  return (
    <div className="relative w-full max-w-md mx-auto">
      <canvas
        ref={canvasRef}
        className="w-full aspect-square rounded-full border-2 border-green-500/30 shadow-lg shadow-green-500/20"
      />
      {isScanning && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-green-400 text-sm font-mono animate-pulse">
          Scanning... {scanProgress.toFixed(0)}%
        </div>
      )}
    </div>
  );
}

function drawImpulseResponseGraph(
  ctx: CanvasRenderingContext2D,
  impulseResponse: Float32Array,
  width: number,
  height: number
) {
  const graphHeight = 60;
  const graphY = height - graphHeight - 10;
  const graphWidth = width - 40;
  const graphX = 20;

  // Background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(graphX, graphY, graphWidth, graphHeight);

  // Border
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.3)';
  ctx.strokeRect(graphX, graphY, graphWidth, graphHeight);

  // Draw waveform
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 1;
  ctx.beginPath();

  const step = Math.max(1, Math.floor(impulseResponse.length / graphWidth));
  const midY = graphY + graphHeight / 2;

  for (let i = 0; i < graphWidth; i++) {
    const sampleIndex = Math.floor((i / graphWidth) * impulseResponse.length);
    let maxSample = 0;

    for (let j = 0; j < step; j++) {
      const idx = sampleIndex + j;
      if (idx < impulseResponse.length) {
        maxSample = Math.max(maxSample, Math.abs(impulseResponse[idx]));
      }
    }

    const y = midY - maxSample * (graphHeight / 2) * 0.9;

    if (i === 0) {
      ctx.moveTo(graphX + i, y);
    } else {
      ctx.lineTo(graphX + i, y);
    }
  }

  ctx.stroke();

  // Label
  ctx.fillStyle = 'rgba(34, 197, 94, 0.7)';
  ctx.font = '9px monospace';
  ctx.fillText('Impulse Response', graphX + 5, graphY + 12);
}

export default SonarVisualizer;
