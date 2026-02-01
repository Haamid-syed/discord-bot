import { getLeaderboard } from "./db.js";
import https from "https";
import fs from "fs";
import path from "path";

/**
 * Generate a chart using QuickChart API
 */
export async function generateChart(client, type, period = "weekly") {
  try {
    const leaderboard = await getLeaderboard(type, period === "weekly" ? "weekly" : period === "monthly" ? "monthly" : "all");
    
    if (leaderboard.length === 0) {
      throw new Error("No data available for chart");
    }
    
    // Get usernames for top 10
    const labels = [];
    const data = [];
    
    for (let i = 0; i < Math.min(10, leaderboard.length); i++) {
      const entry = leaderboard[i];
      const user = await client.users.fetch(entry.user_id).catch(() => null);
      const username = user ? (user.username.length > 15 ? user.username.substring(0, 12) + "..." : user.username) : `User ${entry.user_id.substring(0, 8)}`;
      labels.push(username);
      
      let value = entry.value;
      if (type === "voice" || type === "server") {
        // Convert seconds to hours for better readability
        value = Math.round((value / 3600) * 10) / 10;
      }
      data.push(value);
    }
    
    const chartConfig = {
      type: "bar",
      data: {
        labels: labels,
        datasets: [{
          label: type === "messages" ? "Messages" : type === "voice" ? "Voice Hours" : "Server Hours",
          data: data,
          backgroundColor: type === "messages" 
            ? "rgba(88, 101, 242, 0.8)"
            : type === "voice"
            ? "rgba(88, 101, 242, 0.8)"
            : "rgba(88, 101, 242, 0.8)",
          borderColor: "rgba(88, 101, 242, 1)",
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        plugins: {
          title: {
            display: true,
            text: `${period.charAt(0).toUpperCase() + period.slice(1)} ${type.charAt(0).toUpperCase() + type.slice(1)} Leaderboard`,
            font: {
              size: 16
            }
          },
          legend: {
            display: false
          }
        },
        scales: {
          y: {
            beginAtZero: true
          }
        }
      }
    };
    
    // Use QuickChart API
    const chartUrl = `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify(chartConfig))}`;
    
    // Download the chart image
    const imagePath = await downloadImage(chartUrl, `chart_${type}_${period}_${Date.now()}.png`);
    
    return imagePath;
  } catch (error) {
    console.error("Chart generation error:", error);
    throw error;
  }
}

/**
 * Download an image from a URL
 */
function downloadImage(url, filename) {
  return new Promise((resolve, reject) => {
    const filePath = path.join(process.cwd(), filename);
    const file = fs.createWriteStream(filePath);
    
    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download image: ${response.statusCode}`));
        return;
      }
      
      response.pipe(file);
      
      file.on("finish", () => {
        file.close();
        resolve(filePath);
      });
    }).on("error", (err) => {
      fs.unlink(filePath, () => {});
      reject(err);
    });
  });
}

/**
 * Clean up old chart files
 */
export function cleanupCharts() {
  const files = fs.readdirSync(process.cwd());
  const chartFiles = files.filter(f => f.startsWith("chart_") && f.endsWith(".png"));
  
  // Delete charts older than 1 hour
  const oneHourAgo = Date.now() - 3600000;
  
  chartFiles.forEach(file => {
    const filePath = path.join(process.cwd(), file);
    const stats = fs.statSync(filePath);
    if (stats.mtimeMs < oneHourAgo) {
      fs.unlinkSync(filePath);
    }
  });
}
