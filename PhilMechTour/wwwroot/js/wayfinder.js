const DEFAULT_CENTER = [15.739795, 120.939956]; // PHilMech Main Entrance
const DEFAULT_ZOOM = 18;
const DEV_COORD_PICKER = true; // Set to false once all building pins are placed

// Bounds centered around the PHilMech compound and highway entrance
const PHILMECH_BOUNDS = L.latLngBounds(
    [15.7300, 120.9280], // Southwest corner
    [15.7490, 120.9480]  // Northeast corner
);

let map = null;
let markerLayer = null;
let allBuildings = [];
let userLocation = null;

let viewer = null;
let activeSteps = [];
let sceneHistory = [];
let currentSceneKey = null;
let activeTitle = '';


const mapView = document.getElementById('mapView');
const tourView = document.getElementById('tourView');
const categoryFilter = document.getElementById('categoryFilter');
const sortOrder = document.getElementById('sortOrder');
const recenterBtn = document.getElementById('recenterBtn');
const toggleListBtn = document.getElementById('toggleListBtn');
const closeDrawerBtn = document.getElementById('closeDrawerBtn');
const buildingDrawer = document.getElementById('buildingDrawer');
const buildingList = document.getElementById('buildingList');
const roomSearch = document.getElementById('roomSearch');

const stepCounter = document.getElementById('stepCounter');
const stepInstruction = document.getElementById('stepInstruction');
const backBtn = document.getElementById('backBtn');
const backToMapBtn = document.getElementById('backToMapBtn');
const panorama = document.getElementById('panorama');
const streetViewViewer = document.getElementById('streetViewViewer');



// --- 1. INITIALIZE LEAFLET MAP ---
function initMap() {
    map = L.map('campusMap', {
        zoomControl: false,
        minZoom: 16,
        maxZoom: 19,
        maxBounds: PHILMECH_BOUNDS,
        maxBoundsViscosity: 0.9
    }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    markerLayer = L.layerGroup().addTo(map);

    // Right-click any PHilMech building roof to copy its exact Lat, Lng
    if (DEV_COORD_PICKER) {
        map.on('contextmenu', (e) => {
            const lat = e.latlng.lat.toFixed(6);
            const lng = e.latlng.lng.toFixed(6);
            const text = `${lat}, ${lng}`;
            L.popup()
                .setLatLng(e.latlng)
                .setContent(`
                    <div style="font-family:sans-serif;font-size:12px;">
                        <strong>Building Coordinates</strong><br/>
                        <code>${text}</code><br/>
                        <button type="button" onclick="navigator.clipboard.writeText('${text}')"
                                style="margin-top:6px;padding:3px 8px;cursor:pointer;">
                            Copy Lat, Lng
                        </button>
                    </div>
                `)
                .openOn(map);
        });
    }

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                renderBuildings();
            },
            () => { /* Geolocation optional */ }
        );
    }

    loadBuildings();
}

async function loadBuildings() {
    const res = await fetch('/api/tour/buildings');
    allBuildings = await res.json();

    // Populate category filter dropdown dynamically from SQL
    const categories = [...new Set(allBuildings.map(b => b.category))];
    categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat.toUpperCase();
        categoryFilter.appendChild(opt);
    });

    renderBuildings();
    fitMapToMarkers();
}

function getDistanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = d => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getFilteredBuildings() {
    const cat = categoryFilter.value;
    const q = roomSearch.value.trim().toLowerCase();

    let list = allBuildings.filter(b => cat === 'ALL' || b.category === cat);

    if (q) {
        list = list.filter(b =>
            b.name.toLowerCase().includes(q) ||
            b.code.toLowerCase().includes(q) ||
            b.destinations.some(d =>
                d.name.toLowerCase().includes(q) ||
                (d.code && d.code.toLowerCase().includes(q))
            )
        );
    }

    if (sortOrder.value === 'NEAREST' && userLocation) {
        list = [...list].sort((a, b) => {
            const distA = a.latitude != null ? getDistanceMeters(userLocation.lat, userLocation.lng, a.latitude, a.longitude) : Infinity;
            const distB = b.latitude != null ? getDistanceMeters(userLocation.lat, userLocation.lng, b.latitude, b.longitude) : Infinity;
            return distA - distB;
        });
    } else {
        list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
}

function renderBuildings() {
    markerLayer.clearLayers();
    const list = getFilteredBuildings();

    // 1. Plot custom gold pins + dark label badges on the Leaflet map
    list.forEach(b => {
        if (b.latitude == null || b.longitude == null) return;

        const icon = L.divIcon({
            className: 'custom-building-pin',
            html: `
                <div class="pin-wrapper">
                    <div class="pin-dot"></div>
                    <div class="pin-badge">
                        <span class="pin-badge-name">${b.name}</span>
                        <span class="pin-badge-code">${b.code}</span>
                    </div>
                </div>
            `,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        });

        const marker = L.marker([b.latitude, b.longitude], { icon }).addTo(markerLayer);
        marker.on('click', (e) => {
            const el = e.originalEvent?.target;
            if (!el?.closest('.pin-dot, .pin-badge')) {
                console.log('Ignored click on:', el);
                return;
            }
            openBuildingTour(b.buildingId);
        });
    });

    // 2. Populate the SHOW LIST drawer
    buildingList.innerHTML = list.map(b => {
        const distLabel = (userLocation && b.latitude != null)
            ? ` • ${Math.round(getDistanceMeters(userLocation.lat, userLocation.lng, b.latitude, b.longitude))}m away`
            : '';

        const roomButtons = b.destinations.map(d => `
            <button type="button"
                    data-dest-id="${d.destinationId}"
                    class="w-full text-left px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 hover:bg-philmech-gold hover:border-philmech-gold hover:text-slate-950 hover:font-bold text-xs font-medium transition cursor-pointer">
                ➜ ${d.code ? d.code + ' — ' : ''}${d.name} (Floor ${d.floorNumber})
            </button>
        `).join('');

        return `
            <div class="rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 hover:border-philmech-green dark:hover:border-philmech-gold p-3 transition">
                <div data-bldg-id="${b.buildingId}" class="group flex justify-between items-start gap-2 cursor-pointer">
                    <div>
                        <div class="text-sm font-bold text-slate-900 dark:text-white group-hover:text-philmech-green dark:group-hover:text-philmech-gold transition">
                            ${b.name}
                        </div>
                        <div class="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                            ${b.code} • ${b.floorCount} floor(s) • ${b.roomCount} room(s)${distLabel}
                        </div>
                    </div>
                </div>
                ${roomButtons ? `<div class="mt-2.5 flex flex-col gap-1.5">${roomButtons}</div>` : ''}
            </div>
        `;
    }).join('') || '<p class="text-xs text-slate-500 dark:text-zinc-400 p-2 m-0">No matching buildings or rooms.</p>';
}

function fitMapToMarkers() {
    const coords = allBuildings
        .filter(b => b.latitude != null && b.longitude != null && PHILMECH_BOUNDS.contains([b.latitude, b.longitude]))
        .map(b => [b.latitude, b.longitude]);

    if (coords.length > 1) {
        map.fitBounds(coords, { padding: [70, 70], maxZoom: 18 });
    } else if (coords.length === 1) {
        map.setView(coords[0], DEFAULT_ZOOM);
    } else {
        map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    }
}

// --- 2. LAUNCH 360° TOUR FROM MAP PIN OR ROOM ---
async function openBuildingTour(buildingId) {
    const selectedBuilding = allBuildings.find(b => String(b.buildingId) === String(buildingId));
    if (selectedBuilding?.code === 'MAIN') {
        launchStreetView(selectedBuilding.name);
        return;
    }

    const res = await fetch(`/api/tour/building/${buildingId}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.building.code === 'MAIN') {
        launchStreetView(data.building.name);
        return;
    }
    launchPannellum(data.pannellumConfig, [], data.building.name);
}

async function openGuidedRoute(destinationId) {
    const res = await fetch(`/api/tour/route/${destinationId}`);
    if (!res.ok) return;
    const data = await res.json();
    launchPannellum(data.pannellumConfig, data.steps, data.destination.name);
}

function launchPannellum(config, steps, title) {
    mapView.hidden = true;
    tourView.hidden = false;
    panorama.hidden = false;
    streetViewViewer.hidden = true;

    activeSteps = steps;
    activeTitle = title;
    sceneHistory = [];
    currentSceneKey = config.default.firstScene;
    backBtn.hidden = true;

    if (viewer) viewer.destroy();
    viewer = pannellum.viewer('panorama', config);

    updateBanner(currentSceneKey);

    viewer.on('scenechange', (newSceneKey) => {
        if (sceneHistory.length > 0 && sceneHistory[sceneHistory.length - 1] === newSceneKey) {
            sceneHistory.pop();
        } else if (currentSceneKey && currentSceneKey !== newSceneKey) {
            sceneHistory.push(currentSceneKey);
        }

        currentSceneKey = newSceneKey;
        backBtn.hidden = sceneHistory.length === 0;
        updateBanner(newSceneKey);
    });
}

function launchStreetView(title) {
    mapView.hidden = true;
    tourView.hidden = false;
    panorama.hidden = true;
    streetViewViewer.hidden = false;
    activeSteps = [];
    activeTitle = title;
    sceneHistory = [];
    backBtn.hidden = true;

    if (viewer) {
        viewer.destroy();
        viewer = null;
    }

    stepCounter.textContent = `${title}: `;
    stepInstruction.textContent = 'Explore the PHilMech Main Gate in Google Street View.';
}

function updateBanner(sceneKey) {
    if (activeSteps.length === 0) {
        stepCounter.textContent = `${activeTitle}: `;
        stepInstruction.textContent = 'Explore in 360° or follow the gold arrows.';
        return;
    }

    const step = activeSteps.find(s => s.sceneKey === sceneKey);
    if (step) {
        stepCounter.textContent = `Step ${step.stepOrder} of ${activeSteps.length}: `;
        stepInstruction.textContent = step.instruction;
    } else {
        stepCounter.textContent = 'Arrived: ';
        stepInstruction.textContent = `You have reached ${activeTitle}.`;
    }
}

// --- 3. EVENT LISTENERS ---
categoryFilter.addEventListener('change', renderBuildings);
sortOrder.addEventListener('change', renderBuildings);
roomSearch.addEventListener('input', renderBuildings);
recenterBtn.addEventListener('click', fitMapToMarkers);

toggleListBtn.addEventListener('click', () => {
    buildingDrawer.hidden = !buildingDrawer.hidden;
    toggleListBtn.textContent = buildingDrawer.hidden ? '⊞ SHOW LIST' : '✕ HIDE LIST';
});

closeDrawerBtn.addEventListener('click', () => {
    buildingDrawer.hidden = true;
    toggleListBtn.textContent = '⊞ SHOW LIST';
});

buildingList.addEventListener('click', (e) => {
    const roomBtn = e.target.closest('[data-dest-id]');
    if (roomBtn) {
        openGuidedRoute(roomBtn.dataset.destId);
        return;
    }
    const bldgHead = e.target.closest('[data-bldg-id]');
    if (bldgHead) {
        openBuildingTour(bldgHead.dataset.bldgId);
    }
});

backBtn.addEventListener('click', () => {
    if (!viewer || sceneHistory.length === 0) return;
    viewer.loadScene(sceneHistory[sceneHistory.length - 1]);
});

backToMapBtn.addEventListener('click', () => {
    if (viewer) {
        viewer.destroy();
        viewer = null;
    }
    tourView.hidden = true;
    panorama.hidden = false;
    streetViewViewer.hidden = true;
    mapView.hidden = false;
    setTimeout(() => map.invalidateSize(), 50);
});

initMap();

