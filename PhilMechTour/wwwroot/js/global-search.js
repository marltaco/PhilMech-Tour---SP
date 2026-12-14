(function () {
    const searchWrap = document.getElementById('globalSearchWrap');
    const searchForm = document.getElementById('globalSearchForm');
    const searchInput = document.getElementById('globalSearchInput');
    const clearBtn = document.getElementById('globalSearchClear');
    const dropdown = document.getElementById('globalSearchDropdown');

    if (!searchInput || !dropdown) return;

    // Division & office keyword aliases so acronym searches match their host buildings
    const DIVISION_ALIASES = [
        { code: 'OD', title: 'Office of the Director', keywords: 'administration director executive' },
        { code: 'IMS', title: 'Integrated Management System Unit', keywords: 'administration iso quality' },
        { code: 'AMD', title: 'Agricultural Mechanization Division', keywords: 'engineering workshop machinery' },
        { code: 'BPED', title: 'Bioprocess Engineering Division', keywords: 'bioprocess food processing r&d' },
        { code: 'FPD', title: 'Food Protection Division', keywords: 'food protection pest r&d' },
        { code: 'LSD', title: 'Laboratory Services Division', keywords: 'laboratory analytical testing' },
        { code: 'SEPRD', title: 'Socio-economic & Policy Research Division', keywords: 'research policy socio-economic' },
        { code: 'EDD', title: 'Enterprise Development Division', keywords: 'enterprise training incubation' },
        { code: 'TMTD', title: 'Technology Management & Training Division', keywords: 'tmdc training commercialization' },
        { code: 'ACD', title: 'Applied Communication Division', keywords: 'communication library media' },
        { code: 'FMFOD', title: 'Facility Management & Field Operations Division', keywords: 'fmfod field operations rcef' },
        { code: 'PMITD', title: 'Planning, Management & IT Division', keywords: 'administration planning it gis' },
        { code: 'FD', title: 'Finance Division', keywords: 'administration finance accounting budget' },
        { code: 'AD', title: 'Administrative Division', keywords: 'administration dormitory training motorpool hr' }
    ];

    let cachedBuildings = null;
    let fetchPromise = null;

    async function loadBuildings() {
        if (cachedBuildings) return cachedBuildings;
        if (!fetchPromise) {
            fetchPromise = fetch('/api/tour/buildings')
                .then(res => (res.ok ? res.json() : []))
                .then(data => {
                    cachedBuildings = Array.isArray(data) ? data : [];
                    return cachedBuildings;
                })
                .catch(() => []);
        }
        return fetchPromise;
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function isOnNavigatePage() {
        return window.location.pathname.toLowerCase().includes('/navigate');
    }

    // Syncs query into /Navigate's building list drawer in real time
    function syncNavigateDrawer(query, autoOpenDrawer = true) {
        if (!isOnNavigatePage()) return;

        const drawer = document.getElementById('buildingDrawer');
        const drawerInput = document.getElementById('roomSearch');

        if (autoOpenDrawer && drawer && drawer.hidden) {
            drawer.hidden = false;
        }

        if (drawerInput && drawerInput.value !== query) {
            drawerInput.value = query;
            drawerInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }

    function buildSearchMatches(buildings, rawQuery) {
        const q = rawQuery.trim().toLowerCase();
        if (!q) return [];

        const results = [];
        const seenKeys = new Set();

        // 1. Match Buildings & their Rooms/Destinations from API
        buildings.forEach(b => {
            const bName = b.name || b.buildingName || '';
            const bCode = b.code || b.shortCode || '';
            const bDesc = b.description || '';
            const bHaystack = `${bName} ${bCode} ${bDesc}`.toLowerCase();

            if (bHaystack.includes(q)) {
                const key = `bldg-${b.buildingId}`;
                if (!seenKeys.has(key)) {
                    seenKeys.add(key);
                    results.push({
                        type: 'Building',
                        badge: bCode || 'BUILDING',
                        title: bName,
                        subtitle: 'View building on campus map & 360°',
                        buildingId: b.buildingId,
                        queryText: bName
                    });
                }
            }

            const rooms = b.destinations || b.rooms || [];
            rooms.forEach(r => {
                const rName = r.name || r.destinationName || r.title || '';
                const rCode = r.roomCode || r.code || '';
                if (`${rName} ${rCode}`.toLowerCase().includes(q)) {
                    const key = `room-${b.buildingId}-${rName}`;
                    if (!seenKeys.has(key)) {
                        seenKeys.add(key);
                        results.push({
                            type: 'Office / Room',
                            badge: bCode || bName,
                            title: rName,
                            subtitle: `Inside ${bName}`,
                            buildingId: b.buildingId,
                            queryText: rName
                        });
                    }
                }
            });
        });

        // 2. Match PHilMech Division Acronyms (OD, AMD, BPED, FMFOD, etc.)
        DIVISION_ALIASES.forEach(div => {
            const hay = `${div.code} ${div.title} ${div.keywords}`.toLowerCase();
            if (hay.includes(q)) {
                const matchedBldg = buildings.find(b => {
                    const text = `${b.name || ''} ${b.code || ''} ${b.description || ''}`.toLowerCase();
                    return div.keywords.split(' ').some(kw => kw.length > 2 && text.includes(kw));
                });

                const key = `div-${div.code}`;
                if (!seenKeys.has(key)) {
                    seenKeys.add(key);
                    results.push({
                        type: 'Division',
                        badge: div.code,
                        title: div.title,
                        subtitle: matchedBldg ? `Located at ${matchedBldg.name}` : 'Search campus map for this division',
                        buildingId: matchedBldg ? matchedBldg.buildingId : null,
                        queryText: matchedBldg ? matchedBldg.name : div.code
                    });
                }
            }
        });

        return results.slice(0, 8);
    }

    function renderDropdown(matches, rawQuery) {
        const q = rawQuery.trim();
        if (!q) {
            dropdown.hidden = true;
            dropdown.innerHTML = '';
            return;
        }

        if (matches.length === 0) {
            dropdown.innerHTML = `
                <div class="gs-empty">
                    No exact match for "<strong>${escapeHtml(q)}</strong>". Press <strong>Enter</strong> to search the full campus list.
                </div>`;
            dropdown.hidden = false;
            return;
        }

        dropdown.innerHTML = matches.map((item, idx) => `
            <button type="button"
                    class="gs-item"
                    role="option"
                    data-idx="${idx}"
                    data-bldg-id="${item.buildingId ?? ''}"
                    data-query="${escapeHtml(item.queryText)}">
                <span class="gs-item-badge">${escapeHtml(item.badge)}</span>
                <span class="gs-item-body">
                    <strong>${escapeHtml(item.title)}</strong>
                    <small>${escapeHtml(item.subtitle)}</small>
                </span>
                <span class="gs-item-action">Go →</span>
            </button>
        `).join('');

        dropdown.hidden = false;

        dropdown.querySelectorAll('.gs-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const bldgId = btn.getAttribute('data-bldg-id');
                const queryText = btn.getAttribute('data-query') || q;
                dropdown.hidden = true;

                if (isOnNavigatePage()) {
                    searchInput.value = queryText;
                    syncNavigateDrawer(queryText, true);
                    if (bldgId && typeof window.openBuildingTour === 'function') {
                        window.openBuildingTour(Number(bldgId));
                    }
                } else {
                    const params = new URLSearchParams();
                    params.set('q', queryText);
                    if (bldgId) params.set('bldg', bldgId);
                    window.location.href = `/Navigate?${params.toString()}`;
                }
            });
        });
    }

    // Input & Focus listeners
    searchInput.addEventListener('focus', async () => {
        const buildings = await loadBuildings();
        if (searchInput.value.trim()) {
            renderDropdown(buildSearchMatches(buildings, searchInput.value), searchInput.value);
        }
    });

    searchInput.addEventListener('input', async () => {
        const val = searchInput.value;
        if (clearBtn) clearBtn.hidden = val.length === 0;

        if (isOnNavigatePage()) {
            syncNavigateDrawer(val, val.trim().length > 0);
        }

        const buildings = await loadBuildings();
        renderDropdown(buildSearchMatches(buildings, val), val);
    });

    clearBtn?.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.hidden = true;
        dropdown.hidden = true;
        if (isOnNavigatePage()) {
            syncNavigateDrawer('', false);
        }
        searchInput.focus();
    });

    // Prevent full page reload when submitting on /Navigate
    searchForm?.addEventListener('submit', (e) => {
        if (isOnNavigatePage()) {
            e.preventDefault();
            dropdown.hidden = true;
            syncNavigateDrawer(searchInput.value, true);
        }
    });

    // Close dropdown on outside click or Escape
    document.addEventListener('click', (e) => {
        if (searchWrap && !searchWrap.contains(e.target)) {
            dropdown.hidden = true;
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            dropdown.hidden = true;
        }
    });

    // On /Navigate page load: read ?q= and ?bldg= from URL and auto-filter drawer
    window.addEventListener('DOMContentLoaded', () => {
        const params = new URLSearchParams(window.location.search);
        const initialQ = params.get('q');
        const initialBldg = params.get('bldg');

        if (initialQ) {
            searchInput.value = initialQ;
            if (clearBtn) clearBtn.hidden = false;
        }

        if (!isOnNavigatePage() || (!initialQ && !initialBldg)) return;

        let attempts = 0;
        const timer = setInterval(() => {
            attempts++;
            const drawerInput = document.getElementById('roomSearch');
            const listEl = document.getElementById('buildingList');
            const isPopulated = listEl && listEl.children.length > 0;

            if (drawerInput && isPopulated) {
                clearInterval(timer);
                if (initialQ) {
                    syncNavigateDrawer(initialQ, true);
                }
                if (initialBldg && typeof window.openBuildingTour === 'function') {
                    window.openBuildingTour(Number(initialBldg));
                }
            } else if (attempts >= 25) {
                clearInterval(timer);
            }
        }, 120);
    });
})();