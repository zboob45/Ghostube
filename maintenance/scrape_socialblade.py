import asyncio
import json
from datetime import datetime
from crawl4ai import AsyncWebCrawler
from bs4 import BeautifulSoup
import re 

# Listes des pays et catégories
countries = {
    "France": "FR", "Etats-Unis": "US", "Inde": "IN", "Bresil": "BR",
    "Royaume-Uni": "GB", "Indonesie": "ID", "Japon": "JP", "Coree du Sud": "KR",
    "Allemagne": "DE", "Mexique": "MX"
}

categories = {
    "gaming": "games", "musique": "music", "v-log": "people", 
    "reviews tech": "tech", "comedie": "comedy", "automobile": "autos",
    "mecanique": "howto", "cuisine": "food"
}

async def extract_youtube_id_fast(socialblade_url: str, crawler: AsyncWebCrawler) -> str:
    """Version rapide pour extraire l'ID YouTube"""
    if not socialblade_url:
        return None
    
    try:
        result = await crawler.arun(
            url=socialblade_url,
            bypass_cache=True,
            magic=True,
            wait_until="domcontentloaded",
            wait_for_timeout=3000
        )
        
        if result.success and result.html:
            # Chercher directement l'ID dans l'HTML avec regex
            youtube_id_matches = re.findall(r'youtube\.com/channel/(UC[\w-]{22})', result.html)
            if youtube_id_matches:
                return youtube_id_matches[0]
            
            # Chercher dans les liens
            soup = BeautifulSoup(result.html, 'html.parser')
            youtube_links = soup.find_all('a', href=lambda x: x and 'youtube.com/channel/UC' in x)
            for link in youtube_links:
                href = link.get('href')
                channel_id = href.split('/channel/')[1].split('/')[0]
                if len(channel_id) == 24:
                    return channel_id
    
    except Exception:
        pass
    
    return None

async def crawl_and_extract(url: str, crawler: AsyncWebCrawler):
    
    result = await crawler.arun(
        url=url,
        bypass_cache=True,
        magic=True,
        wait_until="networkidle", 
        wait_for_timeout=10000
    )
    
    if result.success and result.html:
        soup = BeautifulSoup(result.html, 'html.parser')
        
        page_title = soup.find('title')
        if page_title and ("404" in page_title.get_text() or "error" in page_title.get_text().lower()):
            print(f"⚠️ Page d'erreur pour {url.split('/')[-1]}")
            return []

        table = soup.find('table') 
        
        if not table:
            print(f"⚠️ Pas de tableau pour {url.split('/')[-1]}")
            return []
        
        channels = []
        rows = table.find_all('tr')
        
        print(f"   📊 Extraction des {len(rows)-1} chaînes avec IDs...")
        
        for i, row in enumerate(rows[1:]): 
            cols = row.find_all('td')
            if len(cols) >= 6: 
                
                rank_str = cols[0].get_text(strip=True)
                clean_rank = re.sub(r'[^0-9]', '', rank_str)
                
                if clean_rank and clean_rank.isdigit():
                    
                    channel_link = cols[2].find('a')
                    socialblade_url = None
                    channel_id = None
                    
                    if channel_link and channel_link.get('href'):
                        socialblade_url = f"https://socialblade.com{channel_link.get('href')}"
                        
                        # Extraire l'ID YouTube pour TOUTES les chaînes
                        channel_id = await extract_youtube_id_fast(socialblade_url, crawler)
                        if channel_id:
                            print(f"    ✅ Rang {clean_rank}: ID trouvé")
                        else:
                            print(f"    ❌ Rang {clean_rank}: ID non trouvé")
                    
                    # Nettoyage des statistiques
                    subscribers = cols[3].get_text(strip=True).replace(',', '').replace('.', '')
                    views = cols[4].get_text(strip=True).replace(',', '').replace('.', '')
                    videos = cols[5].get_text(strip=True).replace(',', '').replace('.', '')
                    
                    channels.append({
                        "rank": int(clean_rank),
                        "grade": cols[1].get_text(strip=True),
                        "name": channel_link.get_text(strip=True) if channel_link else None,
                        "socialblade_url": socialblade_url,
                        "youtube_channel_id": channel_id,
                        "subscribers": subscribers,
                        "views": views,
                        "videos": videos
                    })
                    
                    # Petite pause entre chaque chaîne
                    await asyncio.sleep(0.5)
        
        if not channels:
            print(f"⚠️ Aucune donnée pour {url.split('/')[-1]}")
            return []
        else:
             ids_trouves = sum(1 for channel in channels if channel["youtube_channel_id"])
             print(f"✅ {len(channels)} chaînes ({ids_trouves} ID YouTube) pour {url.split('/')[-1]}")
             
        return channels
        
    else:
        print(f"❌ Erreur crawl {url}: {result.error_message}")
        return []

async def main():
    data = {"last_update": datetime.now().isoformat(), "channels_by_location_and_category": {}}
    
    async with AsyncWebCrawler(
        verbose=False,
        headless=False,
        user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        browser_args=["--no-sandbox", "--disable-dev-shm-usage"]
    ) as crawler:
        
        print("--- Récupération des données SocialBlade + IDs YouTube ---")
        print("🎯 Extraction des IDs pour TOUTES les chaînes")
        print("⏰ Cela va prendre du temps...")
        
        for country_name, country_code in countries.items():
            data["channels_by_location_and_category"][country_name] = {}
            print(f"\n🚀 Pays: {country_name}")
            
            for cat_name, cat_code in categories.items():
                url = f"https://socialblade.com/youtube/lists/top/50/subscribers/{cat_code}/{country_code}"
                print(f"   📺 {cat_name}...")
                
                channels = await crawl_and_extract(url, crawler)
                data["channels_by_location_and_category"][country_name][cat_name] = channels
                
                # Pause entre les catégories
                print(f"   ⏳ Pause de 5 secondes...")
                await asyncio.sleep(5)

    # Statistiques finales
    total_chaines = 0
    total_ids = 0
    
    for country in data["channels_by_location_and_category"].values():
        for category in country.values():
            total_chaines += len(category)
            total_ids += sum(1 for channel in category if channel.get("youtube_channel_id"))

    print(f"\n🎉 RÉSULTATS FINAUX:")
    print(f"   Total chaînes: {total_chaines}")
    print(f"   IDs YouTube trouvés: {total_ids}")
    print(f"   Taux de réussite: {total_ids/total_chaines*100:.1f}%")

    # Sauvegarde
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"socialblade_ALL_IDS_{timestamp}.json"
    with open(filename, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=4)
    
    print(f"\n💾 Fichier sauvegardé: {filename}")

if __name__ == "__main__":
    asyncio.run(main())