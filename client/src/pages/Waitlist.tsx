import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Shield, Mail, Loader2, TrendingUp as LogoIcon, ChevronDown, Activity, Upload, Users, DollarSign, Plus } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation } from "@tanstack/react-query";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export default function Waitlist() {
  const [email, setEmail] = useState("");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isAlreadyJoined, setIsAlreadyJoined] = useState(false);
  const [odds, setOdds] = useState([
    { team: "Team A", odds: 2.5 },
    { team: "Draw", odds: 3.2 },
    { team: "Team B", odds: 1.8 }
  ]);
  const [oddsChanged, setOddsChanged] = useState([false, false, false]);
  const { toast } = useToast();

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      const randomIndex = Math.floor(Math.random() * 3);
      setOdds(prev => prev.map((item, i) => {
        if (i === randomIndex) {
          const change = (Math.random() * 0.3 + 0.1).toFixed(1);
          const shouldIncrease = Math.random() > 0.5;
          const minOdds = 1.1;
          const maxOdds = 10.0;
          
          let newOdds = shouldIncrease 
            ? item.odds + parseFloat(change)
            : item.odds - parseFloat(change);
          
          newOdds = Math.max(minOdds, Math.min(maxOdds, newOdds));
          
          return { ...item, odds: parseFloat(newOdds.toFixed(1)) };
        }
        return item;
      }));
      
      setOddsChanged(prev => prev.map((_, i) => i === randomIndex));
      setTimeout(() => setOddsChanged([false, false, false]), 500);
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const joinWaitlistMutation = useMutation({
    mutationFn: async (emailAddress: string) => {
      const response = await apiRequest("POST", "/api/waitlist", { email: emailAddress });
      return await response.json();
    },
    onSuccess: (data: any) => {
      if (data.alreadyRegistered) {
        setIsAlreadyJoined(true);
        setShowConfirmation(true);
      } else {
        setIsAlreadyJoined(false);
        setShowConfirmation(true);
      }
      setEmail("");
      queryClient.invalidateQueries({ queryKey: ["/api/waitlist"] });
    },
    onError: () => {
      toast({
        title: "Oops! Something went wrong",
        description: "Please try again or contact support.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !email.includes("@")) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }

    joinWaitlistMutation.mutate(email);
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="bg-white">
        <div className="container mx-auto px-6 py-5">
          <div className="flex items-center justify-between">
            {/* Logo/Name */}
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center">
                <LogoIcon className="h-6 w-6" style={{ color: 'rgba(24, 24, 27, 0.8)' }} />
              </div>
              <span className="text-2xl font-bold" data-testid="text-logo">Tipster</span>
            </div>

            {/* Navigation Links */}
            <nav className="hidden md:flex items-center gap-8">
              <button 
                onClick={() => scrollToSection("why-tipster")}
                className="text-base font-medium text-foreground hover:text-foreground/80 transition-colors"
                data-testid="button-nav-why"
              >
                Why use Tipster
              </button>
              <button 
                onClick={() => scrollToSection("start-generating")}
                className="text-base font-medium text-foreground hover:text-foreground/80 transition-colors"
                data-testid="button-nav-start"
              >
                Start earning
              </button>
              <button 
                onClick={() => scrollToSection("faq")}
                className="text-base font-medium text-foreground hover:text-foreground/80 transition-colors"
                data-testid="button-nav-faq"
              >
                FAQ
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="get-started" className="relative min-h-screen flex items-center justify-center bg-white scroll-mt-20">
        {/* Scattered Odds Widgets */}
        <div className="absolute inset-0 overflow-hidden hidden md:block">
          {[
            { odds: 15.8, top: "10%", left: "5%", rotate: -12 },
            { odds: 12.5, top: "25%", left: "8%", rotate: 15 },
            { odds: 6.1, top: "40%", left: "12%", rotate: -8 },
            { odds: 7.5, top: "55%", left: "10%", rotate: 6 },
            { odds: 4.8, top: "70%", left: "15%", rotate: -15 },
            { odds: 5.2, top: "85%", left: "7%", rotate: 10 },
            { odds: 9.5, top: "15%", left: "20%", rotate: 12 },
            { odds: 6.8, top: "30%", left: "14%", rotate: -10 },
            { odds: 7.1, top: "50%", left: "18%", rotate: 8 },
            { odds: 4.2, top: "65%", left: "25%", rotate: -12 },
            { odds: 9.3, top: "12%", left: "88%", rotate: 11 },
            { odds: 5.3, top: "28%", left: "85%", rotate: -13 },
            { odds: 8.9, top: "43%", left: "90%", rotate: 7 },
            { odds: 5.9, top: "58%", left: "87%", rotate: -11 },
            { odds: 6.4, top: "73%", left: "92%", rotate: 14 },
            { odds: 5.5, top: "88%", left: "83%", rotate: -9 },
            { odds: 5.7, top: "20%", left: "75%", rotate: 8 },
            { odds: 8.7, top: "38%", left: "78%", rotate: -5 },
            { odds: 10.2, top: "53%", left: "80%", rotate: 10 },
            { odds: 7.8, top: "68%", left: "76%", rotate: -8 },
            { odds: 6.3, top: "5%", left: "27%", rotate: -7 },
            { odds: 8.2, top: "32%", left: "3%", rotate: 18 },
            { odds: 4.5, top: "78%", left: "28%", rotate: -20 },
            { odds: 9.1, top: "8%", left: "73%", rotate: 9 },
            { odds: 5.6, top: "47%", left: "94%", rotate: -16 },
            { odds: 6.9, top: "92%", left: "25%", rotate: 13 },
            { odds: 7.4, top: "82%", left: "88%", rotate: -4 },
          ].map((widget, index) => (
            <div
              key={index}
              className="absolute group pointer-events-auto hover:z-50 z-20"
              style={{
                top: widget.top,
                left: widget.left,
                transform: `rotate(${widget.rotate}deg)`,
                zIndex: 20,
              }}
            >
              <div className="bg-[#E1F33F] text-[rgba(24,24,27,0.8)] rounded-full px-3 py-1.5 shadow-md opacity-30 group-hover:opacity-100 group-hover:shadow-xl group-hover:scale-110 transition-all duration-300 text-xs font-bold whitespace-nowrap">
                {widget.odds}x
              </div>
            </div>
          ))}
        </div>
        
        <div className="container mx-auto px-4 py-20 text-center space-y-8 max-w-4xl relative z-10">
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-foreground leading-tight" data-testid="text-hero-title">
            Never Pay for a Losing Bet Slip Again
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto" data-testid="text-hero-subtitle">
            Buy expert predictions with auto-refund on losses, or earn by sharing your winning tips.
          </p>

          {/* Email Form */}
          <div className="max-w-md mx-auto space-y-3">
            <form onSubmit={handleSubmit} className="flex gap-3">
              <Input
                id="email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 bg-white border-border/60 rounded-full px-4"
                disabled={joinWaitlistMutation.isPending}
                data-testid="input-email"
                required
              />
              <Button 
                type="submit" 
                disabled={joinWaitlistMutation.isPending}
                className="rounded-full px-6"
                data-testid="button-join-waitlist"
              >
                {joinWaitlistMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Joining...
                  </>
                ) : (
                  "Get early access"
                )}
              </Button>
            </form>
            
            {showConfirmation && (
              <p className="text-sm text-[rgba(24,24,27,0.8)] text-center font-semibold" data-testid="text-confirmation-message">
                {isAlreadyJoined 
                  ? "You've already joined the waitlist. We'll be in touch soon!" 
                  : "Thank you, we'll be in touch soon!"}
              </p>
            )}
          </div>
          
        </div>
        
        {/* Bouncing Arrow */}
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2">
          <button
            onClick={() => {
              const whySection = document.getElementById('why-tipster');
              whySection?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="p-2 rounded-full hover-elevate active-elevate-2 transition-all"
            data-testid="button-scroll-down"
            aria-label="Scroll to next section"
          >
            <ChevronDown className="h-6 w-6 text-muted-foreground animate-bounce" />
          </button>
        </div>
      </section>

      {/* Value Propositions Section */}
      <section id="why-tipster" className="py-12 md:py-32 bg-white scroll-mt-20">
        <div className="container mx-auto px-4 max-w-6xl">
          
          {/* Section Header */}
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-4" data-testid="text-why-tipster-title">
              Why use Tipster
            </h2>
          </div>

          {/* Three Value Props Side by Side */}
          <div className="grid md:grid-cols-3 gap-8">
            {/* Only Pay if it Wins */}
            <div className="text-center space-y-4">
              <div className="flex justify-center items-center mb-6 h-44">
                <div className="grid grid-cols-3 gap-2">
                  {[...Array(9)].map((_, i) => (
                    <div 
                      key={i}
                      className="h-12 w-12 rounded-lg bg-primary flex items-center justify-center animate-pulse"
                      style={{ animationDelay: `${i * 0.2}s` }}
                    >
                      <Shield className="h-6 w-6 text-foreground/80" />
                    </div>
                  ))}
                </div>
              </div>
              <h3 className="text-xl font-bold" data-testid="text-value-prop-1-title">
                Only Pay if it Wins
              </h3>
              <p className="text-base text-muted-foreground" data-testid="text-value-prop-1-description">
                Get automatically refunded on losing tips. Zero risk for buyers.
              </p>
            </div>

            {/* Real-time Odds */}
            <div className="text-center space-y-4">
              <div className="flex justify-center items-center mb-6 h-44 overflow-visible">
                <div className="space-y-2" data-testid="card-odds-display">
                  {odds.map((item, i) => (
                    <div 
                      key={i}
                      className="flex items-center justify-between gap-4 px-4 py-2 rounded-lg bg-primary min-w-[200px]"
                    >
                      <span className="text-sm font-medium text-[rgba(24,24,27,0.8)]">{item.team}</span>
                      <span 
                        className={`text-lg font-bold text-[rgba(24,24,27,0.8)] transition-transform duration-500 ${
                          oddsChanged[i] ? 'scale-125' : 'scale-100'
                        }`}
                      >
                        {item.odds.toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <h3 className="text-xl font-bold" data-testid="text-value-prop-2-title">
                Real-time Odds
              </h3>
              <p className="text-base text-muted-foreground" data-testid="text-value-prop-2-description">
                Access live market data and up-to-date betting information.
              </p>
            </div>

            {/* Transparent Rankings */}
            <div className="text-center space-y-4">
              <div className="flex justify-center items-center mb-6 h-44">
                <div className="space-y-2 w-full max-w-xs">
                  {[
                    { rank: 1, winRate: 78 },
                    { rank: 2, winRate: 75 },
                    { rank: 3, winRate: 72 }
                  ].map((item) => (
                    <div 
                      key={item.rank}
                      className="flex items-center gap-3 p-2 rounded-lg bg-primary hover-elevate transition-all duration-300"
                      data-testid={`card-leaderboard-rank-${item.rank}`}
                    >
                      <div className="h-8 w-8 rounded-full bg-foreground/80 flex items-center justify-center text-primary text-sm font-bold" data-testid={`text-rank-${item.rank}`}>
                        #{item.rank}
                      </div>
                      <div className="flex-1 text-left">
                        <div className="text-sm font-semibold text-foreground/80" data-testid={`text-tipster-name-${item.rank}`}>Tipster {item.rank}</div>
                      </div>
                      <div className="text-lg font-bold text-foreground/80" data-testid={`text-winrate-${item.rank}`}>
                        {item.winRate}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <h3 className="text-xl font-bold" data-testid="text-value-prop-3-title">
                Performance Rankings
              </h3>
              <p className="text-base text-muted-foreground" data-testid="text-value-prop-3-description">
                Your ranking automatically updates based on your win rate and total successful tips.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Start Generating Section */}
      <section id="start-generating" className="py-12 md:py-32 bg-white scroll-mt-20">
        <div className="container mx-auto px-4 max-w-6xl">
          
          {/* Section Header */}
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-4" data-testid="text-start-generating-title">
              Start generating with Tipster
            </h2>
          </div>

          {/* Three Steps Side by Side */}
          <div className="grid md:grid-cols-3 gap-8">
            {/* Step 1: Share Your Tips */}
            <div className="text-center space-y-1">
              <div className="flex justify-center items-center mb-2">
                <div className="relative">
                  <div className="h-24 w-24 md:h-32 md:w-32 flex items-center justify-center">
                    <Upload className="h-12 w-12 md:h-16 md:w-16 text-primary" />
                  </div>
                  <div className="absolute -top-2 -right-2 h-8 w-8 md:h-12 md:w-12 rounded-full bg-primary flex items-center justify-center text-[rgba(24,24,27,0.8)] font-bold text-sm md:text-lg">
                    1
                  </div>
                </div>
              </div>
              <h3 className="text-xl font-bold -mt-2" data-testid="text-step-1-title">
                Share Your Tips
              </h3>
              <p className="text-base text-muted-foreground" data-testid="text-step-1-description">
                Upload your betting predictions and start selling. It's that simple.
              </p>
            </div>

            {/* Step 2: Build Your Following */}
            <div className="text-center space-y-1">
              <div className="flex justify-center items-center mb-2">
                <div className="relative">
                  <div className="h-24 w-24 md:h-32 md:w-32 flex items-center justify-center">
                    <Users className="h-12 w-12 md:h-16 md:w-16 text-primary" />
                  </div>
                  <div className="absolute -top-2 -right-2 h-8 w-8 md:h-12 md:w-12 rounded-full bg-primary flex items-center justify-center text-[rgba(24,24,27,0.8)] font-bold text-sm md:text-lg">
                    2
                  </div>
                </div>
              </div>
              <h3 className="text-xl font-bold -mt-2" data-testid="text-step-2-title">
                Build Your Following
              </h3>
              <p className="text-base text-muted-foreground" data-testid="text-step-2-description">
                Grow your reputation with winning tips and climb the leaderboard.
              </p>
            </div>

            {/* Step 3: Earn Money */}
            <div className="text-center space-y-1">
              <div className="flex justify-center items-center mb-2">
                <div className="relative">
                  <div className="h-24 w-24 md:h-32 md:w-32 flex items-center justify-center">
                    <DollarSign className="h-12 w-12 md:h-16 md:w-16 text-primary" />
                  </div>
                  <div className="absolute -top-2 -right-2 h-8 w-8 md:h-12 md:w-12 rounded-full bg-primary flex items-center justify-center text-[rgba(24,24,27,0.8)] font-bold text-sm md:text-lg">
                    3
                  </div>
                </div>
              </div>
              <h3 className="text-xl font-bold -mt-2" data-testid="text-step-3-title">
                Earn Money
              </h3>
              <p className="text-base text-muted-foreground" data-testid="text-step-3-description">
                Get paid 100% when your tips win. The more you win, the more you earn.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-10 md:py-20 bg-white">
        <div className="container mx-auto px-4 text-center">
          <div className="max-w-2xl mx-auto space-y-6">
            <h2 className="text-3xl md:text-4xl font-bold" data-testid="text-cta-title">
              Ready to Transform Your Betting Experience?
            </h2>
            <p className="text-lg text-muted-foreground" data-testid="text-cta-subtitle">
              Join thousands waiting for launch.
            </p>
            
            <div className="max-w-md mx-auto space-y-3">
              <form onSubmit={handleSubmit} className="flex gap-3">
                <Input
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 bg-white border-border/60 rounded-full px-4"
                  disabled={joinWaitlistMutation.isPending}
                  data-testid="input-email-bottom"
                  required
                />
                <Button 
                  type="submit" 
                  disabled={joinWaitlistMutation.isPending}
                  className="rounded-full px-6"
                  data-testid="button-join-waitlist-bottom"
                >
                  {joinWaitlistMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Joining...
                    </>
                  ) : (
                    "Get early access"
                  )}
                </Button>
              </form>
              
              {showConfirmation && (
                <p className="text-sm text-[rgba(24,24,27,0.8)] text-center font-semibold" data-testid="text-confirmation-message-bottom">
                  {isAlreadyJoined 
                    ? "You've already joined the waitlist. We'll be in touch soon!" 
                    : "Thank you, we'll be in touch soon!"}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-10 md:py-20 bg-white scroll-mt-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-faq-title">
              Frequently Asked Questions
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto" data-testid="text-faq-subtitle">
              Everything you need to know about Tipster
            </p>
          </div>
          
          <div className="max-w-3xl mx-auto">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="item-1" data-testid="faq-item-1">
                <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-1">
                  What is Tipster?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground" data-testid="faq-answer-1">
                  Tipster is a betslip marketplace. Creators build betslips (single or bundled legs) and list them for sale. Buyers purchase a betslip to reveal the picks, then place the bets on their preferred sportsbook.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-2" data-testid="faq-item-2">
                <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-2">
                  What if the betslip loses?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground" data-testid="faq-answer-2">
                  If a listed betslip is graded loss, we refund the purchase price of that slip to your Tipster wallet automatically. You only pay when tips win.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-3" data-testid="faq-item-3">
                <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-3">
                  How do I create a betslip?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground" data-testid="faq-answer-3">
                  Go to Create Slip. Use filters (sport/league) and real-time odds to add legs, then publish. You can build singles or bundles (accas/parlays) just like major sportsbooks.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-4" data-testid="faq-item-4">
                <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-4">
                  Are there platform fees?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground" data-testid="faq-answer-4">
                  Tipster charges no platform fee to buyers or sellers. Tipsters earn 100% of every winning tip sold.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-5" data-testid="faq-item-5">
                <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-5">
                  How are creators ranked?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground" data-testid="faq-answer-5">
                  The leaderboard highlights win rate, average odds, and total sales over a recent window. Only creators with enough settled slips appear to keep rankings fair and transparent.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-6" data-testid="faq-item-6">
                <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-6">
                  Is Tipster a sportsbook?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground" data-testid="faq-answer-6">
                  No. Tipster does not take or settle wagers. We sell access to picks, which you then place yourself on your preferred sportsbook. You are responsible for using the service where lawful and following age requirements.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 bg-white border-t border-border/40">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© 2025 Betting Tips Platform. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
