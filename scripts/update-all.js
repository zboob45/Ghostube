// scripts/update-all.js
// Remplacer l'ancien scripts/update-fr-yt.js

require('dotenv').config();
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
// Import du nouveau script de scraping
const { getTopChannelIDs } = require('./scrape-top-channels'); 

const API_KEY = process.env.YOUTUBE_API_KEY;

if (!API_KEY) {
  console.error('ERREUR : YOUTUBE_API_KEY manquante dans .env');
  process.exit(1);
}

// IDs Français à titre d'exemple (Complétez les autres catégories selon vos recherches)
const FR_GAMING_IDS = [
    'UCc7-D4N8Lz1j87uS72f2QYg', // Squeezie (Gaming/Divertissement)
    'UCn_j6E0Wj6tD7S1pI85M8zQ', // Michou
    'UC210rgaF1gP1V9H3bI89PzA', // Inoxtag
    'UCPWj115t9t-wQ_QG8q_08Pw', // Gotaga
];

const FR_TECH_IDS = [
    'UCC4S_H_36J4z8Qh_gL_nCbw', // Dr Nozman
    'UCV-R5Yg0k-f8E-z8E3E3K8A', // Léo TechMaker
    'UCYtNf-9z9d7_R1n7fS-xUdw', // Micode
];

const FR_CARS_IDS = [
    'UC1c-f215E911J7uE8Gmi5_Q', // Vilebrequin
    'UC_8VvQ2w954-j91k-X8FvNw', // AkramJunior
];


// --- DÉFINITION DES CATÉGORIES ET RÉGIONS ---
const CATEGORIES = {
    // Catégories FR manuelles
    'FR': {
        'fr-yt': { name: 'Top Général FR', ids: ['UCc7-D4N8Lz1j87uS72f2QYg', 'UC9zY_E8mcAo_Oq772LEZq8Q'] },
        'gaming': { name: 'Gaming FR', ids: FR_GAMING_IDS },
        'tech': { name: 'Technologie FR', ids: FR_TECH_IDS },
        'cars': { name: 'Auto - Mécanique FR', ids: FR_CARS_IDS },
    },
    // Catégories US (IDs scannés par le script scrape-top-channels)
    'US': {
        'gaming': { name: 'Gaming US', ids: [] } // La liste sera remplie par le scraper
    },
    // Vous pouvez ajouter 'DE', 'ES', etc. ici
};

/**
 * Récupère les statistiques détaillées pour les IDs de chaînes fournis.
 */
async function getChannelStats(channelIds) {
    const url = 'https://www.googleapis.com/youtube/v3/channels';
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
        return allChannels.sort((a, b) => b.subscribers - a.subscribers); 
    } catch (error) {
      // Les IDs scannés peuvent être des noms d'utilisateur, ce qui provoque une erreur 400.
      // On loggue l'erreur, mais on continue.
      console.error(`Erreur Stats YouTube API: ${error.message}`); 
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
 * Fonction principale pour traiter toutes les catégories.
 */
async function processAllCategories() {
    try {
        await fs.mkdir('data', { recursive: true });
        
        // 1. GESTION DES IDs SCANNÉS (US/Gaming)
        console.log('\n--- Étape 1: Récupération des IDs externes (Scraping) ---');
        const usGamingIDs = await getTopChannelIDs();
        
        if (usGamingIDs.length === 0) {
            console.error("Impossible d'obtenir des IDs US Gaming. Skip cette catégorie.");
        } else {
             // Injecte les IDs scannés dans la structure de données
            CATEGORIES.US.gaming.ids = usGamingIDs; 
        }

        console.log('\n--- Étape 2: Traitement des données par API (tous pays/catégories) ---');
        
        for (const countryKey in CATEGORIES) {
            for (const categoryKey in CATEGORIES[countryKey]) {
                const config = CATEGORIES[countryKey][categoryKey];
                
                if (config.ids.length === 0) {
                    console.log(`Skipping ${countryKey}/${categoryKey} (IDs manquants).`);
                    continue;
                }
                
                console.log(`\nProcessing ${countryKey}/${categoryKey}...`);

                const channels = await getChannelStats(config.ids);
                const topResults = channels.slice(0, 20); // Limite à 20 résultats
                
                for (const ch of topResults) {
                    ch.latestVideo = await getLatestVideo(ch.id);
                    if (!ch.latestVideo) {
                        ch.latestVideo = { 
                            id: 'dQw4w9WgXcQ', 
                            title: `No recent video for ${ch.title}`, 
                            thumb: 'https://via.placeholder.com/480x270?text=NO+VIDEO' 
                        };
                    }
                }

                // Chemin de sortie : data/FR-gaming.json ou data/US-gaming.json
                const OUTPUT_PATH = path.join('data', `${countryKey}-${categoryKey}.json`);
                await fs.writeFile(OUTPUT_PATH, JSON.stringify({ videos: topResults, name: config.name }, null, 2)); 
                console.log(`✅ Done → ${topResults.length} créateurs → ${OUTPUT_PATH}`);
            }
        }
        
        console.log('\n--- Toutes les données ont été mises à jour ! ---');
        
    } catch (error) {
        console.error('Erreur fatale lors de l\'exécution:', error.message);
        process.exit(1);
    }
}


(async () => {
    await processAllCategories();
})();