import sqlite3 from "sqlite3";

const db = new sqlite3.Database("./voice.db");

// Handle database errors
db.on("error", (err) => {
  console.error("Database error:", err);
  if (err.code === "SQLITE_CORRUPT") {
    console.error("Database is corrupted! Please delete voice.db and restart the bot.");
    process.exit(1);
  }
});

// Create tables if they don't exist
db.run(`
  CREATE TABLE IF NOT EXISTS voice_time (
    user_id TEXT PRIMARY KEY,
    total_seconds INTEGER DEFAULT 0
  )
`, (err) => {
  if (err) {
    console.error("Error creating voice_time table:", err);
  }
});

db.run(`
  CREATE TABLE IF NOT EXISTS messages (
    user_id TEXT PRIMARY KEY,
    total_messages INTEGER DEFAULT 0,
    weekly_messages INTEGER DEFAULT 0,
    monthly_messages INTEGER DEFAULT 0,
    last_week_reset INTEGER DEFAULT 0,
    last_month_reset INTEGER DEFAULT 0
  )
`, (err) => {
  if (err) {
    console.error("Error creating messages table:", err);
  }
});

db.run(`
  CREATE TABLE IF NOT EXISTS server_time (
    user_id TEXT PRIMARY KEY,
    total_seconds INTEGER DEFAULT 0,
    weekly_seconds INTEGER DEFAULT 0,
    monthly_seconds INTEGER DEFAULT 0,
    last_week_reset INTEGER DEFAULT 0,
    last_month_reset INTEGER DEFAULT 0
  )
`, (err) => {
  if (err) {
    console.error("Error creating server_time table:", err);
  }
});

db.run(`
  CREATE TABLE IF NOT EXISTS activity_periods (
    user_id TEXT,
    period_type TEXT,
    period_start INTEGER,
    messages INTEGER DEFAULT 0,
    voice_seconds INTEGER DEFAULT 0,
    server_seconds INTEGER DEFAULT 0,
    PRIMARY KEY (user_id, period_type, period_start)
  )
`, (err) => {
  if (err) {
    console.error("Error creating activity_periods table:", err);
  }
});

// In-memory maps: userId -> timestamp
const activeSessions = new Map();
const activeServerSessions = new Map(); // Track when users are online on server

/**
 * Adds time to a user's total
 */
function addTime(userId, seconds) {
  db.run(
    `
    INSERT INTO voice_time (user_id, total_seconds)
    VALUES (?, ?)
    ON CONFLICT(user_id)
    DO UPDATE SET total_seconds = total_seconds + ?
    `,
    [userId, seconds, seconds]
  );
}

/**
 * Discord voice event handler
 */
export function handleVoiceUpdate(oldState, newState) {
  const userId = newState.id ?? oldState.id;
  const now = Date.now();

  // USER JOINS any VC
  if (!oldState.channel && newState.channel) {
    activeSessions.set(userId, now);
    console.log(`${userId} joined VC`);
    return;
  }

  // USER SWITCHES VC
if (
  oldState.channel &&
  newState.channel &&
  oldState.channel.id !== newState.channel.id
) {
  const joinedAt = activeSessions.get(userId);
  if (joinedAt) {
    const seconds = Math.floor((now - joinedAt) / 1000);
    addTime(userId, seconds);
  }

  activeSessions.set(userId, now);
  return;
}


  // USER LEAVES all VCs
  if (oldState.channel && !newState.channel) {
    console.log("LEAVE detected");

    const joinedAt = activeSessions.get(userId);
    if (!joinedAt) return;

    const seconds = Math.floor((now - joinedAt) / 1000);
    addTime(userId, seconds);

    activeSessions.delete(userId);
    console.log(`${userId} left VC (+${seconds}s)`);
    return;
  }
}

export function getUserTime(userId) {
  return new Promise((resolve) => {
    db.get(
      "SELECT total_seconds FROM voice_time WHERE user_id = ?",
      [userId],
      (err, row) => {
        if (err || !row) return resolve(0);
        resolve(row.total_seconds);
      }
    );
  });
}

/**
 * Add message count for a user
 */
export function addMessage(userId) {
  const now = Date.now();
  const weekStart = getWeekStart(now);
  const monthStart = getMonthStart(now);
  
  db.run(
    `INSERT INTO messages (user_id, total_messages, weekly_messages, monthly_messages, last_week_reset, last_month_reset)
     VALUES (?, 1, 1, 1, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       total_messages = total_messages + 1,
       weekly_messages = CASE 
         WHEN last_week_reset < ? THEN 1 
         ELSE weekly_messages + 1 
       END,
       monthly_messages = CASE 
         WHEN last_month_reset < ? THEN 1 
         ELSE monthly_messages + 1 
       END,
       last_week_reset = CASE 
         WHEN last_week_reset < ? THEN ? 
         ELSE last_week_reset 
       END,
       last_month_reset = CASE 
         WHEN last_month_reset < ? THEN ? 
         ELSE last_month_reset 
       END`,
    [userId, weekStart, monthStart, weekStart, monthStart, weekStart, weekStart, monthStart, monthStart]
  );
}

