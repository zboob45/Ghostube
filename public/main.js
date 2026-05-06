// public/main.js
// Ce fichier contient TOUT le JavaScript de votre application front-end.

document.addEventListener("DOMContentLoaded", () => {
  // --- Constantes et Variables d'état ---
 const API_BASE_URL = "/api/tops";
  let region = "FR";
  let category = "top24h";
  let isInitialLoad = true;

  // --- Sélecteurs DOM ---
  const categoryItems = document.querySelectorAll(".menu-item");
  const countryItems = document.querySelectorAll(".country-item");
  const flag = document.getElementById("region-flag");
  const title = document.getElementById("region-title");
  const grid = document.getElementById("video-grid");
  const total = document.getElementById("total-videos");
  const update = document.getElementById("last-update");

  const sidebar = document.getElementById("sidebar");
  const burgerBtn = document.getElementById("burger-btn");

  // --- Mappage d'Internationalisation (i18n) ---

  // Noms des pays dans leur langue respective (pour la barre des pays)
  const regionNativeNames = {
    FR: "France",
    US: "United States",
    ES: "España",
    CA: "Canada",
    DE: "Deutschland",
    GB: "United Kingdom",
    IT: "Italia",
    MX: "México",
    BR: "Brasil",
    JP: "日本",
    KR: "대한민국",
    ID: "Indonesia",
    IN: "भारत",
  };

  // Traduction des catégories dans la langue du pays (pour la sidebar et le titre)
  const categoryTranslations = {
    FR: {
      top24h: "Top 24h",
      humour: "Humour",
      tech: "Technologie",
      "fr-yt": "Créateurs FR",
      cars: "Voiture - Mécanique",
      gaming: "Gaming",
      food: "Cuisine",
      music: "Musique",
    },
    US: {
      top24h: "Trending Now",
      humour: "Comedy",
      tech: "Technology",
      "fr-yt": "US Creators",
      cars: "Cars & Auto",
      gaming: "Gaming",
      food: "Food & Cooking",
      music: "Music",
    },
    ES: {
      top24h: "Tendencias",
      humour: "Humor",
      tech: "Tecnología",
      "fr-yt": "Creadores ES",
      cars: "Automóvil",
      gaming: "Juegos",
      food: "Cocina",
      music: "Música",
    },
    CA: {
      top24h: "Trending Now",
      humour: "Comedy",
      tech: "Technology",
      "fr-yt": "CA Creators",
      cars: "Cars & Auto",
      gaming: "Gaming",
      food: "Food & Cooking",
      music: "Music",
    },
    DE: {
      top24h: "Trend",
      humour: "Comedy",
      tech: "Technologie",
      "fr-yt": "DE Creators",
      cars: "Autos & KFZ",
      gaming: "Gaming",
      food: "Kochen",
      music: "Musik",
    },
    GB: {
      top24h: "Trending Now",
      humour: "Comedy",
      tech: "Technology",
      "fr-yt": "UK Creators",
      cars: "Cars & Auto",
      gaming: "Gaming",
      food: "Food & Cooking",
      music: "Music",
    },
    IT: {
      top24h: "Tendenze",
      humour: "Commedia",
      tech: "Tecnologia",
      "fr-yt": "IT Creators",
      cars: "Automobili",
      gaming: "Gaming",
      food: "Cucina",
      music: "Musica",
    },
    MX: {
      top24h: "Tendencias",
      humour: "Humor",
      tech: "Tecnología",
      "fr-yt": "Creadores MX",
      cars: "Automóvil",
      gaming: "Juegos",
      food: "Cocina",
      music: "Música",
    },
    BR: {
      top24h: "Em Alta",
      humour: "Humor",
      tech: "Tecnologia",
      "fr-yt": "Criadores BR",
      cars: "Carros & Auto",
      gaming: "Jogos",
      food: "Culinária",
      music: "Música",
    },
    JP: {
      top24h: "トレンド",
      humour: "コメディ",
      tech: "テクノロジー",
      "fr-yt": "JP Creators",
      cars: "自動車",
      gaming: "ゲーム",
      food: "料理",
      music: "音楽",
    },
    KR: {
      top24h: "인기 급상승",
      humour: "코미디",
      tech: "기술",
      "fr-yt": "한국 크리에이터",
      cars: "자동차",
      gaming: "게임",
      food: "요리",
      music: "음악",
    },
    IN: {
      top24h: "ट्रेंडिंग",
      humour: "कॉमेडी",
      tech: "प्रौद्योगिकी",
      "fr-yt": "भारतीय रचनाकार",
      cars: "कारें",
      gaming: "गेमिंग",
      food: "खाना बनाना",
      music: "संगीत",
    },
    ID: {
      top24h: "Sedang Tren",
      humour: "Komedi",
      tech: "Teknologi",
      "fr-yt": "Kreator ID",
      cars: "Mobil",
      gaming: "Gaming",
      food: "Masakan",
      music: "Musik",
    },
  };

  // NOUVEAU : Traduction des messages d'erreur
  const errorMessages = {
    FR: {
      not_found: (category, region) =>
        `Aucun contenu trouvé pour la catégorie **${category}** en **${region}**.<br>Veuillez insérer des données pour cette combinaison dans MongoDB.`,
      api_error:
        "Erreur de connexion : Assurez-vous que le serveur Node.js est lancé et que MongoDB est actif.",
    },
    US: {
      not_found: (category, region) =>
        `No content found for the category **${category}** in **${region}**.<br>Please insert data for this combination into MongoDB.`,
      api_error:
        "Connection Error: Make sure the Node.js server is running and MongoDB is active.",
    },
    ES: {
      not_found: (category, region) =>
        `No se encontró contenido para la categoría **${category}** en **${region}**.<br>Por favor, inserte datos para esta combinación en MongoDB.`,
      api_error:
        "Error de conexión: Asegúrese de que el servidor Node.js esté funcionando y MongoDB esté activo.",
    },
    CA: {
      not_found: (category, region) =>
        `No content found for the category **${category}** in **${region}**.<br>Please insert data for this combination into MongoDB.`,
      api_error:
        "Connection Error: Make sure the Node.js server is running and MongoDB is active.",
    },
    DE: {
      not_found: (category, region) =>
        `Kein Inhalt für die Kategorie **${category}** in **${region}** gefunden.<br>Bitte fügen Sie datos para esta combinación en MongoDB ein.`,
      api_error:
        "Verbindungsfehler: Stellen Sie sicher, dass der Node.js-Server läuft und MongoDB activ ist.",
    },
    GB: {
      not_found: (category, region) =>
        `No content found for the category **${category}** in **${region}**.<br>Please insert data for this combination into MongoDB.`,
      api_error:
        "Connection Error: Make sure the Node.js server is running and MongoDB is active.",
    },
    IT: {
      not_found: (category, region) =>
        `Nessun contenuto trovato per la categoria **${category}** in **${region}**.<br>Si prega di inserire i dati per esta combinación en MongoDB.`,
      api_error:
        "Errore di connessione: Assicurati che il server Node.js sia in esecuzione e MongoDB sia attivo.",
    },
    MX: {
      not_found: (category, region) =>
        `No se encontró contenido para la categoría **${category}** en **${region}**.<br>Por favor, inserte datos para esta combinación en MongoDB.`,
      api_error:
        "Error de conexión: Asegúrese de que el servidor Node.js esté funcionando y MongoDB esté activo.",
    },
    BR: {
      not_found: (category, region) =>
        `Nenhum conteúdo encontrado para a categoria **${category}** no **${region}**.<br>Por favor, insira dados para esta combinación en MongoDB.`,
      api_error:
        "Erro de conexão: Certifique-se de que o servidor Node.js esteja em execução e MongoDB esteja ativo.",
    },
    JP: {
      not_found: (category, region) =>
        `**${region}** の **${category}** カテゴリでコンテンツが見つかりませんでした。<br>この組み合わせのデータをMongoDBに挿入してください。`,
      api_error:
        "接続エラー: Node.jsサーバーが実行され、MongoDBがアクティブであることを確認してください。",
    },
    KR: {
      not_found: (category, region) =>
        `**${region}**의 **${category}** 카테고리에 대한 콘텐츠를 찾을 수 없습니다.<br>이 조합에 대한 데이터를 MongoDB에 삽입하십시오.`,
      api_error:
        "연결 오류: Node.js 서버가 실행 중이고 MongoDB가 활성 상태인지 확인하세요.",
    },
    IN: {
      not_found: (category, region) =>
        `**${region}** में **${category}** श्रेणी के लिए कोई सामग्री नहीं मिली.<br>कृपया इस संयोजन के लिए डेटा MongoDB में डालें।`,
      api_error:
        "कनेक्शन त्रुटि: सुनिश्चित करें कि Node.js सर्वर चल रहा है और MongoDB सक्रिय है।",
    },
    ID: {
      not_found: (category, region) =>
        `Tidak ditemukan konten untuk kategori **${category}** di **${region}**.<br>Harap masukkan data untuk kombinasi ini ke MongoDB.`,
      api_error:
        "Kesalahan Koneksi: Pastikan server Node.js berjalan dan MongoDB aktif.",
    },
  };

  // --- Système de Filtrage Intelligent ---

  // Mots-clés négatifs par catégorie (en multiple langues)
  const negativeKeywords = {
    cars: {
      fr: [
        "recette",
        "cuisine",
        "food",
        "manger",
        "recettes",
        "gastronomie",
        "chef",
        "cook",
        "meal",
      ],
      en: ["recipe", "cooking", "food", "meal", "chef", "kitchen", "eat"],
      es: ["receta", "cocina", "comida", "chef"],
      de: ["rezept", "kochen", "essen", "küche"],
      all: ["food", "cook", "recipe", "kitchen"],
    },
    tech: {
      fr: [
        "gossip",
        "people",
        "divertissement",
        "celebrity",
        "actualité",
        "news",
      ],
      en: ["gossip", "celebrity", "entertainment", "news", "vlog"],
      all: ["gossip", "celebrity", "vlog"],
    },
    gaming: {
      fr: ["cuisine", "recette", "vlog", "lifestyle"],
      en: ["cooking", "lifestyle", "vlog", "daily"],
      all: ["cook", "lifestyle", "vlog"],
    },
  };

  // Liste noire manuelle de chaînes (channelId ou noms)
  const blacklistedChannels = [
    "FastGoodCuisine",
    // Ajoute ici d'autres chaînes problématiques
  ];

  // Détection de langue simple
  function detectLanguage(text) {
    if (!text) return "unknown";

    const textLower = text.toLowerCase();

    // Détection arabe
    const arabicChars = /[\u0600-\u06FF]/;
    if (arabicChars.test(text)) return "arabic";

    // Détection française
    const frenchIndicators = [
      " le ",
      " la ",
      " de ",
      " et ",
      " je ",
      " tu ",
      " il ",
      " elle ",
      " nous ",
      " vous ",
    ];
    const frenchScore = frenchIndicators.filter((word) =>
      textLower.includes(word)
    ).length;
    if (frenchScore >= 2) return "french";

    // Détection anglaise
    const englishIndicators = [
      " the ",
      " and ",
      " you ",
      " we ",
      " they ",
      " this ",
      " that ",
    ];
    const englishScore = englishIndicators.filter((word) =>
      textLower.includes(word)
    ).length;
    if (englishScore >= 2) return "english";

    return "other";
  }

  // Filtrage intelligent des chaînes
  function filterChannels(channels, category, region) {
    return channels.filter((channel) => {
      const title = channel.title || "";
      const channelName = channel.channel || "";
      const combinedText = (title + " " + channelName).toLowerCase();

      // 1. FILTRE LANGUE - Pour la France, on veut du français/anglais
      if (region === "FR") {
        const detectedLang = detectLanguage(title + " " + channelName);
        if (detectedLang === "arabic") {
          console.log(
            `🔇 Filtre langue: ${channelName} - Langue: ${detectedLang}`
          );
          return false;
        }
      }

      // 2. FILTRE PERTINENCE - Mots-clés négatifs par catégorie
      if (negativeKeywords[category]) {
        const categoryFilters = negativeKeywords[category];
        const regionLang =
          region === "FR"
            ? "fr"
            : region === "ES"
            ? "es"
            : region === "DE"
            ? "de"
            : "en";

        // Vérifier les mots-clés dans la langue de la région + "all"
        const negativeWords = [
          ...(categoryFilters[regionLang] || []),
          ...(categoryFilters["all"] || []),
        ];

        const hasNegativeKeyword = negativeWords.some((keyword) =>
          combinedText.includes(keyword.toLowerCase())
        );

        if (hasNegativeKeyword) {
          console.log(
            `🔇 Filtre pertinence: ${channelName} - Catégorie: ${category}`
          );
          return false;
        }
      }

      // 3. LISTE NOIRE MANUELLE
      const channelId = channel.youtube_channel_id || "";
      const isBlacklisted = blacklistedChannels.some(
        (blacklisted) =>
          channelId.includes(blacklisted) ||
          channelName.toLowerCase().includes(blacklisted.toLowerCase())
      );

      if (isBlacklisted) {
        console.log(`🚫 Liste noire: ${channelName}`);
        return false;
      }

      return true;
    });
  }

  // ==================== NOUVEAU : SYSTÈME DE VIDÉOS DE CHAÎNE COMPLÈTE ==================== //

  // Nouvelle fonction pour charger les vidéos d'une chaîne
  async function loadChannelVideos(channelId) {
    try {
      console.log(`📺 Chargement des vidéos pour la chaîne: ${channelId}`);

      const response = await fetch(`/api/channel-videos/${channelId}`);

      if (!response.ok) {
        throw new Error("Erreur lors du chargement des vidéos de la chaîne");
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("❌ Erreur chargement chaîne:", error);
      return null;
    }
  }

  function renderChannelVideos(videos) {
    const container = document.getElementById("channel-videos-list");
    
    // VÉRIFICATION CRITIQUE : l'élément existe-t-il ?
    if (!container) {
      console.error("❌ ERREUR CRITIQUE: #channel-videos-list n'existe pas dans le HTML !");
      return;
    }
    
    container.innerHTML = "";

    // Afficher un loader pendant le chargement si videos est undefined
    if (videos === undefined) {
      container.innerHTML = `
        <div style="
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 80px;
          color: white;
          grid-column: 1 / -1;
          text-align: center;
          font-size: 1.2em;
        ">
          <div style="
            width: 60px;
            height: 60px;
            border: 5px solid rgba(255, 255, 255, 0.3);
            border-top: 5px solid #8a2be2;
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin-bottom: 20px;
          "></div>
          <p style="
            color: #8a2be2;
            font-weight: bold;
            font-size: 1.3em;
          ">Chargement des vidéos...</p>
        </div>`;
      return;
    }

    if (!videos || videos.length === 0) {
      container.innerHTML = "<p style='color:white;text-align:center;grid-column:1/-1;padding:40px;'>Aucune vidéo trouvée pour cette chaîne.</p>";
      return;
    }

    let videosCount = 0;
    
    videos.forEach((video) => {
      // ❌ filtrer les Shorts (< 60s)
      if (video.duration && video.duration < 61) return;

      const card = document.createElement("div");
      card.style = `
        background: rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        overflow: hidden;
        cursor: pointer;
        transition: transform 0.2s, background 0.2s;
      `;
      card.className = "channel-video-card";

      card.innerHTML = `
        <img src="${video.thumbnail || '/favicon.png'}" loading="lazy" style="width:100%;height:150px;object-fit:cover;" />
        <div style="padding:10px;font-size:0.9em;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:ellipsis;">${video.title || 'Sans titre'}</div>
      `;

      card.addEventListener("mouseenter", () => {
        card.style.transform = "scale(1.03)";
        card.style.background = "rgba(255, 255, 255, 0.15)";
      });
      
      card.addEventListener("mouseleave", () => {
        card.style.transform = "scale(1)";
        card.style.background = "rgba(255, 255, 255, 0.1)";
      });

      // ========== MODIFICATION ICI ==========
      card.addEventListener("click", () => {
        if (video.videoId) {
          // 1. Cacher la liste des vidéos
          const videosList = document.getElementById("channel-videos-list");
          const videoPlayer = document.getElementById("video-player");
          const modalInfo = document.getElementById("modal-info");
          
          if (videosList) videosList.style.display = "none";
          if (modalInfo) modalInfo.style.display = "none";
          
          // 2. Afficher le lecteur YouTube
          if (videoPlayer) {
            videoPlayer.style.display = "block";
            const iframe = document.getElementById("youtube-iframe");
            if (iframe) {
              iframe.src = `https://www.youtube.com/embed/${video.videoId}?autoplay=1`;
            }
          }
          
          // 3. Changer le bouton "×" en "← Retour"
          const closeBtn = document.getElementById("close-modal-btn");
          const originalCloseText = closeBtn.textContent;
          closeBtn.textContent = "← Retour";
          
          // 4. Fonction pour revenir à la liste
          const backToVideos = () => {
            // Réafficher la liste
            if (videosList) videosList.style.display = "grid";
            if (modalInfo) modalInfo.style.display = "block";
            if (videoPlayer) videoPlayer.style.display = "none";
            
            // Arrêter la vidéo
            const iframe = document.getElementById("youtube-iframe");
            if (iframe) iframe.src = "";
            
            // Remettre le bouton fermer
            closeBtn.textContent = originalCloseText;
            closeBtn.removeEventListener("click", backToVideos);
            closeBtn.addEventListener("click", closeModal);
          };
          
          // 5. Écouter le bouton "← Retour"
          closeBtn.removeEventListener("click", closeModal);
          closeBtn.addEventListener("click", backToVideos);
        }
      });
      // =====================================

      container.appendChild(card);
      videosCount++;
    });

    // Si toutes les vidéos ont été filtrées (toutes des Shorts)
    if (videosCount === 0) {
      container.innerHTML = "<p style='color:white;text-align:center;grid-column:1/-1;padding:40px;'>Aucune vidéo longue (>60s) trouvée pour cette chaîne.</p>";
    }
  }

  // Fonction pour formater les nombres
  function formatNumber(num) {
    return new Intl.NumberFormat("fr-FR").format(num);
  }

  // Fonction pour afficher les infos de la chaîne dans le modal
  function showChannelInfo(channelData) {
    console.log("🔄 showChannelInfo appelé avec:", channelData);
    
    const modalInfo = document.getElementById("modal-info");
    const channelTitle = document.getElementById("channel-title");
    const channelStats = document.getElementById("channel-stats");

    if (!modalInfo || !channelTitle || !channelStats) {
      console.error("❌ Éléments du modal introuvables dans le HTML");
      return;
    }

    if (channelData && channelData.channel) {
      channelTitle.textContent = channelData.channel.title || "Chaîne inconnue";

      const stats = [];
      if (channelData.channel.subscribers) {
        stats.push(
          `👥 ${formatNumber(channelData.channel.subscribers)} abonnés`
        );
      }
      if (channelData.channel.videoCount) {
        stats.push(`🎬 ${formatNumber(channelData.channel.videoCount)} vidéos`);
      }
      if (channelData.videos) {
        stats.push(`📺 ${channelData.videos.length} vidéos disponibles`);
      }

      channelStats.innerHTML = stats.join("<br>");
      modalInfo.style.display = "block";
    } else {
      channelTitle.textContent = "Informations non disponibles";
      channelStats.innerHTML = "Chargement des informations...";
      modalInfo.style.display = "block";
    }
  }

  function closeModal() {
    const modal = document.getElementById("modal");
    const modalInfo = document.getElementById("modal-info");
    const videoPlayer = document.getElementById("video-player");
    const videosList = document.getElementById("channel-videos-list");

    // Arrêter la vidéo YouTube si elle joue
    const iframe = document.getElementById("youtube-iframe");
    if (iframe) iframe.src = "";
    
    // Cacher le lecteur, réafficher la liste
    if (videoPlayer) videoPlayer.style.display = "none";
    if (videosList) videosList.style.display = "grid";
    if (modalInfo) modalInfo.style.display = "block";
    
    // Remettre le bouton "×"
    const closeBtn = document.getElementById("close-modal-btn");
    closeBtn.textContent = "×";
    
    modal.style.display = "none";
    modalInfo.style.display = "none";
    document.body.style.overflow = "auto";
    console.log("📀 Modal fermé");
  }

  // Fermer le modal en cliquant à l'extérieur
  document.getElementById("modal").addEventListener("click", function (e) {
    if (e.target === this) {
      closeModal();
    }
  });

  // Fermer avec la touche Échap
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeModal();
    }
  });

  // Initialiser le bouton fermer
  document
    .getElementById("close-modal-btn")
    .addEventListener("click", closeModal);

  // --- Fonctions ---

  /** Gère l'affichage/la fermeture du menu mobile */
  function toggleMenu() {
    sidebar.classList.toggle("is-open");
  }

  /** Met à jour la sidebar (traductions et état actif) */
  function updateSidebar() {
    const translations =
      categoryTranslations[region] || categoryTranslations["FR"];

    categoryItems.forEach((m) => {
      const catKey = m.dataset.category;
      m.querySelector("span").textContent = translations[catKey] || catKey;

      m.classList.remove("active");
      if (catKey === category) {
        m.classList.add("active");
      }
    });

    if (isInitialLoad) {
      countryItems.forEach((c) => {
        const countryKey = c.dataset.region;
        c.textContent = regionNativeNames[countryKey] || countryKey;
      });
      isInitialLoad = false;
    }
  }

  async function load() {
    // Affichage des Squelettes
    const skeletonHTML = `
      <div class="video-card skeleton">
        <div class="rank">#--</div>
        <div class="thumbnail"></div>
        <div class="info"><div></div><div></div></div>
      </div>`;
    grid.innerHTML = Array(12).fill(skeletonHTML).join("");

    // Récupération des traductions
    const translations =
      categoryTranslations[region] || categoryTranslations["FR"];
    const nativeRegionName = regionNativeNames[region] || region;
    const translatedCategoryName = translations[category] || category;

    const currentErrorMessages = errorMessages[region] || errorMessages["FR"];

    // Mettez à jour le drapeau et le titre
    flag.textContent = region;
    title.textContent = `${translatedCategoryName} • ${nativeRegionName}`;

    // Mettez à jour la barre latérale pour la nouvelle langue et l'état actif
    updateSidebar();

    try {
      // CHOIX DE L'API SELON LA CATÉGORIE
      let apiUrl;
      // REMET CECI :
      if (category === "top24h") {
        // API YouTube directe pour les tendances
        apiUrl = `/api/youtube-trends/${region}`;
      } else if (category === "humour") {
        // TEMPORAIRE : utiliser top24h en attendant d'avoir des données humour
        apiUrl = `${API_BASE_URL}/${region}/top24h`;
      } else {
        // Scrapping existant pour les autres catégories
        apiUrl = `${API_BASE_URL}/${region}/${category}`;
      }

      // Appel à l'API
      const res = await fetch(apiUrl);

      if (!res.ok) throw new Error("Erreur de connexion à l'API du serveur.");

      const data = await res.json();

      // La structure du serveur renvoie { videos: [...] }
      const channels = data.videos || [];

      // 🔥 APPLICATION DES FILTRES INTELLIGENTS (sauf pour top24h)
      let filteredChannels = channels;
      if (category !== "top24h") {
        filteredChannels = filterChannels(channels, category, region);
        console.log(
          `📊 Filtrage: ${channels.length} → ${filteredChannels.length} chaînes`
        );
      }

      total.textContent = filteredChannels.length;
      update.textContent = new Date().toLocaleTimeString("fr-FR");

      grid.innerHTML = "";

      if (filteredChannels.length === 0) {
        const notFoundMessage = currentErrorMessages.not_found(
          translatedCategoryName,
          nativeRegionName
        );
        grid.innerHTML = `<p style="color:var(--text-light);grid-column:1/-1;text-align:center;padding:60px;font-size:1.2em;">
              ${notFoundMessage}
          </p>`;
      } else {
        filteredChannels.forEach((channel, i) => {
          const card = createVideoCard(channel, i);
          grid.appendChild(card);
        });
      }
    } catch (error) {
      console.error(
        `Erreur lors du chargement (${region}/${category}):`,
        error
      );

      const apiErrorMessage = currentErrorMessages.api_error;
      grid.innerHTML = `<p style="color:var(--primary);grid-column:1/-1;text-align:center;padding:60px;">
          ${apiErrorMessage}
      </p>`;
    }
  }

  // Fonction pour créer une carte vidéo
  function createVideoCard(channel, index) {
    console.log(
      "Création de la carte pour la chaîne:",
      channel.title || channel.channel,
      "ID:",
      channel.youtube_channel_id
    );

    const card = document.createElement("div");
    card.className = "video-card";
    card.style.animationDelay = `${index * 50}ms`;
    card.dataset.channelId = channel.youtube_channel_id || "";

    const rank = document.createElement("div");
    rank.className = "rank";
    rank.textContent = `#${index + 1}`;

    const safeTitle = channel.title || channel.channel || "Chaîne inconnue";

    // Créer le conteneur de miniature
    const thumbnailContainer = document.createElement("div");
    thumbnailContainer.className = "thumbnail-container";

    // Créer l'élément image
    const img = document.createElement("img");
    img.className = "thumbnail";
    img.alt = `Miniature de ${safeTitle}`;
    img.loading = "lazy";

    // Fonction pour obtenir l'URL de la miniature
    const getThumbnailUrl = (channel) => {
      // Si on a déjà une URL de miniature, on la nettoie et on l'utilise
      if (channel.thumbnail) {
        let url = channel.thumbnail.trim();

        // Si l'URL est déjà complète, la retourner telle quelle
        if (url.startsWith("http")) {
          return url;
        }

        // Si c'est une URL relative, ajouter le protocole
        if (url.startsWith("//")) {
          return `https:${url}`;
        }

        return url;
      }

      // FORMAT CORRECT pour les miniatures YouTube
      if (channel.youtube_channel_id) {
        return `https://yt3.googleusercontent.com/ytc/${channel.youtube_channel_id}?s800-c-k-c0x00ffffff-no-rj`;
      }

      return null;
    };

    // Fonction pour définir la source de l'image
    const setImageSource = (channel, isFallback = false) => {
      try {
        let finalUrl = getThumbnailUrl(channel);

        // Si pas d'URL valide, utiliser le favicon
        if (!finalUrl) {
          finalUrl = "/favicon.png";
        }

        // UTILISER LE PROXY POUR TOUTES LES IMAGES EXTERNES
        if (finalUrl.startsWith("http")) {
          img.src = `/proxy/thumbnail?url=${encodeURIComponent(finalUrl)}`;
        } else {
          img.src = finalUrl;
        }

        // Configurer les gestionnaires d'événements
        img.onload = () => {
          img.classList.add("loaded");
          console.log(`✅ Miniature chargée: ${safeTitle}`);
        };

        img.onerror = () => {
          console.error(`❌ Échec du chargement: ${img.src}`);
          if (!isFallback) {
            // Essayer avec le favicon en cas d'échec
            img.src = "/favicon.png";
          } else {
            // Afficher un placeholder si le favicon échoue aussi
            thumbnailContainer.innerHTML = `
            <div class="thumbnail placeholder">
              <i class="fas fa-image"></i>
              <span>Miniature non disponible</span>
            </div>`;
          }
        };

        console.log(`🔄 Chargement de l'image: ${img.src}`);
      } catch (error) {
        console.error("Erreur lors du chargement de l'image:", error);
        thumbnailContainer.innerHTML = `
        <div class="thumbnail placeholder">
          <i class="fas fa-exclamation-triangle"></i>
          <span>Erreur de chargement</span>
        </div>`;
      }
    };

    // Ajouter l'image au conteneur
    thumbnailContainer.appendChild(img);

    // Définir la source de l'image
    setImageSource(channel);

    // Créer le conteneur d'informations
    const info = document.createElement("div");
    info.className = "info";

    // Créer le titre
    const titleEl = document.createElement("div");
    titleEl.className = "title";
    titleEl.textContent = safeTitle;

    // Créer le nom de la chaîne
    const channelEl = document.createElement("div");
    channelEl.className = "channel";
    const icon = document.createElement("i");
    icon.className = "fas fa-user-circle";
    icon.setAttribute("aria-hidden", "true");

    // Afficher le nom de la chaîne
    const safeChannelName = channel.channel || safeTitle;
    channelEl.append(icon, ` ${safeChannelName}`);

    // Ajouter les éléments au conteneur d'informations
    info.append(titleEl, channelEl);

    // Ajouter tous les éléments à la carte
    card.append(rank, thumbnailContainer, info);

    card.addEventListener("click", async () => {
      const channelId = channel.youtube_channel_id;
      if (!channelId) {
        console.warn("⚠️ Pas de youtube_channel_id pour cette chaîne");
        alert("⚠️ Cette chaîne n'a pas d'ID YouTube valide");
        return;
      }

      console.log(`🎯 Clic sur la chaîne ID: ${channelId}`);

      const modal = document.getElementById("modal");
      if (!modal) {
        console.error("❌ Modal introuvable dans le HTML");
        return;
      }
      
      // 1️⃣ AFFICHER LE MODAL AVANT TOUT
      modal.style.display = "block";
      document.body.style.overflow = "hidden";
      
      // 2️⃣ FEEDBACK VISIBLE IMMÉDIAT (fond + titre)
      modal.style.background = "rgba(0, 0, 0, 0.95)";
      
      // 3️⃣ Afficher un loader TRÈS VISIBLE
      renderChannelVideos(undefined);
      
      // 4️⃣ Afficher les infos de base IMMÉDIATEMENT
      const modalInfo = document.getElementById("modal-info");
      const channelTitle = document.getElementById("channel-title");
      const channelStats = document.getElementById("channel-stats");
      
      if (modalInfo && channelTitle && channelStats) {
        channelTitle.textContent = safeTitle;
        channelStats.innerHTML = "Chargement des informations...";
        modalInfo.style.display = "block";
      }

      try {
        const data = await loadChannelVideos(channelId);
        if (data) {
          showChannelInfo(data);
          
          if (data.videos) {
            renderChannelVideos(data.videos);
          } else {
            renderChannelVideos([]);
          }
        } else {
          renderChannelVideos([]);
          if (channelStats) {
            channelStats.innerHTML = "❌ Erreur de chargement";
          }
        }
      } catch (error) {
        console.error("Erreur lors du chargement des vidéos:", error);
        renderChannelVideos([]);
        if (channelStats) {
          channelStats.innerHTML = "❌ Erreur réseau";
        }
      }
    });

    return card;
  }

  // --- Écouteurs d'Événements (Gestion des CLICS) ---
  categoryItems.forEach((m) => {
    m.addEventListener("click", () => {
      category = m.dataset.category;
      load();
      if (window.innerWidth < 900) toggleMenu();
    });
  });

  countryItems.forEach((c) => {
    c.addEventListener("click", () => {
      countryItems.forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
      region = c.dataset.region;
      load();
    });
  });

  burgerBtn.addEventListener("click", toggleMenu);

  // --- Chargement Initial au démarrage ---
  load();
});