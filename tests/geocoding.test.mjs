import assert from "node:assert/strict";
import { Socket } from "node:net";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";

import "./helpers/aliasHooks.mjs";

const GEOCODER_URL = "http://127.0.0.1:4010/nominatim";
const POINT = { lat: 49.5, lng: 15.5 };

let reply;
let requests;
let connect;
let searchAddress;
let reverseGeocode;

before(async () => {
    process.env.NEXT_PUBLIC_SUSHIMAX_RUNTIME = "local";

    connect = mock.method(Socket.prototype, "connect", () => {
        throw new Error("Network access is not allowed in this test");
    });
    mock.method(globalThis, "fetch", async (input) => {
        const url = new URL(input);
        requests.push(`${url.origin}${url.pathname}`);
        return Response.json(reply);
    });

    ({ searchAddress, reverseGeocode } = await import("../lib/geocoding.ts"));
});

beforeEach(() => {
    reply = undefined;
    requests = [];
});

afterEach(() => {
    assert.equal(connect.mock.callCount(), 0);
});

after(() => {
    mock.restoreAll();
});

const searchLabel = async (address, displayName) => {
    reply = [
        {
            osm_type: "node",
            osm_id: 1,
            display_name: displayName,
            address,
            lat: String(POINT.lat),
            lon: String(POINT.lng),
        },
    ];
    const [result] = await searchAddress("Testovací adresa");
    assert.deepEqual(requests.splice(0), [`${GEOCODER_URL}/search`]);
    return result.label;
};

const reverseLabel = async (address, displayName) => {
    reply = { display_name: displayName, address };
    const result = await reverseGeocode(POINT);
    assert.deepEqual(requests.splice(0), [`${GEOCODER_URL}/reverse`]);
    return result.address;
};

