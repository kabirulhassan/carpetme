'use client';

import { RoomDimensions } from '@/lib/processing';
import { calculateCarpetRollWaste } from '@/lib/processing/shoeboxFitting';

interface ResultsCardProps {
  dimensions: RoomDimensions | null;
  isVisible: boolean;
}

export function ResultsCard({ dimensions, isVisible }: ResultsCardProps) {
  if (!isVisible || !dimensions) {
    return null;
  }

  const { length, breadth, area, confidence } = dimensions;
  const rollWaste = calculateCarpetRollWaste(length, breadth);
  const SQM_TO_SQFT = 10.7639;
  const M_TO_FT = 3.28084;
  const areaSqFt = area * SQM_TO_SQFT;
  const rollAreaSqFt = rollWaste.totalArea * SQM_TO_SQFT;
  const lengthFt = length * M_TO_FT;
  const breadthFt = breadth * M_TO_FT;

  const confidenceColor =
    confidence >= 0.7
      ? 'text-green-400'
      : confidence >= 0.4
      ? 'text-yellow-400'
      : 'text-red-400';

  const confidenceLabel =
    confidence >= 0.7 ? 'High' : confidence >= 0.4 ? 'Medium' : 'Low';

  return (
    <div
      className={`
        w-full max-w-md mx-auto p-6 rounded-2xl
        bg-gradient-to-br from-slate-800 to-slate-900
        border border-slate-700 shadow-xl
        transform transition-all duration-500
        ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}
      `}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">Room Dimensions</h2>
        <div className={`flex items-center gap-2 ${confidenceColor}`}>
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
          <span className="text-sm font-medium">{confidenceLabel} Confidence</span>
        </div>
      </div>

      {/* Dimensions Grid */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        {/* Length */}
        <div className="p-4 rounded-xl bg-slate-700/50 border border-slate-600">
          <div className="text-slate-400 text-sm mb-1">Length (L)</div>
          <div className="text-3xl font-bold text-white">
            {lengthFt.toFixed(2)}
            <span className="text-lg text-slate-400 ml-1">ft</span>
          </div>
        </div>

        {/* Breadth */}
        <div className="p-4 rounded-xl bg-slate-700/50 border border-slate-600">
          <div className="text-slate-400 text-sm mb-1">Breadth (B)</div>
          <div className="text-3xl font-bold text-white">
            {breadthFt.toFixed(2)}
            <span className="text-lg text-slate-400 ml-1">ft</span>
          </div>
        </div>
      </div>

      {/* Area */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-green-600/20 to-emerald-600/20 border border-green-500/30 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-green-400 text-sm mb-1">Carpet Area</div>
            <div className="text-4xl font-bold text-white">
              {areaSqFt.toFixed(2)}
              <span className="text-xl text-slate-400 ml-1">ft²</span>
            </div>
          </div>
          <div className="text-6xl opacity-20">📐</div>
        </div>
      </div>

      {/* Carpet Roll Info */}
      <div className="p-4 rounded-xl bg-slate-700/30 border border-slate-600/50">
        <div className="text-slate-400 text-sm mb-3">Carpet Roll Estimate (4m width)</div>
        <div className="flex justify-between items-center">
          <div>
            <span className="text-white font-semibold">{rollWaste.strips} strips</span>
            <span className="text-slate-500 mx-2">•</span>
            <span className="text-white font-semibold">{rollAreaSqFt.toFixed(2)} ft²</span>
          </div>
          <div className="text-yellow-400 text-sm">
            ~{rollWaste.wastePercentage.toFixed(1)}% waste
          </div>
        </div>
      </div>

      {/* Room Preview */}
      <div className="mt-6 flex justify-center">
        <div
          className="relative border-2 border-green-500/50 rounded-lg bg-green-500/5"
          style={{
            width: `${Math.min(200, (length / Math.max(length, breadth)) * 200)}px`,
            height: `${Math.min(200, (breadth / Math.max(length, breadth)) * 200)}px`,
          }}
        >
          {/* Length label */}
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs text-green-400 font-mono">
            {lengthFt.toFixed(2)}ft
          </div>
          {/* Breadth label */}
          <div className="absolute -left-12 top-1/2 -translate-y-1/2 text-xs text-green-400 font-mono rotate-[-90deg]">
            {breadthFt.toFixed(2)}ft
          </div>
          {/* Center dot */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-blue-500 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export default ResultsCard;
