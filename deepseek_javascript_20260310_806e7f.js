// Variables globales
let currentLat = null;
let currentLon = null;
let currentCity = '';

// Éléments du DOM
const dateElement = document.getElementById('date');
const prayerListDiv = document.getElementById('prayer-list');
const nextPrayerDiv = document.getElementById('next-prayer');
const cityInput = document.getElementById('city');
const searchBtn = document.getElementById('search-btn');
const geoBtn = document.getElementById('geo-btn');
const checkboxes = {
    fajr: document.getElementById('prayer-fajr'),
    dhuhr: document.getElementById('prayer-dhuhr'),
    asr: document.getElementById('prayer-asr'),
    maghrib: document.getElementById('prayer-maghrib'),
    isha: document.getElementById('prayer-isha')
};
const resetBtn = document.getElementById('reset-checklist');

// Afficher la date du jour
function displayDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const today = new Date().toLocaleDateString('fr-FR', options);
    dateElement.textContent = today;
}

// Sauvegarder l'état des checkboxes
function saveChecklist() {
    const state = {
        fajr: checkboxes.fajr.checked,
        dhuhr: checkboxes.dhuhr.checked,
        asr: checkboxes.asr.checked,
        maghrib: checkboxes.maghrib.checked,
        isha: checkboxes.isha.checked
    };
    localStorage.setItem('prayerChecklist', JSON.stringify(state));
}

// Charger l'état des checkboxes
function loadChecklist() {
    const saved = localStorage.getItem('prayerChecklist');
    if (saved) {
        const state = JSON.parse(saved);
        checkboxes.fajr.checked = state.fajr || false;
        checkboxes.dhuhr.checked = state.dhuhr || false;
        checkboxes.asr.checked = state.asr || false;
        checkboxes.maghrib.checked = state.maghrib || false;
        checkboxes.isha.checked = state.isha || false;
    }
}

// Réinitialiser les checkboxes
function resetChecklist() {
    for (let key in checkboxes) {
        checkboxes[key].checked = false;
    }
    saveChecklist();
}

// Écouter les changements sur les checkboxes
for (let key in checkboxes) {
    checkboxes[key].addEventListener('change', saveChecklist);
}
resetBtn.addEventListener('click', resetChecklist);

// Fonction pour obtenir les horaires via API
async function fetchPrayerTimes(lat, lon, cityName = '') {
    try {
        const url = `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=2`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.code === 200) {
            const timings = data.data.timings;
            const date = data.data.date.readable;
            const timezone = data.data.meta.timezone;

            // Mettre à jour l'affichage des horaires
            displayPrayerTimes(timings, date, timezone, cityName);
            return true;
        } else {
            throw new Error('Erreur API');
        }
    } catch (error) {
        prayerListDiv.innerHTML = '<p class="error">Impossible de charger les horaires. Vérifie ta connexion.</p>';
        return false;
    }
}

// Afficher les horaires dans le DOM
function displayPrayerTimes(timings, date, timezone, cityName) {
    // Liste des prières à afficher
    const prayers = [
        { name: 'Fajr (Aube)', key: 'Fajr' },
        { name: 'Sunrise (Lever soleil)', key: 'Sunrise' },
        { name: 'Dhuhr (Midi)', key: 'Dhuhr' },
        { name: 'Asr (Après-midi)', key: 'Asr' },
        { name: 'Maghrib (Coucher)', key: 'Maghrib' },
        { name: 'Isha (Nuit)', key: 'Isha' }
    ];

    let html = '';
    prayers.forEach(prayer => {
        html += `
            <div class="prayer-item">
                <span class="prayer-name">${prayer.name}</span>
                <span class="prayer-time">${timings[prayer.key]}</span>
            </div>
        `;
    });
    prayerListDiv.innerHTML = html;

    // Calculer la prochaine prière
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes(); // minutes depuis minuit

    // Convertir les heures de prière en minutes
    const prayerTimesInMinutes = {};
    for (let key in timings) {
        const [hours, minutes] = timings[key].split(':').map(Number);
        prayerTimesInMinutes[key] = hours * 60 + minutes;
    }

    // Trouver la prochaine prière
    const prayerOrder = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    let nextPrayerName = '';
    let nextPrayerTime = '';

    for (let prayer of prayerOrder) {
        if (prayerTimesInMinutes[prayer] > currentTime) {
            nextPrayerName = prayer;
            nextPrayerTime = timings[prayer];
            break;
        }
    }

    // Si aucune prière trouvée, c'est que c'est après Isha, la prochaine est Fajr demain
    if (!nextPrayerName) {
        nextPrayerName = 'Fajr (demain)';
        nextPrayerTime = timings['Fajr'];
    }

    const prayerNamesFrench = {
        'Fajr': 'Fajr (aube)',
        'Sunrise': 'Lever du soleil',
        'Dhuhr': 'Dhuhr (midi)',
        'Asr': 'Asr (après-midi)',
        'Maghrib': 'Maghrib (coucher)',
        'Isha': 'Isha (nuit)'
    };

    const displayName = prayerNamesFrench[nextPrayerName] || nextPrayerName;
    nextPrayerDiv.innerHTML = `🕐 Prochaine prière : <strong>${displayName}</strong> à <strong>${nextPrayerTime}</strong>`;

    // Afficher la ville si fournie
    if (cityName) {
        // On pourrait ajouter une indication
    }
}

// Obtenir la localisation via géolocalisation
function getLocationAndFetch() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                currentLat = position.coords.latitude;
                currentLon = position.coords.longitude;
                fetchPrayerTimes(currentLat, currentLon, 'Position actuelle');
                // Optionnel : faire une recherche inverse pour obtenir le nom de la ville (on peut utiliser une autre API, mais on simplifie)
            },
            (error) => {
                alert('Impossible d\'obtenir votre position. Veuillez entrer une ville manuellement.');
            }
        );
    } else {
        alert('Géolocalisation non supportée par votre navigateur.');
    }
}

// Recherche par ville (utilisation d'une API de géocodage gratuite)
async function searchCity(cityName) {
    try {
        // Utilisation de l'API OpenStreetMap Nominatim (gratuite)
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cityName)}&format=json&limit=1`;
        const response = await fetch(url, {
            headers: { 'User-Agent': 'PrayerApp/1.0' } // Nominatim demande un User-Agent
        });
        const data = await response.json();

        if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lon = parseFloat(data[0].lon);
            const displayName = data[0].display_name.split(',')[0]; // prend le premier nom
            currentLat = lat;
            currentLon = lon;
            currentCity = displayName;
            fetchPrayerTimes(lat, lon, displayName);
        } else {
            alert('Ville non trouvée. Veuillez vérifier le nom.');
        }
    } catch (error) {
        alert('Erreur lors de la recherche de la ville.');
    }
}

// Événements
searchBtn.addEventListener('click', () => {
    const city = cityInput.value.trim();
    if (city) {
        searchCity(city);
    } else {
        alert('Veuillez entrer une ville.');
    }
});

geoBtn.addEventListener('click', getLocationAndFetch);

// Initialisation au chargement
window.addEventListener('load', () => {
    displayDate();
    loadChecklist();
    // Essayer d'obtenir la position automatiquement
    getLocationAndFetch();
});