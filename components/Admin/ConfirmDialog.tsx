"use client";

import { useEffect } from "react";

import type { ConfirmDialogContent } from "@/types/earlyClose";

import css from "@/components/CartGuardModal/CartGuardModal.module.css";

type ConfirmDialogProps = {
    content: ConfirmDialogContent;
    onClose: (isConfirmed: boolean) => void;
};

export default function ConfirmDialog({
    content,
    onClose,
}: ConfirmDialogProps) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose(false);
        };

        const original = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", onKey);

        return () => {
            document.body.style.overflow = original;
            document.removeEventListener("keydown", onKey);
        };
    }, [onClose]);

    return (
        <div
            className={css.backdrop}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-text"
            onClick={() => onClose(false)}
        >
            <div
                className={css.dialog}
                onClick={(event) => event.stopPropagation()}
            >
                <p id="confirm-dialog-text" className={css.text}>
                    {content.text}
                </p>

                <div className={css.actions}>
                    <button
                        type="button"
                        onClick={() => onClose(false)}
                        className={css.cancel}
                        autoFocus
                    >
                        {content.cancelLabel}
                    </button>

                    <button
                        type="button"
                        onClick={() => onClose(true)}
                        className={css.accept}
                    >
                        {content.confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
