# Tipster - Betting Slip Marketplace

## Overview

Tipster is a betting slip marketplace platform where users can create, buy, and sell betting tips. The platform operates on a unique "pay-on-win" model where buyers only pay for tips that win, with automatic refunds on losing bets. The application features a mobile-first, minimalist design with a focus on visual clarity and user trust through leaderboards, performance metrics, and social proof.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React with TypeScript using Vite as the build tool
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state and data fetching
- **UI Components**: Shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom design tokens and CSS variables
- **Design System**: "New York" variant of Shadcn/ui with custom spacing, border radius, and color system

**Key Design Principles**:
- Mobile-first responsive design with single-column mobile layouts and multi-column desktop grids
- Minimalist aesthetic with generous white space (Tailwind spacing: 2, 4, 6, 8, 12, 16, 20)
- High-contrast CTAs and bold typography for key messages
- Laconic design language avoiding complex jargon

**Page Structure**:
- Landing: Hero section, how-it-works, features, social proof, leaderboard teaser
- Explore: Unified marketplace with trending slips section and leaderboard visualization
- Slip Detail: Detailed bet information with purchase flow
- Create Slip: Multi-leg bet slip builder
- Dashboard: User activity tracking (purchases and created slips)
- Leaderboard: Tipster rankings with win rates and earnings
- Profile: Individual tipster performance and history
- Wallet: Balance management and transaction history

**Notable UI Patterns**:
- Trending bet slips use flame icons and sales metrics for social proof
- Bet details are hidden (locked) until purchase to protect tipster IP
- Matchup previews show events without revealing specific bets
- Scatter plot leaderboard visualization for graphical tipster overview

### Backend Architecture

**Framework**: Express.js with TypeScript
- **Development Server**: Vite middleware in development mode for HMR
- **Production Build**: Bundled with esbuild for server code, Vite for client assets
- **Session Management**: Prepared for connect-pg-simple session storage
- **API Design**: RESTful endpoints under `/api` prefix

**Storage Layer**:
- **Interface**: `IStorage` abstraction for CRUD operations
- **Development**: In-memory storage implementation (`MemStorage`)
- **Production**: Designed for PostgreSQL via Drizzle ORM
- **Current Implementation**: Basic user management (getUser, getUserByUsername, createUser)

**Current State**: The backend is scaffolded with route registration structure but core application endpoints are not yet implemented. The storage interface provides the foundation for extending with bet slip, transaction, and leaderboard functionality.

### Database Design

**ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: `shared/schema.ts` for isomorphic type sharing
- **Migration Strategy**: Drizzle Kit for schema migrations in `/migrations`
- **Validation**: Drizzle-Zod integration for runtime schema validation

**Current Schema**:
- `users` table: id (UUID), username (unique), password, stripeCustomerId
- `wallets` table: id (UUID), visitorId (unique), balance (cents), createdAt, updatedAt
- `transactions` table: id (UUID), walletId, type, amount (cents), description, stripeSessionId, status, createdAt
- `waitlist` table: id (UUID), email (unique), joinedAt
- Additional tables needed: bet_slips, leaderboard_stats, purchases

**Design Rationale**: Shared schema between client and server enables type-safe API contracts and reduces duplication. PostgreSQL chosen for ACID compliance needed in financial transactions.

## Waitlist Phase (Current)

**Status**: The platform is currently in waitlist mode. All main application routes are hidden and replaced with a landing page for email collection.

**Waitlist Features**:
- Email collection with duplicate checking
- Database storage of waitlist entries (in-memory during development)
- API endpoint: `POST /api/waitlist` for registration, `GET /api/waitlist` for admin view
- Responsive landing page with value propositions and hero section

**Email Service Integration (TODO)**:
- Email confirmation is prepared but not yet connected
- When ready to send emails, integrate either:
  - **Resend** (recommended): Use Replit's native connector `connector:ccfg_resend_01K69QKYK789WN202XSE3QS17V`
  - **SendGrid**: Use Replit's connector `connector:ccfg_sendgrid_01K69QKAPBPJ4SWD8GQHGY03D5`
