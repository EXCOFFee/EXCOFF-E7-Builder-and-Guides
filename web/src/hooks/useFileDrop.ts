'use client';

import { useCallback, useRef, useState, type DragEvent } from 'react';

const DEFAULT_ACCEPT = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

interface Options {
    /** Called with the dropped files that match `accept` (never empty). */
    onFiles: (files: File[]) => void;
    /** MIME types allowed; anything else is ignored. */
    accept?: string[];
    disabled?: boolean;
}

/**
 * Lets a box accept files dragged from the OS file manager, in addition to its normal
 * click-to-pick input. Spread `dropProps` on the box and use `isDragging` to highlight it.
 */
export function useFileDrop({ onFiles, accept = DEFAULT_ACCEPT, disabled = false }: Options) {
    const [isDragging, setIsDragging] = useState(false);
    // dragenter/dragleave also fire for child elements: count them so the highlight doesn't flicker
    const depth = useRef(0);

    const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = useCallback((event: DragEvent) => {
        if (disabled || !hasFiles(event)) return;
        event.preventDefault();
        depth.current += 1;
        setIsDragging(true);
    }, [disabled]);

    const onDragOver = useCallback((event: DragEvent) => {
        if (disabled || !hasFiles(event)) return;
        event.preventDefault(); // required, otherwise the browser rejects the drop
        event.dataTransfer.dropEffect = 'copy';
    }, [disabled]);

    const onDragLeave = useCallback((event: DragEvent) => {
        if (disabled || !hasFiles(event)) return;
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setIsDragging(false);
    }, [disabled]);

    const onDrop = useCallback((event: DragEvent) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current = 0;
        setIsDragging(false);
        if (disabled) return;
        const files = Array.from(event.dataTransfer.files).filter((file) => accept.includes(file.type));
        if (files.length > 0) onFiles(files);
    }, [accept, disabled, onFiles]);

    return { isDragging, dropProps: { onDragEnter, onDragOver, onDragLeave, onDrop } };
}
