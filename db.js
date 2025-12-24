import sqlite3 from "sqlite3";

const db = new sqlite3.Database("./voice.db");

// Create table if it doesn't exist
db.run(`
  CREATE TABLE IF NOT EXISTS voice_time (
    user_id TEXT PRIMARY KEY,
    total_seconds INTEGER DEFAULT 0
  )
`);

// In-memory map: userId -> joinTimestamp
const activeSessions = new Map();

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
    return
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