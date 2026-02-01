# Discord Activity Tracking Bot

A Discord bot that tracks user activity including messages, voice channel time, and server presence time. Features leaderboards, automatic role assignments, activity summaries, and visual analytics.

## Features

- **Voice Channel Tracking** - Tracks time spent in voice channels
- **Message Tracking** - Counts messages with weekly/monthly breakdowns
- **Server Time Tracking** - Monitors online presence time
- **Leaderboards** - Top users by messages, voice time, or server time
- **Automatic Role Assignment** - Badges/roles based on activity milestones
- **Activity Summaries** - Daily and weekly summaries
- **Visual Analytics** - Generate charts for activity statistics

## Prerequisites

- Discord account with a server (Admin permissions)
- Node.js 16.9.0 or higher ([Download](https://nodejs.org/))

## Setup

### 1. Create Discord Bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click **"New Application"** → Enter name → **"Create"**
3. Go to **"Bot"** → Click **"Add Bot"** → Copy the **Token**
4. Go to **"General Information"** → Copy **Application ID** (CLIENT_ID)
5. In **"Bot"** section, enable:
   - ✅ **SERVER MEMBERS INTENT**
   - ✅ **MESSAGE CONTENT INTENT**
   - ✅ **PRESENCE INTENT**
6. Go to **"OAuth2"** → **"URL Generator"**:
   - Scopes: `bot`, `applications.commands`
   - Permissions: `Manage Roles`, `Send Messages`, `Read Message History`, `View Channels`
   - Copy URL → Open in browser → Select server → Authorize

### 2. Install Node.js

```bash
node --version  # Check if installed
```

If not installed, download from [nodejs.org](https://nodejs.org/)

### 3. Install Dependencies

```bash
cd "path/to/discord-bot"
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project folder:

```env
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_client_id_here
```

Optional:
```env
SUMMARY_CHANNEL_ID=channel_id_for_summaries
SEND_DM_SUMMARIES=false
```

### 5. Database Setup

**Automatic** - The database (`voice.db`) is created automatically on first run. No manual setup needed.

### 6. Register Commands

```bash
node register-commands.js
```

Expected output: `Successfully registered 4 slash commands.`

### 7. Run the Bot

```bash
node index.js
```

Expected output: `Bot logged in as YourBotName#1234`

## Commands

- **`/mytime`** - Show your total voice chat time
- **`/mystats`** - Show your complete activity statistics
- **`/leaderboard [type] [period]`** - View leaderboards
  - Type: `messages`, `voice`, `server`
  - Period: `all`, `weekly`, `monthly`
- **`/chart [type] [period]`** - Generate visual activity charts

## Troubleshooting

**Bot won't start:**
- Check `.env` file exists and has correct `DISCORD_TOKEN` and `CLIENT_ID`
- Verify bot token in Discord Developer Portal

**Commands not appearing:**
- Run `node register-commands.js` again
- Wait a few minutes for Discord to update

**SQLITE_CORRUPT error:**
- Delete `voice.db` file and restart bot (it will recreate automatically)

**Bot not tracking:**
- Verify intents are enabled in Developer Portal
- Check bot has required permissions in server

## Configuration

**Role Milestones:** Edit `roles.js` to customize role names and thresholds

**Summary Schedule:** Edit `summaries.js` to change cron schedule
- Format: `"minute hour day month day-of-week"`
- Example: `"0 12 * * *"` = 12:00 PM UTC daily

## Notes

- Weekly resets: Mondays at 00:00 UTC
- Monthly resets: 1st of month at 00:00 UTC
- Database auto-creates on first run
- Never share your bot token publicly!
