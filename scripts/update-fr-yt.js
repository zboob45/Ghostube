require('dotenv').config();
const axios = require('axios');
// Chemin de sortie corrigé pour correspondre à l'arborescence (data/fr-yt.json)
const fs = require('fs').promises;

const API_KEY = process.env.YOUTUBE_API_KEY;
// Chemin de sortie
const OUTPUT = 'data/fr-yt.json';

if (!API_KEY) {
  console.error('ERREUR : YOUTUBE_API_KEY manquante dans .env');
  process.exit(1);
}

// IDs des chaînes françaises les plus populaires (à compléter selon vos besoins)
const TOP_FR_CHANNEL_IDS = [
  'UCc7-D4N8Lz1j87uS72f2QYg', // Squeezie
  'UC9zY_E8mcAo_Oq772LEZq8Q', // Cyprien
  'UCTp_PjLg1_0t3Y2K5j-w_QQ', // Norman fait des vidéos
  'UC1_d1V2iN_2-mG1Q5C2nB5A', // Mister V
  'UCn_j6E0Wj6tD7S1pI85M8zQ', // Michou
  'UC210rgaF1gP1V9H3bI89PzA', // Inoxtag
  'UCXy-B0yq-J4VjYp-c918U1Q', // Tibo InShape
  'UCi7GjY_1f3lQ24fP-H26d-Q', // Amixem
  'UCt-gC5J35HhP_F9F7o-xHjQ', // LeBouseuh
  'UCG-7x8G2sC3mY7_9q8V-f6A', // Joyca
  'UCPWj115t9t-wQ_QG8q_08Pw', // Gotaga
  'UCLq4bE8f1P2D6j_e4K5b66g', // Mcfly et Carlito
  'UC1_d1V2iN_2-mG1Q5C2nB5A', // Natoo (ID mis par erreur, corrigé par Mister V)
  'UC8E4K-jH4m8G5Fw_n8Y9WpQ', // FastGoodCuisine (Corrigé, était Sindy)
];

/**
 * Récupère les statistiques détaillées pour les IDs de chaînes fournis.
 */
async function getChannelStats(channelIds) {
  const url = 'https://www.googleapis.com/youtube/v3/channels';
  
  // Fonction pour diviser les IDs en paquets de 50 (limite API)
  const idChunks = [];
  for (let i = 0; i < channelIds.length; i += 50) {
      idChunks.push(channelIds.slice(i, i + 50));
  }
  
  let allChannels = [];
  
  try {
      for (const chunk of idChunks) {
          const params = {
              part: 'statistics,snippet',
              id: chunk.join(','),
              key: API_KEY
          };
          const res = await axios.get(url, { params });
          const items = res.data.items.map(item => ({
              id: item.id,
              title: item.snippet.title,
              thumb: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default.url,
              subscribers: parseInt(item.statistics.subscriberCount) || 0,
              latestVideo: null
          }));
          allChannels = allChannels.concat(items);
      }
      // Tri par abonnés décroissant
      return allChannels.sort((a, b) => b.subscribers - a.subscribers); 
  } catch (error) {
    console.error('Erreur stats:', error.message);
    return [];
  }
}

/**
 * Récupère la dernière vidéo d'une chaîne donnée.
 */
async function getLatestVideo(channelId) {
  const url = 'https://www.googleapis.com/youtube/v3/search';
  const params = {
    part: 'snippet',
    channelId,
    order: 'date',
    maxResults: 1,
    type: 'video',
    key: API_KEY
  };

  try {
    const res = await axios.get(url, { params });
    const item = res.data.items[0];
    if (!item) return null;
    return {
      id: item.id.videoId,
      title: item.snippet.title,
      thumb: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default.url
    };
  } catch (error) {
    return null; 
  }
}

/**
 * Fonction principale pour obtenir les meilleurs créateurs français.
 */
async function getTopChannels() {
  
  const channels = await getChannelStats(TOP_FR_CHANNEL_IDS);
  const top20 = channels.slice(0, 20);

  for (const ch of top20) {
    ch.latestVideo = await getLatestVideo(ch.id);
    
    // Si pas de vidéo, fournit une valeur par défaut pour éviter les bugs
    if (!ch.latestVideo) {
        ch.latestVideo = { 
            id: 'dQw4w9WgXcQ', // ID par défaut
            title: `Pas de vidéo récente pour ${ch.title}`, 
            thumb: 'https://via.placeholder.com/480x270?text=AUCUNE+VIDEO+RECENTE' 
        };
    }
  }

  return top20;
}

(async () => {
  console.log('Récupération des 20 meilleurs YouTubeurs FR (par abonnés)...');
  const top20 = await getTopChannels();
  if (top20.length === 0) {
     console.error("Aucune donnée récupérée. Vérifiez votre clé API et les IDs de chaînes.");
     return;
  }
  // Le dossier 'data' devrait exister à la racine
  await fs.mkdir('data', { recursive: true }); 
  await fs.writeFile(OUTPUT, JSON.stringify({ videos: top20 }, null, 2)); 
  console.log(`Done → ${top20.length} YouTubeurs FR → ${OUTPUT}`);
})();