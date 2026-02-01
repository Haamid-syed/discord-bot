# System Architecture & Flow Diagrams

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Discord Server                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   Messages   │  │ Voice Chats  │  │  Presence    │          │
│  │   Channel    │  │   Channels   │  │   Updates    │          │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘          │
└─────────┼─────────────────┼─────────────────┼───────────────────┘
          │                 │                 │
          │  Discord.js API │                 │
          │                 │                 │
┌─────────▼─────────────────▼─────────────────▼───────────────────┐
│                    Discord Bot (index.js)                        │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Event Listeners                              │  │
│  │  • messageCreate    • voiceStateUpdate                    │  │
│  │  • presenceUpdate   • interactionCreate                  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │   db.js      │  │  roles.js    │  │ summaries.js │         │
│  │  Database    │  │ Role System  │  │  Scheduling  │         │
│  │  Operations  │  │              │  │              │         │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘         │
└─────────┼─────────────────┼─────────────────┼──────────────────┘
          │                 │                 │
┌─────────▼─────────────────┴─────────────────┴───────────────────┐
│                    SQLite Database (voice.db)                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │ voice_time   │  │  messages    │  │ server_time  │          │
│  │    table     │  │    table     │  │    table     │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└──────────────────────────────────────────────────────────────────┘
```

## Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         index.js                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ messageCreate│  │voiceStateUpd │  │presenceUpdate│     │
│  │              │  │              │  │              │     │
│  │ → addMessage │  │ → handleVoice│  │ → trackServer│     │
│  │ → checkRoles│  │   Update      │  │   Time       │     │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘     │
│         │                 │                 │                │
└─────────┼─────────────────┼─────────────────┼──────────────┘
          │                 │                 │
          ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────┐
│                          db.js                               │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  • addMessage()         • getUserStats()              │ │
│  │  • addTime()            • getLeaderboard()             │ │
│  │  • startServerSession() • endServerSession()           │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────┐
│                    SQLite Database                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │ voice_time   │  │  messages    │  │ server_time  │    │
│  └──────────────┘  └──────────────┘  └──────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

## Data Flow Diagrams

### 1. Message Tracking Flow

```
User sends message
         │
         ▼
┌────────────────────┐
│  messageCreate     │
│  Event Listener    │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│   addMessage()     │  db.js
│   • Increment      │
│   • Handle resets  │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  messages table     │
│  • total_messages++ │
│  • weekly_messages++│
│  • monthly_messages++│
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  checkAndAssignRoles│  roles.js
│  • Check thresholds│
│  • Assign roles    │
└────────────────────┘
```

### 2. Voice Channel Tracking Flow

```
User joins voice channel
         │
         ▼
┌────────────────────┐
│ voiceStateUpdate   │
│ Event Listener     │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│ handleVoiceUpdate()│  db.js
│                    │
│  JOIN:             │
│  • Store timestamp │
│    in activeSessions│
│                    │
│  LEAVE:            │
│  • Calculate time  │
│  • addTime()       │
│  • Remove session  │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  voice_time table  │
│  • total_seconds += │
│    elapsed_time    │
└────────────────────┘
```

### 3. Server Time Tracking Flow

```
User presence changes (online/offline)
         │
         ▼
┌────────────────────┐
│ presenceUpdate     │
│ Event Listener     │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  ONLINE:           │
│  startServerSession│  db.js
│  • Store timestamp │
│                    │
│  OFFLINE:          │
│  endServerSession  │
│  • Calculate time  │
│  • Update database │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  server_time table │
│  • total_seconds += │
│  • weekly_seconds +=│
│  • monthly_seconds+=│
└────────────────────┘
```

### 4. Leaderboard Command Flow

```
User executes /leaderboard
         │
         ▼
┌────────────────────┐
│ interactionCreate  │
│ Command Handler    │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  getLeaderboard()  │  db.js
│  • Build query     │
│  • Filter by type  │
│  • Filter by period│
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  Database Query    │
│  • Get top 10      │
│  • Order by value  │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  Format Response   │
│  • Add medals      │
│  • Format time     │
│  • Create embed    │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  Send to Discord   │
└────────────────────┘
```

### 5. Role Assignment Flow

```
Milestone reached
         │
         ▼
┌────────────────────┐
│ checkAndAssignRoles│  roles.js
│  • Get user stats  │
│  • Check thresholds│
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  Check if role     │
│  exists            │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  Create role       │
│  (if needed)       │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  Check hierarchy   │
│  • Bot role > role │
│  • User has role?  │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  member.roles.add()│
│  • Assign role     │
└────────────────────┘
```

### 6. Chart Generation Flow

```
User executes /chart
         │
         ▼
┌────────────────────┐
│ interactionCreate  │
│ Command Handler    │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  generateChart()   │  charts.js
│  • Get leaderboard │
│  • Fetch usernames │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  QuickChart API    │
│  • Generate image  │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  downloadImage()   │
│  • Save to disk    │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│  Send chart image  │
│  • Attach to reply │
└────────────────────┘
```
