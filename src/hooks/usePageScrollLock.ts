import { useEffect } from "react";

let locks = 0;
let restorePage: (() => void) | null = null;

/** Modal dialogs share one page lock, including nested confirmations and drawers. */
export function usePageScrollLock(open: boolean) {
    useEffect(() => {
        if (!open) return;
        if (locks === 0) {
            const root = document.documentElement;
            const body = document.body;
            const x = window.scrollX,
                y = window.scrollY;
            const original = {
                position: body.style.position,
                top: body.style.top,
                left: body.style.left,
                width: body.style.width,
                overflow: body.style.overflow,
                paddingRight: body.style.paddingRight,
            };
            const rootOverflow = root.style.overflow;
            const scrollbar = window.innerWidth - root.clientWidth;
            const padding =
                parseFloat(getComputedStyle(body).paddingRight) || 0;
            root.style.overflow = "hidden";
            body.style.position = "fixed";
            body.style.top = `${-y}px`;
            body.style.left = `${-x}px`;
            body.style.width = "100%";
            body.style.overflow = "hidden";
            if (scrollbar > 0)
                body.style.paddingRight = `${padding + scrollbar}px`;
            restorePage = () => {
                Object.assign(body.style, original);
                root.style.overflow = rootOverflow;
                const behavior = root.style.scrollBehavior;
                root.style.scrollBehavior = "auto";
                window.scrollTo(x, y);
                root.style.scrollBehavior = behavior;
            };
        }
        locks += 1;
        return () => {
            locks -= 1;
            if (locks === 0) {
                restorePage?.();
                restorePage = null;
            }
        };
    }, [open]);
}
