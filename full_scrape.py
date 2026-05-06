#!/usr/bin/env python3
# full_scrape.py - Premier scraping COMPLET de toutes les chaînes
import json
import os
import sys
import time
from datetime import datetime
from pathlib import Path
import googleapiclient.discovery
from googleapiclient.errors import HttpError
import logging

# ==================== CHARGEMENT .env ====================
from dotenv import load_dotenv
load_dotenv()

# ==================== CONFIGURATION MAX ====================
API_KEY = os.getenv("YOUTUBE_API_KEY")

# VÉRIFICATION IMMÉDIATE (AJOUT CRITIQUE)
if not API_KEY:
    print("❌ ERREUR CRITIQUE: Clé API YouTube non trouvée!", file=sys.stderr)
    print(f"   Dossier: {os.path.abspath('.')}", file=sys.stderr)
    if os.path.exists('.env'):
        with open('.env', 'r') as f:
            content = f.read()
            print(f"   .env trouvé ({len(content)} chars)", file=sys.stderr)
    else:
        print("   .env NON TROUVÉ", file=sys.stderr)
    sys.exit(1)

print(f"✅ Clé API chargée: {API_KEY[:20]}...", file=sys.stderr)

SOCIALBLADE_PATH = "maintenance/youtube_channels_FULL_DB.json"
CHANNELS_DB_DIR = "data/channels"
LOG_FILE = "logs/full_scrape.log"

# CONFIG MAXIMUM POUR PREMIER SCRAPING
MAX_VIDEOS_PER_CHANNEL = 10          # Max 50 vidéos par chaîne (au lieu de 10)
ALL_COUNTRIES = ["FR", "US", "DE", "GB", "MX", "BR", "JP", "IN", "ID", "KR"]
MAX_CHANNELS_PER_COUNTRY = 30       # 100 meilleures chaînes par pays
REQUEST_DELAY = 2.0                  # Délai réduit pour aller plus vite
BATCH_SIZE = 10                      # Traiter les vidéos par lots de 50

# ==================== SETUP LOGGING ====================
Path("logs").mkdir(exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(LOG_FILE, encoding='utf-8'),
        logging.StreamHandler()
    ]
)
log = logging.getLogger(__name__)

# ==================== FONCTIONS ====================
def load_socialblade_data():
    """Charge les données SocialBlade"""
    try:
        with open(SOCIALBLADE_PATH, 'r', encoding='utf-8') as f:
            data = json.load(f)
        total = len(data.get('known_channels', {}))
        log.info(f"✅ SocialBlade chargé: {total} chaînes")
        return data
    except Exception as e:
        log.error(f"❌ Erreur chargement SocialBlade: {e}")
        return None

def get_country_channels(data, country_code):
    """Récupère TOUTES les chaînes d'un pays"""
    country_channels = []
    
    for channel_id, channel_data in data.get("known_channels", {}).items():
        country = channel_data.get("country", "").upper().strip()
        
        # Mapping exhaustif
        country_map = {
            "FRANCE": "FR", "FR": "FR", "FRA": "FR",
            "UNITED STATES": "US", "USA": "US", "US": "US", "U.S.": "US",
            "DEUTSCHLAND": "DE", "GERMANY": "DE", "DE": "DE", "GER": "DE",
            "UNITED KINGDOM": "GB", "UK": "GB", "GB": "GB", "ENGLAND": "GB",
            "MÉXICO": "MX", "MEXICO": "MX", "MX": "MX", "MEX": "MX",
            "BRASIL": "BR", "BRAZIL": "BR", "BR": "BR", "BRA": "BR",
            "日本": "JP", "JAPAN": "JP", "JP": "JP", "JPN": "JP",
            "भारत": "IN", "INDIA": "IN", "IN": "IN", "IND": "IN",
            "INDONESIA": "ID", "ID": "ID", "INA": "ID",
            "대한민국": "KR", "SOUTH KOREA": "KR", "KOREA": "KR", "KR": "KR", "KOR": "KR"
        }
        
        mapped_country = country_map.get(country, country)
        if mapped_country == country_code:
            # Convertir les abonnés
            rank = channel_data.get("rank", 9999)
            subs = channel_data.get("subscribers", 0)
            try:
                if isinstance(subs, str):
                    subs_clean = subs.upper().replace(",", "").replace(" ", "")
                    if subs_clean.endswith("K"):
                        subs_num = float(subs_clean[:-1]) * 1000
                    elif subs_clean.endswith("M"):
                        subs_num = float(subs_clean[:-1]) * 1000000
                    elif subs_clean.endswith("B"):
                        subs_num = float(subs_clean[:-1]) * 1000000000
                    else:
                        subs_num = float(subs_clean) if subs_clean.replace(".", "").isdigit() else 0
                else:
                    subs_num = float(subs) if subs else 0
            except:
                subs_num = 0
            
            priority_score = (1000 - min(rank, 999)) + (subs_num / 1000000)
            country_channels.append((priority_score, channel_id, channel_data))
    
    # Trier par priorité (meilleures chaînes en premier)
    country_channels.sort(key=lambda x: x[0], reverse=True)
    
    # Prendre les MAX_CHANNELS_PER_COUNTRY meilleures
    result = [(cid, cdata) for _, cid, cdata in country_channels[:MAX_CHANNELS_PER_COUNTRY]]
    log.info(f"📊 {country_code}: {len(result)} chaînes sélectionnées")
    return result

