import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";

import { QueryClient, QueryObserver } from "@tanstack/react-query";

import "./helpers/aliasHooks.mjs";

const VALID = [
    { restaurantId: "jihlava", date: "2026-12-31", closeTime: "16:00" },
    { restaurantId: "kolin", date: "2027-01-01", closeTime: "18:00" },
];

let reply;
let requests;
let server;
let earlyClosesQuery;
let getPublicEarlyCloses;

before(async () => {
    server = createServer((request, response) => {
        requests.push(`${request.method} ${request.url}`);
        response.writeHead(reply.status, {
            "Content-Type": "application/json",
        });
        response.end(JSON.stringify(reply.body));
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

    process.env.NEXT_PUBLIC_API_URL = `http://127.0.0.1:${server.address().port}`;
    ({ earlyClosesQuery, getPublicEarlyCloses } = await import(
        "../lib/api/earlyClosesApi.ts"
    ));
});

after(() => {
    server.close();
    server.closeAllConnections();
});

const respond = (status, body) => {
    reply = { status, body };
    requests = [];
};

describe("public early closes", () => {
    it("loads the entries from the public endpoint", async () => {
        respond(200, VALID);

        assert.deepEqual(await getPublicEarlyCloses(), VALID);
        assert.deepEqual(requests, ["GET /api/restaurants/early-closes"]);

        respond(200, []);
        assert.deepEqual(await getPublicEarlyCloses(), []);
    });

    it("throws on a wrong response shape", async () => {
        const [entry] = VALID;

        for (const body of [
            null,
            "<html></html>",
            { earlyCloses: VALID },
            [null],
            [entry, { ...entry, restaurantId: "praha" }],
            [{ ...entry, date: "31.12.2026" }],
            [{ ...entry, date: 20261231 }],
            [{ ...entry, closeTime: "4 pm" }],
            [{ restaurantId: "kolin", date: "2026-12-31" }],
        ]) {
            respond(200, body);
            await assert.rejects(
                getPublicEarlyCloses(),
                /Invalid early closes response/,
                JSON.stringify(body)
            );
        }
    });
});

describe("shared early closes query", () => {
    it("refreshes every 60 seconds", () => {
        assert.equal(earlyClosesQuery.refetchInterval, 60_000);
    });

    it("has no data before the first success and keeps the last data", async (t) => {
        const client = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        t.after(() => client.clear());
        const observer = new QueryObserver(client, {
            ...earlyClosesQuery,
            enabled: false,
        });

        respond(500, { message: "Something went wrong" });
        const failed = await observer.refetch();
        assert.equal(failed.isError, true);
        assert.equal(failed.data, undefined);

        respond(200, VALID);
        assert.deepEqual((await observer.refetch()).data, VALID);

        for (const [status, body] of [
            [500, { message: "Something went wrong" }],
            [200, { wrong: "shape" }],
        ]) {
            respond(status, body);
            const result = await observer.refetch();
            assert.equal(result.isError, true);
            assert.deepEqual(result.data, VALID);
        }
    });
});
