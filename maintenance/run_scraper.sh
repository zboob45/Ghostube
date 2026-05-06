#!/bin/bash

# ===============================================
# Script d'exécution du Scraper Social Blade
# ===============================================

# 1. Naviguer vers le répertoire du scraper
# VÉRIFIEZ ET MODIFIEZ CE CHEMIN ABSOLU SUR VOTRE SERVEUR DE PRODUCTION
cd /home/pralanium/ghostube/maintenance/

# 2. Lancer le script Python
echo "[CRON] Démarrage du scraping à $(date)"
# python3 scrape_socialblade.py

# Vérifier si l'exécution Python a réussi (code de sortie 0)
if [ $? -eq 0 ]; then
    echo "[CRON] Scraping terminé avec succès. Démarrage de la mise à jour BDD..."
    
    # 3. Lancer le script de mise à jour MongoDB (Node.js)
    # Assurez-vous que Node.js est bien dans votre PATH
    node db_updater.js

    if [ $? -eq 0 ]; then
        echo "[CRON] Mise à jour BDD terminée avec succès."
    else
        echo "[CRON] ERREUR: La mise à jour de la base de données a échoué."
    fi
else
    echo "[CRON] ERREUR: Le script de scraping a échoué. Arrêt de la tâche."
fi

echo "[CRON] Tâche de maintenance terminée à $(date)"
