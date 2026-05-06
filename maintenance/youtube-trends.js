const express = require("express");
const { google } = require("googleapis");
const router = express.Router();

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

console.log("🔑 Clé API YouTube chargée:", YOUTUBE_API_KEY ? "OUI" : "NON");

const youtube = google.youtube({
  version: "v3",
  auth: YOUTUBE_API_KEY,
});

// Route pour les tendances YouTube par pays
router.get("/:region", async (req, res) => {
  try {
    const regionMap = {
      FR: "FR",
      US: "US",
      DE: "DE",
      GB: "GB",
      MX: "MX",
      BR: "BR",
      JP: "JP",
      IN: "IN",
      ID: "ID",
      KR: "KR",
      ES: "ES",
      CA: "CA",
      IT: "IT",
    };

    const region = req.params.region;
    const countryCode = regionMap[region] || "FR";

    console.log(`🎯 Requête reçue: /api/youtube-trends/${region}`);
    console.log(`🔍 Code pays: ${countryCode}`);
    console.log(`🔑 Clé API: ${YOUTUBE_API_KEY ? "PRÉSENTE" : "MANQUANTE"}`);

    // Si pas de clé API, retourner des données vides
    if (!YOUTUBE_API_KEY || YOUTUBE_API_KEY === "TA_CLE_API_YOUTUBE") {
      console.log("❌ Clé API YouTube manquante ou invalide");
      return res.json({ videos: [] });
    }

    console.log(`📊 Appel API YouTube pour ${countryCode}...`);

    const response = await youtube.videos.list({
      part: "snippet,statistics",
      chart: "mostPopular",
      regionCode: countryCode,
      maxResults: 50,
      videoCategoryId: "0",
    });

    console.log(
      `✅ Réponse API YouTube: ${response.data.items?.length || 0} vidéos`
    );

    const videos = response.data.items.map((item, index) => ({
      rank: index + 1,
      title: item.snippet.title,
      channel: item.snippet.channelTitle,
      youtube_video_id: item.id,
      youtube_channel_id: item.snippet.channelId,
      thumbnail:
        item.snippet.thumbnails.medium?.url ||
        item.snippet.thumbnails.default?.url,
      views: item.statistics.viewCount || "0",
      publishedAt: item.snippet.publishedAt,
      likes: item.statistics.likeCount || "0",
    }));

    console.log(`🎉 ${videos.length} tendances récupérées pour ${region}`);
    res.json({ videos });
  } catch (error) {
    console.error("💥 ERREUR API YouTube:", error.message);
    console.error("Détails:", error.response?.data || error);
    res.json({ videos: [] });
  }
});

module.exports = router;
