import asyncio
import json
from datetime import datetime
from crawl4ai import AsyncWebCrawler
from bs4 import BeautifulSoup
import re 

# Listes des pays
countries = {
    "France": "FR", "Etats-Unis": "US", "Inde": "IN", "Bresil": "BR",
    "Royaume-Uni": "GB", "Indonesie": "ID", "Japon": "JP", "Coree du Sud": "KR",
    "Allemagne": "DE", "Mexique": "MX"
}

# Listes des catégories
categories = {
    "gaming": "games", 
    "musique": "music", 
    "v-log": "people", 
    "reviews tech": "tech", 
    "comedie": "comedy", 
    "automobile": "autos",
    "mecanique": "howto", 
}

async def crawl_and_extract(url: str, crawler: AsyncWebCrawler):
    
    result = await crawler.arun(
        url=url,
        bypass_cache=True,
        magic=True,
        wait_until="networkidle", 
        wait_for_timeout=5000 
    )
    
    channels = []
    
    if result.success and result.html:
        soup = BeautifulSoup(result.html, 'html.parser')
        
        table = soup.find('table') 
        
        if table:
            rows = table.find_all('tr')
            
            for row in rows[1:]: 
                cols = row.find_all('td')
                if len(cols) >= 6: 
                    
                    rank_str = cols[0].get_text(strip=True)
                    clean_rank = re.sub(r'[^0-9]', '', rank_str)
                    
                    if clean_rank and clean_rank.isdigit():
                        
                        channel_link = cols[2].find('a')
                        youtube_id = None
                        official_url = None
                        href = None
                        
                        if channel_link and channel_link.get('href'):
                            href = channel_link.get('href')

                            # Format: /channel/XXXXX
                            match = re.search(r"/channel/([^/]+)", href)
                            if match:
                                youtube_id = match.group(1)
                                official_url = f"https://www.youtube.com/channel/{youtube_id}"
                            else:
                                # Format: /user/XXXXX ou /c/XXXXX
                                match = re.search(r"/(?:user|c)/([^/]+)", href)
                                if match:
                                    youtube_id = match.group(1)
                                    official_url = f"https://www.youtube.com/@{youtube_id}"

                        subscribers = cols[3].get_text(strip=True).replace(',', '').replace('.', '')
                        views = cols[4].get_text(strip=True).replace(',', '').replace('.', '')
                        videos = cols[5].get_text(strip=True).replace(',', '').replace('.', '')
                        
                        channels.append({
                            "rank": int(clean_rank),
                            "grade": cols[1].get_text(strip=True),
                            "name": channel_link.get_text(strip=True) if channel_link else None,
                            "channel_url": f"https://socialblade.com{href}" if href else None,
                            "youtube_id": youtube_id,
                            "youtube_url_official": official_url,
                            "subscribers": subscribers,
                            "views": views,
                            "videos": videos
                        })
        
        category_id = url.split('/')[-2]
        country_code = url.split('/')[-1]
        
        if len(channels) == 0:
            print(f"⚠️ ZÉRO RÉSULTAT: Aucune chaîne trouvée pour {category_id}/{country_code}.")
        else:
            print(f"✅ SUCCÈS: {len(channels)} chaînes extraites pour {category_id}/{country_code}.")
             
        return channels
        
    else:
        print(f"Erreur lors du crawl de {url}: {result.error_message or 'HTML vide ou non réussi'}")
        return []

async def main():
    data = {"last_update": datetime.now().isoformat(), "channels_by_location_and_category": {}}
    
    async with AsyncWebCrawler(
        verbose=True, 
        headless=True, 
        user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
    ) as crawler:
        
        print("--- Démarrage du Crawl ---")
        
        for country_name, country_code in countries.items():
            data["channels_by_location_and_category"][country_name] = {}
            print(f"\n🚀 Démarrage pour le pays: **{country_name}**")
            
            for cat_name, cat_code in categories.items():
                url = f"https://socialblade.com/youtube/lists/top/50/subscribers/{cat_code}/{country_code}"
                print(f" -> Crawling {cat_name}...")
                
                channels = await crawl_and_extract(url, crawler)
                data["channels_by_location_and_category"][country_name][cat_name] = channels
                
                await asyncio.sleep(5) 

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"socialblade_data_{timestamp}.json"
    
    with open(filename, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=4)
    
    print(f"\n✅ Terminé. Données sauvegardées dans le fichier: **{filename}**")

if __name__ == "__main__":
    asyncio.run(main())
