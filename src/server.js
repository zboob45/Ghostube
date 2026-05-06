const express = require("express");
const dotenv = require("dotenv");
const axios = require("axios");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const youtubeTrendsRoutes = require("./routes/youtube-trends");

dotenv.config({ path: "./.env" });

const app = express();
const port = 3000;

// Route de test pour vérifier l'environnement
app.get("/api/test-env", (req, res) => {
  console.log("🔑 TEST - Clé API:", process.env.YOUTUBE_API_KEY);
  res.json({
    youtubeApiKey: process.env.YOUTUBE_API_KEY ? "PRÉSENTE" : "MANQUANTE",
    keyValue: process.env.YOUTUBE_API_KEY
      ? "***" + process.env.YOUTUBE_API_KEY.slice(-4)
      : "N/A",
  });
});

app.use("/api/youtube-trends", youtubeTrendsRoutes);

// Configuration CORS plus permissive
const corsOptions = {
  origin: "*",
  methods: ["GET", "POST", "OPTIONS", "HEAD"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept", "Range"],
  exposedHeaders: ["Content-Range", "X-Content-Range"],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(
  express.static("public", {
    setHeaders: (res, path) => {
      if (
        path.endsWith(".jpg") ||
        path.endsWith(".png") ||
        path.endsWith(".jpeg") ||
        path.endsWith(".gif")
      ) {
        res.setHeader("Cache-Control", "public, max-age=86400"); // 24h de cache pour les images
      }
    },
  })
);

// Middleware pour ajouter des en-têtes de sécurité
app.use((req, res, next) => {
  // Politique de sécurité du contenu plus permissive pour les images
  const csp = [
    "default-src 'self'",
    "img-src 'self' data: blob: https: http: *",
    "media-src 'self' blob: https: http:",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "connect-src 'self' https://*.googleapis.com https://*.ytimg.com https://*.ggpht.com https://*.youtube.com",
    "frame-src 'self' https://www.youtube.com",
    "child-src 'self' blob:",
  ].join("; ");

  // En-têtes CORS
  res.setHeader("Content-Security-Policy", csp);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS, HEAD");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Range"
  );
  res.setHeader(
    "Access-Control-Expose-Headers",
    "Content-Range, X-Content-Range"
  );
  res.setHeader("Access-Control-Allow-Credentials", "true");

  // Désactiver la mise en cache pour les requêtes d'API
  if (req.path.startsWith("/api/")) {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate"
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
  }

  next();
});

// ===================================
// CHEMINS & CONSTANTES
// ===================================
const DEFAULT_THUMBNAIL = "/favicon.png"; // Utilisation d'une image locale comme miniature par défaut
const SOCIALBLADE_PATH = path.join(
  __dirname,
  "..",
  "maintenance",
  "youtube_channels_FULL_DB.json"
);
const STATIC_DATA_DIR = path.join(__dirname, "data");

const socialbladeCache = { mtimeMs: 0, data: null };
// Cache pour stocker les miniatures déjà récupérées (valable 24h)
const channelThumbnailCache = new Map();

// ===================================
// NOUVEAU : CACHE POUR LES VIDÉOS DE CHAÎNES
// ===================================
const channelCache = new Map();
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 heures

// Mappage des catégories SocialBlade -> catégories front
const categoryMapping = {
  gaming: "gaming",
  jeux: "gaming",
  "video games": "gaming",
  music: "music",
  musique: "music",
  "music movies": "music",
  "film & animation": "top24h",
  animation: "top24h",
  entertainment: "top24h",
  comedie: "top24h",
  comedy: "top24h",
  people: "top24h",
  news: "top24h",
  vlog: "fr-yt",
  "v-log": "fr-yt",
  blogs: "fr-yt",
  education: "fr-yt",
  tech: "tech",
  technologie: "tech",
  technology: "tech",
  "science & technology": "tech",
  science: "tech",
  cars: "cars",
  automobile: "cars",
  autos: "cars",
  mecanique: "cars",
  auto: "cars",
  food: "food",
  cuisine: "food",
  cooking: "food",
};

// Mappage des noms de pays vers codes ISO
const countryMapping = {
  France: "FR",
  "france ": "FR",
  "états-unis": "US",
  "etats-unis": "US",
  "united states": "US",
  usa: "US",
  Canada: "CA",
  "canada ": "CA",
  Espagne: "ES",
  Spain: "ES",
  Allemagne: "DE",
  Germany: "DE",
  Bresil: "BR",
  Brésil: "BR",
  Brazil: "BR",
  Japon: "JP",
  Japan: "JP",
  Italie: "IT",
  Italy: "IT",
  Mexique: "MX",
  Mexico: "MX",
  "Royaume-Uni": "GB",
  "royaume-uni": "GB",
  "united kingdom": "GB",
  UK: "GB",
  Inde: "IN",
  India: "IN",
  Indonesie: "ID",
  Indonesia: "ID",
  "Coree du Sud": "KR",
  "corée du sud": "KR",
  "south korea": "KR",
};

const supportedCountryCodes = new Set(
  Object.values(countryMapping).map((code) => code.toUpperCase())
);

// ===================================
// ROUTES API
// ===================================

app.get("/api/tops/:region/:category", async (req, res) => {
  const regionParam = req.params.region || "";
  const categoryParam = req.params.category || "";
  const region = regionParam.toUpperCase();
  const category = categoryParam.toLowerCase();

  console.log(`📥 Requête API: ${region}/${category}`);

  if (!region || !category) {
    return res.status(400).json({
      message: "Veuillez préciser une région et une catégorie.",
    });
  }

  try {
    const response = await buildSocialbladeResponse(region, category);

    if (!response) {
      const staticData = readStaticJson(region, category);
      if (staticData) {
        console.log(
          `✅ Données statiques: ${staticData.videos?.length || 0} entrées`
        );
        return res.json(staticData);
      }

      return res.status(404).json({
        message:
          "Aucune donnée trouvée dans le fichier de scrapping ou les données statiques pour cette combinaison pays/catégorie.",
      });
    }

    console.log(
      `✅ Scrapping: ${response.videos.length} chaînes retournées (${region}/${category})`
    );
    return res.json(response);
  } catch (error) {
    console.error("❌ Erreur SocialBlade:", error.message);
    return res.status(500).json({
      message:
        "Erreur interne lors de la récupération des données depuis le fichier de scrapping.",
    });
  }
});

// ===================================
// NOUVELLE ROUTE : VIDÉOS D'UNE CHAÎNE COMPLÈTE
// ===================================
app.get("/api/channel-videos/:channelId", async (req, res) => {
  const { channelId } = req.params;

  console.log(`📺 Récupération des vidéos pour la chaîne: ${channelId}`);

  // Vérifier le cache d'abord
  const cached = channelCache.get(channelId);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    console.log(`✅ Cache hit pour ${channelId}`);
    return res.json(cached.data);
  }

  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!channelId || !apiKey) {
    return res.status(400).json({
      message: "ID de chaîne YouTube ou clé API manquante.",
    });
  }

  try {
    // Récupérer les informations de la chaîne
    const channelResponse = await axios.get(
      "https://www.googleapis.com/youtube/v3/channels",
      {
        params: {
          part: "snippet,statistics",
          id: channelId,
          key: apiKey,
        },
      }
    );

    const channelInfo = channelResponse.data?.items?.[0];
    if (!channelInfo) {
      return res.status(404).json({ message: "Chaîne non trouvée" });
    }

    // Récupérer les vidéos de la chaîne (les 50 plus récentes)
    const videosResponse = await axios.get(
      "https://www.googleapis.com/youtube/v3/search",
      {
        params: {
          part: "snippet",
          channelId: channelId,
          maxResults: 50,
          order: "date", // Du plus récent au plus ancien
          type: "video",
          key: apiKey,
        },
      }
    );

    const videos = videosResponse.data.items.map((item, index) => ({
      rank: index + 1,
      title: item.snippet.title,
      description: item.snippet.description,
      youtube_video_id: item.id.videoId,
      thumbnail:
        item.snippet.thumbnails.medium?.url ||
        item.snippet.thumbnails.default?.url,
      publishedAt: item.snippet.publishedAt,
      views: "N/A", // Non disponible dans l'API search
    }));

    const responseData = {
      channel: {
        title: channelInfo.snippet.title,
        description: channelInfo.snippet.description,
        thumbnail: channelInfo.snippet.thumbnails.medium?.url,
        subscribers: channelInfo.statistics.subscriberCount,
        videoCount: channelInfo.statistics.videoCount,
        viewCount: channelInfo.statistics.viewCount,
      },
      videos: videos,
    };

    // Mettre en cache
    channelCache.set(channelId, {
      timestamp: Date.now(),
      data: responseData,
    });

    console.log(
      `✅ ${videos.length} vidéos récupérées pour ${channelInfo.snippet.title}`
    );
    res.json(responseData);
  } catch (error) {
    console.error("❌ Erreur récupération chaîne:", error.message);
    res.status(500).json({
      message: "Erreur lors de la récupération des vidéos de la chaîne.",
      error: error.message,
    });
  }
});

