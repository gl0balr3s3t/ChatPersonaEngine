# Twitch Multi-Bot Management System

## Overview

This is a comprehensive multi-bot management platform for Twitch chat interactions. The system orchestrates 5 AI-powered chat bots with unique personalities, hierarchical memory systems, and human-like conversation patterns. The application enables streamers to manage bot behaviors, monitor live chat, and create engaging automated interactions during live streams.

**Core Features:**
- Multi-bot orchestration with individual personality profiles
- AI-powered response generation using OpenAI
- Hierarchical memory system (short/mid/long-term)
- Real-time chat monitoring and message queueing
- Human-like typing delays and conversation timing
- WebSocket-based live updates

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework:** React with TypeScript using Vite as the build tool

**UI Design System:** 
- shadcn/ui component library with Radix UI primitives
- Tailwind CSS with custom design tokens
- "New York" style variant optimized for productivity/admin dashboards
- Design philosophy prioritizes information density and efficiency (Linear/Notion-inspired)

**State Management:**
- TanStack Query (React Query) for server state and caching
- React Hook Form for form state management
- WebSocket integration for real-time updates using custom `useWebSocket` hook

**Routing:** Wouter for lightweight client-side routing

**Key Design Decisions:**
- Typography: Inter for UI, JetBrains Mono for code/timestamps
- Layout: Fixed 280px sidebar with fluid main content area
- Responsive grid system for bot cards (1-3 columns based on viewport)
- Real-time data updates with optimistic UI patterns

### Backend Architecture

**Runtime:** Node.js with Express.js server

**Language:** TypeScript with ES modules

**API Design:** RESTful API with WebSocket support for real-time features

**Core Services:**

1. **Response Orchestrator** (`response-orchestrator.ts`)
   - Central coordination service for all bot responses
   - Manages incoming message processing and bot response scheduling
   - Coordinates timing between multiple bots to prevent spam

2. **AI Engine** (`ai-engine.ts`)
   - OpenAI GPT integration for natural language generation
   - Context-aware response generation using personality traits and memories
   - Conversation type detection (mentions, questions, topics, inter-bot)

3. **Twitch Manager** (`twitch-manager.ts`)
   - tmi.js integration for Twitch chat IRC connections
   - Manages multiple concurrent bot connections
   - Message buffering and event emission

4. **Message Timing Engine** (`message-timing.ts`)
   - Human-like typing delay calculation based on message length
   - Anti-flood protection and rate limiting
   - Activity-based response delay modulation

5. **Message Quality Validator** (`message-validator.ts`)
   - Filters all bot messages before sending to ensure human-like quality
   - Detects and rejects error messages ("ERROR", "undefined", "I cannot access data")
   - Blocks AI self-references ("As an AI", "I'm a language model")
   - Removes bot-like patterns ("How can I help you today?", "Feel free to ask")
   - Strips markdown/formatting not suitable for Twitch chat
   - Supports automatic regeneration (up to 3 attempts) for rejected messages
   - Provides quality metrics via `/api/validator/stats` endpoint

6. **Storage Layer** (`storage.ts`)
   - Abstraction over database operations
   - Handles all CRUD operations for bots, personalities, memories, chatters, and settings

**Architectural Patterns:**
- Event-driven architecture using Node.js EventEmitter
- Service layer pattern separating business logic from routes
- Repository pattern for data access abstraction

### Data Storage

**Database:** PostgreSQL via Neon serverless

**ORM:** Drizzle ORM with TypeScript schema definitions

**Schema Organization:**
- All schemas defined in `shared/schema.ts` for type safety across frontend/backend
- Zod validators generated from Drizzle schemas using drizzle-zod

**Key Tables:**
- `bots` - Bot accounts with OAuth tokens and status
- `personalities` - Bot personality traits, catchphrases, topics
- `chat_messages` - Message history for context
- `memories` - Hierarchical memory (short/mid/long-term) with importance scoring
- `chatters` - User profiles with interaction history and facts
- `stream_context` - Live stream metadata
- `settings` - Global configuration
- `message_queue` - Scheduled bot responses
- `users` - User authentication (currently minimal implementation)

**Session Management:** connect-pg-simple for PostgreSQL-backed sessions

### External Dependencies

**AI Services:**
- **OpenAI API** - GPT models for natural language generation and conversation
  - Used for bot personality-driven responses
  - Context-aware with memory integration
  - API key required via `OPENAI_API_KEY` environment variable

**Twitch Integration:**
- **tmi.js** - Twitch IRC client library
  - Manages WebSocket connections to Twitch chat servers
  - Each bot requires OAuth token (oauth:xxxxx format)
  - Supports multiple simultaneous bot connections to same channel

- **Twitch Helix API** (`server/twitch-api.ts`)
  - Fetches live stream metadata (title, category, viewer count, tags, language)
  - Retrieves broadcaster profile information and images
  - Uses OAuth client credentials flow for app-level authentication
  - Requires `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` environment variables
  - Stream context is integrated into AI engine prompts for context-aware responses

**Database:**
- **Neon Serverless PostgreSQL** - Cloud PostgreSQL database
  - WebSocket-based connection pooling
  - Requires `DATABASE_URL` environment variable
  - Uses `@neondatabase/serverless` driver with ws package

**UI Components:**
- **Radix UI Primitives** - Accessible, unstyled component primitives
  - 20+ primitives for dialogs, dropdowns, tooltips, etc.
  - ARIA-compliant and keyboard navigable

**Build Tools:**
- **Vite** - Frontend build tool and dev server
  - Fast HMR for React development
  - Optimized production builds
- **esbuild** - Backend bundling for production
- **TypeScript** - Type safety across entire stack

**Development Tools:**
- **Replit-specific plugins** - Cartographer, dev banner, runtime error overlay
  - Only loaded in development on Replit platform

**Styling:**
- **Tailwind CSS** - Utility-first CSS framework
- **PostCSS** with autoprefixer
- **class-variance-authority** - Type-safe variant styling
- **Google Fonts** - Inter and JetBrains Mono

**Validation:**
- **Zod** - Runtime type validation
- **@hookform/resolvers** - Form validation integration

**Date/Time:**
- **date-fns** - Date manipulation and formatting

**Environment Requirements:**
- `DATABASE_URL` - PostgreSQL connection string
- `OPENAI_API_KEY` - OpenAI API authentication
- `TWITCH_CLIENT_ID` - Twitch Developer Application Client ID (for stream metadata)
- `TWITCH_CLIENT_SECRET` - Twitch Developer Application Client Secret (for stream metadata)
- Bot OAuth tokens stored per-bot in database
- Target Twitch channel configurable via settings