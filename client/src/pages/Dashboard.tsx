import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StatCard from "@/components/StatCard";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { DollarSign, TrendingUp, ShoppingCart, FileText, CheckCircle2, XCircle, Clock, Plus, Lightbulb, Trophy, Settings, Camera, Lock, LogOut, Trash2, Loader2 } from "lucide-react";
import { Link } from "wouter";
import type { BetSlip, BetLeg } from "@shared/schema";


export default function Dashboard() {
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [deleteSlipId, setDeleteSlipId] = useState<string | null>(null);
  const [editableUsername, setEditableUsername] = useState("");
  const getInitialTab = () => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('tab') === 'created' ? 'created' : 'purchased';
    }
    return 'purchased';
  };
  const [activeTab, setActiveTab] = useState(getInitialTab);
  
  // Fetch user's created bet slips
  const { data: userSlipsData, isLoading: slipsLoading } = useQuery<{ betSlips: BetSlip[] }>({
    queryKey: ['/api/user/betslips'],
    enabled: isAuthenticated,
  });
  
  // Fetch user's purchased orders
  const { data: ordersData, isLoading: ordersLoading } = useQuery<{ orders: Array<{
    id: string;
    slipId: string;
    amount: number;
    status: string;
    result: string | null;
    createdAt: string;
    betSlip?: BetSlip;
  }> }>({
    queryKey: ['/api/user/orders/details'],
    enabled: isAuthenticated,
  });
  
  const createdSlips = userSlipsData?.betSlips || [];
  const hasCreatedSlips = createdSlips.length > 0;
  
  const purchasedOrders = ordersData?.orders || [];
  const hasPurchasedSlips = purchasedOrders.length > 0;
  
  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/betslips/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/betslips'] });
      toast({
        title: "Bet slip deleted",
        description: "Your bet slip has been removed",
      });
      setDeleteSlipId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  const username = user?.username || user?.firstName 
    ? (user?.username || `${user?.firstName}${user?.lastName ? ` ${user?.lastName}` : ''}`)
    : 'User';

  // Update username mutation
  const updateUsernameMutation = useMutation({
    mutationFn: async (newUsername: string) => {
      const response = await apiRequest('PATCH', '/api/user/username', { username: newUsername });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({
        title: "Username updated",
        description: "Your username has been saved successfully",
      });
      setIsSettingsOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update username",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSaveSettings = () => {
    const trimmedUsername = editableUsername.trim();
    if (trimmedUsername && trimmedUsername !== user?.username) {
      updateUsernameMutation.mutate(trimmedUsername);
    } else {
      toast({
        title: "Settings Saved",
        description: "Your settings have been updated successfully",
      });
      setIsSettingsOpen(false);
    }
  };
  
  // Redirect to login if not authenticated
  if (!authLoading && !isAuthenticated) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-1 container mx-auto px-4 py-8 flex items-center justify-center">
          <Card className="w-full max-w-md">
            <CardContent className="p-8 text-center">
              <FileText className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-2xl font-bold mb-2">Sign in Required</h2>
              <p className="text-muted-foreground mb-6">
                Please sign in to view your dashboard and bet slips.
              </p>
              <Button onClick={() => window.location.href = '/api/login'} data-testid="button-login-dashboard">
                Sign In
              </Button>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }
  const getStatusColor = (status: string) => {
    switch (status) {
      case "won": return "text-green-600";
      case "lost": return "text-red-600";
      case "pending": return "text-yellow-600";
      default: return "text-muted-foreground";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "won": return <CheckCircle2 className="h-4 w-4" />;
      case "lost": return <XCircle className="h-4 w-4" />;
      case "pending": return <Clock className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="mb-8">
          <Card className="mb-8">
            <CardContent className="p-8">
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <Avatar className="h-24 w-24">
                  {user?.profileImageUrl && (
                    <AvatarImage src={user.profileImageUrl} alt={username} />
                  )}
                  <AvatarFallback className="text-3xl bg-primary text-[rgba(24,24,27,0.8)]">
                    {username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h1 className="text-3xl font-bold mb-2" data-testid="text-dashboard-username">
                        {username}
                      </h1>
                      <Badge variant="secondary">
                        <Trophy className="h-3 w-3 mr-1" />
                        Tipster
                      </Badge>
                    </div>
                    <Button 
                      variant="outline" 
                      size="icon"
                      onClick={() => setIsSettingsOpen(true)}
                      data-testid="button-dashboard-settings"
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Purchases"
            value="-"
            icon={ShoppingCart}
            description="Coming soon"
          />
          <StatCard
            title="Total Earnings"
            value="-"
            icon={DollarSign}
            description="Coming soon"
          />
          <StatCard
            title="Created Slips"
            value={createdSlips.length.toString()}
            icon={FileText}
            description="Your bet slips"
          />
          <StatCard
            title="Win Rate"
            value="-"
            icon={TrendingUp}
            description="Coming soon"
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList>
            <TabsTrigger value="purchased" data-testid="tab-purchased">Purchased Slips</TabsTrigger>
            <TabsTrigger value="created" data-testid="tab-created">Created Slips</TabsTrigger>
          </TabsList>

          <TabsContent value="purchased" className="space-y-4">
            {!hasPurchasedSlips ? (
              <Card className="border-2 border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 px-4 text-center">
                  <div className="rounded-full bg-primary/10 p-6 mb-6">
                    <ShoppingCart className="h-12 w-12 text-primary" />
                  </div>
                  
                  <h3 className="text-2xl font-bold mb-3" data-testid="text-no-purchases">
                    No Purchased Slips Yet
                  </h3>
                  
                  <p className="text-muted-foreground text-lg mb-8 max-w-md">
                    Browse trending bet slips and purchase winning tips from top tipsters.
                  </p>
                  
                  <Link href="/explore">
                    <Button size="lg" className="text-lg px-8" data-testid="button-browse-slips">
                      Browse Available Slips
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : ordersLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-5 w-48" />
                          <Skeleton className="h-4 w-32" />
                        </div>
                        <Skeleton className="h-9 w-16" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {purchasedOrders.map((order) => (
                  <Card key={order.id} className="hover-elevate">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <h3 className="font-semibold" data-testid={`text-purchased-title-${order.id}`}>
                              {order.betSlip?.title || `${(order.betSlip?.legs as BetLeg[] || []).length} Leg Parlay`}
                            </h3>
                            <Badge variant={order.status === "active" ? "default" : order.result === "win" ? "default" : "secondary"} className={order.result === "win" ? "bg-green-600" : order.result === "lose" ? "bg-red-600" : ""}>
                              {order.result ? (order.result === "win" ? "Won" : "Lost") : order.status === "active" ? "Active" : order.status}
                            </Badge>
                            {order.betSlip && (
                              <Badge variant="outline">
                                {(order.betSlip.legs as BetLeg[]).length} leg{(order.betSlip.legs as BetLeg[]).length > 1 ? 's' : ''}
                              </Badge>
                            )}
                          </div>
                          <div className="flex gap-4 text-sm flex-wrap">
                            <div>
                              <span className="text-muted-foreground">Paid: </span>
                              <span className="font-semibold">${(order.amount / 100).toFixed(2)}</span>
                            </div>
                            {order.betSlip && (
                              <div>
                                <span className="text-muted-foreground">Odds: </span>
                                <span className="font-semibold">{(order.betSlip.combinedOdds / 100).toFixed(2)}x</span>
                              </div>
                            )}
                            <div>
                              <span className="text-muted-foreground">Purchased: </span>
                              <span className="font-semibold">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                          
                          {/* Show legs preview */}
                          {order.betSlip && (
                            <div className="mt-3 space-y-1">
                              {(order.betSlip.legs as BetLeg[]).slice(0, 2).map((leg, idx) => (
                                <div key={idx} className="text-sm text-muted-foreground">
                                  {leg.event}: <span className="font-medium text-foreground">{leg.selection}</span> @ {leg.odds.toFixed(2)}
                                </div>
                              ))}
                              {(order.betSlip.legs as BetLeg[]).length > 2 && (
                                <div className="text-sm text-muted-foreground">
                                  +{(order.betSlip.legs as BetLeg[]).length - 2} more selection{(order.betSlip.legs as BetLeg[]).length - 2 > 1 ? 's' : ''}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        <Link href={`/slip/${order.slipId}`}>
                          <Button variant="outline" data-testid={`button-view-purchased-${order.id}`}>
                            View Details
                          </Button>
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="created" className="space-y-4">
            {!hasCreatedSlips ? (
              <Card className="border-2 border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 px-4 text-center">
                  <div className="rounded-full bg-primary/10 p-6 mb-6">
                    <FileText className="h-12 w-12 text-primary" />
                  </div>
                  
                  <h3 className="text-2xl font-bold mb-3" data-testid="text-empty-state-title">
                    Start Earning from Your Tips
                  </h3>
                  
                  <p className="text-muted-foreground text-lg mb-8 max-w-md">
                    You haven't created any bet slips yet. Share your winning predictions and earn money when they succeed!
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 max-w-3xl">
                    <div className="flex flex-col items-center gap-2 p-4">
                      <div className="rounded-full bg-primary/10 p-3">
                        <Lightbulb className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="font-semibold">Share Your Picks</h4>
                      <p className="text-sm text-muted-foreground">
                        Create slips with your best predictions
                      </p>
                    </div>
                    
                    <div className="flex flex-col items-center gap-2 p-4">
                      <div className="rounded-full bg-primary/10 p-3">
                        <DollarSign className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="font-semibold">Earn Revenue</h4>
                      <p className="text-sm text-muted-foreground">
                        Get paid when users buy your slips
                      </p>
                    </div>
                    
                    <div className="flex flex-col items-center gap-2 p-4">
                      <div className="rounded-full bg-primary/10 p-3">
                        <Trophy className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="font-semibold">Build Reputation</h4>
                      <p className="text-sm text-muted-foreground">
                        Climb the leaderboard as you win
                      </p>
                    </div>
                  </div>

                  <Link href="/create">
                    <Button size="lg" className="text-lg px-8" data-testid="button-create-first-slip">
                      <Plus className="mr-2 h-5 w-5" />
                      Create Your First Bet Slip
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : slipsLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-5 w-48" />
                          <Skeleton className="h-4 w-32" />
                        </div>
                        <Skeleton className="h-9 w-16" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {createdSlips.map((slip) => (
                  <Card key={slip.id} className="hover-elevate">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <h3 className="font-semibold" data-testid={`text-created-title-${slip.id}`}>
                              {slip.title || `${(slip.legs as BetLeg[]).length} Leg Parlay`}
                            </h3>
                            <Badge variant={slip.status === "active" ? "default" : "secondary"}>
                              {slip.status}
                            </Badge>
                            <Badge variant="outline">
                              {(slip.legs as BetLeg[]).length} leg{(slip.legs as BetLeg[]).length > 1 ? 's' : ''}
                            </Badge>
                          </div>
                          <div className="flex gap-4 text-sm flex-wrap">
                            <div>
                              <span className="text-muted-foreground">Price: </span>
                              <span className="font-semibold">${slip.price} USDC</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Odds: </span>
                              <span className="font-semibold">{(slip.combinedOdds / 100).toFixed(2)}x</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Created: </span>
                              <span className="font-semibold">
                                {new Date(slip.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                          
                          {/* Show legs preview */}
                          <div className="mt-3 space-y-1">
                            {(slip.legs as BetLeg[]).slice(0, 2).map((leg, idx) => (
                              <div key={idx} className="text-sm text-muted-foreground">
                                {leg.event}: <span className="font-medium text-foreground">{leg.selection}</span> @ {leg.odds.toFixed(2)}
                              </div>
                            ))}
                            {(slip.legs as BetLeg[]).length > 2 && (
                              <div className="text-sm text-muted-foreground">
                                +{(slip.legs as BetLeg[]).length - 2} more selection{(slip.legs as BetLeg[]).length - 2 > 1 ? 's' : ''}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="icon"
                            onClick={() => setDeleteSlipId(slip.id)}
                            data-testid={`button-delete-${slip.id}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
      
      <Footer />


      {/* Settings Dialog */}
      <Dialog open={isSettingsOpen} onOpenChange={(open) => {
        setIsSettingsOpen(open);
        if (open) {
          setEditableUsername(user?.username || "");
        }
      }}>
        <DialogContent 
          className="max-w-2xl max-h-[90vh] overflow-y-auto" 
          data-testid="dialog-dashboard-settings"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 pt-4">
            {/* Profile Settings */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-muted-foreground" />
                <h3 className="text-lg font-semibold">Profile</h3>
              </div>
              
              <div className="space-y-3 pl-7">
                <div className="flex items-center gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarFallback className="text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                      {username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-username">Username</Label>
                  <Input
                    id="dashboard-settings-username"
                    value={editableUsername}
                    onChange={(e) => setEditableUsername(e.target.value)}
                    placeholder="Enter your username"
                    data-testid="input-dashboard-settings-username"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-email">Email</Label>
                  <Input
                    id="dashboard-settings-email"
                    type="email"
                    placeholder="your.email@example.com"
                    data-testid="input-dashboard-settings-email"
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Security Settings */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-muted-foreground" />
                <h3 className="text-lg font-semibold">Security</h3>
              </div>
              
              <div className="space-y-3 pl-7">
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-current-password">Current Password</Label>
                  <Input
                    id="dashboard-settings-current-password"
                    type="password"
                    placeholder="••••••••"
                    data-testid="input-dashboard-current-password"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-new-password">New Password</Label>
                  <Input
                    id="dashboard-settings-new-password"
                    type="password"
                    placeholder="••••••••"
                    data-testid="input-dashboard-new-password"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-confirm-password">Confirm New Password</Label>
                  <Input
                    id="dashboard-settings-confirm-password"
                    type="password"
                    placeholder="••••••••"
                    data-testid="input-dashboard-confirm-password"
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Account Actions */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Account</h3>
              
              <div className="space-y-3 pl-7">
                <Button 
                  variant="outline" 
                  className="w-full justify-start" 
                  onClick={() => window.location.href = '/api/logout'}
                  data-testid="button-dashboard-logout"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Log Out
                </Button>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setIsSettingsOpen(false)} data-testid="button-dashboard-cancel-settings">
                Cancel
              </Button>
              <Button 
                onClick={handleSaveSettings} 
                disabled={updateUsernameMutation.isPending}
                data-testid="button-dashboard-save-settings"
              >
                {updateUsernameMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteSlipId} onOpenChange={(open) => !open && setDeleteSlipId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Bet Slip</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this bet slip? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteSlipId(null)} disabled={deleteMutation.isPending}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteSlipId && deleteMutation.mutate(deleteSlipId)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
