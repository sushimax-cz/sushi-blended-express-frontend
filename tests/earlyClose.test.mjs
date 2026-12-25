import assert from "node:assert/strict";
import { describe, it } from "node:test";

import "./helpers/aliasHooks.mjs";

const { getEarlyCloseErrorMessage, getEarlyCloseTimes } = await import(
    "../lib/earlyClose.ts"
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
        ]) {
            assert.equal(
                getEarlyCloseErrorMessage(data),
                "Что-то пошло не так."
            );
        }
    });
});
