const fs = require("fs");
const path = require("path");
const axios = require("axios");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const SOCIALBLADE_PATH = path.join(__dirname, "youtube_channels_FULL_DB.json");
const OUTPUT_PATH = path.join(
  __dirname,
  "youtube_channels_FULL_DB_WITH_THUMBNAILS.json"
);
const DEFAULT_THUMBNAIL = "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg";
const YOUTUBE_API_URL = "https://www.googleapis.com/youtube/v3/channels";
const apiKey = process.env.YOUTUBE_API_KEY;

if (!apiKey) {
  console.error("❌ YOUTUBE_API_KEY manquante dans .env");
  process.exit(1);
}

async function main() {
  try {
    console.log("📖 Lecture du fichier SocialBlade…");
    const rawData = fs.readFileSync(SOCIALBLADE_PATH, "utf8");
    const data = JSON.parse(rawData);

    const knownChannels = data.known_channels || {};
    const channelIds = Object.keys(knownChannels);
    const total = channelIds.length;

    console.log(`🔄 Traitement de ${total} chaînes…`);

    for (let i = 0; i < channelIds.length; i++) {
      const key = channelIds[i];
      const channel = knownChannels[key];

      if (!channel) continue;

      const ytChannelId = channel.youtube_channel_id;
      if (!ytChannelId) {
        channel.thumbnail = DEFAULT_THUMBNAIL;
        continue;
      }

      const thumbnail = await fetchThumbnail(ytChannelId);
      channel.thumbnail = thumbnail || DEFAULT_THUMBNAIL;

      console.log(
        `${i + 1}/${total} → ${channel.name || key}: ${
          thumbnail ? "✅ miniature récupérée" : "⚠️ miniature par défaut"
        }`
      );

      await wait(150);
    }

    console.log("💾 Sauvegarde du fichier enrichi…");
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(data, null, 2));
    console.log(`✅ Fichier sauvegardé: ${OUTPUT_PATH}`);
  } catch (error) {
    console.error("❌ Erreur lors du traitement:", error.message);
    process.exit(1);
  }
}

async function fetchThumbnail(channelId) {
  try {
    const response = await axios.get(YOUTUBE_API_URL, {
      params: {
        part: "snippet",
        id: channelId,
        key: apiKey,
      },
    });

    const item = response.data.items?.[0];
    if (!item) return null;

    // RÉCUPÉRER LA VRAIE URL DE L'API YOUTUBE
    const thumbnails = item.snippet?.thumbnails;
    return (
      thumbnails?.high?.url ||
      thumbnails?.medium?.url ||
      thumbnails?.default?.url ||
      null
    );
  } catch (error) {
    console.error(
      `❌ API YouTube pour ${channelId}:`,
      error.response?.data?.error?.message || error.message
    );
    return null;
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main();
