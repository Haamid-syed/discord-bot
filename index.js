import { Client, GatewayIntentBits } from "discord.js";
import "dotenv/config";
import { handleVoiceUpdate,getUserTime } from "./db.js";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.once("clientReady", () => {
  console.log(`Bot logged in as ${client.user.tag}`);
});

client.on("voiceStateUpdate", handleVoiceUpdate);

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
});



client.login(process.env.DISCORD_TOKEN);
