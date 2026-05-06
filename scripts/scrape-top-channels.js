// scripts/scrape-top-channels.js

const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs").promises;
const path = require("path");

// URL cible : Top 50 Gaming aux États-Unis
const TARGET_URL =
  "https://socialblade.com/youtube/top/category/gaming/country/us/mostsubscribed";
const OUTPUT_PATH = path.join("data", "us-gaming-ids-cache.json");
const MAX_CHANNELS = 50;

/**
 * Extrait les IDs/noms de chaînes depuis la page Social Blade.
 */
async function scrapeSocialBlade() {
  console.log(`[SCRAPER] Tentative de scraping de ${TARGET_URL}...`);
  try {
    const response = await axios.get(TARGET_URL, {
      // AJOUT DE L'AGENT UTILISATEUR pour éviter le blocage 403
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
      },
    });

    const $ = cheerio.load(response.data);
    const channelIDs = [];

    // Sélecteur pour cibler les lignes du tableau de classement
    $(".table-body > div.table-row")
      .slice(0, MAX_CHANNELS)
      .each((i, element) => {
        const $el = $(element);

        // Le lien vers la chaîne est généralement dans la deuxième colonne
        const linkElement = $el.find("div:nth-child(2) > a");

        if (linkElement.length) {
          const urlPath = linkElement.attr("href");
          let channelId = null;

          if (urlPath) {
            const parts = urlPath.split("/");
            channelId = parts[parts.length - 1];
          }

          if (channelId) {
            channelIDs.push(channelId);
          }
        }
      });

    if (channelIDs.length < 10) {
      throw new Error(
        `Moins de 10 IDs trouvés. La structure du site pourrait être cassée.`
      );
    }

    console.log(
      `[SCRAPER] ✅ ${channelIDs.length} IDs de chaînes US/Gaming récupérés.`
    );

    // Sauvegarde de la liste brute d'IDs dans un fichier de cache
    await fs.writeFile(
      OUTPUT_PATH,
      JSON.stringify({ ids: channelIDs, timestamp: new Date() }, null, 2)
    );
    return channelIDs;
  } catch (error) {
    // Le log d'erreur montre si c'est toujours une erreur 403 ou autre chose
    console.error(`[SCRAPER] ❌ ÉCHEC DU SCRAPING : ${error.message}`);
    return null; // Retourne null pour indiquer l'échec
  }
}

/**
 * Fonction de secours (Fallback) : lit le dernier fichier de cache si le scraping échoue.
 */
async function loadCachedIDs() {
  try {
    const data = await fs.readFile(OUTPUT_PATH, "utf-8");
    const parsed = JSON.parse(data);
    console.log(
      `[CACHE] Utilisation de ${
        parsed.ids.length
      } IDs du cache (MAJ: ${new Date(parsed.timestamp).toLocaleDateString()}).`
    );
    return parsed.ids;
  } catch (error) {
    console.error(
      "[CACHE] ⚠️ Le fichier cache n'existe pas ou est illisible. Retourne une liste vide."
    );
    return [];
  }
}

// Fonction principale qui gère le fallback
async function getTopChannelIDs() {
  const scrapedIDs = await scrapeSocialBlade();

  if (scrapedIDs && scrapedIDs.length > 0) {
    return scrapedIDs; // Réussite du scraping
  } else {
    return await loadCachedIDs(); // Tente de charger le cache
  }
}

module.exports = { getTopChannelIDs };
