const express = require("express");
const dotenv = require("dotenv");
const axios = require("axios");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const fetch = require("node-fetch");

dotenv.config({ path: "./.env" });

const app = express();
const port = process.env.PORT || 3000;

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
        res.setHeader("Cache-Control", "public, max-age=86400");
      }
    },
  })
);

// Middleware pour ajouter des en-têtes de sécurité
app.use((req, res, next) => {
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
const DEFAULT_THUMBNAIL = "/favicon.png";
const SOCIALBLADE_PATH = path.join(__dirname, "maintenance", "youtube_channels_FULL_DB.json");
const STATIC_DATA_DIR = path.join(__dirname, "data");
const CHANNELS_DB_DIR = path.join(__dirname, "data/channels");
const CHANNELS_CACHE_DIR = path.join(__dirname, "data/channels");

// ==================== SYSTÈME DE CACHE DISQUE ====================
function getChannelCachePath(channelId) {
  return path.join(CHANNELS_CACHE_DIR, `${channelId}.json`);
}

function isCacheValid(filePath) {
  try {
    const stats = fs.statSync(filePath);
    // Cache valide 1 heure (3600000 ms)
    return Date.now() - stats.mtimeMs < 3600000;
  } catch {
    return false;
  }
}

async function getChannelVideosWithCache(channelId, fetchFunction) {
  const cachePath = getChannelCachePath(channelId);
  
  // 1. Vérifier cache valide
  if (fs.existsSync(cachePath) && isCacheValid(cachePath)) {
    try {
      const cachedData = JSON.parse(fs.readFileSync(cachePath, "utf8"));
      console.log(`📁 Cache chargé pour ${channelId}`);
      return cachedData;
    } catch (error) {
      console.error(`❌ Erreur lecture cache ${channelId}:`, error.message);
    }
  }
  
  // 2. Sinon, appeler API YouTube
  console.log(`🔄 Appel API YouTube pour ${channelId}`);
  const freshData = await fetchFunction(channelId);
  
  if (freshData) {
    try {
      fs.writeFileSync(cachePath, JSON.stringify(freshData, null, 2));
      console.log(`💾 Cache sauvegardé pour ${channelId}`);
    } catch (error) {
      console.error(`❌ Erreur écriture cache ${channelId}:`, error.message);
    }
  }
  
  return freshData;
}

// Fonction pour convertir durée YouTube (déjà présente, vérifier)
function convertYouTubeDuration(durationStr) {
  if (!durationStr) return 0;
  const match = durationStr.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || 0);
  const minutes = parseInt(match[2] || 0);
  const seconds = parseInt(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
}

const socialbladeCache = { mtimeMs: 0, data: null };
const channelThumbnailCache = new Map();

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
// ROUTES API - CORRECTIONS APPLIQUÉES
// ===================================

// Route existante - inchangée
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

// ==================== CORRECTION CRITIQUE ====================
// ANCIENNE ROUTE (à supprimer ou renommer) :
// app.get("/api/videos/:channelId", async (req, res) => { ... })
//
// NOUVELLE ROUTE CORRIGÉE :
app.get("/api/channel-videos/:channelId", async (req, res) => {
  const { channelId } = req.params;
  
  // ==================== VÉRIFIER D'ABORD LES DONNÉES LOCALES ====================
  try {
    console.log(`🔍 Recherche données locales pour: ${channelId}`);
    
    if (fs.existsSync(CHANNELS_DB_DIR)) {
      const files = fs.readdirSync(CHANNELS_DB_DIR)
        .filter(f => f.endsWith('_channels.json'));
      
      console.log(`📁 Fichiers disponibles: ${files.length}`);
      
      for (const file of files) {
        const filePath = path.join(CHANNELS_DB_DIR, file);
        try {
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const data = JSON.parse(fileContent);
          
          if (data.channels && data.channels[channelId]) {
            console.log(`✅ Données locales trouvées dans ${file}`);
            return res.json(data.channels[channelId]);
          }
        } catch (err) {
          console.log(`❌ Erreur lecture ${file}: ${err.message}`);
        }
      }
    }
  } catch (error) {
    console.log(`ℹ️  Pas de données locales: ${error.message}`);
  }
  
  // ==================== SINON UTILISER API YOUTUBE ====================
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!channelId) {
    return res.status(400).json({ 
      error: "ID de chaîne YouTube manquant." 
    });
  }

  if (!apiKey) {
    console.error("❌ Clé API YouTube manquante dans .env");
    return res.status(500).json({ 
      error: "Configuration serveur incomplète." 
    });
  }

  try {
    const channelData = await getChannelVideosWithCache(
      channelId, 
      async (id) => {
        // 1. Infos chaîne
        const channelResponse = await axios.get(
          "https://www.googleapis.com/youtube/v3/channels",
          {
            params: { 
              key: apiKey, 
              part: "snippet,statistics", 
              id: id 
            },
            timeout: 10000,
          }
        );

        if (!channelResponse.data.items || channelResponse.data.items.length === 0) {
          return null;
        }

        const channelItem = channelResponse.data.items[0];
        
        // 2. Vidéos de la chaîne
        const videosResponse = await axios.get(
          "https://www.googleapis.com/youtube/v3/search",
          {
            params: {
              key: apiKey,
              part: "snippet",
              channelId: id,
              order: "date",
              maxResults: 20,
              type: "video",
            },
            timeout: 10000,
          }
        );

        // 3. Détails des vidéos (durée)
        const videoDetailsPromises = videosResponse.data.items.map(async (video) => {
          try {
            const detailsResponse = await axios.get(
              "https://www.googleapis.com/youtube/v3/videos",
              {
                params: {
                  key: apiKey,
                  part: "contentDetails,statistics",
                  id: video.id.videoId,
                },
                timeout: 5000,
              }
            );

            const details = detailsResponse.data.items?.[0];
            if (!details) return null;

            const duration = convertYouTubeDuration(details.contentDetails.duration);
            
            return {
              videoId: video.id.videoId,
              title: video.snippet.title,
              thumbnail: video.snippet.thumbnails.high?.url || 
                        video.snippet.thumbnails.medium?.url || 
                        video.snippet.thumbnails.default?.url,
              duration: duration,
              viewCount: parseInt(details.statistics.viewCount || 0),
              publishedAt: video.snippet.publishedAt,
            };
          } catch (error) {
            console.error(`❌ Erreur détails vidéo ${video.id.videoId}:`, error.message);
            return null;
          }
        });

        const allVideos = (await Promise.all(videoDetailsPromises)).filter(Boolean);
        const filteredVideos = allVideos.filter(video => video.duration >= 60);

        return {
          channel: {
            title: channelItem.snippet.title,
            subscribers: parseInt(channelItem.statistics.subscriberCount || 0),
            videoCount: parseInt(channelItem.statistics.videoCount || 0),
            thumbnail: channelItem.snippet.thumbnails.high?.url || 
                      channelItem.snippet.thumbnails.medium?.url || 
                      channelItem.snippet.thumbnails.default?.url,
          },
          videos: filteredVideos,
        };
      }
    );

    if (!channelData) {
      return res.status(404).json({ 
        error: "Chaîne YouTube introuvable." 
      });
    }

    console.log(`✅ ${channelData.videos.length} vidéos pour ${channelId}`);
    res.json(channelData);

  } catch (error) {
    console.error("❌ Erreur API YouTube:", 
      error.response?.data?.error?.message || error.message);
    
    if (error.response?.status === 403) {
      return res.status(403).json({ 
        error: "Quota API YouTube dépassé. Réessaie plus tard." 
      });
    }
    
    if (error.response?.status === 404) {
      return res.status(404).json({ 
        error: "Chaîne ou vidéos introuvables." 
      });
    }
    
    res.status(500).json({ 
      error: "Erreur serveur lors de la récupération des données." 
    });
  }
});

// ===================================
// AUTRES ROUTES EXISTANTES - INCHANGÉES
// ===================================

// Route proxy pour les miniatures YouTube
app.get("/proxy/thumbnail", async (req, res) => {
  try {
    const imageUrl = decodeURIComponent(req.query.url);
    console.log(`🔄 Proxy d'image: ${imageUrl}`);

    const response = await fetch(imageUrl);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const buffer = await response.arrayBuffer();

    const contentType = response.headers.get("content-type") || "image/jpeg";

    res.set("Content-Type", contentType);
    res.set("Cache-Control", "public, max-age=86400");
    res.send(Buffer.from(buffer));
  } catch (error) {
    console.error(`❌ Erreur proxy: ${error.message}`);
    const defaultImage = path.join(__dirname, "../public/favicon.png");
    res.sendFile(defaultImage);
  }
});

// ===================================
// DÉMARRAGE DU SERVEUR
// ===================================
app.listen(port, () => {
  console.log(`🚀 Serveur Ghostube sur http://localhost:${port}`);
  console.log(`📄 Fichier scrapping SocialBlade: ${SOCIALBLADE_PATH}`);
  console.log(`✅ Route /api/channel-videos/:channelId PRÊTE`);
});

// ===================================
// FONCTIONS UTILITAIRES EXISTANTES - INCHANGÉES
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

      if (data.videos && Array.isArray(data.videos)) {
        data.videos.forEach((video) => {
          if (!video.thumbnail || video.thumbnail === "") {
            video.thumbnail = DEFAULT_THUMBNAIL;
          } else {
            if (video.thumbnail.startsWith("//")) {
              video.thumbnail = `https:${video.thumbnail}`;
            } else if (!video.thumbnail.startsWith("http")) {
              video.thumbnail = DEFAULT_THUMBNAIL;
            }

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
        timeout: 5000,
      }
    );

    const snippet = response.data?.items?.[0]?.snippet;
    if (!snippet) {
      console.log(`Aucune donnée de snippet pour la chaîne ${channelId}`);
      return null;
    }

    let thumbnailUrl = null;

    if (snippet.thumbnails?.maxres?.url) {
      thumbnailUrl = snippet.thumbnails.maxres.url;
    } else if (snippet.thumbnails?.high?.url) {
      thumbnailUrl = snippet.thumbnails.high.url;
      thumbnailUrl = thumbnailUrl.replace("http://", "https://");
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

    if (thumbnailUrl) {
      if (thumbnailUrl.startsWith("//")) {
        thumbnailUrl = "https:" + thumbnailUrl;
      } else if (!thumbnailUrl.startsWith("http")) {
        thumbnailUrl = "https://" + thumbnailUrl;
      }

      channelThumbnailCache.set(channelId, {
        url: thumbnailUrl,
        expires: Date.now() + 24 * 60 * 60 * 1000,
      });

      console.log(`Miniature trouvée pour ${channelId}: ${thumbnailUrl}`);
      return thumbnailUrl;
    }

    return null;
  } catch (error) {
    console.error(
      `❌ Impossible de récupérer la miniature pour ${channelId}:`,
      error.response?.data?.error?.message || error.message
    );
    return null;
  }
}