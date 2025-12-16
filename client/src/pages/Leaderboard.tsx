import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trophy, Star, TrendingUp } from "lucide-react";
import { Link } from "wouter";

const leaderboardData = [
  { rank: 1, username: "BetMaster", winRate: 72, totalSlips: 234, earnings: "$12,450", rating: 4.9 },
  { rank: 2, username: "ProPredictor", winRate: 68, totalSlips: 198, earnings: "$10,230", rating: 4.8 },
  { rank: 3, username: "OddsGuru", winRate: 65, totalSlips: 276, earnings: "$8,920", rating: 4.7 },
  { rank: 4, username: "SportsSage", winRate: 71, totalSlips: 156, earnings: "$7,840", rating: 4.8 },
  { rank: 5, username: "TipKing", winRate: 64, totalSlips: 189, earnings: "$6,550", rating: 4.6 },
  { rank: 6, username: "BetGenius", winRate: 69, totalSlips: 145, earnings: "$5,920", rating: 4.7 },
  { rank: 7, username: "WinningEdge", winRate: 66, totalSlips: 203, earnings: "$5,430", rating: 4.6 },
  { rank: 8, username: "ProTipster", winRate: 68, totalSlips: 156, earnings: "$4,890", rating: 4.8 },
  { rank: 9, username: "OddsMaster", winRate: 63, totalSlips: 178, earnings: "$4,320", rating: 4.5 },
  { rank: 10, username: "BetExpert", winRate: 67, totalSlips: 134, earnings: "$3,980", rating: 4.7 },
];

export default function Leaderboard() {
  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1: return "text-yellow-500";
      case 2: return "text-gray-400";
      case 3: return "text-amber-600";
      default: return "text-muted-foreground";
    }
  };

  const getRankBadge = (rank: number) => {
    if (rank <= 3) {
      return (
        <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${
          rank === 1 ? 'from-yellow-400 to-yellow-600' :
          rank === 2 ? 'from-gray-300 to-gray-500' :
          'from-amber-500 to-amber-700'
        } flex items-center justify-center text-white font-bold text-lg`}>
          <Trophy className="h-6 w-6" />
        </div>
      );
    }
    return (
      <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-foreground font-bold text-lg">
        #{rank}
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Trophy className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">Leaderboard</h1>
          </div>
          <p className="text-muted-foreground">
            Top performing tipsters ranked by win rate and earnings
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {leaderboardData.slice(0, 3).map((tipster) => (
            <Card key={tipster.rank} className="hover-elevate">
              <CardContent className="p-6 text-center">
                <div className="flex justify-center mb-4">
                  {getRankBadge(tipster.rank)}
                </div>
                
                <Avatar className="h-20 w-20 mx-auto mb-3">
                  <AvatarFallback className="text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                    {tipster.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                
                <h3 className="text-xl font-bold mb-2" data-testid={`text-leader-${tipster.rank}`}>
                  {tipster.username}
                </h3>
                
                <div className="flex items-center justify-center gap-1 text-yellow-500 mb-4">
                  <Star className="h-4 w-4 fill-current" />
                  <span className="text-foreground font-semibold">{tipster.rating}</span>
                </div>
                
                <div className="space-y-2 text-sm mb-4">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Win Rate:</span>
                    <span className="font-bold text-green-600">{tipster.winRate}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Slips:</span>
                    <span className="font-semibold">{tipster.totalSlips}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Earnings:</span>
                    <span className="font-bold text-green-600">{tipster.earnings}</span>
                  </div>
                </div>
                
                <Link href={`/profile/${tipster.username}`}>
                  <Button className="w-full" variant="outline" data-testid={`button-view-profile-${tipster.rank}`}>
                    View Profile
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="divide-y">
              {leaderboardData.slice(3).map((tipster) => (
                <div key={tipster.rank} className="p-4 hover-elevate">
                  <div className="flex items-center gap-4">
                    <div className="flex-shrink-0">
                      {getRankBadge(tipster.rank)}
                    </div>
                    
                    <Avatar className="h-12 w-12">
                      <AvatarFallback className="bg-primary text-[rgba(24,24,27,0.8)]">
                        {tipster.username.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold truncate" data-testid={`text-tipster-${tipster.rank}`}>
                        {tipster.username}
                      </h3>
                      <div className="flex items-center gap-1 text-sm">
                        <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                        <span>{tipster.rating}</span>
                      </div>
                    </div>
                    
                    <div className="hidden sm:flex gap-8 text-sm">
                      <div className="text-right">
                        <p className="text-muted-foreground text-xs">Win Rate</p>
                        <p className="font-bold text-green-600">{tipster.winRate}%</p>
                      </div>
                      <div className="text-right">
                        <p className="text-muted-foreground text-xs">Slips</p>
                        <p className="font-semibold">{tipster.totalSlips}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-muted-foreground text-xs">Earnings</p>
                        <p className="font-bold text-green-600">{tipster.earnings}</p>
                      </div>
                    </div>
                    
                    <Link href={`/profile/${tipster.username}`}>
                      <Button variant="outline" size="sm" data-testid={`button-profile-${tipster.rank}`}>
                        Profile
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </main>
      
      <Footer />
    </div>
  );
}
