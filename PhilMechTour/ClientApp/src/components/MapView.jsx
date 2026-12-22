import { useEffect, useRef, useState } from 'react';

const CAMPUS_CENTER = [15.7409, 120.9393];
const DEFAULT_ZOOM = 17;

const TILE_LAYERS = {
    satellite: {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri &mdash; PHilMech Campus Map',
        maxZoom: 20,
    },
    street: {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 20,
    },
};

export default function MapView({
    buildings,
    selectedBuildingId,
    onSelectBuilding,
    onOpenTour,
}) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const tileLayerRef = useRef(null);
    const markersLayerRef = useRef(null);
    const markerMapRef = useRef(new Map());
    const [tileMode, setTileMode] = useState('satellite');

    // 1. Initialize Leaflet once and destroy cleanly on unmount (StrictMode-safe)
    useEffect(() => {
        const L = window.L;
        if (!L || !containerRef.current || mapRef.current) return;

        const map = L.map(containerRef.current, {
            center: CAMPUS_CENTER,
            zoom: DEFAULT_ZOOM,
            zoomControl: false,
        });

        L.control.zoom({ position: 'bottomright' }).addTo(map);
        markersLayerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;

        // Ensure proper sizing if container flex/grid settles after first paint
        const resizeTimer = setTimeout(() => map.invalidateSize(), 150);

        return () => {
            clearTimeout(resizeTimer);
            map.remove();
            mapRef.current = null;
            tileLayerRef.current = null;
            markersLayerRef.current = null;
            markerMapRef.current.clear();
        };
    }, []);

    // 2. Swap satellite / street tile layer
    useEffect(() => {
        const L = window.L;
        const map = mapRef.current;
        if (!L || !map) return;

        if (tileLayerRef.current) {
            map.removeLayer(tileLayerRef.current);
        }

        const cfg = TILE_LAYERS[tileMode];
        tileLayerRef.current = L.tileLayer(cfg.url, {
            attribution: cfg.attribution,
            maxZoom: cfg.maxZoom,
        }).addTo(map);
    }, [tileMode]);

    // 3. Render building markers whenever buildings or active selection changes
    useEffect(() => {
        const L = window.L;
        const layer = markersLayerRef.current;
        if (!L || !layer) return;

        layer.clearLayers();
        markerMapRef.current.clear();

        buildings.forEach((b) => {
            if (typeof b.latitude !== 'number' || typeof b.longitude !== 'number') return;

            const isSelected = String(b.buildingId) === String(selectedBuildingId);
            const isMainGate = b.code === 'MAIN';

            const icon = L.divIcon({
                className: 'wayfinder-pin-wrapper',
                html: `
          <div style="
            display:inline-flex;align-items:center;gap:4px;
            padding:3px 7px;white-space:nowrap;
            font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
            font-size:10px;font-weight:700;letter-spacing:0.06em;
            background:${isSelected ? '#D4AF37' : '#0B4619'};
            color:${isSelected ? '#111315' : '#FFFFFF'};
            border:1.5px solid ${isSelected ? '#FFFFFF' : '#D4AF37'};
            box-shadow:0 4px 12px rgba(0,0,0,0.45);
            transform:translate(-50%,-50%);
            cursor:pointer;
          ">
            <span>${b.code || 'BLDG'}</span>
          </div>
        `,
                iconSize: [0, 0],
                iconAnchor: [0, 0],
            });

            const marker = L.marker([b.latitude, b.longitude], { icon });

            // Build safe DOM popup with interactive action button
            const popupEl = document.createElement('div');
            popupEl.className = 'min-w-[200px] space-y-2 p-0.5';

            const codeEl = document.createElement('div');
            codeEl.className = 'font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-philmech-gold';
            codeEl.textContent = `${b.code} • ${b.category || 'Facility'}`;

            const nameEl = document.createElement('div');
            nameEl.className = 'font-display text-sm font-bold text-surface-dark leading-snug';
            nameEl.textContent = b.name;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className =
                'w-full mt-1 px-3 py-1.5 bg-philmech-green hover:bg-philmech-green/90 text-white font-mono text-[11px] font-semibold uppercase tracking-[0.08em] cursor-pointer';
            btn.textContent = isMainGate ? 'Open Street View →' : 'Launch 360° Tour →';
            btn.addEventListener('click', () => onOpenTour(b.buildingId));

            popupEl.append(codeEl, nameEl, btn);
            marker.bindPopup(popupEl, { maxWidth: 260 });

            marker.on('click', () => onSelectBuilding(b.buildingId));
            marker.addTo(layer);
            markerMapRef.current.set(String(b.buildingId), marker);
        });
    }, [buildings, selectedBuildingId, onSelectBuilding, onOpenTour]);

    // 4. Fly to building and open popup when selected from drawer or search
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !selectedBuildingId) return;

        const target = buildings.find(
            (b) => String(b.buildingId) === String(selectedBuildingId)
        );
        if (!target) return;

        map.flyTo([target.latitude, target.longitude], 18, { duration: 0.65 });
        const marker = markerMapRef.current.get(String(selectedBuildingId));
        if (marker) {
            marker.openPopup();
        }
    }, [selectedBuildingId, buildings]);

    return (
        <div className="absolute inset-0 w-full h-full">
            <div ref={containerRef} className="absolute inset-0 w-full h-full z-0" />

            {/* Map Layer Switcher */}
            <div className="absolute bottom-6 left-4 z-[450] flex border border-gray-300 dark:border-outline-dark bg-white/95 dark:bg-surface-dark-low/95 shadow-lg backdrop-blur">
                <button
                    type="button"
                    onClick={() => setTileMode('satellite')}
                    className={`px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${tileMode === 'satellite'
                            ? 'bg-philmech-green text-white'
                            : 'text-surface-dark dark:text-[#bfc9bd] hover:bg-surface-light-low dark:hover:bg-surface-dark-card'
                        }`}
                >
                    Satellite
                </button>
                <button
                    type="button"
                    onClick={() => setTileMode('street')}
                    className={`px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${tileMode === 'street'
                            ? 'bg-philmech-green text-white'
                            : 'text-surface-dark dark:text-[#bfc9bd] hover:bg-surface-light-low dark:hover:bg-surface-dark-card'
                        }`}
                >
                    Street
                </button>
            </div>
        </div>
    );
}