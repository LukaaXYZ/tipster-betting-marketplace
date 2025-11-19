import { BetSlip } from "@/components/BetSlipCard";

interface ScatteredBetIconsProps {
  slips: BetSlip[];
  onIconClick: (slip: BetSlip) => void;
}

// Predefined positions for scattered icons (percentage-based for responsive design)
const iconPositions = [
  { top: "10%", left: "15%", rotate: -12 },
  { top: "20%", left: "75%", rotate: 8 },
  { top: "35%", left: "10%", rotate: 15 },
  { top: "45%", left: "82%", rotate: -8 },
  { top: "55%", left: "20%", rotate: 6 },
  { top: "65%", left: "70%", rotate: -15 },
  { top: "75%", left: "12%", rotate: 10 },
  { top: "85%", left: "78%", rotate: -5 },
  { top: "15%", left: "45%", rotate: 12 },
  { top: "30%", left: "55%", rotate: -10 },
  { top: "50%", left: "40%", rotate: 8 },
  { top: "70%", left: "48%", rotate: -12 },
  { top: "25%", left: "30%", rotate: 5 },
  { top: "40%", left: "65%", rotate: -7 },
  { top: "60%", left: "35%", rotate: 14 },
  { top: "80%", left: "58%", rotate: -9 },
  { top: "12%", left: "88%", rotate: 11 },
  { top: "48%", left: "8%", rotate: -13 },
  { top: "68%", left: "85%", rotate: 7 },
  { top: "90%", left: "42%", rotate: -11 },
];

export default function ScatteredBetIcons({ slips, onIconClick }: ScatteredBetIconsProps) {
  // Use top 20 slips
  const displaySlips = slips.slice(0, 20);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none hidden md:block">
      {displaySlips.map((slip, index) => {
        const position = iconPositions[index] || iconPositions[0];
        
        return (
          <button
            key={slip.id}
            onClick={() => onIconClick(slip)}
            data-testid={`icon-scattered-slip-${slip.id}`}
            className="absolute pointer-events-auto group hover:z-10"
            style={{
              top: position.top,
              left: position.left,
              transform: `rotate(${position.rotate}deg)`,
            }}
          >
            <div className="bg-[#E1F33F] text-[rgba(24,24,27,0.8)] rounded-full px-3 py-1.5 shadow-md opacity-30 group-hover:opacity-100 group-hover:shadow-xl group-hover:scale-110 transition-all duration-300 flex items-center gap-2 text-xs font-bold whitespace-nowrap">
              <span>{slip.odds}x</span>
              <span className="text-[10px] opacity-60">•</span>
              <span>₾{slip.price}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
