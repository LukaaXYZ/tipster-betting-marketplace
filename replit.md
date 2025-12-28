# Tipster - Betting Slip Marketplace

## Overview

Tipster is a betting slip marketplace platform where users can create, buy, and sell betting tips. It operates on a "pay-on-win" model, ensuring buyers only pay for winning tips with automatic refunds for losses. The platform emphasizes a mobile-first, minimalist design, building user trust through leaderboards, performance metrics, and social proof. The business vision is to become a leading marketplace for sports betting insights, leveraging a transparent and fair payment system to attract both tipsters and bettors.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend

The frontend uses React with TypeScript, Vite, Wouter for routing, TanStack React Query for state management, and Shadcn/ui (built on Radix UI) for components. Styling is managed with Tailwind CSS, adhering to a mobile-first, minimalist design with a "New York" variant theme. Key design principles include high-contrast CTAs, bold typography, and a laconic design language. The UI features dedicated pages for landing, exploring slips, creating slips, user dashboards, leaderboards, profiles, and wallet management.

### Backend

The backend is built with Express.js and TypeScript. It uses Vite middleware for development and esbuild for production bundling. Session management is prepared for `connect-pg-simple`. A RESTful API under `/api` is implemented. The storage layer uses an `IStorage` abstraction, with an in-memory implementation for development and designed for PostgreSQL via Drizzle ORM for production.

### Database

Drizzle ORM with a PostgreSQL dialect is used, sharing schema definitions (`shared/schema.ts`) for type-safe API contracts. Drizzle Kit handles migrations. Current tables include `users`, `wallets`, `transactions`, and `waitlist`, with plans for `bet_slips`, `leaderboard_stats`, and `purchases`. PostgreSQL is chosen for its ACID compliance.

### Waitlist Phase

The platform is currently in a waitlist phase, featuring email collection and storage. An API endpoint (`POST /api/waitlist`) is available for registration. Integration with email services like Resend or SendGrid is planned for confirmations and marketing.

### Custom Authentication

A custom email/password authentication system is implemented, replacing OAuth. It includes user registration, login, and logout functionalities with bcrypt for password hashing and session management.

### Payment Integration

Multi-cryptocurrency wallet integration via CoinRemitter is active. It supports BTC, ETH, USDT, LTC, and TRX with a custodial wallet model, tracking balances in USD cents. The system handles unique deposit address generation, webhook-based deposit notifications, and user withdrawals. Security measures include webhook payload verification and minimum confirmation requirements. Crypto pricing is obtained from CoinGecko API with caching.

**Deposit Sync System**: A background scheduler (`server/depositSync.ts`) runs every 5 minutes to poll CoinRemitter for missed deposits when webhooks fail. This provides fallback reliability for deposit processing. The system uses atomic conditional database updates (`confirmPendingTransaction`) to prevent double-crediting in race conditions between webhooks and sync jobs. A manual sync endpoint (`POST /api/admin/sync-deposits`) is available for authenticated users.

### Sports Data Integration

AllSportsAPI provides live football/soccer data for the Create Slip flow. The integration includes endpoints for popular leagues, fixtures, and odds. Data is cached to optimize API usage. Market filtering and outcome sorting are implemented to present relevant betting options, with an option to display all available markets.

### Automatic Settlement System

A background settlement scheduler (`server/settlementService.ts`) runs every 5 minutes to automatically evaluate bet slip outcomes and process payments/refunds. Key features:

- **Match Result Evaluation**: Fetches final match results from AllSportsAPI and evaluates each bet leg against the actual outcome
- **Market Support**: Evaluates common markets including Match Result (1X2), Double Chance, Over/Under totals, Both Teams to Score, and Asian Handicap
- **Push/Void Handling**: Properly handles push scenarios (where the line equals the result) and void legs
- **Idempotency**: Double-checks order status before processing to prevent duplicate payments
- **Concurrency Guard**: Prevents multiple settlement jobs from running simultaneously
- **Outcome Processing**: 
  - Won bets: Credits the seller's wallet with the slip price
  - Lost bets: Refunds the buyer in the original cryptocurrency used for purchase
  - Void bets: No payment processed (e.g., all legs voided)

Schema updates include per-leg resolution fields (`legStatus`, `actualResult`, `resolvedAt`) and order audit fields (`evaluatedAt`, `payoutTxId`, `refundTxId`, `settlementError`).

A manual trigger endpoint (`POST /api/admin/run-settlement`) is available for authenticated users to force a settlement job run.

## External Dependencies

- **Database**: Neon Database (serverless PostgreSQL) via `@neondatabase/serverless`
- **UI Libraries**: Radix UI, Recharts, Embla Carousel, React Icons (Simple Icons), Lucide React
- **Development Tools**: Replit-specific plugins, TypeScript, Path aliases
- **Build Pipeline**: Vite (frontend), esbuild (backend), PostCSS
- **Integrations**: CoinRemitter (multi-crypto wallet), AllSportsAPI (live sports data), CoinGecko API (crypto pricing)