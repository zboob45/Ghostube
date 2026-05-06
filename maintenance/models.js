const mongoose = require('mongoose');

// Schéma pour les statistiques
const statsSchema = new mongoose.Schema({
    subscribers: { type: Number, required: true },
    video_views: { type: Number, required: true },
    socialblade_rank: { type: String, required: true },
    category_rank: { type: Number, required: true }, // Numérique pour le classement
    country_rank: { type: Number, required: true },  // Numérique pour le classement
}, { _id: false });

// Schéma principal de la chaîne YouTube
const channelSchema = new mongoose.Schema({
    // Utiliser l'URL de la chaîne comme identifiant unique
    url: { type: String, required: true, unique: true }, 
    
    // Informations de base
    username: { type: String, required: true },
    channel_name: { type: String, required: true },
    country: { type: String, required: true },
    category: { type: String, required: true },
    
    // Statistiques
    stats: statsSchema,
    
    // Ajouté pour l'étape API YouTube
    youtube_channel_id: { type: String, unique: true, sparse: true }, 

    // Date de la dernière mise à jour
    last_updated: { type: Date, default: Date.now } 
});

const Channel = mongoose.model('Channel', channelSchema);

module.exports = Channel;