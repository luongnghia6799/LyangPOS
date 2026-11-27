import React, { useState } from 'react';
import { m, useMotionValue, useTransform, animate } from 'framer-motion';
import { Trash2 } from './SolarIcons';
import { cn } from '../../lib/utils';

const COLLAPSE_EASE = [0.32, 0.72, 0, 1];

export default function SwipeToDeleteRow({
    onDelete,
    children,
    className,
    cardClassName,
    deleteLabel = 'XÓA',
    threshold = 72,
}) {
    const x = useMotionValue(0);
    const [isRemoving, setIsRemoving] = useState(false);

    // Smoothly scale & fade the delete icon as user swipes left
    const bgOpacity = useTransform(x, [-95, -20, 0], [1, 0.65, 0]);
    const iconScale = useTransform(x, [-95, -45, 0], [1.08, 0.9, 0.7]);

    const handleDragEnd = (_, info) => {
        if (isRemoving) return;
        if (info.offset.x < -threshold || info.velocity.x < -320) {
            setIsRemoving(true);
            animate(x, -340, {
                duration: 0.16,
                ease: COLLAPSE_EASE,
                onComplete: () => {
                    onDelete?.();
                },
            });
        } else {
            animate(x, 0, {
                type: 'spring',
                stiffness: 520,
                damping: 38,
            });
        }
    };

    return (
        <m.div
            layout="position"
            initial={false}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{
                opacity: 0,
                height: 0,
                marginTop: 0,
                marginBottom: 0,
                transition: { duration: 0.22, ease: COLLAPSE_EASE },
            }}
            transition={{ layout: { duration: 0.22, ease: COLLAPSE_EASE } }}
            className={cn('relative overflow-hidden rounded-2xl', className)}
        >
            {/* Revealed Delete Action Track */}
            <m.div
                style={{ opacity: bgOpacity }}
                className="absolute inset-0 bg-gradient-to-l from-rose-600 via-rose-500 to-rose-500/80 rounded-2xl flex items-center justify-end pr-4 text-white font-extrabold text-xs gap-1.5 pointer-events-none select-none"
            >
                <m.div style={{ scale: iconScale }} className="flex items-center gap-1.5">
                    <Trash2 size={17} />
                    <span>{deleteLabel}</span>
                </m.div>
            </m.div>

            {/* Draggable Foreground Row */}
            <m.div
                style={{ x, transform: 'translateZ(0)' }}
                drag={isRemoving ? false : 'x'}
                dragDirectionLock
                dragConstraints={{ left: -140, right: 0 }}
                dragElastic={{ left: 0.2, right: 0.04 }}
                dragMomentum={false}
                onDragEnd={handleDragEnd}
                className={cn('relative z-10 touch-pan-y will-change-transform', cardClassName)}
            >
                {children}
            </m.div>
        </m.div>
    );
}