def convert_youtube_duration(duration_str):
    """Convertit PT1H23M45S en secondes"""
    if not duration_str:
        return 0
    
    import re
    match = re.match(r'PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', duration_str)
    if not match:
        return 0
    
    hours = int(match.group(1) or 0)
    minutes = int(match.group(2) or 0)
    seconds = int(match.group(3) or 0)
    return hours * 3600 + minutes * 60 + seconds

def get_channel_videos_batch(youtube, channel_id, max_results=MAX_VIDEOS_PER_CHANNEL):
    """Récupère MAXIMUM de vidéos par chaîne (optimisé)"""
    try:
        videos = []
        next_page_token = None
        
        # Récupérer par pages de 50 jusqu'à max_results
        while len(videos) < max_results:
            remaining = max_results - len(videos)
            page_size = min(50, remaining)
            
            # 1. Rechercher les vidéos
            search_request = youtube.search().list(
                part="snippet",
                channelId=channel_id,
                maxResults=page_size,
                order="date",
                type="video",
                pageToken=next_page_token,
                fields="items(id(videoId),snippet(title,thumbnails,publishedAt)),nextPageToken"
            )
            search_response = search_request.execute()
            
            if not search_response.get("items"):
                break
            
            # 2. Collecter les IDs
            video_ids = [item["id"]["videoId"] for item in search_response["items"]]
            
            # 3. Récupérer les détails en BATCH (50 par requête)
            for i in range(0, len(video_ids), BATCH_SIZE):
                batch_ids = video_ids[i:i+BATCH_SIZE]
                
                videos_request = youtube.videos().list(
                    part="contentDetails,statistics,snippet",
                    id=",".join(batch_ids),
                    fields="items(id,contentDetails/duration,statistics/viewCount,snippet(title))"
                )
                videos_response = videos_request.execute()
                
                # 4. Associer avec les données de search
                for item in videos_response.get("items", []):
                    # Trouver l'item correspondant dans search
                    search_item = next(
                        (si for si in search_response["items"] if si["id"]["videoId"] == item["id"]),
                        None
                    )
                    
                    if search_item:
                        duration = convert_youtube_duration(
                            item.get("contentDetails", {}).get("duration", "")
                        )
                        
                        # FILTRER POUR GARDER UNIQUEMENT LES YOUTUBE SHORTS (≤60 secondes)
                        if duration >= 61:  # ≥60 secondes = vidéo longue, on ignore
                            continue
                        
                        videos.append({
                            "videoId": item["id"],
                            "title": search_item["snippet"]["title"],
                            "thumbnail": search_item["snippet"]["thumbnails"].get("high", {}).get("url", ""),
                            "duration": duration,
                            "viewCount": int(item.get("statistics", {}).get("viewCount", 0)),
                            "publishedAt": search_item["snippet"]["publishedAt"]
                        })
            
            # Vérifier s'il y a une page suivante
            next_page_token = search_response.get("nextPageToken")
            if not next_page_token or len(videos) >= max_results:
                break
            
            # Petite pause entre les pages
            time.sleep(0.5)
        
        log.info(f"    📹 {channel_id}: {len(videos)} vidéos récupérées")
        return videos[:max_results]  # Limiter au max demandé
        
    except HttpError as e:
        if e.resp.status == 403:
            log.error(f"    ❌ QUOTA DÉPASSÉ pour {channel_id}")
            raise  # Propager pour arrêter le scraping
        else:
            log.error(f"    ❌ Erreur API pour {channel_id}: {e}")
        return []
    except Exception as e:
        log.error(f"    ❌ Erreur inattendue pour {channel_id}: {e}")
        return []

