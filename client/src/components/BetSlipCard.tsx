import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import SportIcon, { SportType } from "./SportIcon";
import { ArrowRight, Star, Flame, Lock } from "lucide-react";
import { Link } from "wouter";

export interface Matchup {
  event: string;
  league?: string;
  startTime?: string;
  fixtureId?: string;
}

export interface BetSlip {
  id: string;
  title: string;
  sports: SportType[];
  odds: number;
  price: number;
  potentialPayout: number;
  creator: {
    username: string;
    winRate?: number;  // Optional - may not be available from API
    rating?: number;   // Optional - may not be available from API
  };
  legsCount: number;
  startsIn?: string;
  matchups?: Matchup[];
  isTrending?: boolean;
  salesCount?: number;
}

interface BetSlipCardProps {
  slip: BetSlip;
  variant?: "default" | "trending" | "compact";
  onClick?: () => void;
}

export default function BetSlipCard({ slip, variant = "default", onClick }: BetSlipCardProps) {
  const [showAllMatchups, setShowAllMatchups] = useState(false);
  const isTrending = variant === "trending" || slip.isTrending;
  const isCompact = variant === "compact";
  const matchups = slip.matchups || [];
  const displayMatchups = showAllMatchups ? matchups : matchups.slice(0, 3);
  const hasMoreMatchups = matchups.length > 3;

  // Compact variant for trending section
  if (isCompact) {
    return (
      <Card 
        className="hover-elevate cursor-pointer border-primary"
        onClick={onClick}
        data-testid={`card-slip-${slip.id}`}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex gap-1">
              {slip.sports.slice(0, 2).map((sport, idx) => (
                <SportIcon key={idx} sport={sport} size="sm" />
              ))}
              {slip.sports.length > 2 && (
                <Badge variant="secondary" className="text-xs px-1.5">
                  +{slip.sports.length - 2}
                </Badge>
              )}
            </div>
            <Badge variant="default" className="bg-orange-500 hover:bg-orange-600 text-white gap-1 shrink-0">
              <Flame className="h-3 w-3" />
              Hot
            </Badge>
          </div>

          <h3 className="font-semibold text-sm leading-tight line-clamp-2" data-testid={`text-slip-title-${slip.id}`}>
            {slip.title}
          </h3>

          <div className="flex items-center gap-3">
            <div>
              <p className="text-xs text-muted-foreground">Odds</p>
              <p className="text-lg font-bold text-foreground" data-testid={`text-odds-${slip.id}`}>
                {slip.odds}x
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Price</p>
              <p className="text-lg font-bold" data-testid={`text-price-${slip.id}`}>
                ${slip.price}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-xs bg-primary text-[rgba(24,24,27,0.8)]">
                {slip.creator.username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate" data-testid={`text-creator-${slip.id}`}>
                {slip.creator.username}
              </p>
              {slip.creator.winRate !== undefined && (
                <p className="text-xs text-muted-foreground">{slip.creator.winRate}% win</p>
              )}
            </div>
          </div>

          {slip.salesCount !== undefined && (
            <div className="flex items-center gap-1 text-xs text-orange-600 font-medium">
              <Flame className="h-3 w-3" />
              <span>{slip.salesCount} sold</span>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card 
      className={`hover-elevate ${isTrending ? 'border-primary' : ''}`}
      data-testid={`card-slip-${slip.id}`}
    >
      <CardHeader className="space-y-3 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex gap-1.5">
            {slip.sports.map((sport, idx) => (
              <SportIcon key={idx} sport={sport} size="sm" />
            ))}
          </div>
          <div className="flex gap-1.5 items-center">
            {isTrending && (
              <Badge variant="default" className="bg-orange-500 hover:bg-orange-600 text-white gap-1">
                <Flame className="h-3 w-3" />
                Trending
              </Badge>
            )}
            <Badge variant="secondary" className="text-xs">
              {slip.legsCount}-leg
            </Badge>
          </div>
        </div>
        <h3 className="font-semibold text-base leading-tight" data-testid={`text-slip-title-${slip.id}`}>
          {slip.title}
        </h3>
      </CardHeader>

      <CardContent className="space-y-4 pb-4">
        {matchups.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-muted-foreground uppercase">Matchups</p>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Lock className="h-3 w-3" />
                <span>Bets hidden</span>
              </div>
            </div>
            <div className="space-y-1.5">
              {displayMatchups.map((matchup, idx) => (
                <div key={idx} className="text-sm bg-muted/50 rounded px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{matchup.event}</span>
                    {matchup.league && (
                      <Badge variant="outline" className="text-xs shrink-0">
                        {matchup.league}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
              {hasMoreMatchups && !showAllMatchups && (
                <button
                  onClick={() => setShowAllMatchups(true)}
                  className="text-sm text-primary hover:underline font-medium"
                  data-testid={`button-show-more-${slip.id}`}
                >
                  +{matchups.length - 3} more matchups
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Combined Odds</p>
            <p className="text-2xl font-bold text-foreground" data-testid={`text-odds-${slip.id}`}>
              {slip.odds}x
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Price</p>
            <p className="text-2xl font-bold" data-testid={`text-price-${slip.id}`}>
              ${slip.price}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="text-xs bg-primary text-[rgba(24,24,27,0.8)]">
              {slip.creator.username.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" data-testid={`text-creator-${slip.id}`}>
              {slip.creator.username}
            </p>
            {(slip.creator.rating !== undefined || slip.creator.winRate !== undefined) && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                {slip.creator.rating !== undefined && (
                  <>
                    <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                    <span>{slip.creator.rating}</span>
                  </>
                )}
                {slip.creator.rating !== undefined && slip.creator.winRate !== undefined && <span>•</span>}
                {slip.creator.winRate !== undefined && (
                  <span>{slip.creator.winRate}% win rate</span>
                )}
              </div>
            )}
          </div>
        </div>

        {isTrending && slip.salesCount !== undefined && (
          <div className="flex items-center gap-1 text-sm text-orange-600 font-medium">
            <Flame className="h-4 w-4" />
            <span>{slip.salesCount} purchased today</span>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2 pt-0">
        <div>
          <p className="text-xs text-muted-foreground">Auto-refund if it loses</p>
        </div>
        <Link href={`/slip/${slip.id}`}>
          <Button data-testid={`button-view-${slip.id}`}>
            Purchase
            <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}
