'use client';

interface ScanButtonProps {
  onClick: () => void;
  isScanning: boolean;
  disabled?: boolean;
}

export function ScanButton({ onClick, isScanning, disabled }: ScanButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || isScanning}
      className={`
        relative px-8 py-4 rounded-full font-semibold text-lg
        transition-all duration-300 transform
        ${
          isScanning
            ? 'bg-green-600 text-white cursor-not-allowed scale-95'
            : disabled
            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
            : 'bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-400 hover:to-emerald-500 hover:scale-105 active:scale-95 shadow-lg shadow-green-500/30 hover:shadow-green-500/50'
        }
      `}
    >
      {/* Pulse animation when scanning */}
      {isScanning && (
        <>
          <span className="absolute inset-0 rounded-full bg-green-400 animate-ping opacity-25" />
          <span className="absolute inset-0 rounded-full bg-green-500 animate-pulse opacity-50" />
        </>
      )}

      <span className="relative flex items-center gap-3">
        {/* Icon */}
        <svg
          className={`w-6 h-6 ${isScanning ? 'animate-spin' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          {isScanning ? (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          ) : (
            <>
              <circle cx="12" cy="12" r="8" strokeWidth={2} />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l2 2"
              />
              <path
                strokeLinecap="round"
                strokeWidth={2}
                d="M12 4v2M12 18v2M4 12H6M18 12h2"
              />
            </>
          )}
        </svg>

        {/* Text */}
        {isScanning ? 'Scanning...' : 'Start Scan'}
      </span>
    </button>
  );
}

export default ScanButton;
