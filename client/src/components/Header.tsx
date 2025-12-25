import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { TrendingUp, LogIn, UserPlus } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WalletModal } from "@/components/WalletModal";
import { AuthModal } from "@/components/AuthModal";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Header() {
  const [location] = useLocation();
  const { user, isLoading, isAuthenticated } = useAuth();

  const navItems = [
    { path: "/explore", label: "Explore", mobileLabel: "Explore" },
    { path: "/create", label: "Create Slip", mobileLabel: "Create" },
  ];

  const getInitials = (firstName?: string | null, lastName?: string | null, username?: string | null) => {
    if (username) {
      return username.charAt(0).toUpperCase();
    }
    const first = firstName?.charAt(0) || '';
    const last = lastName?.charAt(0) || '';
    return (first + last).toUpperCase() || 'U';
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur">
      <div className="container mx-auto px-2 md:px-4">
        <div className="flex h-14 md:h-16 items-center justify-between gap-2">
          {/* Logo */}
          <Link href="/landing" data-testid="link-home">
            <div 
              className="flex items-center gap-2 sm:gap-3"
              onClick={() => {
                if (location === '/landing') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            >
              <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
                <TrendingUp className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: 'rgba(24, 24, 27, 0.8)' }} />
              </div>
              <span className="text-xl sm:text-2xl font-bold hidden min-[420px]:inline">Tipster</span>
            </div>
          </Link>

          {/* Navigation - Always visible */}
          <nav className="flex items-center gap-0.5 min-[420px]:gap-1 flex-1 justify-end min-w-0 flex-nowrap">
            {navItems.map((item) => {
              // Check if this item is active (including root path for Explore)
              const isActive = location === item.path || (item.path === '/explore' && location === '/');
              
              return (
                <Link key={item.path} href={item.path} data-testid={`link-nav-${item.label.toLowerCase().replace(" ", "-")}`}>
                  <Button
                    variant={isActive ? "default" : "outline"}
                    size="sm"
                    className="text-[11px] min-[420px]:text-xs md:text-sm px-1.5 min-[420px]:px-2.5 md:px-3 min-h-9"
                    onClick={() => {
                      if (isActive) {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                  >
                    <span className="hidden sm:inline">{item.label}</span>
                    <span className="sm:hidden">{item.mobileLabel}</span>
                  </Button>
                </Link>
              );
            })}
            {/* Auth Section */}
            {isLoading ? (
              <div className="h-9 w-9 rounded-full bg-muted animate-pulse" />
            ) : isAuthenticated && user ? (
              <>
                <WalletModal />
                <Link href="/dashboard" data-testid="link-dashboard">
                  <Button variant="ghost" size="icon" className="rounded-full">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.profileImageUrl || undefined} alt={user.username || user.firstName || 'User'} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                        {getInitials(user.firstName, user.lastName, user.username)}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </Link>
              </>
            ) : (
              <div className="flex items-center gap-1">
                <AuthModal 
                  defaultTab="login"
                  trigger={
                    <Button 
                      variant="outline" 
                      size="icon"
                      className="min-h-9 sm:min-w-fit sm:px-2.5 md:px-3"
                      data-testid="button-login"
                    >
                      <LogIn className="h-4 w-4 sm:mr-1.5" />
                      <span className="hidden sm:inline text-xs md:text-sm">Login</span>
                    </Button>
                  }
                />
                <AuthModal 
                  defaultTab="register"
                  trigger={
                    <Button 
                      variant="default" 
                      size="icon"
                      className="min-h-9 sm:min-w-fit sm:px-2.5 md:px-3"
                      data-testid="button-register"
                    >
                      <UserPlus className="h-4 w-4 sm:mr-1.5" />
                      <span className="hidden sm:inline text-xs md:text-sm">Register</span>
                    </Button>
                  }
                />
              </div>
            )}
            
            <ThemeToggle />
          </nav>
        </div>
      </div>
    </header>
  );
}