// Route proxy pour les miniatures YouTube
app.get("/proxy/thumbnail", async (req, res) => {
  try {
    const imageUrl = decodeURIComponent(req.query.url);
    console.log(`🔄 Proxy d'image: ${imageUrl}`);

    const response = await axios.get(imageUrl, {
      responseType: "arraybuffer",
      timeout: 5000,
    });

    res.set("Content-Type", response.headers["content-type"] || "image/jpeg");
    res.set("Cache-Control", "public, max-age=86400");
    res.send(response.data);
  } catch (error) {
    console.error(`❌ Erreur proxy: ${error.message}`);
    // Rediriger vers le favicon
    res.redirect("/favicon.png");
  }
});

app.get("/api/videos/:channelId", async (req, res) => {
  const { channelId } = req.params;
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!channelId || !apiKey) {
    return res
      .status(400)
      .json({ message: "ID de chaîne YouTube ou clé API manquante." });
  }

  const YOUTUBE_API_URL = "https://www.googleapis.com/youtube/v3/search";

  try {
    const response = await axios.get(YOUTUBE_API_URL, {
      params: {
        key: apiKey,
        channelId: channelId,
        part: "snippet",
        order: "date",
        maxResults: 5,
        type: "video",
      },
    });

    const videos = response.data.items.map((item) => ({
      title: item.snippet.title,
      thumbnail: item.snippet.thumbnails.high.url,
      videoId: item.id.videoId,
      publishedAt: item.snippet.publishedAt,
    }));

    res.json({ videos });
  } catch (error) {
    console.error(
      "Erreur lors de l'appel à l'API YouTube:",
      error.response ? error.response.data : error.message
    );
    res.status(error.response?.status || 500).json({
      message:
        "Impossible de récupérer les vidéos. Quota API atteint ou chaîne introuvable.",
      details: error.response?.data,
    });
  }
});

