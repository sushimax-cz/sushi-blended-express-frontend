"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import EarlyCloseForm from "@/components/Admin/EarlyCloseForm";

import AdminLayout from "@/components/Admin/AdminLayout/AdminLayout";

import {
    createAdminEarlyClose,
    getAdminEarlyCloses,
    getAdminMe,
} from "@/lib/api/adminApi";

import { earlyClosesQuery } from "@/lib/api/earlyClosesApi";

import {
    GENERAL_ERROR_TEXT,
    formatEarlyCloseDate,
    getEarlyCloseErrorCode,
    getEarlyCloseErrorMessage,
} from "@/lib/earlyClose";

import { RESTAURANT_LABELS } from "@/lib/restaurants";

import type { RestaurantAdmin } from "@/types/admin";
import type { EarlyClose } from "@/types/earlyClose";

import css from "@/components/Admin/AdminEvents.module.css";

export default function AdminEarlyClosesPage() {
    const router = useRouter();
    const queryClient = useQueryClient();

    const [admin, setAdmin] = useState<RestaurantAdmin | null>(null);
    const [earlyCloses, setEarlyCloses] = useState<EarlyClose[] | null>(
        null
    );
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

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

    const handleCreate = async (payload: EarlyClose) => {
        try {
            await createAdminEarlyClose(payload);
        } catch (error) {
            const data = axios.isAxiosError(error)
                ? error.response?.data
                : undefined;

            if (getEarlyCloseErrorCode(data) === "DATE_OCCUPIED") {
                await loadEarlyCloses();
            }

            throw new Error(getEarlyCloseErrorMessage(data));
        }

        void queryClient.invalidateQueries({
            queryKey: earlyClosesQuery.queryKey,
        });

        await loadEarlyCloses();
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
                        <section className={`${css.card} ${css.formSection}`}>
                            <EarlyCloseForm onSubmit={handleCreate} />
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
                                    {earlyCloses.map(({ date, closeTime }) => (
                                        <article
                                            key={date}
                                            className={css.eventCard}
                                        >
                                            <h3 className={css.eventTitle}>
                                                {formatEarlyCloseDate(date)}
                                            </h3>

                                            <p className={css.restaurant}>
                                                Работаем до {closeTime}
                                            </p>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            </main>
        </AdminLayout>
    );
}
