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

## Payment Integration (Stripe)

**Status**: Stripe payment integration is active for wallet top-ups.

**Implementation**:
- **Stripe Client**: `server/stripeClient.ts` - Handles Stripe API credentials via Replit connector
- **Webhook Handler**: `server/webhookHandlers.ts` - Processes Stripe webhooks via stripe-replit-sync
- **Storage**: `server/storage.ts` - Wallet and transaction CRUD operations

**API Endpoints**:
- `GET /api/wallet/:visitorId` - Get wallet balance (auto-creates wallet if not exists)
- `GET /api/wallet/:visitorId/transactions` - Get transaction history
- `POST /api/wallet/topup` - Create Stripe checkout session for wallet top-up
- `POST /api/wallet/verify-session` - Verify payment and credit wallet after Stripe redirect
- `GET /api/stripe/publishable-key` - Get Stripe publishable key for frontend

**Flow**:
1. User enters amount and clicks "Add Funds"
2. Backend creates Stripe checkout session and pending transaction
3. User redirects to Stripe hosted checkout
4. After payment, user returns to /wallet?success=true&session_id=...
5. Frontend calls verify-session to confirm payment and credit wallet
6. Transaction status updated to 'completed'

**Security**:
- Visitor ID stored in localStorage for anonymous users
- Session verification validates visitorId matches transaction owner
- Stripe payment_status checked before crediting wallet
- Double-credit prevention via transaction status check

**Currency**: Georgian Lari (GEL) - stored in cents internally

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
- No third-party authentication provider (custom implementation expected)
- No payment gateway integration yet (required for wallet functionality)
- No sports odds API integration (needed for real-time odds data)
- No betting platform API (required for actual bet placement)