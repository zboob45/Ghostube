const puppeteer = require("puppeteer");
const fs = require("fs");

const countries = {
  France: "FR",
  "Etats-Unis": "US",
  Inde: "IN",
  Bresil: "BR",
  "Royaume-Uni": "GB",
  Indonesie: "ID",
  Japon: "JP",
  "Coree du Sud": "KR",
  Allemagne: "DE",
  Mexique: "MX",
};

const categories = {
  gaming: "games",
  musique: "music",
  "v-log": "people",
  "reviews tech": "tech",
  comedie: "comedy",
  automobile: "autos",
  mecanique: "howto",
  cuisine: "food",
};

async function crawlWithPuppeteer(url, page) {
  try {
    await page.goto(url, {
      waitUntil: "networkidle2",
      timeout: 30000,
    });

    // Vérifier les pages d'erreur
    const pageTitle = await page.title();
    if (
      pageTitle.includes("404") ||
      pageTitle.toLowerCase().includes("error")
    ) {
      console.log(`⚠️ Page d'erreur: ${url.split("/").pop()}`);
      return [];
    }

    // Attendre que le tableau soit chargé
    await page.waitForSelector("table", { timeout: 10000 });

    const channels = await page.evaluate(() => {
      const table = document.querySelector("table");
      if (!table) return [];

      const rows = table.querySelectorAll("tr");
      const results = [];

      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i].querySelectorAll("td");
        if (cols.length >= 6) {
          const rankText = cols[0].textContent.trim();
          const cleanRank = rankText.replace(/[^0-9]/g, "");

          if (cleanRank && !isNaN(cleanRank)) {
            const channelLink = cols[2].querySelector("a");

            const subscribers = cols[3].textContent.trim().replace(/[,.]/g, "");
            const views = cols[4].textContent.trim().replace(/[,.]/g, "");
            const videos = cols[5].textContent.trim().replace(/[,.]/g, "");

            results.push({
              rank: parseInt(cleanRank),
              grade: cols[1].textContent.trim(),
              name: channelLink ? channelLink.textContent.trim() : null,
              channel_url:
                channelLink && channelLink.href ? channelLink.href : null,
              subscribers: subscribers,
              views: views,
              videos: videos,
            });
          }
        }
      }
      return results;
    });

    console.log(`✅ ${channels.length} chaînes pour ${url.split("/").pop()}`);
    return channels;
  } catch (error) {
    console.log(`❌ Erreur sur ${url.split("/").pop()}: ${error.message}`);
    return [];
  }
}

async function main() {
  const browser = await puppeteer.launch({
    headless: false,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const page = await browser.newPage();
  await page.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
  );

  const data = {
    last_update: new Date().toISOString(),
    channels_by_location_and_category: {},
  };

  console.log("--- ATTENTION : Le navigateur Chromium est ouvert ---");

  try {
    for (const [countryName, countryCode] of Object.entries(countries)) {
      data.channels_by_location_and_category[countryName] = {};
      console.log(`\n🚀 Démarrage pour: ${countryName}`);

      for (const [catName, catCode] of Object.entries(categories)) {
        const url = `https://socialblade.com/youtube/lists/top/50/subscribers/${catCode}/${countryCode}`;
        console.log(` -> Crawling ${catName}...`);

        const channels = await crawlWithPuppeteer(url, page);
        data.channels_by_location_and_category[countryName][catName] = channels;

        // Pause entre les requêtes
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  } finally {
    await browser.close();
  }

  // Sauvegarde
  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .split("T")[0];
  const filename = `socialblade_data_${timestamp}.json`;
  fs.writeFileSync(filename, JSON.stringify(data, null, 4), "utf8");
  console.log(`\n✅ Terminé. Fichier: ${filename}`);
}

main().catch(console.error);
