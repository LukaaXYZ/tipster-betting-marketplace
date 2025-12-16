import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect } from "react";
import { Web3Provider } from "./lib/web3Config";

// ============================================
// TOGGLE MODE: Set to true for waitlist, false for full platform
// ============================================
const WAITLIST_MODE = false;

// Import pages
import Waitlist from "@/pages/Waitlist";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/Landing";
import Explore from "@/pages/Explore";
import SlipDetail from "@/pages/SlipDetail";
import CreateSlip from "@/pages/CreateSlip";
import Dashboard from "@/pages/Dashboard";
import Leaderboard from "@/pages/Leaderboard";
import Profile from "@/pages/Profile";
import Wallet from "@/pages/Wallet";

// Component to scroll to top on route change
function ScrollToTop() {
  const [location] = useLocation();
  
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location]);
  
  return null;
}

function Router() {
  if (WAITLIST_MODE) {
    // WAITLIST MODE: Show only waitlist page
    return (
      <Switch>
        <Route path="/" component={Waitlist} />
        <Route component={Waitlist} />
      </Switch>
    );
  }

  // FULL PLATFORM MODE: All routes active
  return (
    <>
      <ScrollToTop />
      <Switch>
        <Route path="/" component={Explore} />
        <Route path="/landing" component={Landing} />
        <Route path="/explore" component={Explore} />
        <Route path="/slip/:id" component={SlipDetail} />
        <Route path="/create" component={CreateSlip} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/leaderboard" component={Leaderboard} />
        <Route path="/profile/:username?" component={Profile} />
        <Route path="/wallet" component={Wallet} />
        <Route component={NotFound} />
      </Switch>
    </>
  );
}

function App() {
  return (
    <Web3Provider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    </Web3Provider>
  );
}

export default App;
