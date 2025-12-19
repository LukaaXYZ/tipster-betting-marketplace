import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { TrendingUp, LogIn, LogOut, User, LayoutDashboard } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WalletConnectButton } from "@/components/WalletConnectButton";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Header() {
  const [location] = useLocation();
  const { user, isLoading, isAuthenticated } = useAuth();

  const navItems = [
    { path: "/explore", label: "Explore", mobileLabel: "Explore" },
    { path: "/create", label: "Create Slip", mobileLabel: "Create" },
  ];

  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  const getInitials = (firstName?: string | null, lastName?: string | null) => {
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
              className="flex items-center gap-3"
              onClick={() => {
                if (location === '/landing') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            >
              <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center">
                <TrendingUp className="h-6 w-6" style={{ color: 'rgba(24, 24, 27, 0.8)' }} />
              </div>
              <span className="text-2xl font-bold">Tipster</span>
            </div>
          </Link>

          {/* Navigation - Always visible */}
          <nav className="flex items-center gap-1 md:gap-1 flex-1 justify-end">
            {navItems.map((item) => {
              // Check if this item is active (including root path for Explore)
              const isActive = location === item.path || (item.path === '/explore' && location === '/');
              
              return (
                <Link key={item.path} href={item.path} data-testid={`link-nav-${item.label.toLowerCase().replace(" ", "-")}`}>
                  <Button
                    variant={isActive ? "default" : "outline"}
                    size="sm"
                    className="text-xs md:text-sm px-2.5 md:px-3 min-h-9"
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
                <WalletConnectButton />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="rounded-full" data-testid="button-user-menu">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={user.profileImageUrl || undefined} alt={user.firstName || 'User'} />
                        <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                          {getInitials(user.firstName, user.lastName)}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <div className="px-2 py-1.5">
                      <p className="text-sm font-medium" data-testid="text-user-name">
                        {user.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'User'}
                      </p>
                      {user.email && (
                        <p className="text-xs text-muted-foreground" data-testid="text-user-email">
                          {user.email}
                        </p>
                      )}
                    </div>
                    <DropdownMenuSeparator />
                    <Link href="/dashboard">
                      <DropdownMenuItem className="cursor-pointer" data-testid="link-dashboard">
                        <LayoutDashboard className="mr-2 h-4 w-4" />
                        My Bet Slips
                      </DropdownMenuItem>
                    </Link>
                    <Link href="/profile">
                      <DropdownMenuItem className="cursor-pointer" data-testid="link-profile">
                        <User className="mr-2 h-4 w-4" />
                        Profile
                      </DropdownMenuItem>
                    </Link>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive" data-testid="button-logout">
                      <LogOut className="mr-2 h-4 w-4" />
                      Sign Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-1">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleLogin}
                  className="text-xs md:text-sm px-2.5 md:px-3 min-h-9"
                  data-testid="button-login"
                >
                  <LogIn className="h-4 w-4 mr-1.5" />
                  <span>Login</span>
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={handleLogin}
                  className="text-xs md:text-sm px-2.5 md:px-3 min-h-9"
                  data-testid="button-register"
                >
                  <span>Register</span>
                </Button>
              </div>
            )}
            
            <ThemeToggle />
          </nav>
        </div>
      </div>
    </header>
  );
}
