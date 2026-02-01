import { getUserStats, getLeaderboard } from "./db.js";
import cron from "node-cron";

const SUMMARY_CHANNEL_ID = process.env.SUMMARY_CHANNEL_ID; // Optional: channel to post summaries
const SEND_DM_SUMMARIES = process.env.SEND_DM_SUMMARIES === "true"; // Set to "true" to enable DM summaries

/**
 * Send activity summary to a user
 */
export async function sendActivitySummary(client, userId, period = "daily") {
  try {
    const user = await client.users.fetch(userId).catch(() => null);
    if (!user) return;
    
    const stats = await getUserStats(userId);
    
    const voiceHours = Math.floor(stats.voice_seconds / 3600);
    const voiceMinutes = Math.floor((stats.voice_seconds % 3600) / 60);
    const serverHours = Math.floor(stats.server_seconds / 3600);
    const serverMinutes = Math.floor((stats.server_seconds % 3600) / 60);
    
    const periodText = period === "daily" ? "Daily" : "Weekly";
    const messageText = period === "daily" 
      ? `📊 **Your ${periodText} Activity Summary**\n\n` +
        `**Messages:** ${stats.weekly_messages} (this week)\n` +
        `**Voice Time:** ${voiceHours}h ${voiceMinutes}m (total)\n` +
        `**Server Time:** ${serverHours}h ${serverMinutes}m (total)\n\n` +
        `Keep up the great activity! 🎉`
      : `📊 **Your ${periodText} Activity Summary**\n\n` +
        `**Messages:** ${stats.monthly_messages} (this month)\n` +
        `**Voice Time:** ${voiceHours}h ${voiceMinutes}m (total)\n` +
        `**Server Time:** ${serverHours}h ${serverMinutes}m (total)\n\n` +
        `Keep up the great activity! 🎉`;
    
    if (SEND_DM_SUMMARIES) {
      await user.send(messageText).catch(() => {
        console.log(`Could not DM ${user.username} (DMs disabled)`);
      });
    }
    
    return messageText;
  } catch (error) {
    console.error(`Error sending summary to ${userId}:`, error);
  }
}

/**
 * Send server-wide summary to a channel
 */
export async function sendServerSummary(client, period = "weekly") {
  if (!SUMMARY_CHANNEL_ID) return;
  
  try {
    const channel = await client.channels.fetch(SUMMARY_CHANNEL_ID).catch(() => null);
    if (!channel) {
      console.log(`Summary channel ${SUMMARY_CHANNEL_ID} not found`);
      return;
    }
    
    const periodText = period === "daily" ? "Daily" : period === "weekly" ? "Weekly" : "Monthly";
    
    // Get top 5 from each category
    const topMessages = await getLeaderboard("messages", period === "daily" ? "weekly" : period);
    const topVoice = await getLeaderboard("voice", "all");
    const topServer = await getLeaderboard("server", period === "daily" ? "weekly" : period);
    
    let description = `🏆 **${periodText} Activity Summary**\n\n`;
    
    if (topMessages.length > 0) {
      description += `**📝 Top Messagers:**\n`;
      for (let i = 0; i < Math.min(5, topMessages.length); i++) {
        const entry = topMessages[i];
        const user = await client.users.fetch(entry.user_id).catch(() => null);
        const username = user ? user.username : `User ${entry.user_id}`;
        description += `${i + 1}. ${username} - ${entry.value} messages\n`;
      }
      description += "\n";
    }
    
    if (topVoice.length > 0) {
      description += `**🎤 Top Voice Users:**\n`;
      for (let i = 0; i < Math.min(5, topVoice.length); i++) {
        const entry = topVoice[i];
        const user = await client.users.fetch(entry.user_id).catch(() => null);
        const username = user ? user.username : `User ${entry.user_id}`;
        const hours = Math.floor(entry.value / 3600);
        const minutes = Math.floor((entry.value % 3600) / 60);
        description += `${i + 1}. ${username} - ${hours}h ${minutes}m\n`;
      }
      description += "\n";
    }
    
    if (topServer.length > 0) {
      description += `**⏰ Most Active (Server Time):**\n`;
      for (let i = 0; i < Math.min(5, topServer.length); i++) {
        const entry = topServer[i];
        const user = await client.users.fetch(entry.user_id).catch(() => null);
        const username = user ? user.username : `User ${entry.user_id}`;
        const hours = Math.floor(entry.value / 3600);
        const minutes = Math.floor((entry.value % 3600) / 60);
        description += `${i + 1}. ${username} - ${hours}h ${minutes}m\n`;
      }
    }
    
    await channel.send({
      embeds: [{
        title: `${periodText} Activity Summary`,
        description: description,
        color: 0x5865F2,
        timestamp: new Date().toISOString()
      }]
    });
  } catch (error) {
    console.error("Error sending server summary:", error);
  }
}

/**
 * Schedule activity summaries
 */
export function scheduleSummaries(client) {
  // Daily summary at 9 AM UTC
  cron.schedule("0 9 * * *", async () => {
    console.log("Sending daily summaries...");
    
    // Send server summary
    await sendServerSummary(client, "daily");
    
    // Send individual summaries if enabled
    if (SEND_DM_SUMMARIES) {
      const guilds = client.guilds.cache;
      for (const guild of guilds.values()) {
        const members = await guild.members.fetch().catch(() => new Map());
        for (const member of members.values()) {
          if (!member.user.bot) {
            await sendActivitySummary(client, member.id, "daily");
            // Small delay to avoid rate limits
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
      }
    }
  });
  
  // Weekly summary on Monday at 9 AM UTC
  cron.schedule("0 9 * * 1", async () => {
    console.log("Sending weekly summaries...");
    await sendServerSummary(client, "weekly");
    
    if (SEND_DM_SUMMARIES) {
      const guilds = client.guilds.cache;
      for (const guild of guilds.values()) {
        const members = await guild.members.fetch().catch(() => new Map());
        for (const member of members.values()) {
          if (!member.user.bot) {
            await sendActivitySummary(client, member.id, "weekly");
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
      }
    }
  });
  
  console.log("Activity summaries scheduled!");
}
