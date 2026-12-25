"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import DatePicker from "react-datepicker";
import { parseISO } from "date-fns";
import { ru } from "date-fns/locale/ru";
import "react-datepicker/dist/react-datepicker.css";

import { useNow } from "@/hooks/useNow";
import { toDateString } from "@/lib/deliveryTime";
import {
    GENERAL_ERROR_TEXT,
    NO_TIME_TODAY_TEXT,
    TIME_PASSED_TEXT,
    getEarlyCloseTimes,
    getPragueNow,
} from "@/lib/earlyClose";

import type { EarlyClose } from "@/types/earlyClose";

import css from "@/components/Admin/AdminEvents.module.css";

type EarlyCloseFormProps = {
    onSubmit: (payload: EarlyClose) => Promise<void>;
};

export default function EarlyCloseForm({ onSubmit }: EarlyCloseFormProps) {
    const nowTs = useNow();

    const [pickedDate, setPickedDate] = useState("");
    const [choice, setChoice] = useState<EarlyClose | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");

    if (nowTs === null) return null;

    const now = new Date(nowTs);
    const today = getPragueNow(now).date;
    const date = pickedDate >= today ? pickedDate : today;

    const times = getEarlyCloseTimes(date, now);
    const chosenTime = choice?.date === date ? choice.closeTime : "";
    const closeTime = times.includes(chosenTime) ? chosenTime : "";

    const hasNoTimes = times.length === 0;
    const hasTimePassed = chosenTime !== "" && closeTime === "";

    const message = hasNoTimes
        ? NO_TIME_TODAY_TEXT
        : hasTimePassed
            ? TIME_PASSED_TEXT
            : error;

    const handleDateChange = (value: Date | null) => {
        const nextDate = value ? toDateString(value) : today;

        setError("");
        setPickedDate(nextDate);
        setChoice(closeTime ? { date: nextDate, closeTime } : null);
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!closeTime) return;

        setError("");
        setIsSubmitting(true);

        try {
            await onSubmit({ date, closeTime });

            setPickedDate("");
            setChoice(null);
        } catch (error) {
            setError(
                error instanceof Error ? error.message : GENERAL_ERROR_TEXT
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form className={css.form} onSubmit={handleSubmit}>
            <p className={css.empty}>
                Ресторан будет работать до выбранного времени только в указанный
                день. На следующий день вернётся обычный график 10:00–22:00.
            </p>

            <div className={css.field}>
                <label htmlFor="early-close-date">Дата</label>

                <DatePicker
                    id="early-close-date"
                    locale={ru}
                    dateFormat="dd.MM.yyyy"
                    selected={parseISO(date)}
                    onChange={handleDateChange}
                    minDate={parseISO(today)}
                    autoComplete="off"
                    className={css.input}
                    wrapperClassName={css.datepickerWrapper}
                />
            </div>

            <div className={css.field}>
                <label htmlFor="early-close-time">Работаем до</label>

                <select
                    id="early-close-time"
                    className={css.input}
                    value={closeTime}
                    onChange={(event) => {
                        setError("");
                        setChoice({ date, closeTime: event.target.value });
                    }}
                    disabled={hasNoTimes}
                    required
                >
                    <option value="" disabled>
                        --:--
                    </option>

                    {times.map((time) => (
                        <option key={time} value={time}>
                            {time}
                        </option>
                    ))}
                </select>
            </div>

            {message && (
                <p className={css.error} role="alert">
                    {message}
                </p>
            )}

            <div className={css.actions}>
                <button
                    className={css.primaryButton}
                    type="submit"
                    disabled={isSubmitting || hasNoTimes}
                >
                    Применить
                </button>
            </div>
        </form>
    );
}
