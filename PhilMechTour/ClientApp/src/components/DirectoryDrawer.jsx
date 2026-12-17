import { useMemo } from 'react';

export default function DirectoryDrawer({
    isOpen,
    onClose,
    buildings,
    searchQuery,
    onSearchChange,
    selectedCategory,
    onCategoryChange,
    selectedBuildingId,
    onFocusBuilding,
    onOpenTour,
    onOpenRoute,
}) {
    const categories = useMemo(() => {
        const unique = Array.from(
            new Set(buildings.map((b) => b.category).filter(Boolean))
        );
        return ['All', ...unique];
    }, [buildings]);

    const filteredBuildings = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return buildings.filter((b) => {
            if (selectedCategory !== 'All' && b.category !== selectedCategory) {
                return false;
            }

            if (!q) return true;

            const rooms = b.destinations || b.rooms || [];
            const bldgHaystack = `${b.name || ''} ${b.code || ''} ${b.category || ''}`.toLowerCase();
            if (bldgHaystack.includes(q)) return true;

            return rooms.some((r) =>
                `${r.name || ''} ${r.code || ''} ${r.details || ''}`.toLowerCase().includes(q)
            );
        });
    }, [buildings, searchQuery, selectedCategory]);

    if (!isOpen) return null;

    return (
        <aside
            id="buildingDrawer"
            className="absolute top-0 right-0 bottom-0 z-[500] w-full sm:w-[360px] flex flex-col bg-white/95 dark:bg-surface-dark-low/95 backdrop-blur border-l border-gray-200 dark:border-outline-dark shadow-2xl"
        >
            {/* Header */}
            <div className="px-4 py-3 border-b border-gray-200 dark:border-outline-dark flex items-center justify-between gap-2">
                <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-philmech-gold font-semibold">
                        Facility Directory
                    </p>
                    <h2 className="font-display text-sm font-bold text-surface-dark dark:text-[#e2e2e5]">
                        {filteredBuildings.length} of {buildings.length} Locations
                    </h2>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="px-2.5 py-1 border border-gray-300 dark:border-outline-dark font-mono text-[11px] text-surface-dark dark:text-[#e2e2e5] hover:border-philmech-gold hover:text-philmech-gold transition-colors cursor-pointer"
                >
                    ✕ HIDE
                </button>
            </div>

            {/* Search & Category Filters */}
            <div className="p-3 border-b border-gray-200 dark:border-outline-dark space-y-2.5">
                <div className="relative">
                    <input
                        id="roomSearch"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Filter buildings, divisions, or rooms..."
                        className="w-full px-3 py-2 pr-8 text-xs bg-surface-light-low dark:bg-surface-dark border border-gray-300 dark:border-outline-dark text-surface-dark dark:text-[#e2e2e5] placeholder:text-[#6D6E71] focus:outline-none focus:border-philmech-gold"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => onSearchChange('')}
                            aria-label="Clear filter"
                            className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-xs text-[#6D6E71] hover:text-philmech-gold cursor-pointer"
                        >
                            ✕
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => {
                        const active = selectedCategory === cat;
                        return (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => onCategoryChange(cat)}
                                className={`px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] border transition-colors cursor-pointer ${active
                                        ? 'bg-philmech-green border-philmech-green text-white'
                                        : 'border-gray-300 dark:border-outline-dark text-[#38393C] dark:text-[#bfc9bd] hover:border-philmech-gold'
                                    }`}
                            >
                                {cat}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Building List */}
            <div id="buildingList" className="flex-1 overflow-y-auto divide-y divide-gray-200 dark:divide-outline-dark">
                {filteredBuildings.length === 0 ? (
                    <div className="p-6 text-center space-y-2">
                        <p className="font-mono text-xs uppercase tracking-[0.1em] text-philmech-gold">
                            No Matching Facilities
                        </p>
                        <p className="text-xs text-[#38393C] dark:text-[#bfc9bd]">
                            Try clearing your filter or switching the category back to All.
                        </p>
                    </div>
                ) : (
                    filteredBuildings.map((b) => {
                        const isSelected = String(b.buildingId) === String(selectedBuildingId);
                        const isMainGate = b.code === 'MAIN';
                        const rooms = b.destinations || b.rooms || [];

                        return (
                            <div
                                key={b.buildingId}
                                className={`p-3.5 transition-colors ${isSelected
                                        ? 'bg-philmech-green/10 dark:bg-philmech-green/20 border-l-2 border-l-philmech-gold'
                                        : 'hover:bg-surface-light-low dark:hover:bg-surface-dark-card'
                                    }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => onFocusBuilding(b.buildingId)}
                                        className="text-left flex-1 min-w-0 cursor-pointer"
                                    >
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="px-1.5 py-0.5 bg-philmech-green/10 dark:bg-philmech-green/30 border border-philmech-green/40 text-philmech-green dark:text-philmech-mint font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">
                                                {b.code}
                                            </span>
                                            <span className="font-mono text-[10px] text-[#6D6E71] dark:text-[#bfc9bd] truncate">
                                                {b.category}
                                            </span>
                                        </div>
                                        <h3 className="font-display text-sm font-semibold text-surface-dark dark:text-[#e2e2e5] leading-snug">
                                            {b.name}
                                        </h3>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => onOpenTour(b.buildingId)}
                                        className="shrink-0 px-2.5 py-1.5 bg-philmech-green hover:bg-philmech-green/90 text-white font-mono text-[10px] font-semibold uppercase tracking-[0.08em] cursor-pointer"
                                    >
                                        {isMainGate ? 'Street View' : '360° Tour'}
                                    </button>
                                </div>

                                {rooms.length > 0 && (
                                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                                        {rooms.map((room) => (
                                            <button
                                                key={room.destinationId ?? room.code ?? room.name}
                                                type="button"
                                                onClick={() =>
                                                    room.destinationId
                                                        ? onOpenRoute(room.destinationId, b.buildingId)
                                                        : onOpenTour(b.buildingId)
                                                }
                                                title={room.details || room.name}
                                                className="px-2 py-0.5 text-[11px] bg-surface-light-low dark:bg-surface-dark border border-gray-200 dark:border-outline-dark text-[#38393C] dark:text-[#bfc9bd] hover:border-philmech-gold hover:text-philmech-gold transition-colors cursor-pointer"
                                            >
                                                {room.name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </aside>
    );
}