/**
 * Track server time (when user is online)
 */
export function startServerSession(userId) {
  activeServerSessions.set(userId, Date.now());
}

export function endServerSession(userId) {
  const joinedAt = activeServerSessions.get(userId);
  if (!joinedAt) return;
  
  const now = Date.now();
  const seconds = Math.floor((now - joinedAt) / 1000);
  const weekStart = getWeekStart(now);
  const monthStart = getMonthStart(now);
  
  db.run(
    `INSERT INTO server_time (user_id, total_seconds, weekly_seconds, monthly_seconds, last_week_reset, last_month_reset)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       total_seconds = total_seconds + ?,
       weekly_seconds = CASE 
         WHEN last_week_reset < ? THEN ? 
         ELSE weekly_seconds + ? 
       END,
       monthly_seconds = CASE 
         WHEN last_month_reset < ? THEN ? 
         ELSE monthly_seconds + ? 
       END,
       last_week_reset = CASE 
         WHEN last_week_reset < ? THEN ? 
         ELSE last_week_reset 
       END,
       last_month_reset = CASE 
         WHEN last_month_reset < ? THEN ? 
         ELSE last_month_reset 
       END`,
    [userId, seconds, seconds, seconds, weekStart, monthStart, 
     seconds, weekStart, seconds, seconds, monthStart, seconds, seconds,
     weekStart, weekStart, monthStart, monthStart]
  );
  
  activeServerSessions.delete(userId);
}

/**
 * Get user stats
 */
export function getUserStats(userId) {
  return new Promise((resolve) => {
    db.get(
      `SELECT 
        (SELECT total_seconds FROM voice_time WHERE user_id = ?) as voice_seconds,
        (SELECT total_messages FROM messages WHERE user_id = ?) as messages,
        (SELECT total_seconds FROM server_time WHERE user_id = ?) as server_seconds,
        (SELECT weekly_messages FROM messages WHERE user_id = ?) as weekly_messages,
        (SELECT monthly_messages FROM messages WHERE user_id = ?) as monthly_messages`,
      [userId, userId, userId, userId, userId],
      (err, row) => {
        if (err || !row) {
          return resolve({
            voice_seconds: 0,
            messages: 0,
            server_seconds: 0,
            weekly_messages: 0,
            monthly_messages: 0
          });
        }
        resolve({
          voice_seconds: row.voice_seconds || 0,
          messages: row.messages || 0,
          server_seconds: row.server_seconds || 0,
          weekly_messages: row.weekly_messages || 0,
          monthly_messages: row.monthly_messages || 0
        });
      }
    );
  });
}

/**
 * Get leaderboard data
 */
export function getLeaderboard(type, period = 'all') {
  return new Promise((resolve) => {
    let query = '';
    let params = [];
    
    if (type === 'messages') {
      if (period === 'weekly') {
        query = 'SELECT user_id, weekly_messages as value FROM messages ORDER BY weekly_messages DESC LIMIT 10';
      } else if (period === 'monthly') {
        query = 'SELECT user_id, monthly_messages as value FROM messages ORDER BY monthly_messages DESC LIMIT 10';
      } else {
        query = 'SELECT user_id, total_messages as value FROM messages ORDER BY total_messages DESC LIMIT 10';
      }
    } else if (type === 'voice') {
      query = 'SELECT user_id, total_seconds as value FROM voice_time ORDER BY total_seconds DESC LIMIT 10';
    } else if (type === 'server') {
      if (period === 'weekly') {
        query = 'SELECT user_id, weekly_seconds as value FROM server_time ORDER BY weekly_seconds DESC LIMIT 10';
      } else if (period === 'monthly') {
        query = 'SELECT user_id, monthly_seconds as value FROM server_time ORDER BY monthly_seconds DESC LIMIT 10';
      } else {
        query = 'SELECT user_id, total_seconds as value FROM server_time ORDER BY total_seconds DESC LIMIT 10';
      }
    }
    
    db.all(query, params, (err, rows) => {
      if (err) return resolve([]);
      resolve(rows || []);
    });
  });
}

/**
 * Helper functions for time periods
 */
function getWeekStart(timestamp) {
  const date = new Date(timestamp);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Monday
  const monday = new Date(date.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday.getTime();
}

function getMonthStart(timestamp) {
  const date = new Date(timestamp);
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}