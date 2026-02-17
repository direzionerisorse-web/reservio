"use client";

// ========================================================
//  HEATMAP FUTURISTICA — TRON EDITION 2026
// ========================================================

export default function AreaHeatmap({
  areas,
}: {
  areas: {
    areaName: string;
    guests: number;
    capacity: number;
    occupancyPct: number;
  }[];
}) {
  const getColor = (pct: number) => {
    if (pct < 40) return "from-[#00ffcc33] to-[#0088ff33] border-[#00ffd5]";
    if (pct < 70) return "from-[#ffe60033] to-[#ff990033] border-[#ffd200]";
    if (pct < 100) return "from-[#ff505033] to-[#ff004433] border-[#ff4b4b]";
    return "from-[#d300ff33] to-[#5300ff33] border-[#d300ff]";
  };

  return (
    <div className="neon-card mt-10 relative overflow-hidden">
      {/* GRID TRON BACKGROUND */}
      <div className="absolute inset-0 pointer-events-none opacity-25">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id="tronGrid"
              width="50"
              height="50"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 50 0 L 0 0 0 50"
                fill="none"
                stroke="#00ffd5"
                strokeWidth="0.6"
                opacity="0.25"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#tronGrid)" />
        </svg>
      </div>

      {/* TITOLO */}
      <h3 className="neon-tag mb-4 flex items-center gap-2">
        🔥 Heatmap Occupazione Aree
      </h3>

      {/* GRID AREE */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
        {areas.map((a) => (
          <div
            key={a.areaName}
            className={`rounded-xl p-5 border 
              backdrop-blur-md
              bg-gradient-to-br
              ${getColor(a.occupancyPct)}
              shadow-[0_0_20px_rgba(0,255,230,0.25)]
              hover:shadow-[0_0_35px_rgba(0,255,230,0.45)]
              hover:scale-[1.04]
              transition-all duration-300
              relative overflow-hidden
            `}
          >
            {/* LINEE NEON */}
            <div className="absolute inset-0 opacity-30 pointer-events-none">
              <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M 0 0 L 300 300"
                  stroke="#00ffd5"
                  strokeWidth="1"
                  strokeLinecap="round"
                  strokeDasharray="6 10"
                />
                <path
                  d="M 300 0 L 0 300"
                  stroke="#00ffd5"
                  strokeWidth="1"
                  strokeLinecap="round"
                  strokeDasharray="6 10"
                />
              </svg>
            </div>

            {/* CONTENUTO */}
            <div className="relative z-20">
              <p className="text-lg font-semibold text-teal-100 drop-shadow-neon">
                {a.areaName}
              </p>

              <p className="text-sm text-gray-300 mt-1">
                {a.guests} / {a.capacity} coperti
              </p>

              <p className="text-4xl font-extrabold mt-3 text-teal-100 drop-shadow-[0_0_12px_rgba(0,255,230,0.7)]">
                {a.occupancyPct}%
              </p>

              <div
                className="mt-3 px-3 py-1 rounded-lg text-xs font-bold text-black
                            bg-gradient-to-r from-[#00ffd5] to-[#00aaff]
                            shadow-[0_0_12px_rgba(0,255,240,0.6)]
                            animate-pulse-slow inline-block"
              >
                Live • Realtime Sync
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
