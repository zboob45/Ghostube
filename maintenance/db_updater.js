const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const Channel = require('./models'); // Importe le modèle

// ===========================================
// CONFIGURATION À MODIFIER !
// ===========================================
// Changez l'URL si votre instance MongoDB n'est pas sur localhost
const MONGODB_URI = 'mongodb://localhost:27017/ghostube_db'; 
// Nom du fichier de sortie du scraper
const INPUT_FILE = path.join(__dirname, 'socialblade_data_latest.json');
// ===========================================

async function updateDatabase() {
    console.log('START: Connexion à la base de données MongoDB...');
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('SUCCESS: Connexion établie.');
    } catch (error) {
        console.error('ERROR: Échec de la connexion à MongoDB.', error.message);
        return; 
    }

    // 1. Lecture du fichier JSON
    let rawData;
    try {
        rawData = fs.readFileSync(INPUT_FILE, 'utf-8');
    } catch (error) {
        console.error(`ERROR: Le fichier de données JSON est introuvable ou illisible: ${INPUT_FILE}`, error.message);
        await mongoose.disconnect();
        return;
    }

    const data = JSON.parse(rawData);
    const channelsToUpdate = data.channels;

    if (!channelsToUpdate || channelsToUpdate.length === 0) {
        console.log('INFO: Aucune donnée de chaîne à mettre à jour. Terminé.');
        await mongoose.disconnect();
        return;
    }

    console.log(`INFO: Tentative de mise à jour de ${channelsToUpdate.length} chaînes.`);

    // 2. Mise à jour des documents (Upsert)
    let successCount = 0;
    let failCount = 0;
    
    for (const channelData of channelsToUpdate) {
        
        // Nettoyage et conversion des stats pour le modèle
        const subscribersValue = parseInt(channelData.subscribers.replace(/[^0-9]/g, ''), 10);
        const viewsValue = parseInt(channelData.views.replace(/[^0-9]/g, ''), 10);
        
        if (!channelData.url || !channelData.username || isNaN(subscribersValue) || isNaN(viewsValue)) {
             console.warn(`WARN: Chaîne ignorée (données incomplètes): ${channelData.username || 'Inconnu'}`);
             failCount++;
             continue; 
        }

        // Préparation des données pour l'upsert
        const updateDoc = {
            $set: {
                username: channelData.username,
                channel_name: channelData.username, // Nom d'utilisateur utilisé comme nom de chaîne
                country: channelData.country,
                category: channelData.category,
                stats: {
                    subscribers: subscribersValue,
                    video_views: viewsValue,
                    socialblade_rank: channelData.grade, 
                    category_rank: channelData.rank, 
                    country_rank: channelData.rank, 
                },
                last_updated: new Date()
            }
        };

        try {
            await Channel.updateOne(
                { url: channelData.url }, // Filtre : Recherche par URL
                updateDoc, 
                { upsert: true } // Crée ou met à jour
            );
            successCount++;
        } catch (error) {
            console.error(`ERROR: Échec de l'upsert pour la chaîne ${channelData.username}:`, error.message);
            failCount++;
        }
    }

    console.log(`SUCCESS: Mise à jour terminée. ${successCount} succès, ${failCount} échecs.`);
    await mongoose.disconnect();
}

updateDatabase();