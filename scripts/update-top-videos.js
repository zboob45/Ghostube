// ===================================
// SCRIPT DE COLLECTE - TOP 24H (MULTI-PAYS)
// VERSION FINALE PROPRE
// ===================================

// ** CORRECTION CRUCIALE : Le script cherche le .env à la racine (../.env) **
require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const axios = require('axios');

// --- Configuration ---
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
const YOUTUBE_API_URL = "https://www.googleapis.com/youtube/v3/videos";
const CATEGORY_SLUG = 'top24h';

// Liste des pays que nous ciblons
const REGIONS_TO_SCRAPE = [
    'FR', 'US', 'ES', 'CA', 'DE', 'GB', 'IT', 'MX', 'BR', 'JP',
];

// URI de connexion à la base de données
const mongoURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ghostube';

// Schéma des données (doit correspondre à celui de server.js)
const VideoSchema = new mongoose.Schema({
    ghostube_id: String,     
    title: String,
    thumbnail: String,
    channel: String,
    videoId: String,
    region: String,          
    category: String,        
    updatedAt: { type: Date, default: Date.now }
});

// Assure que le modèle n'est défini qu'une seule fois
const VideoModel = mongoose.models.Video || mongoose.model('Video', VideoSchema);


/**
 * Récupère les vidéos tendances pour une seule région.
 * @param {string} regionCode - Le code pays (ex: 'FR').
 */
async function scrapeRegion(regionCode) {
    if (!YOUTUBE_API_KEY) {
        throw new Error("Clé API YouTube (YOUTUBE_API_KEY) manquante dans votre fichier .env.");
    }
    
    console.log(`\n-- 🌐 Collecte des tendances pour ${regionCode} ...`);
    
    try {
        // Appel à l'API YouTube
        const response = await axios.get(YOUTUBE_API_URL, {
            params: {
                part: 'snippet',
                chart: 'mostPopular',
                regionCode: regionCode,
                maxResults: 50,
                key: YOUTUBE_API_KEY
            }
        });

        const rawVideos = response.data.items;
        
        if (!rawVideos || rawVideos.length === 0) {
            console.log(`⚠️ Aucune donnée reçue de YouTube pour ${regionCode}.`);
            return 0;
        }

        // Transformation et Nettoyage des données
        const videoData = rawVideos.map(item => ({
            ghostube_id: `${regionCode}_${CATEGORY_SLUG}_${item.id}`,
            title: item.snippet.title,
            thumbnail: item.snippet.thumbnails.high.url,
            channel: item.snippet.channelTitle,
            videoId: item.id,
            region: regionCode,
            category: CATEGORY_SLUG,
            updatedAt: new Date()
        }));
        
        // Suppression des anciennes données pour cette catégorie/région
        await VideoModel.deleteMany({ region: regionCode, category: CATEGORY_SLUG });

        // Insertion des nouvelles données
        await VideoModel.insertMany(videoData);
        console.log(`✅ ${videoData.length} vidéos insérées pour la région ${regionCode}. (Coût: 5 unités)`);
        
        return videoData.length;
        
    } catch (error) {
        if (error.response) {
            console.error(`❌ ERREUR API ${regionCode} (${error.response.status}): ${error.response.data.error.message}`);
        } else {
            console.error(`❌ ERREUR Critque ${regionCode}: ${error.message}`);
        }
        return 0;
    }
}


/**
 * Fonction principale pour lancer la collecte sur tous les pays.
 */
async function scrapeAllTopVideos() {
    let connection;
    let totalInserted = 0;
    
    try {
        // 1. Connexion à MongoDB
        connection = await mongoose.connect(mongoURI);
        console.log('✅ MongoDB: Connexion établie pour la collecte multi-pays.');
        
        // 2. Lancement de la boucle sur tous les pays
        for (const regionCode of REGIONS_TO_SCRAPE) {
            totalInserted += await scrapeRegion(regionCode);
        }
        
        console.log(`\n--- Résultat Global ---`);
        console.log(`✅ Opération terminée. ${totalInserted} vidéos insérées au total.`);
        console.log(`✅ Coût total estimé: ${REGIONS_TO_SCRAPE.length * 5} unités.`);

    } catch (error) {
        console.error('❌ ERREUR Globale:', error.message);
    } finally {
        // Déconnexion de la base de données
        if (connection) {
             await mongoose.connection.close();
             console.log('🔗 Connexion MongoDB fermée.');
        }
    }
}

// Exécuter le script
scrapeAllTopVideos();