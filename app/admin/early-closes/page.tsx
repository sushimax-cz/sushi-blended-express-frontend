"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import ConfirmDialog from "@/components/Admin/ConfirmDialog";
import EarlyCloseForm from "@/components/Admin/EarlyCloseForm";

import AdminLayout from "@/components/Admin/AdminLayout/AdminLayout";

import {
    createAdminEarlyClose,
    deleteAdminEarlyClose,
    getAdminEarlyCloses,
    getAdminMe,
    updateAdminEarlyClose,
} from "@/lib/api/adminApi";

import { earlyClosesQuery } from "@/lib/api/earlyClosesApi";

import {
    GENERAL_ERROR_TEXT,
    formatEarlyCloseDate,
    getDeleteDialog,
    getEarlyCloseErrorCode,
    getEarlyCloseErrorMessage,
    getRequiredConfirmation,
} from "@/lib/earlyClose";

import { RESTAURANT_LABELS } from "@/lib/restaurants";

import type { RestaurantAdmin } from "@/types/admin";
import type { ConfirmDialogContent, EarlyClose } from "@/types/earlyClose";

import css from "@/components/Admin/AdminEvents.module.css";

type OpenDialog = {
    content: ConfirmDialogContent;
    resolve: (isConfirmed: boolean) => void;
};

const getErrorData = (error: unknown): unknown =>
    axios.isAxiosError(error) ? error.response?.data : undefined;

export default function AdminEarlyClosesPage() {
    const router = useRouter();
    const queryClient = useQueryClient();

    const [admin, setAdmin] = useState<RestaurantAdmin | null>(null);
    const [earlyCloses, setEarlyCloses] = useState<EarlyClose[] | null>(
        null
    );
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [editingEntry, setEditingEntry] = useState<EarlyClose | null>(null);
    const [editCount, setEditCount] = useState(0);
    const [isBusy, setIsBusy] = useState(false);
    const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);

    const formSectionRef = useRef<HTMLElement | null>(null);

    const loadEarlyCloses = useCallback(async () => {
        try {
            setEarlyCloses(await getAdminEarlyCloses());
            setError("");
        } catch {
            setError(GENERAL_ERROR_TEXT);
        }
    }, []);

    useEffect(() => {
        const load = async () => {
            try {
                setAdmin(await getAdminMe());
                await loadEarlyCloses();
            } catch {
                router.replace("/admin/login");
            } finally {
                setIsLoading(false);
            }
        };

        void load();
    }, [loadEarlyCloses, router]);

    const askConfirmation = (content: ConfirmDialogContent) =>
        new Promise<boolean>((resolve) => {
            setOpenDialog({ content, resolve });
        });

    const closeDialog = useCallback(
        (isConfirmed: boolean) => {
            setOpenDialog(null);
            openDialog?.resolve(isConfirmed);
        },
        [openDialog]
    );

    const refreshAfterChange = async () => {
        void queryClient.invalidateQueries({
            queryKey: earlyClosesQuery.queryKey,
        });

        await loadEarlyCloses();
    };

    const reloadIfOutdated = async (data: unknown) => {
        const code = getEarlyCloseErrorCode(data);

        if (code === "NOT_FOUND" || code === "DATE_OCCUPIED") {
            await loadEarlyCloses();
        }
    };

    const saveWithConfirmation = async (
        payload: EarlyClose
    ): Promise<boolean> => {
        let confirmationToken: string | undefined;

        while (true) {
            const request = { ...payload, confirmationToken };

            try {
                if (editingEntry) {
                    await updateAdminEarlyClose(editingEntry.date, request);
                } else {
                    await createAdminEarlyClose(request);
                }

                return true;
            } catch (error) {
                const data = getErrorData(error);
                const required = getRequiredConfirmation(
                    data,
                    payload.closeTime
                );

                if (!required) {
                    await reloadIfOutdated(data);
                    throw new Error(getEarlyCloseErrorMessage(data));
                }

                if (!(await askConfirmation(required.dialog))) return false;

                confirmationToken = required.confirmationToken;
            }
        }
    };

    const handleSave = async (payload: EarlyClose): Promise<boolean> => {
        setIsBusy(true);

        try {
            const isSaved = await saveWithConfirmation(payload);

            if (isSaved) {
                await refreshAfterChange();
                setEditingEntry(null);
            }

            return isSaved;
        } finally {
            setIsBusy(false);
        }
    };

    const handleDelete = async (date: string) => {
        setIsBusy(true);

        try {
            if (!(await askConfirmation(getDeleteDialog(date)))) return;

            await deleteAdminEarlyClose(date);
            await refreshAfterChange();

            if (editingEntry?.date === date) setEditingEntry(null);
        } catch (error) {
            const data = getErrorData(error);

            await reloadIfOutdated(data);
            setError(getEarlyCloseErrorMessage(data));
        } finally {
            setIsBusy(false);
        }
    };

    const handleEdit = (entry: EarlyClose) => {
        setEditingEntry(entry);
        setEditCount((count) => count + 1);

        const prefersReducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        formSectionRef.current?.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
            block: "start",
        });
    };

    if (isLoading) {
        return (
            <main className={css.page}>
                <div className={css.container}>
                    Загрузка админ-панели...
                </div>
            </main>
        );
    }

    if (!admin) {
        return null;
    }

    return (
        <AdminLayout admin={admin}>
            <main className={css.page}>
                <div className={css.container}>
                    <header className={css.header}>
                        <h1 className={css.title}>Досрочное закрытие</h1>

                        <p className={css.restaurant}>
                            Ресторан:{" "}
                            <strong>
                                {RESTAURANT_LABELS[admin.restaurantId]}
                            </strong>
                        </p>
                    </header>

                    {error && <p className={css.error}>{error}</p>}

                    <div className={css.content}>
                        <section
                            ref={formSectionRef}
                            className={`${css.card} ${css.formSection}`}
                        >
                            <EarlyCloseForm
                                key={editingEntry ? editCount : "new"}
                                initialEntry={editingEntry}
                                isBusy={isBusy}
                                onSubmit={handleSave}
                                onCancel={() => setEditingEntry(null)}
                            />
                        </section>

                        <section className={css.card}>
                            <h2 className={css.sectionTitle}>
                                Запланированные закрытия
                            </h2>

                            {earlyCloses?.length === 0 && (
                                <p className={css.empty}>
                                    Досрочных закрытий нет.
                                </p>
                            )}

                            {earlyCloses && earlyCloses.length > 0 && (
                                <div className={css.eventList}>
                                    {earlyCloses.map((entry) => (
                                        <article
                                            key={entry.date}
                                            className={css.eventCard}
                                        >
                                            <h3 className={css.eventTitle}>
                                                {formatEarlyCloseDate(entry.date)}
                                            </h3>

                                            <p className={css.description}>
                                                Работаем до {entry.closeTime}
                                            </p>

                                            <div className={css.eventActions}>
                                                <button
                                                    className={
                                                        css.secondaryButton
                                                    }
                                                    type="button"
                                                    onClick={() =>
                                                        handleEdit(entry)
                                                    }
                                                    disabled={isBusy}
                                                >
                                                    Изменить
                                                </button>

                                                <button
                                                    className={
                                                        css.dangerButton
                                                    }
                                                    type="button"
                                                    onClick={() =>
                                                        void handleDelete(
                                                            entry.date
                                                        )
                                                    }
                                                    disabled={isBusy}
                                                >
                                                    Удалить
                                                </button>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            </main>

            {openDialog && (
                <ConfirmDialog
                    content={openDialog.content}
                    onClose={closeDialog}
                />
            )}
        </AdminLayout>
    );
}
