import { REST, Routes } from "discord.js";
import "dotenv/config";

const commands = [
  {
    name: "mytime",
    description: "Show your total voice chat time"
  }
];

const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

await rest.put(
  Routes.applicationCommands(process.env.CLIENT_ID),
  { body: commands }
);

console.log("Slash commands registered.");