def scrape_country_complete(youtube, socialblade_data, country_code):
    """Scrappe COMPLÈTEMENT un pays"""
    log.info(f"\n{'='*60}")
    log.info(f"🌍 DÉBUT SCRAPING COMPLET: {country_code}")
    log.info(f"{'='*60}")
    
    start_time = time.time()
    country_channels = get_country_channels(socialblade_data, country_code)
    
    if not country_channels:
        log.warning(f"⚠️ Aucune chaîne trouvée pour {country_code}")
        return {}
    
    country_data = {}
    channels_scraped = 0
    total_videos = 0
    quota_issues = False
    
    for idx, (channel_id, channel_info) in enumerate(country_channels, 1):
        try:
            channel_name = channel_info.get('name', 'Unknown')[:30]
            log.info(f"  [{idx}/{len(country_channels)}] {channel_name}")
            
            # Récupérer MAXIMUM de vidéos
            videos = get_channel_videos_batch(youtube, channel_id, MAX_VIDEOS_PER_CHANNEL)
            
            if videos:
                country_data[channel_id] = {
                    "channel": {
                        "title": channel_info.get("name", ""),
                        "subscribers": channel_info.get("subscribers", 0),
                        "videoCount": channel_info.get("videos", 0),
                        "thumbnail": channel_info.get("thumbnail", ""),
                        "country": country_code,
                        "rank": channel_info.get("rank", 9999)
                    },
                    "videos": videos,
                    "last_updated": datetime.now().isoformat(),
                    "total_videos": len(videos)
                }
                channels_scraped += 1
                total_videos += len(videos)
            
            # Délai intelligent (plus long si quota risque)
            time.sleep(REQUEST_DELAY)
            
            # Pause toutes les 10 chaînes
            if idx % 10 == 0:
                pause = 5
                log.info(f"    ⏸️  Pause de {pause}s...")
                time.sleep(pause)
                
        except HttpError as e:
            if e.resp.status == 403:
                log.error(f"    🚨 QUOTA API DÉPASSÉ - Arrêt du scraping {country_code}")
                quota_issues = True
                break
        except Exception as e:
            log.error(f"    ❌ Erreur sur {channel_id}: {e}")
            continue
    
    elapsed = time.time() - start_time
    log.info(f"✅ {country_code} TERMINÉ: {channels_scraped}/{len(country_channels)} chaînes")
    log.info(f"   📹 {total_videos} vidéos | ⏱️  {elapsed:.1f}s")
    
    if quota_issues:
        log.warning(f"⚠️  Scraping {country_code} interrompu (quota)")
    
    return country_data

def save_country_data(country_code, data):
    """Sauvegarde les données d'un pays"""
    Path(CHANNELS_DB_DIR).mkdir(exist_ok=True)
    
    filename = f"{CHANNELS_DB_DIR}/{country_code}_channels.json"
    output = {
        "country": country_code,
        "last_updated": datetime.now().isoformat(),
        "total_channels": len(data),
        "total_videos": sum(len(c.get("videos", [])) for c in data.values()),
        "channels": data
    }
    
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    
    log.info(f"💾 Données sauvegardées: {filename} ({len(data)} chaînes)")
    return filename