// ===================================
// DÉMARRAGE DU SERVEUR
// ===================================
app.listen(port, () => {
  console.log(`🚀 Serveur Ghostube sur http://localhost:${port}`);
  console.log(`📄 Fichier scrapping SocialBlade: ${SOCIALBLADE_PATH}`);
  console.log(
    `🔑 Clé API YouTube: ${
      process.env.YOUTUBE_API_KEY ? "PRÉSENTE" : "MANQUANTE"
    }`
  );
});

// ===================================
// FONCTIONS UTILITAIRES
// ===================================
function mapCategoryFromSocialblade(name = "") {
  const normalized = name.toLowerCase().trim();
  return categoryMapping[normalized] || normalized;
}

function mapCountryFromSocialblade(name = "") {
  const normalized = name.toLowerCase().trim();
  const entry =
    Object.entries(countryMapping).find(
      ([key]) => key.toLowerCase().trim() === normalized
    ) || [];
  if (entry[1]) {
    return entry[1];
  }

  const upper = name.toUpperCase().trim();
  if (supportedCountryCodes.has(upper)) {
    return upper;
  }

  return null;
}

async function readStaticJson(region, category) {
  const filePath = path.join(STATIC_DATA_DIR, `${region}-${category}.json`);

  try {
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, "utf8"));

      // S'assurer que chaque vidéo a une miniature valide
      if (data.videos && Array.isArray(data.videos)) {
        data.videos.forEach((video) => {
          // Si la miniature n'est pas définie ou est vide, utiliser l'image par défaut
          if (!video.thumbnail || video.thumbnail === "") {
            video.thumbnail = DEFAULT_THUMBNAIL;
          } else {
            // S'assurer que l'URL de la miniature est complète et valide
            if (video.thumbnail.startsWith("//")) {
              video.thumbnail = `https:${video.thumbnail}`;
            } else if (!video.thumbnail.startsWith("http")) {
              // Si ce n'est pas une URL valide, utiliser l'image par défaut
              video.thumbnail = DEFAULT_THUMBNAIL;
            }

            // Vérifier si l'URL de la miniature est une URL YouTube valide
            if (
              !video.thumbnail.includes("ytimg.com") &&
              !video.thumbnail.includes("ggpht.com")
            ) {
              console.log(
                `URL de miniature suspecte pour ${
                  video.title || "vidéo sans titre"
                }, utilisation de l'image par défaut`
              );
              video.thumbnail = DEFAULT_THUMBNAIL;
            }
          }

          // Afficher l'URL de la miniature dans la console pour le débogage
          console.log(
            `Miniature pour ${video.title || "vidéo sans titre"}: ${
              video.thumbnail
            }`
          );
        });
      }

      return data;
    }
  } catch (error) {
    console.error(
      `❌ Erreur lors de la lecture du fichier statique ${filePath}:`,
      error.message
    );
  }

  return null;
}