- Email template should include:
  - Welcome message
  - Core value propositions (Only Pay if it Wins, Earn from Your Tips, Real-time Odds, Leaderboard)
  - Expected launch timeline
  - Unsubscribe option
- Location to add email logic: `server/routes.ts` line 34 (see TODO comment)

**How to Exit Waitlist Mode**:
When ready to launch the full platform:
1. Uncomment all routes in `client/src/App.tsx`
2. Uncomment all page imports in `client/src/App.tsx`
3. Delete or comment out the waitlist-only routes
4. Optionally keep the waitlist data for early access or promotional offers

## Payment Integration (CoinRemitter Multi-Crypto)

**Status**: Multi-cryptocurrency wallet integration via CoinRemitter is active for wallet deposits and withdrawals.

**Architecture**: Custodial wallet model - users receive unique deposit addresses per currency, balance tracked in database (USD cents), purchases/refunds happen internally, users can withdraw anytime.

**Supported Cryptocurrencies**:
- BTC (Bitcoin) - 3 confirmations required
- ETH (Ethereum) - 12 confirmations required
- USDT (Tether) - 12 confirmations required
- LTC (Litecoin) - 6 confirmations required
- TRX (Tron) - 20 confirmations required

**Implementation**:
- **CoinRemitter Service**: `server/coinremitter.ts` - API client with address generation, validation, withdrawal, webhook verification
- **Wallet Modal**: `client/src/components/WalletModal.tsx` - Stake-style modal with Overview/Deposit/Withdraw tabs
- **Storage**: `server/storage.ts` - Wallet, deposit addresses, and transaction CRUD
- **Routes**: `server/routes.ts` - Crypto deposit/withdrawal endpoints

**Database Tables**:
- `wallets`: User wallet with USD balance (cents), linked userId
- `deposit_addresses`: Per-currency deposit addresses with CoinRemitter wallet ID
- `transactions`: All wallet transactions with crypto details

**API Endpoints**:
- `GET /api/user/wallet` - Get authenticated user's wallet balance
- `GET /api/user/transactions` - Get authenticated user's transaction history
- `GET /api/crypto/currencies` - Get list of configured cryptocurrencies
- `GET /api/crypto/deposit-address/:currency` - Generate deposit address for currency
- `POST /api/crypto/withdraw` - Request crypto withdrawal
- `POST /api/webhooks/coinremitter` - Webhook endpoint for deposit notifications

**Deposit Flow**:
1. User opens wallet modal (click wallet button in header when logged in)
2. User selects cryptocurrency in Deposit tab
3. Unique deposit address generated via CoinRemitter API
4. Address and QR code displayed for user to send crypto
5. CoinRemitter webhook notifies on deposit
6. Backend verifies transaction with CoinRemitter API (address, wallet_id, amount, confirmations)
7. Balance credited after minimum confirmations reached

**Withdrawal Flow**:
1. User opens wallet modal, goes to Withdraw tab
2. User selects currency, enters amount (USD) and destination address
3. Backend validates address via CoinRemitter API
4. Balance deducted, pending transaction created
5. CoinRemitter processes withdrawal automatically
6. Transaction status updated on completion

**Security**:
- All deposit addresses are authenticated user-specific
- Webhook payloads verified by calling CoinRemitter API (not just trusting payload)
- Verification checks: address, CoinRemitter wallet_id, currency, transaction type
- Minimum confirmation requirements enforced per currency
- All verified transaction data used for records (not webhook payload)
- Idempotency: Transactions deduplicated by CoinRemitter transaction ID

**Environment Variables**:
- `COINREMITTER_BTC_API_KEY` / `COINREMITTER_BTC_API_PASSWORD` - Bitcoin wallet credentials
- `COINREMITTER_ETH_API_KEY` / `COINREMITTER_ETH_API_PASSWORD` - Ethereum wallet credentials
- Similar pattern for USDT, LTC, TRX

**Currency**: US Dollars (USD) - stored in cents internally.

**Crypto Pricing**:
- Real-time prices from CoinGecko API (free tier)
- Cached for 60 seconds to respect rate limits
- Fallback prices used if API unavailable
- Service: `server/cryptoPrices.ts`

**Rate Limiting**:
- Deposit address requests: 10 per hour per user
- Withdrawal requests: 5 per hour per user
- In-memory rate limiter (resets on server restart)

