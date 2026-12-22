import { useEffect, useRef, useState } from 'react';

export default function TourViewer({ tour, onClose }) {
    const viewerElRef = useRef(null);
    const viewerInstanceRef = useRef(null);
    const [currentScene, setCurrentScene] = useState(null);
    const [stepIndex, setStepIndex] = useState(0);

    // Close modal on Escape key
    useEffect(() => {
        if (!tour) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [tour, onClose]);

    // Mount and destroy Pannellum viewer cleanly
    useEffect(() => {
        if (!tour || tour.mode !== 'pannellum' || !viewerElRef.current) return;
        const pannellum = window.pannellum;
        if (!pannellum) return;

        const config = {
            ...tour.config,
            default: {
                autoLoad: true,
                showControls: true,
                ...tour.config?.default,
            },
        };

        const viewer = pannellum.viewer(viewerElRef.current, config);
        viewerInstanceRef.current = viewer;
        setCurrentScene(config.default?.firstScene || null);
        setStepIndex(0);

        viewer.on('scenechange', (sceneId) => {
            setCurrentScene(sceneId);
        });

        return () => {
            try {
                viewer.destroy();
            } catch {
                // Ignore cleanup errors if Pannellum already detached
            }
            viewerInstanceRef.current = null;
        };
    }, [tour]);

    if (!tour) return null;

    const sceneEntries =
        tour.mode === 'pannellum' && tour.config?.scenes
            ? Object.entries(tour.config.scenes)
            : [];

    const steps = Array.isArray(tour.steps) ? tour.steps : [];
    const activeStep = steps[stepIndex] || null;

    const handleLoadScene = (sceneId) => {
        if (viewerInstanceRef.current && sceneId) {
            viewerInstanceRef.current.loadScene(sceneId);
            setCurrentScene(sceneId);
        }
    };

    const handleStepSelect = (idx) => {
        setStepIndex(idx);
        const step = steps[idx];
        if (step?.sceneKey && viewerInstanceRef.current) {
            viewerInstanceRef.current.loadScene(step.sceneKey, step.arrowPitch ?? 0, step.arrowYaw ?? 0);
            setCurrentScene(step.sceneKey);
        }
    };

    const lat = tour.latitude ?? 15.739795;
    const lng = tour.longitude ?? 120.939956;
    const streetViewEmbedUrl = `https://maps.google.com/maps?q=&layer=c&cbll=${lat},${lng}&cbp=11,0,0,0,0&output=svembed`;
    const streetViewExternalUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`${tour.name} viewer`}
            className="fixed inset-0 z-[1200] flex flex-col bg-surface-dark text-[#e2e2e5]"
        >
            {/* Top Bar */}
            <div className="px-4 py-3 bg-surface-dark-low border-b border-outline-dark flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-philmech-gold font-semibold">
                        {tour.mode === 'streetview' ? 'Google Street View' : '360° Interactive Panorama'}
                    </p>
                    <h2 className="font-display text-sm sm:text-base font-bold truncate">
                        {tour.name}
                    </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {tour.mode === 'streetview' && (
                        <a
                            href={streetViewExternalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 border border-outline-dark hover:border-philmech-gold font-mono text-[11px] uppercase tracking-[0.08em] text-[#e2e2e5] no-underline"
                        >
                            Open in Maps ↗
                        </a>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3 py-1.5 bg-philmech-gold text-surface-dark font-mono text-[11px] font-bold uppercase tracking-[0.08em] hover:opacity-90 cursor-pointer"
                    >
                        ✕ Close
                    </button>
                </div>
            </div>

            {/* Viewer Stage */}
            <div className="relative flex-1 w-full bg-black">
                {tour.mode === 'streetview' ? (
                    <iframe
                        title={`${tour.name} Street View`}
                        src={streetViewEmbedUrl}
                        className="w-full h-full border-0"
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                    />
                ) : (
                    <div ref={viewerElRef} className="w-full h-full" />
                )}

                {/* Scene Switcher Pills (for buildings with 2+ scenes) */}
                {sceneEntries.length > 1 && (
                    <div className="absolute top-3 left-3 z-20 flex flex-wrap gap-1.5 max-w-[calc(100%-24px)]">
                        {sceneEntries.map(([sceneKey, sceneData]) => {
                            const active = sceneKey === currentScene;
                            return (
                                <button
                                    key={sceneKey}
                                    type="button"
                                    onClick={() => handleLoadScene(sceneKey)}
                                    className={`px-2.5 py-1 font-mono text-[11px] border backdrop-blur transition-colors cursor-pointer ${active
                                            ? 'bg-philmech-gold border-philmech-gold text-surface-dark font-bold'
                                            : 'bg-surface-dark-low/85 border-outline-dark text-[#e2e2e5] hover:border-philmech-gold'
                                        }`}
                                >
                                    {sceneData.title || sceneKey}
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Guided Route Stepper (when launched from a destination with RouteSteps) */}
                {activeStep && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-24px)] max-w-xl bg-surface-dark-low/95 border border-philmech-gold px-4 py-3 shadow-2xl backdrop-blur">
                        <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-philmech-gold font-semibold">
                                Step {stepIndex + 1} of {steps.length}
                            </span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={stepIndex === 0}
                                    onClick={() => handleStepSelect(stepIndex - 1)}
                                    className="px-2 py-0.5 border border-outline-dark font-mono text-[10px] disabled:opacity-40 cursor-pointer"
                                >
                                    ← Prev
                                </button>
                                <button
                                    type="button"
                                    disabled={stepIndex >= steps.length - 1}
                                    onClick={() => handleStepSelect(stepIndex + 1)}
                                    className="px-2 py-0.5 border border-philmech-gold text-philmech-gold font-mono text-[10px] disabled:opacity-40 cursor-pointer"
                                >
                                    Next →
                                </button>
                            </div>
                        </div>
                        <p className="text-xs sm:text-sm text-[#e2e2e5]">{activeStep.instruction}</p>
                    </div>
                )}
            </div>
        </div>
    );
}