#!/bin/bash
FILE="server.js"

# Lire le fichier
content=$(cat "$FILE")

# Nouvelle route complète
NEW_ROUTE='app.get("/api/channel-videos/:channelId", async (req, res) => {
  const { channelId } = req.params;
  
  // ==================== VÉRIFIER D\'ABORD LES DONNÉES LOCALES ====================
  try {
    console.log(`🔍 Recherche données locales pour: ${channelId}`);
    
    if (fs.existsSync(CHANNELS_DB_DIR)) {
      const files = fs.readdirSync(CHANNELS_DB_DIR)
        .filter(f => f.endsWith(\"_channels.json\"));
      
      console.log(`📁 Fichiers disponibles: ${files.length}`);
      
      for (const file of files) {
        const filePath = path.join(CHANNELS_DB_DIR, file);
        try {
          const fileContent = fs.readFileSync(filePath, \"utf8\");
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

  console.log(`🎬 Récupération des vidéos pour la chaîne: ${channelId}`);

  try {
    // 1. RÉCUPÉRER LES INFOS DE LA CHAÎNE
    const channelResponse = await axios.get(
      "https://www.googleapis.com/youtube/v3/channels",
      {
        params: {
          key: apiKey,
          part: "snippet,statistics",
          id: channelId,
        },
        timeout: 10000,
      }
    );

    if (!channelResponse.data.items || channelResponse.data.items.length === 0) {
      return res.status(404).json({ 
        error: "Chaîne YouTube introuvable." 
      });
    }

    const channelData = channelResponse.data.items[0];
    
    // 2. RÉCUPÉRER LES VIDÉOS DE LA CHAÎNE
    const videosResponse = await axios.get(
      "https://www.googleapis.com/youtube/v3/search",
      {
        params: {
          key: apiKey,
          part: "snippet",
          channelId: channelId,
          order: "date",
          maxResults: 20,
          type: "video",
        },
        timeout: 10000,
      }
    );

    // 3. POUR CHAQUE VIDÉO, RÉCUPÉRER LA DURÉE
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

        // Convertir la durée YouTube (ex: PT1H23M45S) en secondes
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
    
    // 4. FILTRER LES SHORTS (< 60 secondes)
    const filteredVideos = allVideos.filter(video => video.duration >= 60);

    // 5. STRUCTURE DE RÉPONSE ATTENDUE PAR LE FRONTEND
    const response = {
      channel: {
        title: channelData.snippet.title,
        subscribers: parseInt(channelData.statistics.subscriberCount || 0),
        videoCount: parseInt(channelData.statistics.videoCount || 0),
        thumbnail: channelData.snippet.thumbnails.high?.url || 
                   channelData.snippet.thumbnails.medium?.url || 
                   channelData.snippet.thumbnails.default?.url,
      },
      videos: filteredVideos,
    };

    console.log(`✅ ${filteredVideos.length} vidéos trouvées (${allVideos.length - filteredVideos.length} Shorts filtrés)`);
    
    res.json(response);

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
});'

# Extraire l'ancienne route (de app.get à })
OLD_ROUTE=$(echo "$content" | sed -n '/app.get("\/api\/channel-videos\/:channelId"/,/^[[:space:]]*})/p')

# Remplacer
echo "${content//$OLD_ROUTE/$NEW_ROUTE}" > "$FILE"
echo "✅ Route remplacée !"
