import { useWeb3Modal } from '@web3modal/wagmi/react'
import { useAccount, useDisconnect, useConnect } from 'wagmi'
import { Button } from '@/components/ui/button'
import { Wallet, LogOut } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Link } from 'wouter'
import { hasValidProjectId } from '@/lib/web3Config'

export function WalletConnectButton() {
  const { open } = useWeb3Modal()
  const { address, isConnected } = useAccount()
  const { disconnect } = useDisconnect()
  const { connect, connectors } = useConnect()

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  const handleConnect = () => {
    if (hasValidProjectId) {
      open()
    } else {
      const injected = connectors.find(c => c.id === 'injected')
      if (injected) {
        connect({ connector: injected })
      } else {
        open()
      }
    }
  }

  if (!isConnected) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={handleConnect}
        className="text-xs md:text-sm px-2.5 md:px-3 min-h-9"
        data-testid="button-connect-wallet"
      >
        <Wallet className="h-4 w-4 mr-1.5" />
        <span className="hidden sm:inline">Connect</span>
      </Button>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="default"
          size="sm"
          className="text-xs md:text-sm px-2.5 md:px-3 min-h-9"
          data-testid="button-wallet-connected"
        >
          <Wallet className="h-4 w-4 mr-1.5" />
          <span>{formatAddress(address!)}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <Link href="/wallet">
          <DropdownMenuItem className="cursor-pointer" data-testid="menu-item-wallet">
            <Wallet className="h-4 w-4 mr-2" />
            Wallet
          </DropdownMenuItem>
        </Link>
        <DropdownMenuItem 
          onClick={() => disconnect()} 
          className="cursor-pointer text-destructive"
          data-testid="menu-item-disconnect"
        >
          <LogOut className="h-4 w-4 mr-2" />
          Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
