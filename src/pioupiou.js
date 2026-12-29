import { getWindColorClass } from './table.js';
import { getCardinalDirection } from './tools.js';

// Fonctions des Pioupious
// --------------------------------------------------------------------------------------------------------------------------------------------
const OWM_WIDGET_SCRIPT_ID = 'owm-widget-script';
const OWM_WIDGET_SCRIPT_SRC = 'https://www.openwindmap.org/js/widget-v1.js';

function closePioupiouWidget() {
    const container = document.getElementById('pioupiou-widget-container');
    if (!container) return;
    container.style.display = 'none';
    container.innerHTML = '';
}

function openPioupiouWidget(stationId) {
    const container = document.getElementById('pioupiou-widget-container');
    if (!container) return;

    const widgetId = `PP${stationId}`;
    container.style.display = 'block';
    container.innerHTML = `
        <div class="pioupiou-widget-bar">
            <button type="button" class="pioupiou-widget-close" onclick="closePioupiouWidget()" aria-label="Fermer">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
        </div>
        <div class="owm-widget" data-id="${widgetId}" data-show-live="yes" data-show-2h="yes" data-show-24h="no"></div>
    `;

    const existingScript = document.getElementById(OWM_WIDGET_SCRIPT_ID);
    if (existingScript) {
        existingScript.remove();
    }

    const script = document.createElement('script');
    script.id = OWM_WIDGET_SCRIPT_ID;
    script.src = OWM_WIDGET_SCRIPT_SRC;
    script.async = true;
    document.body.appendChild(script);
}

window.openPioupiouWidget = openPioupiouWidget;
window.closePioupiouWidget = closePioupiouWidget;

async function loadPioupiouStations(pioupiouLayer) {
    if (!pioupiouLayer) return;

    const API_URL = 'https://api.pioupiou.fr/v1/live/all';
    try {
        const response = await fetch(API_URL);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const result = await response.json();

        if (result && Array.isArray(result.data)) {
            pioupiouLayer.clearLayers();
            
            result.data.forEach(station => {
                if (!station.location || station.location.latitude == null || station.location.longitude == null) return;

                const lat = station.location.latitude;
                const lon = station.location.longitude;
                
                const speedVal = station.measurements && station.measurements.wind_speed_avg !== null 
                    ? Math.round(station.measurements.wind_speed_avg) : null;
                const speed = speedVal !== null ? speedVal : '-';
                const heading = station.measurements && station.measurements.wind_heading !== null 
                    ? station.measurements.wind_heading : 0;
                const name = station.meta && station.meta.name 
                    ? station.meta.name : `Pioupiou #${station.id}`;
                const colorClass = speedVal !== null ? getWindColorClass(speedVal) : '';

                const iconHtml = `
                    <div style="position: absolute; transform: translate(-50%, -50%);">
                        <div class="pioupiou-pill ${colorClass}">
                            <span style="display: inline-block; transform: rotate(${heading}deg); font-size: 14px; line-height: 1;">↓</span>
                            <span>${speed}</span>
                        </div>
                    </div>
                `;

                const pioupiouIcon = L.divIcon({ className: 'pioupiou-marker', html: iconHtml, iconSize: [0, 0], popupAnchor: [0, -15] });

                const min = station.measurements && station.measurements.wind_speed_min !== null ? station.measurements.wind_speed_min : '-';
                const max = station.measurements && station.measurements.wind_speed_max !== null ? station.measurements.wind_speed_max : '-';
                const dirDegrees = station.measurements && station.measurements.wind_heading !== null ? station.measurements.wind_heading : 0;
                const cardinal = getCardinalDirection(dirDegrees);

                const marker = L.marker([lat, lon], { icon: pioupiouIcon }).addTo(pioupiouLayer);

                // Définition de la popup standard
                // Construction du contenu de la popup avec le nom cliquable
                const popupContent = `
                    <div style="text-align: center; font-family: inherit; line-height: 1.45;">
                        <strong style="font-size: 14px; color: var(--accent-color); cursor: pointer; text-decoration: underline;" onclick="openPioupiouWidget(${station.id})">${name}</strong><br>
                        <div style="font-size: 12px; margin-top: 5px;">
                            Vent : <span class="${colorClass}"><b>${speed} km/h</b></span> (${cardinal})<br>
                            <div style="display: flex; justify-content: space-between; gap: 10px; font-size: 11px; color: var(--text-muted); margin-top: 5px;">
                                <span>Min: ${min}</span>
                                <span>Max: ${max}</span>
                            </div>
                        </div>
                    </div>
                `;

                marker.bindPopup(popupContent);
                
                marker.on('click', function(e) {
                    this.openPopup();
                });                        
            });
        }
    } catch (error) { console.error("Erreur lors du chargement des balises Pioupiou :", error); }
}

export { loadPioupiouStations, openPioupiouWidget, closePioupiouWidget };