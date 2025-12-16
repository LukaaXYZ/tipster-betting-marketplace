import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { TrendingUp } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WalletConnectButton } from "@/components/WalletConnectButton";

export default function Header() {
  const [location] = useLocation();

  const navItems = [
    { path: "/explore", label: "Explore", mobileLabel: "Explore" },
    { path: "/create", label: "Create Slip", mobileLabel: "Create" },
    { path: "/profile", label: "Profile", mobileLabel: "Me" },
  ];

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
            <WalletConnectButton />
            <ThemeToggle />
          </nav>
        </div>
      </div>
    </header>
  );
}