function getSocialbladeData() {
  try {
    if (!fs.existsSync(SOCIALBLADE_PATH)) {
      return null;
    }

    const stats = fs.statSync(SOCIALBLADE_PATH);

    if (stats.mtimeMs === socialbladeCache.mtimeMs && socialbladeCache.data) {
      return socialbladeCache.data;
    }

    const raw = fs.readFileSync(SOCIALBLADE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    socialbladeCache.mtimeMs = stats.mtimeMs;
    socialbladeCache.data = parsed;
    return parsed;
  } catch (error) {
    console.error("❌ Impossible de charger SocialBlade:", error.message);
    socialbladeCache.data = null;
    return null;
  }
}

async function buildSocialbladeResponse(region, category) {
  const socialbladeData = getSocialbladeData();
  if (!socialbladeData) {
    return null;
  }

  const knownChannels = socialbladeData.known_channels || {};
  const filtered = [];

  for (const channel of Object.values(knownChannels)) {
    const mappedCountry = mapCountryFromSocialblade(channel.country);
    const mappedCategory = mapCategoryFromSocialblade(channel.category);

    if (mappedCountry !== region) continue;
    if (mappedCategory !== category) continue;

    filtered.push(channel);
  }

  if (!filtered.length) {
    return null;
  }

  filtered.sort((a, b) => (a.rank || 999) - (b.rank || 999));
  const topChannels = filtered.slice(0, 50);

  const formatted = topChannels.map((channel, index) => ({
    rank: channel.rank || index + 1,
    title: channel.name || "Chaîne sans nom",
    channel: channel.name || "Chaîne sans nom",
    thumbnail: channel.thumbnail || DEFAULT_THUMBNAIL,
    videoId: null,
    youtube_channel_id: channel.youtube_channel_id,
    subscribers: channel.subscribers || "N/A",
    views: channel.views || "N/A",
    videos: channel.videos || "N/A",
  }));

  return {
    country: region,
    category,
    total: formatted.length,
    last_updated: socialbladeData.last_updated || new Date().toISOString(),
    videos: formatted,
  };
}

async function getYoutubeChannelThumbnail(channelId) {
  if (!channelId) {
    console.log("Aucun ID de chaîne fourni");
    return null;
  }

  // Vérifier le cache d'abord
  try {
    const cached = channelThumbnailCache.get(channelId);
    if (cached) {
      if (cached.expires > Date.now()) {
        console.log(`Miniature en cache pour ${channelId}`);
        return cached.url;
      } else {
        console.log(`Cache expiré pour ${channelId}, rechargement...`);
        channelThumbnailCache.delete(channelId);
      }
    }
  } catch (cacheError) {
    console.error("Erreur lors de la lecture du cache:", cacheError.message);
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    console.error(
      "ERREUR: Clé API YouTube manquante dans les variables d'environnement"
    );
    console.log("Veuillez définir la variable d'environnement YOUTUBE_API_KEY");
    return null;
  }

  try {
    console.log(`Récupération de la miniature pour la chaîne ${channelId}...`);

    const response = await axios.get(
      "https://www.googleapis.com/youtube/v3/channels",
      {
        params: {
          part: "snippet",
          id: channelId,
          key: apiKey,
          maxResults: 1,
        },
        timeout: 5000, // Timeout de 5 secondes
      }
    );

    const snippet = response.data?.items?.[0]?.snippet;
    if (!snippet) {
      console.log(`Aucune donnée de snippet pour la chaîne ${channelId}`);
      return null;
    }

    // Essayer d'abord avec l'image haute résolution, puis moyenne, puis basse
    let thumbnailUrl = null;

    if (snippet.thumbnails?.maxres?.url) {
      thumbnailUrl = snippet.thumbnails.maxres.url;
    } else if (snippet.thumbnails?.high?.url) {
      // Pour les miniatures haute résolution, on peut essayer de forcer la taille
      thumbnailUrl = snippet.thumbnails.high.url;
      // S'assurer que c'est bien une URL HTTPS
      thumbnailUrl = thumbnailUrl.replace("http://", "https://");
      // Forcer la taille de l'image à 800x800
      thumbnailUrl = thumbnailUrl.replace(
        /=s\d+(-c-k-.*)?$/,
        "=s800-c-k-c0x00ffffff-no-rj"
      );
    } else if (snippet.thumbnails?.medium?.url) {
      thumbnailUrl = snippet.thumbnails.medium.url;
      thumbnailUrl = thumbnailUrl.replace("http://", "https://");
    } else if (snippet.thumbnails?.default?.url) {
      thumbnailUrl = snippet.thumbnails.default.url;
      thumbnailUrl = thumbnailUrl.replace("http://", "https://");
    }

    // S'assurer que l'URL est complète
    if (thumbnailUrl) {
      if (thumbnailUrl.startsWith("//")) {
        thumbnailUrl = "https:" + thumbnailUrl;
      } else if (!thumbnailUrl.startsWith("http")) {
        thumbnailUrl = "https://" + thumbnailUrl;
      }

      // Mettre en cache pour 24h
      channelThumbnailCache.set(channelId, {
        url: thumbnailUrl,
        expires: Date.now() + 24 * 60 * 60 * 1000, // 24h en millisecondes
      });

      console.log(`Miniature trouvée pour ${channelId}: ${thumbnailUrl}`);
      return thumbnailUrl;
    }

    return null; // Aucune miniature trouvée
  } catch (error) {
    console.error(
      `❌ Impossible de récupérer la miniature pour ${channelId}:`,
      error.response?.data?.error?.message || error.message
    );
    // CORRECTION : NE PAS METTRE EN CACHE LES ÉCHECS
    // channelThumbnailCache.set(channelId, null);
    return null;
  }
}
