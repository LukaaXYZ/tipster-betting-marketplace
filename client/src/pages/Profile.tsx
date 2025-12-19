import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { User, Clock, TrendingUp } from "lucide-react";
import { Link, useRoute } from "wouter";

export default function Profile() {
  const [, params] = useRoute("/profile/:username");
  const username = params?.username || "Tipster";

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <Card className="max-w-2xl mx-auto">
          <CardContent className="p-12 text-center">
            <Avatar className="h-24 w-24 mx-auto mb-6">
              <AvatarFallback className="text-3xl bg-primary text-[rgba(24,24,27,0.8)]">
                {username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            
            <h1 className="text-2xl font-bold mb-2" data-testid="text-profile-username">
              {username}
            </h1>
            
            <div className="flex justify-center mb-6">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Clock className="h-8 w-8 text-primary" />
              </div>
            </div>
            
            <h2 className="text-xl font-bold mb-4">Profile Coming Soon</h2>
            
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Tipster profiles with performance statistics, win rates, and bet history will be available soon.
            </p>
            
            <div className="grid grid-cols-3 gap-4 mb-8 max-w-sm mx-auto">
              <div className="text-center">
                <p className="text-2xl font-bold text-foreground">-</p>
                <p className="text-xs text-muted-foreground">Win Rate</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-foreground">-</p>
                <p className="text-xs text-muted-foreground">Total Slips</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-foreground">-</p>
                <p className="text-xs text-muted-foreground">Avg Odds</p>
              </div>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/explore">
                <Button variant="default" data-testid="button-browse-slips">
                  Browse Available Slips
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="outline" data-testid="button-my-dashboard">
                  <User className="h-4 w-4 mr-2" />
                  My Dashboard
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
}
