import assert from "node:assert/strict";
import { describe, it } from "node:test";

import "./helpers/aliasHooks.mjs";

const {
    getAllSlots,
    getAvailableSlots,
    getDefaultDeliveryDate,
    getSlotsForDate,
    isRestaurantOpen,
    isSlotSelectable,
    isSlotSelectableOnDate,
} = await import("../lib/deliveryTime.ts");

const FULL_DAY = [
    "10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
    "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30",
    "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30",
    "22:00",
];

const TODAY = "2026-12-31";
const TOMORROW = "2027-01-01";

const at = (hours, minutes = 0) => new Date(2026, 11, 31, hours, minutes);
const values = (slots) => slots.map(({ value }) => value);

describe("delivery times without early closes", () => {
    for (const [name, args] of [
        ["no settings", []],
        ["an empty list", [[]]],
    ]) {
        it(`keep the standard close with ${name}`, () => {
            assert.equal(isRestaurantOpen(at(9, 59), "kolin", ...args), false);
            assert.equal(isRestaurantOpen(at(10), "kolin", ...args), true);
            assert.equal(isRestaurantOpen(at(21, 59), "kolin", ...args), true);
            assert.equal(isRestaurantOpen(at(22), "kolin", ...args), false);

            assert.deepEqual(values(getAllSlots("kolin")), FULL_DAY);
            assert.deepEqual(
                values(getAllSlots("kolin", TODAY, ...args)),
                FULL_DAY
            );
            assert.deepEqual(
                values(getAvailableSlots(at(19, 40), "kolin", ...args)),
                ["21:00", "21:30", "22:00"]
            );

            assert.equal(
                isSlotSelectable("22:00", at(21), "kolin", ...args),
                true
            );
            assert.equal(
                isSlotSelectable("22:00", at(21, 1), "kolin", ...args),
                false
            );

            const slotsOn = (date, now) =>
                values(getSlotsForDate(date, now, "jihlava", ...args));

            assert.deepEqual(slotsOn("2026-12-30", at(12)), []);
            assert.deepEqual(slotsOn(TODAY, at(8)), FULL_DAY);
            assert.deepEqual(slotsOn(TODAY, at(21)), ["22:00"]);
            assert.deepEqual(slotsOn(TOMORROW, at(21)), FULL_DAY);

            assert.equal(
                isSlotSelectableOnDate(TODAY, "22:00", at(12), "kolin", ...args),
                true
            );
            assert.equal(
                isSlotSelectableOnDate(TODAY, "22:30", at(12), "kolin", ...args),
                false
            );

            assert.equal(
                getDefaultDeliveryDate(at(21), "kolin", ...args),
                TODAY
            );
            assert.equal(
                getDefaultDeliveryDate(at(21, 1), "kolin", ...args),
                TOMORROW
            );
        });
    }
});

describe("delivery times with an early close", () => {
    const today = [
        { restaurantId: "kolin", date: TODAY, closeTime: "18:00" },
    ];
    const tomorrow = [
        { restaurantId: "kolin", date: TOMORROW, closeTime: "11:00" },
    ];

    it("offers the close time as the last slot of that date", () => {
        assert.deepEqual(
            values(getSlotsForDate(TODAY, at(15, 40), "kolin", today)),
            ["17:00", "17:30", "18:00"]
        );
        assert.deepEqual(
            values(getAvailableSlots(at(17), "kolin", today)),
            ["18:00"]
        );
        assert.deepEqual(
            values(getSlotsForDate(TOMORROW, at(12), "kolin", tomorrow)),
            ["10:00", "10:30", "11:00"]
        );

        assert.equal(isSlotSelectable("18:00", at(12), "kolin", today), true);
        assert.equal(isSlotSelectable("18:30", at(12), "kolin", today), false);
        assert.equal(
            isSlotSelectableOnDate(TODAY, "18:00", at(12), "kolin", today),
            true
        );
        assert.equal(
            isSlotSelectableOnDate(TODAY, "18:30", at(12), "kolin", today),
            false
        );
    });

    it("does not change another date or the other restaurant", () => {
        assert.deepEqual(
            values(getSlotsForDate(TOMORROW, at(12), "kolin", today)),
            FULL_DAY
        );
        assert.deepEqual(
            values(getSlotsForDate(TODAY, at(21), "kolin", tomorrow)),
            ["22:00"]
        );
        assert.deepEqual(
            values(getSlotsForDate(TODAY, at(21), "jihlava", today)),
            ["22:00"]
        );
        assert.equal(isRestaurantOpen(at(21), "jihlava", today), true);
        assert.equal(isRestaurantOpen(at(21), "kolin", tomorrow), true);
    });

    it("is open now until the close time", () => {
        assert.equal(isRestaurantOpen(at(17, 59), "kolin", today), true);
        assert.equal(isRestaurantOpen(at(18), "kolin", today), false);
    });

    it("moves the default date to tomorrow when today has no slots", () => {
        assert.equal(getDefaultDeliveryDate(at(17), "kolin", today), TODAY);
        assert.equal(
            getDefaultDeliveryDate(at(17, 1), "kolin", today),
            TOMORROW
        );
        assert.equal(getDefaultDeliveryDate(at(17, 1), "jihlava", today), TODAY);
    });
});
