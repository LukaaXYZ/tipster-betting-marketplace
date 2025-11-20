import { BetSlip } from "@/components/BetSlipCard";

interface ScatteredBetIconsProps {
  slips: BetSlip[];
  onIconClick: (slip: BetSlip, event?: React.MouseEvent) => void;
}

// Positions avoiding center text area (30%-70% horizontal where main content is)
const iconPositions = [
  // Far left side
  { top: "10%", left: "5%", rotate: -12 },
  { top: "25%", left: "8%", rotate: 15 },
  { top: "40%", left: "12%", rotate: -8 },
  { top: "55%", left: "10%", rotate: 6 },
  { top: "70%", left: "15%", rotate: -15 },
  { top: "85%", left: "7%", rotate: 10 },
  
  // Left side (but not too close to center)
  { top: "15%", left: "20%", rotate: 12 },
  { top: "35%", left: "22%", rotate: -10 },
  { top: "50%", left: "18%", rotate: 8 },
  { top: "65%", left: "25%", rotate: -12 },
  
  // Far right side
  { top: "12%", left: "88%", rotate: 11 },
  { top: "28%", left: "85%", rotate: -13 },
  { top: "43%", left: "90%", rotate: 7 },
  { top: "58%", left: "87%", rotate: -11 },
  { top: "73%", left: "92%", rotate: 14 },
  { top: "88%", left: "83%", rotate: -9 },
  
  // Right side (but not too close to center)
  { top: "20%", left: "75%", rotate: 8 },
  { top: "38%", left: "78%", rotate: -5 },
  { top: "53%", left: "80%", rotate: 10 },
  { top: "68%", left: "76%", rotate: -8 },
  
  // Additional 6 positions
  { top: "5%", left: "27%", rotate: -7 },
  { top: "32%", left: "3%", rotate: 18 },
  { top: "78%", left: "28%", rotate: -20 },
  { top: "8%", left: "73%", rotate: 9 },
  { top: "47%", left: "94%", rotate: -16 },
  { top: "92%", left: "25%", rotate: 13 },
  
  // Additional 27th position on right side
  { top: "82%", left: "88%", rotate: -4 },
];

export default function ScatteredBetIcons({ slips, onIconClick }: ScatteredBetIconsProps) {
  // Use top 27 slips (or however many we have)
  const displaySlips = slips.slice(0, Math.min(27, slips.length));

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none hidden md:block">
      {displaySlips.map((slip, index) => {
        // Ensure we have a position for this icon
        if (index >= iconPositions.length) {
          return null;
        }
        
        const position = iconPositions[index];
        
        return (
          <button
            key={slip.id}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onIconClick(slip, e);
            }}
            data-testid={`icon-scattered-slip-${slip.id}`}
            className="absolute pointer-events-auto group hover:z-50 z-20"
            style={{
              top: position.top,
              left: position.left,
              transform: `rotate(${position.rotate}deg)`,
              zIndex: 20,
            }}
          >
            <div className="bg-[#E1F33F] text-[rgba(24,24,27,0.8)] rounded-full px-3 py-1.5 shadow-md opacity-30 group-hover:opacity-100 group-hover:shadow-xl group-hover:scale-110 transition-all duration-300 text-xs font-bold whitespace-nowrap">
              {slip.odds}x
            </div>
          </button>
        );
      })}
    </div>
  );
}
