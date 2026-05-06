const fs = require('fs');
const path = require('path');

const serverFile = 'server.js';
let content = fs.readFileSync(serverFile, 'utf8');

// 1. Ajouter CHANNELS_DB_DIR après les autres constantes
const channelsDir = `\nconst CHANNELS_DB_DIR = path.join(__dirname, "data/channels");`;

// Chercher la ligne après SOCIALBLADE_PATH
const searchLine = 'const SOCIALBLADE_PATH = path.join(';
const lines = content.split('\n');
let newLines = [];

for (let i = 0; i < lines.length; i++) {
    newLines.push(lines[i]);
    if (lines[i].includes('const SOCIALBLADE_PATH = path.join(')) {
        // Ajouter CHANNELS_DB_DIR après
        newLines.push('const CHANNELS_DB_DIR = path.join(__dirname, "data/channels");');
    }
}

// 2. Modifier la route /api/channel-videos/
const routeStart = 'app.get("/api/channel-videos/:channelId", async (req, res) => {';
const apiKeyLine = '  const apiKey = process.env.YOUTUBE_API_KEY;';

// Nouveau contenu pour la route
const newRouteContent = `app.get("/api/channel-videos/:channelId", async (req, res) => {
  const { channelId } = req.params;
  
  // ==================== VÉRIFIER D'ABORD LES DONNÉES LOCALES ====================
  try {
    console.log(\`🔍 Recherche données locales pour: \${channelId}\`);
    
    if (fs.existsSync(CHANNELS_DB_DIR)) {
      const files = fs.readdirSync(CHANNELS_DB_DIR)
        .filter(f => f.endsWith('_channels.json'));
      
      console.log(\`📁 Fichiers disponibles: \${files.length}\`);
      
      for (const file of files) {
        const filePath = path.join(CHANNELS_DB_DIR, file);
        try {
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const data = JSON.parse(fileContent);
          
          if (data.channels && data.channels[channelId]) {
            console.log(\`✅ Données locales trouvées dans \${file}\`);
            return res.json(data.channels[channelId]);
          }
        } catch (err) {
          console.log(\`❌ Erreur lecture \${file}: \${err.message}\`);
        }
      }
    }
  } catch (error) {
    console.log(\`ℹ️  Pas de données locales: \${error.message}\`);
  }
  
  // ==================== SINON UTILISER API YOUTUBE ====================
  const apiKey = process.env.YOUTUBE_API_KEY;`;

// Remplacer l'ancienne route
const oldRoutePattern = /app\.get\("\/api\/channel-videos\/:channelId", async \(req, res\) => \{[\s\S]*?const apiKey = process\.env\.YOUTUBE_API_KEY;/;
content = content.replace(oldRoutePattern, newRouteContent);

// Sauvegarder
fs.writeFileSync(serverFile, content);
console.log('✅ server.js corrigé !');
console.log('📁 CHANNELS_DB_DIR ajouté');
console.log('🔧 Route /api/channel-videos/ mise à jour');
