const express = require("express");
const { google } = require("googleapis");
const router = express.Router();

router.get("/:region", async (req, res) => {
  console.log("🎯 Route /api/youtube-trends appelée pour:", req.params.region);

  const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
  console.log(
    "🔑 Clé API dans la route:",
    YOUTUBE_API_KEY ? "PRÉSENTE" : "MANQUANTE"
  );

  // Si pas de clé API, retourner des données vides
  if (!YOUTUBE_API_KEY || YOUTUBE_API_KEY === "TA_CLE_API_YOUTUBE") {
    console.log("❌ Clé API YouTube manquante - retour données vides");
    return res.json({ videos: [] });
  }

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

    console.log(
      `📊 Récupération des tendances YouTube pour ${region} (${countryCode})`
    );

    const youtube = google.youtube({
      version: "v3",
      auth: YOUTUBE_API_KEY,
    });

    console.log("📡 Appel à l'API YouTube en cours...");

    const response = await youtube.videos.list({
      part: "snippet,statistics",
      chart: "mostPopular",
      regionCode: countryCode,
      maxResults: 50,
      videoCategoryId: "0", // Toutes catégories
    });

    console.log(
      `✅ Réponse API reçue: ${response.data.items?.length || 0} vidéos`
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

    console.log(`✅ ${videos.length} tendances récupérées pour ${region}`);
    res.json({ videos });
  } catch (error) {
    console.error("❌ Erreur API YouTube:", error.message);
    console.error("Détails de l'erreur:", error.response?.data || error);
    // En cas d'erreur, retourner des données vides
    res.json({ videos: [] });
  }
});

module.exports = router;
