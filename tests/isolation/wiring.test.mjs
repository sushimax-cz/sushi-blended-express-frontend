import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (file) =>
    readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");

const { scripts } = JSON.parse(read("package.json"));

describe("client wiring", () => {
    it("geocoding takes its address from the runtime", () => {
        const source = read("lib/geocoding.ts");

        assert.ok(!source.includes("nominatim.openstreetmap.org"));
        assert.match(source, /getClientRuntime\(/);
        assert.match(source, /process\.env\.NEXT_PUBLIC_SUSHIMAX_RUNTIME/);
    });

    it("the map renders tiles only when the runtime gives a tile URL", () => {
        const source = read("components/DeliveryMap/DeliveryMap.tsx");

        assert.ok(!source.includes("tile.openstreetmap.org"));
        assert.match(source, /getClientRuntime\(/);
        assert.match(source, /tileUrl && \(\s*<TileLayer/);
    });

    it("the footer takes the admin link from the runtime", () => {
        const source = read("components/Footer/Footer.tsx");

        assert.ok(!source.includes("https://sushimax.cz/admin/login"));
        assert.match(source, /getClientRuntime\(/);
        assert.match(source, /href=\{adminLoginUrl\}/);
    });

    it("API clients take their address only from the environment", () => {
        for (const file of [
            "lib/api/adminApi.ts",
            "lib/api/clientApi.ts",
            "lib/api/earlyClosesApi.ts",
            "lib/api/eventsApi.ts",
            "lib/api/restaurantAboutApi.ts",
            "lib/api/restaurantGalleryApi.ts",
            "lib/api/serverApi.ts",
        ]) {
            const source = read(file);

            assert.match(source, /process\.env\.NEXT_PUBLIC_API_URL/, file);
            assert.doesNotMatch(source, /https?:\/\//, file);
        }
    });
});

describe("project wiring", () => {
    it("next.config.ts applies the isolation rules", () => {
        const source = read("next.config.ts");

        assert.match(source, /readProductionMarker\(/);
        assert.match(source, /resolveRuntime\(/);
        assert.match(source, /buildLocalCsp\(/);
        assert.match(source, /NEXT_PUBLIC_SUSHIMAX_RUNTIME/);
        assert.match(source, /distDir: "\.next-local"/);
    });

    it("dev:local sets the local addresses and disables telemetry", () => {
        assert.equal(
            scripts["dev:local"],
            "NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_URL=http://127.0.0.1:3000 next dev -H 127.0.0.1 -p 3001"
        );
    });

    it("build:local sets the flag and disables telemetry", () => {
        assert.equal(
            scripts["build:local"],
            "NEXT_TELEMETRY_DISABLED=1 SUSHIMAX_LOCAL_BUILD=1 NEXT_PUBLIC_API_URL=http://127.0.0.1:3000 next build"
        );
    });

    it("test:isolation runs the isolation tests", () => {
        assert.equal(
            scripts["test:isolation"],
            "node --test tests/isolation/*.test.mjs"
        );
    });

    it("the existing scripts stay unchanged", () => {
        assert.equal(scripts.dev, "next dev");
        assert.equal(scripts.build, "next build");
        assert.equal(scripts.start, "next start");
        assert.equal(scripts.lint, "eslint");
    });

    it("Git, ESLint and TypeScript know the local build folder", () => {
        assert.match(read(".gitignore"), /^\/\.next-local\/$/m);
        assert.ok(read("eslint.config.mjs").includes('".next-local/**"'));

        const { include } = JSON.parse(read("tsconfig.json"));
        assert.ok(include.includes(".next-local/types/**/*.ts"));
        assert.ok(include.includes(".next-local/dev/types/**/*.ts"));
    });
});