def merge_all_countries():
    """Fusionne TOUS les fichiers pays en DB principale"""
    log.info("\n" + "="*60)
    log.info("📦 FUSION DE TOUTES LES DONNÉES")
    log.info("="*60)
    
    main_db = {}
    all_files = []
    
    for country in ALL_COUNTRIES:
        filename = f"{CHANNELS_DB_DIR}/{country}_channels.json"
        if os.path.exists(filename):
            try:
                with open(filename, 'r', encoding='utf-8') as f:
                    country_data = json.load(f)
                
                # Ajouter toutes les chaînes
                for channel_id, channel_info in country_data.get("channels", {}).items():
                    main_db[channel_id] = channel_info
                
                all_files.append(filename)
                log.info(f"  ✅ {country}: {len(country_data.get('channels', {}))} chaînes")
                
            except Exception as e:
                log.error(f"  ❌ Erreur lecture {filename}: {e}")
        else:
            log.warning(f"  ⚠️  Fichier manquant: {filename}")
    
    # Sauvegarder DB principale
    main_filename = "data/channels_db.json"
    output = {
        "last_updated": datetime.now().isoformat(),
        "total_channels": len(main_db),
        "total_videos": sum(len(c.get("videos", [])) for c in main_db.values()),
        "countries_covered": [f for f in all_files],
        "channels": main_db
    }
    
    with open(main_filename, 'w', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    
    log.info(f"\n🎉 DB PRINCIPALE CRÉÉE: {main_filename}")
    log.info(f"📊 Statistiques finales:")
    log.info(f"   • Chaînes totales: {len(main_db)}")
    log.info(f"   • Vidéos totales: {output['total_videos']}")
    log.info(f"   • Pays couverts: {len(all_files)}")
    
    return main_filename

# ==================== POINT D'ENTRÉE ====================
if __name__ == "__main__":
    log.info("🚀 DÉMARRAGE DU SCRAPING COMPLET")
    log.info(f"📅 {datetime.now().strftime('%A %d %B %Y %H:%M')}")
    log.info(f"🌍 Pays à scraper: {', '.join(ALL_COUNTRIES)}")
    log.info(f"📹 Vidéos/chaîne: {MAX_VIDEOS_PER_CHANNEL}")
    log.info(f"👥 Chaînes/pays: {MAX_CHANNELS_PER_COUNTRY}")
    
    # Charger SocialBlade
    socialblade_data = load_socialblade_data()
    if not socialblade_data:
        sys.exit(1)
    
    # Initialiser API YouTube
    try:
        youtube = googleapiclient.discovery.build("youtube", "v3", developerKey=API_KEY)
        log.info("✅ API YouTube initialisée")
    except Exception as e:
        log.error(f"❌ Erreur initialisation API: {e}")
        sys.exit(1)
    
    # Scraper chaque pays
    scraped_countries = []
    global_start = time.time()
    
    for country in ALL_COUNTRIES:
        country_start = time.time()
        
        try:
            country_data = scrape_country_complete(youtube, socialblade_data, country)
            
            if country_data:
                filename = save_country_data(country, country_data)
                scraped_countries.append(filename)
            else:
                log.warning(f"⚠️ Aucune donnée pour {country}")
                
        except Exception as e:
            log.error(f"❌ Erreur scraping {country}: {e}")
            continue
        
        country_elapsed = time.time() - country_start
        log.info(f"⏱️  Temps {country}: {country_elapsed:.1f}s")
        
        # Grande pause entre pays pour éviter quota
        if country != ALL_COUNTRIES[-1]:  # Pas après le dernier
            pause = 30
            log.info(f"⏸️  Pause de {pause}s avant prochain pays...")
            time.sleep(pause)
    
    # Fusionner toutes les données
    if scraped_countries:
        merge_all_countries()
        
        total_elapsed = time.time() - global_start
        hours = int(total_elapsed // 3600)
        minutes = int((total_elapsed % 3600) // 60)
        seconds = int(total_elapsed % 60)
        
        log.info(f"\n{'='*60}")
        log.info(f"🎉 SCRAPING COMPLET TERMINÉ !")
        log.info(f"{'='*60}")
        log.info(f"⏱️  Temps total: {hours}h {minutes}m {seconds}s")
        log.info(f"🌍 Pays scrappés: {len(scraped_countries)}/{len(ALL_COUNTRIES)}")
        log.info(f"💾 Données dans: data/channels_db.json")
        log.info(f"{'='*60}")
        
        # Afficher les fichiers créés
        os.system(f"ls -lh {CHANNELS_DB_DIR}/*.json")
        os.system(f"ls -lh data/channels_db.json")
    else:
        log.error("❌ Aucune donnée scrappée !")
        sys.exit(1)