import { Client, GatewayIntentBits } from "discord.js";
import "dotenv/config";
import { handleVoiceUpdate, getUserTime, addMessage, startServerSession, endServerSession, getUserStats, getLeaderboard } from "./db.js";
import { checkAndAssignRoles } from "./roles.js";
import { sendActivitySummary, scheduleSummaries } from "./summaries.js";
import { generateChart } from "./charts.js";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMembers
  ]
});

client.once("ready", async () => {
  console.log(`Bot logged in as ${client.user.tag}`);
  
  // Initialize server sessions for all online members
  for (const guild of client.guilds.cache.values()) {
    try {
      const members = await guild.members.fetch();
      for (const member of members.values()) {
        if (member.presence?.status === 'online' || member.presence?.status === 'idle' || member.presence?.status === 'dnd') {
          startServerSession(member.id);
        }
      }
    } catch (error) {
      console.error(`Error fetching members for ${guild.name}:`, error);
    }
  }
  
  // Schedule activity summaries
  scheduleSummaries(client);
});

client.on("voiceStateUpdate", handleVoiceUpdate);

// Track messages
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;
  
  await addMessage(message.author.id);
  await checkAndAssignRoles(message.guild, message.author.id, client);
});

// Track presence changes (server time)
client.on("presenceUpdate", (oldPresence, newPresence) => {
  if (!newPresence || !newPresence.member) return;
  const userId = newPresence.member.id;
  
  const wasOnline = oldPresence?.status === 'online' || oldPresence?.status === 'idle' || oldPresence?.status === 'dnd';
  const isOnline = newPresence.status === 'online' || newPresence.status === 'idle' || newPresence.status === 'dnd';
  
  if (!wasOnline && isOnline) {
    startServerSession(userId);
  } else if (wasOnline && !isOnline) {
    endServerSession(userId);
    checkAndAssignRoles(newPresence.guild, userId, client);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "mytime") {
    const userId = interaction.user.id;
    const seconds = await getUserTime(userId);

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    await interaction.reply(
      `You have spent **${hours}h ${minutes}m** in voice channels.\n In case, your time hasn't been updated, please leave and rejoin the voice channel.`
    );
  }
  
  if (interaction.commandName === "mystats") {
    const userId = interaction.user.id;
    const stats = await getUserStats(userId);
    
    const voiceHours = Math.floor(stats.voice_seconds / 3600);
    const voiceMinutes = Math.floor((stats.voice_seconds % 3600) / 60);
    const serverHours = Math.floor(stats.server_seconds / 3600);
    const serverMinutes = Math.floor((stats.server_seconds % 3600) / 60);
    
    await interaction.reply({
      embeds: [{
        title: "Your Activity Stats",
        description: `**Total Messages:** ${stats.messages}\n**Weekly Messages:** ${stats.weekly_messages}\n**Monthly Messages:** ${stats.monthly_messages}\n\n**Voice Time:** ${voiceHours}h ${voiceMinutes}m\n**Server Time:** ${serverHours}h ${serverMinutes}m`,
        color: 0x5865F2
      }]
    });
  }
  
  if (interaction.commandName === "leaderboard") {
    const type = interaction.options.getString("type") || "messages";
    const period = interaction.options.getString("period") || "all";
    
    const leaderboard = await getLeaderboard(type, period);
    
    if (leaderboard.length === 0) {
      await interaction.reply("No data available for this leaderboard yet.");
      return;
    }
    
    const periodText = period === 'weekly' ? 'Weekly' : period === 'monthly' ? 'Monthly' : 'All-Time';
    const typeText = type === 'messages' ? 'Messages' : type === 'voice' ? 'Voice Time' : 'Server Time';
    
    let description = `🏆 **${periodText} ${typeText} Leaderboard**\n\n`;
    
    for (let i = 0; i < leaderboard.length; i++) {
      const entry = leaderboard[i];
      const user = await client.users.fetch(entry.user_id).catch(() => null);
      const username = user ? user.username : `User ${entry.user_id}`;
      
      let value = entry.value;
      if (type === 'voice' || type === 'server') {
        const hours = Math.floor(value / 3600);
        const minutes = Math.floor((value % 3600) / 60);
        value = `${hours}h ${minutes}m`;
      }
      
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
      description += `${medal} **${username}** - ${value}\n`;
    }
    
    await interaction.reply({
      embeds: [{
        title: "Leaderboard",
        description: description,
        color: 0x5865F2
      }]
    });
  }
  
  if (interaction.commandName === "chart") {
    await interaction.deferReply();
    
    const type = interaction.options.getString("type") || "messages";
    const period = interaction.options.getString("period") || "weekly";
    
    try {
      const chartPath = await generateChart(client, type, period);
      await interaction.editReply({
        content: `📊 **${period.charAt(0).toUpperCase() + period.slice(1)} ${type.charAt(0).toUpperCase() + type.slice(1)} Chart**`,
        files: [{
          attachment: chartPath,
          name: `chart_${type}_${period}.png`
        }]
      });
      
      // Clean up the file after a delay
      setTimeout(() => {
        const fs = require("fs");
        if (fs.existsSync(chartPath)) {
          fs.unlinkSync(chartPath);
        }
      }, 60000); // Delete after 1 minute
    } catch (error) {
      console.error("Chart generation error:", error);
      await interaction.editReply("Failed to generate chart. Please try again later.");
    }
  }
});



client.login(process.env.DISCORD_TOKEN);
