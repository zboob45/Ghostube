# socialblade_scraper.py
import asyncio
import json
import os
from datetime import datetime
from crawl4ai import AsyncWebCrawler
from bs4 import BeautifulSoup
import re 
import random
import time

# Configuration complète
COUNTRIES = {
    "FR": "France", "US": "Etats-Unis", "IN": "Inde", "BR": "Bresil",
    "GB": "Royaume-Uni", "ID": "Indonesie", "JP": "Japon", "KR": "Coree du Sud",
    "DE": "Allemagne", "MX": "Mexique"
}

CATEGORIES = {
    "gaming": "games", "musique": "music", "v-log": "people", 
    "tech": "tech", "comedie": "comedy", "cars": "autos",
    "mecanique": "howto", "food": "food"
}

DB_FILE = "youtube_channels_db.json"

class YouTubeChannelDB:
    def __init__(self, db_file=DB_FILE):
        self.db_file = db_file
        self.data = self._load_database()
    
    def _load_database(self):
        if os.path.exists(self.db_file):
            with open(self.db_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
                print(f"📂 Base chargée: {len(data.get('channels', []))} chaînes")
                return data
        else:
            print("🆕 Nouvelle base de données")
            return {
                "created_at": datetime.now().isoformat(),
                "last_updated": datetime.now().isoformat(),
                "channels": []
            }
    
    def save_database(self):
        self.data["last_updated"] = datetime.now().isoformat()
        with open(self.db_file, 'w', encoding='utf-8') as f:
            json.dump(self.data, f, ensure_ascii=False, indent=4)
        print(f"💾 Sauvegardé: {len(self.data['channels'])} chaînes")
    
    def channel_exists(self, channel_id, country, category):
        """Vérifie si une chaîne existe déjà pour ce pays/catégorie"""
        for channel in self.data["channels"]:
            if (channel.get("youtube_channel_id") == channel_id and 
                channel.get("country") == country and 
                channel.get("category") == category):
                return True
        return False
    
    def add_channel(self, channel_data):
        """Ajoute une chaîne si elle n'existe pas déjà"""
        if not self.channel_exists(channel_data["youtube_channel_id"], 
                                 channel_data["country"], 
                                 channel_data["category"]):
            self.data["channels"].append(channel_data)
            return True
        return False

async def extract_youtube_id_fast(socialblade_url: str, crawler: AsyncWebCrawler) -> str:
    """Extrait l'ID YouTube depuis SocialBlade"""
    if not socialblade_url:
        return None
    
    try:
        result = await crawler.arun(
            url=socialblade_url,
            bypass_cache=True,
            magic=False,
            wait_until="load",
            wait_for_timeout=2000
        )
        
        if result.success and result.html:
            youtube_id_matches = re.findall(r'youtube\.com/channel/(UC[\w-]{22})', result.html)
            return youtube_id_matches[0] if youtube_id_matches else None
    
    except Exception:
        pass
    
    return None

async def full_power_scraping():
    """Scraping complet des 10 pays × 8 catégories"""
    
    db = YouTubeChannelDB()
    
    print("💪 DÉMARRAGE DU SCRAPING COMPLET")
    print(f"🎯 OBJECTIF: {len(COUNTRIES)} pays × {len(CATEGORIES)} catégories")
    
    new_channels_found = 0
    session_start = time.time()
    
    async with AsyncWebCrawler(verbose=False, headless=True) as crawler:
        
        total_combinations = len(COUNTRIES) * len(CATEGORIES)
        combinations_processed = 0
        
        for country_code, country_name in COUNTRIES.items():
            print(f"\n🌍 {country_name} ({country_code})")
            
            for cat_frontend, cat_socialblade in CATEGORIES.items():
                combinations_processed += 1
                progress = (combinations_processed / total_combinations) * 100
                
                print(f"   📺 [{combinations_processed}/{total_combinations}] {progress:.1f}% - {cat_frontend}")
                
                # URL SocialBlade
                url = f"https://socialblade.com/youtube/lists/top/50/subscribers/{cat_socialblade}/{country_code}"
                
                try:
                    result = await crawler.arun(
                        url=url,
                        bypass_cache=True,
                        magic=True,
                        wait_until="networkidle",
                        wait_for_timeout=10000
                    )
                    
                    if not result.success:
                        print(f"      ❌ Échec du crawl")
                        continue
                    
                    soup = BeautifulSoup(result.html, 'html.parser')
                    table = soup.find('table')
                    
                    if not table:
                        print(f"      ❌ Pas de tableau")
                        continue
                    
                    # Extraction des 50 chaînes
                    rows = table.find_all('tr')
                    category_new_channels = 0
                    
                    for i, row in enumerate(rows[1:]):  # Skip header
                        cols = row.find_all('td')
                        if len(cols) >= 6:
                            rank_str = cols[0].get_text(strip=True)
                            clean_rank = re.sub(r'[^0-9]', '', rank_str)
                            
                            if clean_rank and clean_rank.isdigit():
                                channel_link = cols[2].find('a')
                                if not channel_link:
                                    continue
                                
                                socialblade_url = f"https://socialblade.com{channel_link.get('href')}"
                                channel_id = await extract_youtube_id_fast(socialblade_url, crawler)
                                
                                if channel_id:
                                    channel_data = {
                                        "rank": int(clean_rank),
                                        "title": channel_link.get_text(strip=True),  # Nom de la chaîne
                                        "channel": channel_link.get_text(strip=True),  # Même que title pour compatibilité
                                        "youtube_channel_id": channel_id,
                                        "country": country_code,  # FR, US, etc.
                                        "category": cat_frontend,  # gaming, musique, etc.
                                        "subscribers": cols[3].get_text(strip=True),
                                        "views": cols[4].get_text(strip=True),
                                        "videos": cols[5].get_text(strip=True),
                                        "thumbnail": f"https://yt3.ggpht.com/ytc/{channel_id}=s800-c-k-c0x00ffffff-no-rj",  # Thumbnail YouTube
                                        "scraped_at": datetime.now().isoformat()
                                    }
                                    
                                    if db.add_channel(channel_data):
                                        new_channels_found += 1
                                        category_new_channels += 1
                                
                                # Pause toutes les 5 chaînes
                                if i % 5 == 0:
                                    await asyncio.sleep(1)
                    
                    print(f"      ✅ {category_new_channels} nouvelles chaînes")
                    
                    # Sauvegarde toutes les 3 catégories
                    if combinations_processed % 3 == 0:
                        db.save_database()
                
                except Exception as e:
                    print(f"      ❌ Erreur: {e}")
                
                # Pause entre catégories
                await asyncio.sleep(random.randint(5, 10))
    
    # Finalisation
    db.save_database()
    duration = (time.time() - session_start) / 60
    
    print(f"\n🎉 SCRAPING TERMINÉ!")
    print(f"📊 Nouvelles chaînes: {new_channels_found}")
    print(f"📊 Total en base: {len(db.data['channels'])}")
    print(f"⏱️  Durée: {duration:.1f} minutes")
    
    return new_channels_found

def export_for_api():
    """Exporte les données pour l'API"""
    db = YouTubeChannelDB()
    
    # Structure pour l'API
    api_data = {
        "exported_at": datetime.now().isoformat(),
        "total_channels": len(db.data["channels"]),
        "data": db.data["channels"]
    }
    
    export_file = "api_data.json"
    with open(export_file, 'w', encoding='utf-8') as f:
        json.dump(api_data, f, ensure_ascii=False, indent=2)
    
    print(f"📤 Export API: {export_file}")
    return export_file

if __name__ == "__main__":
    print("🚀 SOCIALBLADE SCRAPER - CONNECTÉ AU FRONTEND")
    asyncio.run(full_power_scraping())
    export_for_api()