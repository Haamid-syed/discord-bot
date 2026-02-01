import { REST, Routes } from "discord.js";
import "dotenv/config";

// Validate environment variables
if (!process.env.DISCORD_TOKEN) {
  console.error("Error: DISCORD_TOKEN is not set in .env file");
  process.exit(1);
}

if (!process.env.CLIENT_ID) {
  console.error("Error: CLIENT_ID is not set in .env file");
  process.exit(1);
}

const commands = [
  {
    name: "mytime",
    description: "Show your total voice chat time"
  },
  {
    name: "mystats",
    description: "Show your complete activity statistics"
  },
  {
    name: "leaderboard",
    description: "View leaderboards for messages, voice time, or server time",
    options: [
      {
        name: "type",
        description: "Type of leaderboard",
        type: 3, // STRING
        required: false,
        choices: [
          { name: "Messages", value: "messages" },
          { name: "Voice Time", value: "voice" },
          { name: "Server Time", value: "server" }
        ]
      },
      {
        name: "period",
        description: "Time period for leaderboard",
        type: 3, // STRING
        required: false,
        choices: [
          { name: "All-Time", value: "all" },
          { name: "Weekly", value: "weekly" },
          { name: "Monthly", value: "monthly" }
        ]
      }
    ]
  },
  {
    name: "chart",
    description: "Generate a visual chart for activity statistics",
    options: [
      {
        name: "type",
        description: "Type of chart",
        type: 3, // STRING
        required: false,
        choices: [
          { name: "Messages", value: "messages" },
          { name: "Voice Time", value: "voice" },
          { name: "Server Time", value: "server" }
        ]
      },
      {
        name: "period",
        description: "Time period for chart",
        type: 3, // STRING
        required: false,
        choices: [
          { name: "Weekly", value: "weekly" },
          { name: "Monthly", value: "monthly" },
          { name: "All-Time", value: "all" }
        ]
      }
    ]
  }
];

const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

try {
  console.log("Registering slash commands...");
  
  await rest.put(
    Routes.applicationCommands(process.env.CLIENT_ID),
    { body: commands }
  );

  console.log(`Successfully registered ${commands.length} slash commands.`);
} catch (error) {
  console.error("Error registering commands:");
  
  if (error.code === "UND_ERR_CONNECT_TIMEOUT" || error.code === "ECONNREFUSED") {
    console.error("Connection timeout or refused. Please check:");
    console.error("1. Your internet connection");
    console.error("2. Discord API status (https://discordstatus.com)");
    console.error("3. Firewall/proxy settings");
  } else if (error.code === 401) {
    console.error("Invalid bot token. Please check your DISCORD_TOKEN in .env");
  } else if (error.code === 403) {
    console.error("Bot doesn't have permission to register commands. Check bot permissions.");
  } else if (error.message?.includes("CLIENT_ID")) {
    console.error("Invalid CLIENT_ID. Please check your CLIENT_ID in .env");
  } else {
    console.error(error);
  }
  
  process.exit(1);
}
