import json
import os
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), "youtube_channels_db.json")
OUTPUT_PATH = os.path.join(
    os.path.dirname(__file__),
    "youtube_channels_FULL_DB.json",
)

COUNTRY_NAMES = {
    "FR": "France",
    "US": "Etats-Unis",
    "IN": "Inde",
    "BR": "Bresil",
    "GB": "Royaume-Uni",
    "ID": "Indonesie",
    "JP": "Japon",
    "KR": "Coree du Sud",
    "DE": "Allemagne",
    "MX": "Mexique",
    "CA": "Canada",
    "ES": "Espagne",
    "IT": "Italie",
    "PT": "Portugal",
}


def load_database():
    if not os.path.exists(DB_PATH):
        raise FileNotFoundError(
            f"Impossible de trouver la base '{DB_PATH}'. Lance d'abord full_power_scraper.py."
        )

    with open(DB_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def build_full_db(channels):
    known_channels = {}

    for channel in channels:
        channel_id = channel.get("youtube_channel_id")
        if not channel_id:
            continue

        country_code = (channel.get("country") or "").upper()
        country = COUNTRY_NAMES.get(country_code, country_code or "Inconnu")

        thumbnail = channel.get("thumbnail")
        if thumbnail and "=s800" not in thumbnail:
            thumbnail = f"{thumbnail}=s800-c-k-c0x00ffffff-no-rj"

        known_channels[channel_id] = {
            "rank": channel.get("rank"),
            "grade": channel.get("grade", "N/A"),
            "name": channel.get("title") or channel.get("channel") or "Chaîne sans nom",
            "socialblade_url": f"https://socialblade.com/youtube/channel/{channel_id}",
            "youtube_channel_id": channel_id,
            "country": country,
            "category": channel.get("category"),
            "subscribers": channel.get("subscribers"),
            "views": channel.get("views"),
            "videos": channel.get("videos"),
            "thumbnail": thumbnail,
            "scraped_at": channel.get("scraped_at"),
            "first_seen": channel.get("scraped_at"),
            "last_seen": channel.get("scraped_at"),
            "seen_count": 1,
        }

    return {
        "created_at": datetime.now().isoformat(),
        "last_updated": datetime.now().isoformat(),
        "total_channels": len(known_channels),
        "known_channels": known_channels,
    }


def main():
    db = load_database()
    channels = db.get("channels", [])
    if not channels:
        raise ValueError("Aucune chaîne dans youtube_channels_db.json. Lance d'abord le scraper.")

    full_db = build_full_db(channels)

    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(full_db, f, ensure_ascii=False, indent=4)

    print(
        f"✅ Fichier généré: {OUTPUT_PATH} ({full_db['total_channels']} chaînes)"
    )


if __name__ == "__main__":
    main()