# 🗺️ Trip Planner

A modern collaborative trip planning platform that helps groups coordinate travel dates, manage budgets, and split expenses across multiple currencies.

**Built with Next.js 14, Supabase, and TypeScript**

## ✨ Key Features

### 👥 Collaboration & Social
- **Friend System** - Search and connect with friends via email
- **Real-time Notifications** - Instant updates when trip details change
- **Multi-user Trips** - Invite unlimited friends to plan together
- **Democratic Voting** - Poll-based date selection with automatic conflict detection

### 📅 Smart Scheduling
- **6-Level Availability** - Mark yourself as available, unavailable, tentative, or specific time slots (morning/afternoon/evening)
- **Multi-month Planning** - Plan trips spanning several months at once
- **Visual Calendar** - Color-coded overview showing when everyone is free
- **Best Days Detection** - Automatically highlights dates when all members are available
- **Consecutive Date Finding** - System finds valid date ranges based on trip duration
- **Conflict Warnings** - Visual alerts when voting results have availability issues

### 💰 Advanced Budget Management
- **Multi-currency Support** - Track expenses in 10+ major currencies (USD, EUR, JPY, THB, CNY, KRW, etc.)
- **Flexible Base Currency** - Set any currency as your primary (not limited to one currency)
- **Custom Exchange Rates** - Define your own conversion rates for accurate tracking
- **Smart Bill Splitting**:
  - Equal split across all participants
  - Custom amounts per person with automatic calculation
  - Item-level assignment (who ate what)
- **Flexible VAT/Tax** - Manual percentage entry for different countries (0%, 7%, 10%, etc.)
- **Category Organization** - Food, accommodation, transport, activities, shopping, and more
- **Visual Progress** - Real-time spending tracker with budget alerts
- **Export to Excel** - Download detailed reports with interactive charts (bar & pie)

### 🎨 User Experience
- **Dark/Light Themes** - Toggle with persistent user preference
- **Fully Responsive** - Optimized for mobile, tablet, and desktop
- **Trip Notes** - Collaborative markdown-like editor for planning
- **Multiple Date Ranges** - Support non-consecutive trip dates
- **Soft Delete** - Account deletion with data retention option

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18.0 or higher
- **npm/yarn/pnpm** package manager
- **Supabase account** (free tier available at [supabase.com](https://supabase.com))


## 📦 Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript |
| **Styling** | Tailwind CSS |
| **Backend** | Supabase (PostgreSQL + Auth + Realtime) |
| **Deployment** | Vercel |
| **Charts** | Chart.js |

## 🗄️ Database Schema

```
profiles (users)
    ├── trips (owned trips)
    ├── trip_members (joined trips)
    ├── friends (connections)
    ├── notifications (activity feed)
    └── availability (date status)

trips
    ├── trip_members (participants)
    ├── availability (all members)
    ├── trip_polls (voting)
    ├── poll_votes (responses)
    ├── expenses (spending)
    ├── split_bills (bill sharing)
    └── finalized_dates (selected dates)
```

## 📖 Usage Guide

### Creating Your First Trip

1. Sign up with email and password
2. Set display name in settings
3. Add friends by searching their email
4. Create a trip and invite friends
5. Select months to check availability
6. Mark your dates with availability status
7. Create a poll for final date selection
8. Vote and view results in real-time
9. Finalize dates when everyone agrees

### Managing Expenses

1. Set base currency (USD, EUR, THB, etc.)
2. Set exchange rate if needed
3. Add expenses in any currency
4. Split bills equally or custom
5. Track spending vs. budget
6. Export report with charts

## 🤝 Contributing

We welcome contributions!

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 🐛 Known Issues

- Email notifications not yet implemented
- In-app chat feature planned

---