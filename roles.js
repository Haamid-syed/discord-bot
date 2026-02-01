import { getUserStats, getUserTime } from "./db.js";

// Role configuration: milestone -> role name
const ROLE_MILESTONES = {
  messages: [
    { threshold: 100, roleName: "Chatter" },
    { threshold: 500, roleName: "Active Chatter" },
    { threshold: 1000, roleName: "Chat Master" },
    { threshold: 5000, roleName: "Chat Legend" }
  ],
  voice: [
    { threshold: 36000, roleName: "Voice Champ" }, // 10 hours
    { threshold: 72000, roleName: "Voice Veteran" }, // 20 hours
    { threshold: 180000, roleName: "Voice Master" }, // 50 hours
    { threshold: 360000, roleName: "Voice Legend" } // 100 hours
  ],
  server: [
    { threshold: 86400, roleName: "Dedicated" }, // 1 day
    { threshold: 604800, roleName: "Loyal Member" }, // 1 week
    { threshold: 2592000, roleName: "Server Veteran" }, // 1 month
    { threshold: 7776000, roleName: "Server Legend" } // 3 months
  ]
};

/**
 * Check and assign roles based on milestones
 */
export async function checkAndAssignRoles(guild, userId, client) {
  if (!guild) return;
  
  try {
    const member = await guild.members.fetch(userId).catch(() => null);
    if (!member) return;
    
    const stats = await getUserStats(userId);
    const voiceSeconds = await getUserTime(userId);
    
    // Get bot's highest role position
    const botMember = await guild.members.fetch(client.user.id).catch(() => null);
    if (!botMember) return;
    const botRolePosition = botMember.roles.highest.position;
    
    // Check message milestones
    for (const milestone of ROLE_MILESTONES.messages) {
      if (stats.messages >= milestone.threshold) {
        await assignRole(guild, member, milestone.roleName, botRolePosition);
      }
    }
    
    // Check voice milestones
    for (const milestone of ROLE_MILESTONES.voice) {
      if (voiceSeconds >= milestone.threshold) {
        await assignRole(guild, member, milestone.roleName, botRolePosition);
      }
    }
    
    // Check server time milestones
    for (const milestone of ROLE_MILESTONES.server) {
      if (stats.server_seconds >= milestone.threshold) {
        await assignRole(guild, member, milestone.roleName, botRolePosition);
      }
    }
  } catch (error) {
    console.error(`Error assigning roles to ${userId}:`, error);
  }
}

/**
 * Assign a role to a member, respecting role hierarchy
 */
async function assignRole(guild, member, roleName, botRolePosition) {
  try {
    // Find or create the role
    let role = guild.roles.cache.find(r => r.name === roleName);
    
    if (!role) {
      // Create the role if it doesn't exist
      role = await guild.roles.create({
        name: roleName,
        color: getRoleColor(roleName),
        mentionable: false,
        reason: "Auto-assigned milestone role"
      });
    }
    
    // Check if bot can assign this role (role hierarchy)
    if (role.position >= botRolePosition) {
      console.log(`Cannot assign role ${roleName}: bot's role is too low`);
      return;
    }
    
    // Assign role if member doesn't have it
    if (!member.roles.cache.has(role.id)) {
      await member.roles.add(role);
      console.log(`Assigned role ${roleName} to ${member.user.username}`);
    }
  } catch (error) {
    console.error(`Error assigning role ${roleName}:`, error);
  }
}

/**
 * Get a color for a role based on its name
 */
function getRoleColor(roleName) {
  const colors = {
    "Chatter": 0x00FF00,
    "Active Chatter": 0x00AA00,
    "Chat Master": 0x008800,
    "Chat Legend": 0x006600,
    "Voice Champ": 0x0088FF,
    "Voice Veteran": 0x0066CC,
    "Voice Master": 0x004499,
    "Voice Legend": 0x002266,
    "Dedicated": 0xFFAA00,
    "Loyal Member": 0xFF8800,
    "Server Veteran": 0xFF6600,
    "Server Legend": 0xFF4400
  };
  return colors[roleName] || 0x5865F2;
}