### External Dependencies

**Database**:
- Neon Database (serverless PostgreSQL) via `@neondatabase/serverless`
- Connection via `DATABASE_URL` environment variable
- Drizzle ORM for type-safe database queries

**UI Libraries**:
- Radix UI primitives for accessible, unstyled components
- Recharts for data visualization (leaderboard scatter plots, performance charts)
- Embla Carousel for trending slip carousels
- React Icons (Simple Icons) for sport icons
- Lucide React for general iconography

**Development Tools**:
- Replit-specific plugins for development banner, error overlay, and cartographer
- TypeScript with strict mode and ESNext modules
- Path aliases for clean imports (`@/`, `@shared/`, `@assets/`)

**Build Pipeline**:
- Vite for frontend bundling with React plugin
- esbuild for backend bundling
- PostCSS with Tailwind and Autoprefixer
- Separate build outputs: `/dist/public` for client, `/dist` for server

**Notable Integrations**:
- Replit Auth for user authentication (active)
- CoinRemitter multi-crypto wallet integration for deposits/withdrawals (active)
- AllSportsAPI integration for live sports data (active - see below)
- No betting platform API (required for actual bet placement)

## AllSportsAPI Integration (Active)

**Status**: Live football/soccer data integration is active for the Create Slip flow.

**Implementation**:
- **Backend Service**: `server/sportsApi.ts` - API client with memoization, market filtering, and outcome sorting
- **API Routes**: `server/routes.ts` - Endpoints for leagues, fixtures, and odds
- **Frontend**: `client/src/pages/CreateSlip.tsx` - Live data display with market classification and search

**API Endpoints**:
- `GET /api/sports/leagues/popular` - Returns popular football leagues (8 curated)
- `GET /api/sports/fixtures?leagueId={id}` - Returns upcoming fixtures for a league
- `GET /api/sports/odds/:matchId` - Returns basic betting odds (5 markets)
- `GET /api/sports/full-odds/:matchId` - Returns curated popular markets (~20-30)
- `GET /api/sports/full-odds/:matchId?all=true` - Returns all 200+ markets

**Environment Variables**:
- `ALLSPORTS_API_KEY` - API key for AllSportsAPI (required)

**Caching**:
- Leagues/Countries: 24 hours
- Fixtures: 5 minutes
- Basic Odds: 1 minute
- Full Odds: 2 minutes

**Market Filtering**:
By default, `getMatchFullOdds()` filters to ~20-30 popular markets using a whitelist:
- **Main**: Match Winner, Double Chance, Draw No Bet, BTTS
- **Goals**: Over/Under 1.5/2.5/3.5, Correct Score, First Goal Scorer
- **Handicap**: Asian Handicap -1.5/-0.5/+0.5/+1.5
- **Corners**: Corners O/U 8.5/9.5/10.5
- **Cards**: Cards O/U 3.5/4.5
- **Half**: 1st Half Winner, HT/FT Double

Power users can toggle "Show All Markets" to access all 200+ markets.

**Outcome Sorting**:
- Correct Score: Sorted by home goals, then away goals (0-0, 0-1, 0-2..., 1-0, 1-1...)
- Over/Under: Sorted by line ascending (0.5, 1.5, 2.5...), Over before Under

**Large Market Handling**:
Markets with >20 outcomes use `MarketWithSearch` component:
- Shows first 20 outcomes by default
- Adds search input to filter outcomes
- Indicates total count (e.g., "60 options")

**Market Categories**:
- Main: 1X2, Match Winner, Double Chance, BTTS, Handicap
- Goals: Over/Under, Total Goals, First/Last Scorer, Correct Score
- Corners: Corner markets
- Cards: Booking/Card markets
- Other: Catch-all for uncategorized markets

**Known Limitations**:
- Odds are not always available for all matches (especially far-future fixtures)
- Market classification uses heuristic string matching - some markets may appear in "Other" tab
- API rate limits apply - responses are memoized as described above

**Future Improvements**:
- Replace heuristic classification with stable market ID mapping
- Add support for additional sports beyond football
- Implement real-time odds updates via WebSocket