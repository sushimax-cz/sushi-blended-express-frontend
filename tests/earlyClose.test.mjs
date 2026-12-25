import assert from "node:assert/strict";
import { describe, it } from "node:test";

import "./helpers/aliasHooks.mjs";

const {
    getDeleteDialog,
    getEarlyCloseBanner,
    getEarlyCloseErrorMessage,
    getEarlyCloseTimes,
    getRequiredConfirmation,
} = await import("../lib/earlyClose.ts");
const { getDefaultDeliveryDate, getSlotsForDate } = await import(
    "../lib/deliveryTime.ts"
);

const ALL_TIMES = [
    "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00",
    "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00",
    "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30",
];

describe("early close time list", () => {
    it("offers 23 values from 10:30 to 21:30 on a future date", () => {
        const now = new Date("2026-12-24T19:00:00Z");

        assert.equal(ALL_TIMES.length, 23);
        assert.deepEqual(getEarlyCloseTimes("2026-12-25", now), ALL_TIMES);
    });

    it("offers only times later than now today", () => {
        assert.deepEqual(
            getEarlyCloseTimes("2026-12-24", new Date("2026-12-24T18:59:00Z")),
            ["20:00", "20:30", "21:00", "21:30"]
        );
        assert.deepEqual(
            getEarlyCloseTimes("2026-12-24", new Date("2026-12-24T19:00:00Z")),
            ["20:30", "21:00", "21:30"]
        );
        assert.deepEqual(
            getEarlyCloseTimes("2026-07-15", new Date("2026-07-15T18:59:00Z")),
            ["21:00", "21:30"]
        );
    });

    it("is empty today from 21:30 on", () => {
        assert.deepEqual(
            getEarlyCloseTimes("2026-12-24", new Date("2026-12-24T20:30:00Z")),
            []
        );
    });

    it("takes today from Prague", () => {
        const now = new Date("2026-12-30T23:30:00Z");

        assert.deepEqual(getEarlyCloseTimes("2026-12-30", now), []);
        assert.deepEqual(getEarlyCloseTimes("2026-12-31", now), ALL_TIMES);
    });
});

describe("early close error texts", () => {
    it("explains that the time has passed", () => {
        assert.equal(
            getEarlyCloseErrorMessage({
                code: "TIME_PASSED",
                message: "The close time has already passed",
            }),
            "Это время уже наступило. Выберите другое время."
        );
    });

    it("names the existing entry on an occupied date", () => {
        assert.equal(
            getEarlyCloseErrorMessage({
                code: "DATE_OCCUPIED",
                message: "The date already has an early close",
                date: "2026-12-31",
                closeTime: "18:00",
            }),
            "На 31.12.2026 уже установлено 18:00. Измените эту запись или выберите другую дату."
        );
    });

    it("uses the general text for every other failure", () => {
        for (const data of [
            undefined,
            null,
            "<html>",
            { message: "Something went wrong" },
            { code: "DATE_PAST", message: "The date is in the past" },
            { code: "DATE_OCCUPIED" },
            { code: "NOT_FOUND", message: "No early close on this date" },
            { code: "CONFIRMATION_REQUIRED" },
        ]) {
            assert.equal(
                getEarlyCloseErrorMessage(data),
                "Что-то пошло не так."
            );
        }
    });
});

