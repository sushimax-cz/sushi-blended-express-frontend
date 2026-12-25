import { getAllSlots } from "@/lib/deliveryTime";

import type {
    ConfirmDialogContent,
    EarlyCloseConfirmation,
    PublicEarlyClose,
} from "@/types/earlyClose";

const pragueClock = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
});

export function getPragueNow(now: Date): { date: string; time: string } {
    const parts = Object.fromEntries(
        pragueClock.formatToParts(now).map(({ type, value }) => [type, value])
    );

    return {
        date: `${parts.year}-${parts.month}-${parts.day}`,
        time: `${parts.hour}:${parts.minute}`,
    };
}

export function getEarlyCloseTimes(date: string, now: Date): string[] {
    const { date: today, time: currentTime } = getPragueNow(now);

    if (date < today) return [];

    return getAllSlots()
        .slice(1, -1)
        .map(({ value }) => value)
        .filter((time) => date > today || time > currentTime);
}

export function getEarlyCloseBanner(
    earlyCloses: readonly PublicEarlyClose[],
    now: Date
): string | null {
    const { date: today } = getPragueNow(now);
    const closeTimeOf = (restaurantId: PublicEarlyClose["restaurantId"]) =>
        earlyCloses.find(
            (entry) =>
                entry.restaurantId === restaurantId && entry.date === today
        )?.closeTime;

    const kolin = closeTimeOf("kolin");
    const jihlava = closeTimeOf("jihlava");

    if (kolin && jihlava) {
        return `Pobočka Kolín má dnes otevřeno pouze do ${kolin}, pobočka Jihlava do ${jihlava}.`;
    }

    if (kolin) {
        return `Pobočka Kolín má dnes otevřeno pouze do ${kolin}. Jihlava beze změny.`;
    }

    if (jihlava) {
        return `Pobočka Jihlava má dnes otevřeno pouze do ${jihlava}. Kolín beze změny.`;
    }

    return null;
}

export const TIME_PASSED_TEXT =
    "Это время уже наступило. Выберите другое время.";

export const NO_TIME_TODAY_TEXT =
    "На сегодня досрочное закрытие уже недоступно. Выберите другую дату.";

export const GENERAL_ERROR_TEXT = "Что-то пошло не так.";

export function formatEarlyCloseDate(date: string): string {
    return date.split("-").reverse().join(".");
}

export function getEarlyCloseErrorCode(data: unknown): unknown {
    return typeof data === "object" && data !== null && "code" in data
        ? data.code
        : undefined;
}

export function getEarlyCloseErrorMessage(data: unknown): string {
    const code = getEarlyCloseErrorCode(data);

    if (code === "TIME_PASSED") return TIME_PASSED_TEXT;

    if (code === "DATE_OCCUPIED") {
        const { date, closeTime } = data as Record<string, unknown>;

        if (typeof date === "string" && typeof closeTime === "string") {
            return `На ${formatEarlyCloseDate(date)} уже установлено ${closeTime}. Измените эту запись или выберите другую дату.`;
        }
    }

    return GENERAL_ERROR_TEXT;
}

function getActionDialog(
    { replace, move }: EarlyCloseConfirmation,
    closeTime: string
): ConfirmDialogContent | null {
    if (replace) {
        return {
            text: `На ${formatEarlyCloseDate(replace.date)} уже установлено ${replace.closeTime}. Заменить на ${closeTime}?`,
            confirmLabel: "Заменить",
            cancelLabel: "Отмена",
        };
    }

    if (move) {
        const from = formatEarlyCloseDate(move.from);

        return {
            text: `Перенести закрытие с ${from} на ${formatEarlyCloseDate(move.to)}? ${from} ресторан снова будет работать до 22:00.`,
            confirmLabel: "Перенести",
            cancelLabel: "Отмена",
        };
    }

    return null;
}

function getConfirmationDialog(
    confirmation: EarlyCloseConfirmation,
    closeTime: string
): ConfirmDialogContent | null {
    const actionDialog = getActionDialog(confirmation, closeTime);
    const { orders } = confirmation;

    if (!orders) return actionDialog;

    const ordersText = `На ${formatEarlyCloseDate(orders.date)} есть заказы позже ${orders.closeTime}: ${orders.times.length} (${orders.times.join(", ")}). Они не отменятся автоматически. Проверьте их актуальность в Poster.`;

    return {
        text: actionDialog ? `${actionDialog.text} ${ordersText}` : ordersText,
        confirmLabel: `Всё равно закрыть в ${orders.closeTime}`,
        cancelLabel: "Изменить время",
    };
}

export function getRequiredConfirmation(
    data: unknown,
    closeTime: string
): { dialog: ConfirmDialogContent; confirmationToken: string } | null {
    if (getEarlyCloseErrorCode(data) !== "CONFIRMATION_REQUIRED") return null;

    const { confirmation, confirmationToken } = data as {
        confirmation?: EarlyCloseConfirmation;
        confirmationToken?: string;
    };

    if (!confirmation || !confirmationToken) return null;

    const dialog = getConfirmationDialog(confirmation, closeTime);

    return dialog && { dialog, confirmationToken };
}

export function getDeleteDialog(date: string): ConfirmDialogContent {
    return {
        text: `Отменить досрочное закрытие ${formatEarlyCloseDate(date)}? Ресторан снова будет работать до 22:00.`,
        confirmLabel: "Отменить закрытие",
        cancelLabel: "Назад",
    };
}
