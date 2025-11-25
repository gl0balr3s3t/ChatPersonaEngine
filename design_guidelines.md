# Design Guidelines: Twitch Multi-Bot Management System

## Design Approach

**Selected Approach:** Design System - Productivity/Admin Dashboard  
**Primary Reference:** Linear, Notion, Vercel Dashboard  
**Rationale:** This is a data-intensive admin tool requiring excellent information density, real-time monitoring capabilities, and efficient workflow patterns. The interface prioritizes function over form while maintaining modern aesthetics.

## Core Design Principles

1. **Information Clarity:** Every data point should be instantly scannable
2. **Efficiency First:** Common actions require minimal clicks
3. **Real-time Awareness:** Live updates feel seamless, not jarring
4. **Keyboard Friendly:** Power users can navigate without mouse
5. **Dense but Breathable:** Maximum information without overwhelming

## Typography System

**Font Stack:**
- Primary: Inter (Google Fonts) - exceptional at small sizes, excellent for data
- Monospace: JetBrains Mono - for chat logs, timestamps, IDs

**Hierarchy:**
- Page Headers: text-2xl font-semibold (24px)
- Section Headers: text-lg font-medium (18px)
- Card Headers: text-base font-medium (16px)
- Body Text: text-sm (14px)
- Metadata/Labels: text-xs font-medium uppercase tracking-wide (12px)
- Chat Messages: text-sm (14px)
- Timestamps: text-xs font-mono (12px monospace)

## Layout System

**Spacing Primitives:** Use Tailwind units of 1, 2, 3, 4, 6, 8, 12, 16 (rare: 20, 24)

**Core Measurements:**
- Component padding: p-4 or p-6
- Section gaps: gap-6 or gap-8
- Card spacing: space-y-4
- Tight lists: space-y-2
- Form fields: space-y-3
- Icon-text pairs: gap-2

**Grid Structure:**
- Sidebar: Fixed 280px width (w-[280px])
- Main content: Fluid with max-w-7xl container
- Multi-column sections: grid-cols-2 lg:grid-cols-3 for bot cards
- Split views: 60/40 split for chat/details views

## Component Library

### Navigation & Layout

**Sidebar Navigation:**
- Fixed left sidebar with hierarchical menu
- Collapsible sections for Bot Management, Memory, Analytics
- Active state indicators with subtle visual feedback
- Bottom section for user profile and settings

**Top Bar:**
- Sticky header with breadcrumb navigation
- Real-time status indicators (active bots count, connection status)
- Quick actions toolbar (pause all, export logs, emergency stop)
- Search command palette trigger (⌘K style)

### Bot Management Cards

**Bot Status Card:**
- Compact card showing avatar, name, online status
- Live activity indicator (pulsing when active)
- Quick stats: messages sent today, last active
- Inline personality quick-edit button
- Connection health indicator

**Bot Grid Layout:**
- 2-column on tablet, 3-column on desktop
- Hover reveals extended controls
- Drag handles for reordering priority

### Memory Visualization

**Memory Timeline:**
- Three-tier horizontal timeline showing short/mid/long term
- Bubbles representing memory nodes with size indicating importance
- Hoverable tooltips showing memory content
- Filter by user, topic, or timeframe

**Chatter Profile Cards:**
- Compact user cards with avatar placeholder
- Interaction frequency bars
- Key facts/preferences as tags
- Last interaction timestamp

### Chat Log Interface

**Message Feed:**
- Infinite scroll with virtualization
- Alternating subtle backgrounds for different bots
- Inline timestamps (relative: "2m ago", absolute on hover)
- Thread indicators for bot-to-bot conversations
- User mentions highlighted

**Message Composition:**
- Bot selector dropdown
- Real-time character count
- Context injection helper (current stream info)
- Send timing options (immediate, natural delay, scheduled)

### Personality Editor

**Trait Sliders:**
- 0-100 range sliders for: humor, formality, sass, enthusiasm, technicality
- Live preview showing sample responses
- Preset templates (Supportive, Sarcastic, Educator, Hype, Troll)
- Vocabulary lists (add/remove phrases, catchphrases)

**Voice Configuration:**
- Text area for personality description
- Example dialogues section
- Topic preferences (interests, avoidances)
- Response patterns (greeting style, goodbye style, reactions)

### Analytics Dashboard

**Metrics Cards:**
- Grid of stat cards: Total messages, Active conversations, Memory nodes, Uptime
- Trend indicators (↑ ↓) with percentage change
- Sparkline charts showing hourly activity

**Activity Graphs:**
- Stacked area chart showing messages per bot over time
- Heatmap showing peak activity hours
- Engagement breakdown pie chart

### Data Tables

**Log Tables:**
- Dense row spacing (h-10 rows)
- Sortable columns with clear indicators
- Fixed header on scroll
- Row actions menu (right-aligned)
- Batch selection with bulk actions

### Forms & Inputs

**Input Fields:**
- Consistent h-10 height
- Clear labels above (text-xs font-medium)
- Helper text below (text-xs)
- Error states with inline messaging
- Rounded corners (rounded-md)

**Buttons:**
- Primary: font-medium rounded-md h-9 px-4
- Secondary: variant with border
- Icon-only: w-9 h-9 square for toolbar actions
- Destructive actions: clear visual distinction

### Real-time Updates

**Live Indicators:**
- Pulsing dots for active connections (size 2, animation-pulse)
- Toast notifications for critical events (top-right, auto-dismiss)
- Inline updating numbers with subtle flash animation
- WebSocket connection status badge

### Modals & Overlays

**Command Palette:**
- Full-screen overlay with centered search
- Keyboard navigation with arrow keys
- Grouped results (Bots, Actions, Settings, Navigate)
- Recent actions section

**Configuration Modals:**
- Centered overlay max-w-2xl
- Clear header with close button
- Scrollable content area
- Sticky footer with action buttons

## Interaction Patterns

**Hover States:**
- Subtle background transitions (150ms ease)
- Elevation changes for cards (shadow-sm to shadow-md)
- Icon color shifts for affordance

**Focus States:**
- Clear ring indicators for keyboard navigation
- Skip to main content link
- Logical tab order throughout

**Loading States:**
- Skeleton screens for initial loads
- Inline spinners for actions
- Progress bars for bulk operations

## Responsive Behavior

**Breakpoints:**
- Mobile (< 768px): Stack all columns, collapsible sidebar
- Tablet (768-1024px): 2-column layouts, persistent sidebar
- Desktop (> 1024px): 3-column layouts, expanded views

**Mobile Adaptations:**
- Bottom navigation bar replaces sidebar
- Swipe gestures for bot switching
- Condensed metrics cards
- Simplified personality editor

## Images

No hero images needed. This is a functional dashboard.

**Icon Usage:**
- Heroicons for all UI icons (solid for filled states, outline for default)
- Bot avatars: Circular placeholders (size-12: 48px) with initials or custom images
- Status icons: Small (size-4) inline with text

---

**Key Insight:** This interface lives between clinical dashboard and creative playground. It must feel professional enough for monitoring critical bot behavior, yet flexible enough for creative personality experimentation. Every element serves the dual purpose of information display and rapid control access.