describe("early close confirmations", () => {
    const required = (confirmation) => ({
        code: "CONFIRMATION_REQUIRED",
        message: "The action needs a confirmation",
        confirmation,
        confirmationToken: "token-1",
    });

    it("asks before a replacement", () => {
        assert.deepEqual(
            getRequiredConfirmation(
                required({
                    replace: { date: "2026-12-31", closeTime: "18:00" },
                }),
                "16:00"
            ),
            {
                confirmationToken: "token-1",
                dialog: {
                    text: "На 31.12.2026 уже установлено 18:00. Заменить на 16:00?",
                    confirmLabel: "Заменить",
                    cancelLabel: "Отмена",
                },
            }
        );
    });

    it("asks before a move", () => {
        assert.deepEqual(
            getRequiredConfirmation(
                required({ move: { from: "2026-12-24", to: "2026-12-31" } }),
                "16:00"
            ),
            {
                confirmationToken: "token-1",
                dialog: {
                    text: "Перенести закрытие с 24.12.2026 на 31.12.2026? 24.12.2026 ресторан снова будет работать до 22:00.",
                    confirmLabel: "Перенести",
                    cancelLabel: "Отмена",
                },
            }
        );
    });

    it("warns about existing orders", () => {
        assert.deepEqual(
            getRequiredConfirmation(
                required({
                    orders: {
                        date: "2026-12-31",
                        closeTime: "18:00",
                        times: ["19:00", "20:30"],
                    },
                }),
                "18:00"
            ),
            {
                confirmationToken: "token-1",
                dialog: {
                    text: "На 31.12.2026 есть заказы позже 18:00: 2 (19:00, 20:30). Они не отменятся автоматически. Проверьте их актуальность в Poster.",
                    confirmLabel: "Всё равно закрыть в 18:00",
                    cancelLabel: "Изменить время",
                },
            }
        );
    });

    it("puts the replacement or move before the order warning", () => {
        const orders = {
            date: "2026-12-31",
            closeTime: "16:00",
            times: ["17:00", "17:00"],
        };

        for (const [action, text] of [
            [
                { replace: { date: "2026-12-31", closeTime: "18:00" } },
                "На 31.12.2026 уже установлено 18:00. Заменить на 16:00? На 31.12.2026 есть заказы позже 16:00: 2 (17:00, 17:00). Они не отменятся автоматически. Проверьте их актуальность в Poster.",
            ],
            [
                { move: { from: "2026-12-24", to: "2026-12-31" } },
                "Перенести закрытие с 24.12.2026 на 31.12.2026? 24.12.2026 ресторан снова будет работать до 22:00. На 31.12.2026 есть заказы позже 16:00: 2 (17:00, 17:00). Они не отменятся автоматически. Проверьте их актуальность в Poster.",
            ],
        ]) {
            assert.deepEqual(
                getRequiredConfirmation(
                    required({ ...action, orders }),
                    "16:00"
                ),
                {
                    confirmationToken: "token-1",
                    dialog: {
                        text,
                        confirmLabel: "Всё равно закрыть в 16:00",
                        cancelLabel: "Изменить время",
                    },
                }
            );
        }
    });

    it("asks before a deletion", () => {
        assert.deepEqual(getDeleteDialog("2026-12-31"), {
            text: "Отменить досрочное закрытие 31.12.2026? Ресторан снова будет работать до 22:00.",
            confirmLabel: "Отменить закрытие",
            cancelLabel: "Назад",
        });
    });

    it("does not ask about anything else", () => {
        for (const data of [
            undefined,
            "<html>",
            { code: "DATE_OCCUPIED", date: "2026-12-31", closeTime: "18:00" },
            { code: "CONFIRMATION_REQUIRED" },
            required({}),
            {
                ...required({ move: { from: "2026-12-24", to: "2026-12-31" } }),
                confirmationToken: undefined,
            },
        ]) {
            assert.equal(getRequiredConfirmation(data, "16:00"), null);
        }
    });
});

describe("early close banner", () => {
    const NOON = new Date("2026-12-31T11:00:00Z");
    const KOLIN_TEXT =
        "Pobočka Kolín má dnes otevřeno pouze do 18:00. Jihlava beze změny.";

    const entry = (restaurantId, date, closeTime) => ({
        restaurantId,
        date,
        closeTime,
    });
    const kolin = entry("kolin", "2026-12-31", "18:00");

    it("names the restaurant that closes early today", () => {
        assert.equal(getEarlyCloseBanner([kolin], NOON), KOLIN_TEXT);
        assert.equal(
            getEarlyCloseBanner([entry("jihlava", "2026-12-31", "16:00")], NOON),
            "Pobočka Jihlava má dnes otevřeno pouze do 16:00. Kolín beze změny."
        );
    });

    it("names both restaurants, Kolín first", () => {
        assert.equal(
            getEarlyCloseBanner(
                [
                    entry("jihlava", "2026-12-31", "16:00"),
                    entry("kolin", "2026-12-31", "17:00"),
                ],
                NOON
            ),
            "Pobočka Kolín má dnes otevřeno pouze do 17:00, pobočka Jihlava do 16:00."
        );
    });

    it("is absent without an entry for today", () => {
        assert.equal(getEarlyCloseBanner([], NOON), null);
        assert.equal(
            getEarlyCloseBanner([entry("kolin", "2027-01-01", "18:00")], NOON),
            null
        );
        assert.equal(
            getEarlyCloseBanner([entry("kolin", "2026-12-30", "18:00")], NOON),
            null
        );
    });

    it("stays for the whole Prague date, also after the close time", () => {
        for (const [now, expected] of [
            ["2026-12-30T22:59:59Z", null],
            ["2026-12-30T23:00:00Z", KOLIN_TEXT],
            ["2026-12-31T19:00:00Z", KOLIN_TEXT],
            ["2026-12-31T22:59:59Z", KOLIN_TEXT],
            ["2026-12-31T23:00:00Z", null],
        ]) {
            assert.equal(
                getEarlyCloseBanner([kolin], new Date(now)),
                expected,
                now
            );
        }
    });

    it("uses Prague while checkout uses the browser clock", (t) => {
        const originalTimeZone = process.env.TZ;
        t.after(() => {
            if (originalTimeZone === undefined) delete process.env.TZ;
            else process.env.TZ = originalTimeZone;
        });
        process.env.TZ = "America/New_York";

        const now = new Date("2026-12-31T23:30:00Z");
        const earlyCloses = [
            entry("kolin", "2026-12-31", "20:00"),
            entry("kolin", "2027-01-01", "17:00"),
        ];

        assert.equal(now.getHours(), 18);
        assert.equal(
            getDefaultDeliveryDate(now, "kolin", earlyCloses),
            "2026-12-31"
        );
        assert.deepEqual(
            getSlotsForDate("2026-12-31", now, "kolin", earlyCloses).map(
                ({ value }) => value
            ),
            ["19:30", "20:00"]
        );
        assert.equal(
            getEarlyCloseBanner(earlyCloses, now),
            "Pobočka Kolín má dnes otevřeno pouze do 17:00. Jihlava beze změny."
        );
    });
});
