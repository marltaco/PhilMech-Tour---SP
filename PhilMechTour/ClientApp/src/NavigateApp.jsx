import { useCallback, useEffect, useRef, useState } from 'react';
import MapView from './components/MapView.jsx';
import DirectoryDrawer from './components/DirectoryDrawer.jsx';
import TourViewer from './components/TourViewer.jsx';

export default function NavigateApp() {
    const [buildings, setBuildings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [selectedBuildingId, setSelectedBuildingId] = useState(null);
    const [activeTour, setActiveTour] = useState(null);
    const [unavailableName, setUnavailableName] = useState(null);

    const buildingsRef = useRef([]);
    const handledUrlRef = useRef(false);

    useEffect(() => {
        buildingsRef.current = buildings;
    }, [buildings]);

    // Auto-dismiss the 360° unavailable toast after 4.5s
    useEffect(() => {
        if (!unavailableName) return;
        const timer = setTimeout(() => setUnavailableName(null), 4500);
        return () => clearTimeout(timer);
    }, [unavailableName]);

    const openBuildingTour = useCallback(async (buildingId) => {
        const selected = buildingsRef.current.find(
            (b) => String(b.buildingId) === String(buildingId)
        );

        if (selected) {
            setSelectedBuildingId(selected.buildingId);
        }

        if (selected?.code === 'MAIN') {
            setUnavailableName(null);
            setActiveTour({
                mode: 'streetview',
                name: selected.name,
                latitude: selected.latitude,
                longitude: selected.longitude,
            });
            return;
        }

        try {
            const res = await fetch(`/api/tour/building/${buildingId}`);
            if (!res.ok) {
                setUnavailableName(selected?.name || 'This facility');
                return;
            }

            const data = await res.json();
            if (data.building?.code === 'MAIN') {
                setUnavailableName(null);
                setActiveTour({
                    mode: 'streetview',
                    name: data.building.name,
                    latitude: data.building.latitude ?? selected?.latitude,
                    longitude: data.building.longitude ?? selected?.longitude,
                });
                return;
            }

            if (!data.pannellumConfig?.default?.firstScene) {
                setUnavailableName(data.building?.name || selected?.name || 'This facility');
                return;
            }

            setUnavailableName(null);
            setActiveTour({
                mode: 'pannellum',
                name: data.building?.name || selected?.name || 'PHilMech Facility',
                config: data.pannellumConfig,
                steps: [],
            });
        } catch {
            setUnavailableName(selected?.name || 'This facility');
        }
    }, []);

    const openGuidedRoute = useCallback(
        async (destinationId, fallbackBuildingId = null) => {
            try {
                const res = await fetch(`/api/tour/route/${destinationId}`);
                if (!res.ok) {
                    if (fallbackBuildingId) openBuildingTour(fallbackBuildingId);
                    return;
                }

                const data = await res.json();
                if (!data.pannellumConfig?.default?.firstScene) {
                    if (fallbackBuildingId) openBuildingTour(fallbackBuildingId);
                    return;
                }

                setUnavailableName(null);
                setActiveTour({
                    mode: 'pannellum',
                    name: data.destination?.name || data.building?.name || 'Guided Route',
                    config: data.pannellumConfig,
                    steps: data.steps || [],
                });
            } catch {
                if (fallbackBuildingId) openBuildingTour(fallbackBuildingId);
            }
        },
        [openBuildingTour]
    );

    // Load buildings once on mount
    useEffect(() => {
        let active = true;
        fetch('/api/tour/buildings')
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => {
                if (active) {
                    setBuildings(Array.isArray(data) ? data : []);
                    setLoading(false);
                }
            })
            .catch(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    // Handle ?q= and ?bldg= handoff from Home (/)
    useEffect(() => {
        if (handledUrlRef.current || buildings.length === 0) return;
        handledUrlRef.current = true;

        const params = new URLSearchParams(window.location.search);
        const q = params.get('q');
        const bldgId = params.get('bldg');

        if (q) {
            setSearchQuery(q);
            setDrawerOpen(true);
        }
        if (bldgId) {
            openBuildingTour(Number(bldgId));
        }
    }, [buildings, openBuildingTour]);

    // Global search bridge for wwwroot/js/global-search.js
    useEffect(() => {
        window.openBuildingTour = openBuildingTour;
        window.openGuidedRoute = openGuidedRoute;

        const onSearch = (e) => {
            setSearchQuery(e.detail?.q ?? '');
            if (e.detail?.openDrawer) {
                setDrawerOpen(true);
            }
            if (e.detail?.buildingId) {
                openBuildingTour(Number(e.detail.buildingId));
            }
        };

        window.addEventListener('wayfinder:search', onSearch);
        return () => {
            delete window.openBuildingTour;
            delete window.openGuidedRoute;
            window.removeEventListener('wayfinder:search', onSearch);
        };
    }, [openBuildingTour, openGuidedRoute]);

    return (
        <div className="relative w-full h-full overflow-hidden bg-surface-light-low dark:bg-surface-dark">
            {/* Interactive Campus Map */}
            <MapView
                buildings={buildings}
                selectedBuildingId={selectedBuildingId}
                onSelectBuilding={setSelectedBuildingId}
                onOpenTour={openBuildingTour}
            />

            {/* Top-Left Drawer Toggle HUD */}
            {!drawerOpen && (
                <div className="absolute top-4 right-4 z-[450] flex items-center gap-2">
                    <button
                        id="toggleListBtn"
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        className="px-3.5 py-2 bg-white/95 dark:bg-surface-dark-low/95 border border-gray-300 dark:border-outline-dark hover:border-philmech-gold text-surface-dark dark:text-[#e2e2e5] font-mono text-xs font-semibold uppercase tracking-[0.1em] shadow-lg backdrop-blur cursor-pointer"
                    >
                        ⊞ SHOW LIST ({loading ? '...' : buildings.length})
                    </button>
                </div>
            )}

            {/* Facility Directory Drawer */}
            <DirectoryDrawer
                isOpen={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                buildings={buildings}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedCategory={selectedCategory}
                onCategoryChange={setSelectedCategory}
                selectedBuildingId={selectedBuildingId}
                onFocusBuilding={(id) => {
                    setSelectedBuildingId(id);
                    if (window.innerWidth < 640) setDrawerOpen(false);
                }}
                onOpenTour={openBuildingTour}
                onOpenRoute={openGuidedRoute}
            />

            {/* 360° Panorama / Street View Modal */}
            <TourViewer tour={activeTour} onClose={() => setActiveTour(null)} />

            {/* Fallback Toast for Buildings Without 360° Panoramas */}
            {unavailableName && (
                <div
                    id="tourUnavailableToast"
                    className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[1250] bg-white dark:bg-surface-dark-low text-surface-dark dark:text-[#e2e2e5] border border-philmech-gold px-4 py-3 shadow-2xl flex items-center gap-3"
                >
                    <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-philmech-gold font-semibold">
                        360° PENDING
                    </span>
                    <span className="text-xs sm:text-sm">
                        {unavailableName} does not have 360° panoramas uploaded yet.
                    </span>
                    <button
                        type="button"
                        onClick={() => setUnavailableName(null)}
                        className="font-mono text-xs text-[#6D6E71] hover:text-philmech-gold cursor-pointer"
                    >
                        ✕
                    </button>
                </div>
            )}
        </div>
    );
}