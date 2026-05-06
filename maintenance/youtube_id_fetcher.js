require('dotenv').config({ path: '../.env' }); // Charge les variables du fichier .env à la racine

const mongoose = require('mongoose');
const axios = require('axios');
const Channel = require('./models'); // Utilise le modèle Channel existant

// ===========================================
// CONFIGURATION 
// ===========================================
const MONGODB_URI = 'mongodb://localhost:27017/ghostube_db'; 

// Récupère la clé API de l'environnement (fichier .env ou shell)
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY; 
// ===========================================

async function fetchAndUpdateChannelIds() {
    if (!YOUTUBE_API_KEY) {
        console.error("ERREUR: La variable d'environnement YOUTUBE_API_KEY n'est pas définie. Veuillez la définir dans votre .env.");
        return;
    }
    
    console.log('START: Connexion à MongoDB pour récupérer les IDs YouTube...');
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('SUCCESS: Connexion établie.');
    } catch (error) {
        console.error('ERROR: Échec de la connexion à MongoDB.', error.message);
        return; 
    }

    // Récupérer uniquement les chaînes qui n'ont PAS encore d'ID YouTube
    const channelsWithoutId = await Channel.find({ 
        $or: [
            { youtube_channel_id: { $exists: false } }, 
            { youtube_channel_id: null }
        ]
    }).limit(2000); // Limite le traitement à 2000 chaînes pour cette exécution (pour les quotas)

    console.log(`INFO: ${channelsWithoutId.length} chaînes à traiter.`);

    for (const channel of channelsWithoutId) {
        try {
            let channelFound = false;
            
            // TENTATIVE 1: Recherche par nom d'utilisateur exact (méthode rapide)
            // Utilisée si l'URL Social Blade avait le format /user/
            if (channel.url && channel.url.includes('/user/')) {
                const apiUrl = `https://www.googleapis.com/youtube/v3/channels?part=id&forUsername=${channel.username}&key=${YOUTUBE_API_KEY}`;
                const response = await axios.get(apiUrl);

                if (response.data.items.length > 0) {
                    channel.youtube_channel_id = response.data.items[0].id;
                    channelFound = true;
                    console.log(`SUCCESS: ID pour ${channel.username} trouvé via forUsername.`);
                }
            }
            
            // TENTATIVE 2: Recherche générique par nom de chaîne (plus lente, mais nécessaire pour les formats /c/ ou /channel/)
            if (!channelFound) {
                 const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(channel.username)}&type=channel&maxResults=1&key=${YOUTUBE_API_KEY}`;
                 const searchResponse = await axios.get(searchUrl);

                 if (searchResponse.data.items.length > 0) {
                     channel.youtube_channel_id = searchResponse.data.items[0].id.channelId;
                     channelFound = true;
                     console.log(`SUCCESS: ID pour ${channel.username} trouvé via recherche.`);
                 }
            }
            
            if (channelFound) {
                await channel.save();
            } else {
                 console.log(`WARN: ID non trouvé pour ${channel.username}.`);
            }
            
            // Délai pour respecter les quotas de l'API (important)
            await new Promise(resolve => setTimeout(resolve, 50)); 
            
        } catch (error) {
            console.error(`ERROR: Échec de l'appel API pour ${channel.username}. Code: ${error.response ? error.response.status : error.message}`);
            // Délai plus long en cas d'erreur ou d'atteinte du quota
            await new Promise(resolve => setTimeout(resolve, 500)); 
        }
    }

    console.log('SUCCESS: Mise à jour des IDs YouTube terminée.');
    await mongoose.disconnect();
}

fetchAndUpdateChannelIds();