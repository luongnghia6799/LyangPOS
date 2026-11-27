import React, { useEffect, useRef } from 'react';
import { m, AnimatePresence, useDragControls } from 'framer-motion';
import { cn } from '../../lib/utils';
import Portal from '../widgets/Portal';

// Pure GPU-composited easing (iOS/Android native sheet curve) — zero backdrop-filter blur during motion for 60-120fps
const SHEET_OPEN_TRANSITION = { duration: 0.28, ease: [0.32, 0.72, 0, 1] };
const SHEET_CLOSE_TRANSITION = { duration: 0.2, ease: [0.32, 0.72, 0, 1] };
const BACKDROP_TRANSITION = { duration: 0.22, ease: 'easeOut' };

export default function MobileBottomSheet({
    isOpen,
    onClose,
    children,
    zIndexClass = 'z-[70]',
    backdropClassName = 'bg-slate-950/55',
    sheetClassName = 'bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800',
    sheetStyle,
    showHandle = true,
    handleBarClassName = 'bg-slate-300 dark:bg-slate-700',
    closeOnBackdrop = true,
    sheetKey = 'mobile-bottom-sheet',
}) {
    const dragControls = useDragControls();
    const cachedChildrenRef = useRef(children);
    if (isOpen) {
        cachedChildrenRef.current = children;
    }
    const renderedChildren = isOpen ? children : cachedChildrenRef.current;

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose?.();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    return (
        <Portal>
        <AnimatePresence>
            {isOpen && (
                <m.div
                    key={sheetKey}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: BACKDROP_TRANSITION }}
                    exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeIn' } }}
                    className={cn(
                        'fixed inset-0 flex flex-col justify-end items-center android-webview',
                        zIndexClass
                    )}
                >
                    {/* Pure-opacity scrim (no backdrop-blur = zero per-frame GPU repaints on mobile) */}
                    <div
                        aria-hidden="true"
                        onClick={closeOnBackdrop ? onClose : undefined}
                        className={cn('absolute inset-0', backdropClassName)}
                    />

                    {/* Hardware-accelerated sliding sheet */}
                    <m.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0, transition: SHEET_OPEN_TRANSITION }}
                        exit={{ y: '100%', transition: SHEET_CLOSE_TRANSITION }}
                        drag="y"
                        dragControls={dragControls}
                        dragListener={false}
                        dragConstraints={{ top: 0, bottom: 0 }}
                        dragElastic={{ top: 0, bottom: 0.5 }}
                        onDragEnd={(_, info) => {
                            if (info.offset.y > 80 || info.velocity.y > 380) {
                                onClose?.();
                            }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundImage:
                                'radial-gradient(circle at 0% 0%, rgba(45, 80, 22, 0.11) 0%, transparent 48%), radial-gradient(circle at 100% 100%, rgba(212, 165, 116, 0.16) 0%, transparent 52%)',
                            ...sheetStyle,
                            transform: 'translateZ(0)',
                            backfaceVisibility: 'hidden',
                            contain: 'layout style paint',
                        }}
                        className={cn(
                            'relative z-10 w-full rounded-t-[28px] overflow-hidden shadow-[0_-12px_40px_-8px_rgba(0,0,0,0.22)] safe-area-pb flex flex-col will-change-transform',
                            sheetClassName
                        )}
                    >
                        {showHandle && (
                            <div
                                onPointerDown={(e) => dragControls.start(e)}
                                onClick={onClose}
                                className="w-full flex justify-center pt-2.5 pb-1.5 cursor-grab active:cursor-grabbing shrink-0 touch-none select-none"
                            >
                                <div className={cn('w-10 h-1 rounded-full', handleBarClassName)} />
                            </div>
                        )}
                        {renderedChildren}
                    </m.div>
                </m.div>
            )}
        </AnimatePresence>
        </Portal>
    );
}