describe("short address label", () => {
    it("1. keeps the administrative settlement in a city for search and map click", async () => {
        const address = {
            house_number: "5",
            administrative: "Lipová u Modřína",
            city: "Modřín",
        };
        const displayName =
            "5, Lipová u Modřína, Modřín, okres Modřín, Testovací kraj, 999 01, Česko";
        const expected = "Lipová u Modřína 5, Modřín";

        assert.deepEqual(
            {
                search: await searchLabel(address, displayName),
                reverse: await reverseLabel(address, displayName),
            },
            { search: expected, reverse: expected }
        );
    });

    it("2. keeps the administrative settlement in a town", async () => {
        assert.equal(
            await searchLabel(
                { house_number: "5", administrative: "Jedlová", town: "Smrkov" },
                "5, Jedlová, Smrkov, okres Smrkov, Testovací kraj, 999 02, Česko"
            ),
            "Jedlová 5, Smrkov"
        );
    });

    it("3. prefers the hamlet over the village", async () => {
        assert.equal(
            await searchLabel(
                {
                    house_number: "5",
                    hamlet: "Javorka",
                    village: "Bukovka",
                    municipality: "Bukovka-Javorka",
                },
                "5, Javorka, Bukovka, Bukovka-Javorka, okres Modřín, Testovací kraj, 999 03, Česko"
            ),
            "Javorka 5, Bukovka-Javorka"
        );
    });

    it("4. returns the full display name when the settlement field is unknown", async () => {
        const displayName =
            "5, Samota Borovice, Modřín, okres Modřín, Testovací kraj, 999 01, Česko";

        assert.equal(
            await searchLabel(
                {
                    house_number: "5",
                    isolated_dwelling: "Samota Borovice",
                    city: "Modřín",
                },
                displayName
            ),
            displayName
        );
    });

    it("5. returns the full display name when the municipality is unknown", async () => {
        const displayName =
            "5, Zkušební, Modřín, okres Modřín, Testovací kraj, 999 01, Česko";

        assert.equal(
            await searchLabel(
                { house_number: "5", road: "Zkušební" },
                displayName
            ),
            displayName
        );
    });

    it("6. keeps the street format in a city and a town", async () => {
        assert.equal(
            await searchLabel(
                {
                    house_number: "97/1",
                    road: "Zkušební náměstí",
                    suburb: "Dolní předměstí",
                    administrative: "Modřín-střed",
                    city: "Modřín",
                },
                "97/1, Zkušební náměstí, Dolní předměstí, Modřín, okres Modřín, Testovací kraj, 999 01, Česko"
            ),
            "Zkušební náměstí 97/1, Modřín"
        );
        assert.equal(
            await searchLabel(
                {
                    house_number: "12a",
                    pedestrian: "Zkušební",
                    suburb: "Smrkov I",
                    town: "Smrkov",
                },
                "12a, Zkušební, Smrkov I, Smrkov, okres Smrkov, Testovací kraj, 999 02, Česko"
            ),
            "Zkušební 12a, Smrkov"
        );
    });

    it("7. keeps the village format, including the municipality from the display name", async () => {
        assert.equal(
            await searchLabel(
                {
                    house_number: "5",
                    village: "Olšina",
                    municipality: "Olšina",
                },
                "5, Olšina, okres Modřín, Testovací kraj, 999 04, Česko"
            ),
            "Olšina 5, Olšina"
        );
        assert.equal(
            await searchLabel(
                { house_number: "5", village: "Habrová" },
                "5, Habrová, Vrbov, okres Smrkov, Testovací kraj, 999 05, Česko"
            ),
            "Habrová 5, Vrbov"
        );
    });

    for (const [number, city, field, qualifier] of [
        [8, "Jihlava", "city", "u Jihlavy"],
        [9, "Kolín", "town", "u Kolína"],
    ]) {
        it(`${number}. drops "${qualifier}" from a settlement in ${city} for search and map click`, async () => {
            for (const source of ["hamlet", "suburb", "village", "administrative"]) {
                const address = {
                    house_number: "5",
                    [source]: `Lipová ${qualifier}`,
                    [field]: city,
                };
                const displayName = `5, Lipová ${qualifier}, ${city}, okres ${city}, Testovací kraj, 999 01, Česko`;
                const expected = `Lipová 5, ${city}`;

                assert.deepEqual(
                    {
                        search: await searchLabel(address, displayName),
                        reverse: await reverseLabel(address, displayName),
                    },
                    { search: expected, reverse: expected },
                    source
                );
            }
        });
    }

    it("10. keeps the qualifier when the city does not match", async () => {
        for (const [name, city] of [
            ["Lipová u Jihlavy", "Kolín"],
            ["Lipová u Kolína", "Jihlava"],
            ["Lipová u Jihlavy", "Modřín"],
            ["Lipová u Modřína", "Jihlava"],
        ]) {
            assert.equal(
                await searchLabel(
                    { house_number: "5", administrative: name, city },
                    `5, ${name}, ${city}, okres ${city}, Testovací kraj, 999 01, Česko`
                ),
                `${name} 5, ${city}`
            );
        }
    });

    it("11. keeps other endings and a qualifier that is not at the end", async () => {
        for (const [name, city] of [
            ["Lipová nad Jihlavou", "Jihlava"],
            ["Lipová nad Kolínem", "Kolín"],
            ["Lipová u Jihlavy-sever", "Jihlava"],
            ["Lipová", "Jihlava"],
        ]) {
            assert.equal(
                await searchLabel(
                    { house_number: "5", village: name, city },
                    `5, ${name}, ${city}, okres ${city}, Testovací kraj, 999 01, Česko`
                ),
                `${name} 5, ${city}`
            );
        }
    });

    it("12. keeps street names, municipality names and the full display name", async () => {
        for (const field of ["road", "pedestrian", "footway"]) {
            assert.equal(
                await searchLabel(
                    {
                        house_number: "5",
                        [field]: "Zkušební u Jihlavy",
                        village: "Lipová u Jihlavy",
                        city: "Jihlava",
                    },
                    "5, Zkušební u Jihlavy, Lipová u Jihlavy, Jihlava, okres Jihlava, Testovací kraj, 999 01, Česko"
                ),
                "Zkušební u Jihlavy 5, Jihlava",
                field
            );
        }

        assert.equal(
            await searchLabel(
                {
                    house_number: "5",
                    village: "Lipová u Jihlavy",
                    municipality: "Lipová u Jihlavy",
                },
                "5, Lipová u Jihlavy, okres Jihlava, Testovací kraj, 999 01, Česko"
            ),
            "Lipová u Jihlavy 5, Lipová u Jihlavy"
        );

        const displayName =
            "5, Samota u Jihlavy, Jihlava, okres Jihlava, Testovací kraj, 999 01, Česko";
        assert.equal(
            await searchLabel(
                {
                    house_number: "5",
                    isolated_dwelling: "Samota u Jihlavy",
                    city: "Jihlava",
                },
                displayName
            ),
            displayName
        );
    });

    it("13. never leaves an empty settlement name", async () => {
        for (const [name, city] of [
            [" u Jihlavy", "Jihlava"],
            ["  u Kolína", "Kolín"],
        ]) {
            assert.equal(
                await searchLabel(
                    { house_number: "5", administrative: name, city },
                    `5, ${name}, ${city}, okres ${city}, Testovací kraj, 999 01, Česko`
                ),
                `${name} 5, ${city}`
            );
        }
    });

    it("14. formats addresses without a house number", async () => {
        assert.equal(
            await searchLabel(
                { village: "Lipová u Jihlavy", city: "Jihlava" },
                "Lipová u Jihlavy, Jihlava, okres Jihlava, Testovací kraj, 999 01, Česko"
            ),
            "Lipová, Jihlava"
        );
        assert.equal(
            await searchLabel(
                { city: "Modřín" },
                "Modřín, okres Modřín, Testovací kraj, Česko"
            ),
            "Modřín"
        );

        const displayName =
            "Zkušební, Modřín, okres Modřín, Testovací kraj, 999 01, Česko";
        assert.equal(
            await searchLabel({ road: "Zkušební" }, displayName),
            displayName
        );
    });
});
