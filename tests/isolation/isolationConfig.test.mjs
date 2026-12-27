import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    buildLocalCsp,
    getClientRuntime,
    readProductionMarker,
    resolveRuntime,
} from "../../lib/isolationConfig.mjs";

const DEV = "phase-development-server";
const BUILD = "phase-production-build";
const START = "phase-production-server";

const LOCAL_API = "http://127.0.0.1:3000";
const LOCAL_ORIGIN = "http://127.0.0.1:3001";
const PRODUCTION_API = "https://api.example.test";

const devInput = (env = {}, marker = "absent") => ({
    phase: DEV,
    marker,
    env: {
        NEXT_PUBLIC_API_URL: LOCAL_API,
        __NEXT_PRIVATE_ORIGIN: LOCAL_ORIGIN,
        ...env,
    },
});

const localBuildInput = (env = {}, marker = "absent") => ({
    phase: BUILD,
    marker,
    env: {
        NEXT_PUBLIC_API_URL: LOCAL_API,
        SUSHIMAX_LOCAL_BUILD: "1",
        ...env,
    },
});

const productionInput = (phase, env = {}, marker = "valid") => ({
    phase,
    marker,
    env: { NEXT_PUBLIC_API_URL: PRODUCTION_API, ...env },
});

function captureError(action) {
    try {
        action();
    } catch (error) {
        return error;
    }
    return null;
}

function assertRefused(input, setting) {
    const error = captureError(() => resolveRuntime(input));

    assert.ok(error, "expected a refusal");
    assert.equal(error.name, "IsolationError");
    assert.ok(
        error.message.includes(setting),
        `the message must name ${setting}`
    );

    return error;
}

function assertApiRefused(input) {
    const error = assertRefused(input, "NEXT_PUBLIC_API_URL");
    const value = input.env.NEXT_PUBLIC_API_URL;

    if (value) {
        assert.ok(
            !error.message.includes(value),
            "the message must not show the value"
        );
    }
}

describe("resolveRuntime: accepted modes", () => {
    it("accepts local development", () => {
        assert.equal(resolveRuntime(devInput()), "local");
    });

    it("accepts a local build", () => {
        assert.equal(resolveRuntime(localBuildInput()), "local");
    });

    it("accepts a production build", () => {
        assert.equal(resolveRuntime(productionInput(BUILD)), "production");
    });

    it("accepts a production start", () => {
        assert.equal(resolveRuntime(productionInput(START)), "production");
    });

    it("accepts a production start without an API setting", () => {
        assert.equal(
            resolveRuntime({ phase: START, marker: "valid", env: {} }),
            "production"
        );
    });

    it("accepts an inherited runtime value that matches", () => {
        assert.equal(
            resolveRuntime(devInput({ NEXT_PUBLIC_SUSHIMAX_RUNTIME: "local" })),
            "local"
        );
    });
});

describe("resolveRuntime: marker and build flag", () => {
    for (const input of [
        devInput({}, "invalid"),
        localBuildInput({}, "invalid"),
        productionInput(START, {}, "invalid"),
    ]) {
        it(`refuses an invalid marker in ${input.phase}`, () => {
            assertRefused(input, "/etc/sushimax/production");
        });
    }

    it("refuses development when the marker is valid", () => {
        assertRefused(devInput({}, "valid"), "/etc/sushimax/production");
    });

    it("refuses a local build when the marker is valid", () => {
        assertRefused(localBuildInput({}, "valid"), "SUSHIMAX_LOCAL_BUILD");
    });

    it("refuses a build without a marker and without the flag", () => {
        assertRefused(
            productionInput(BUILD, {}, "absent"),
            "/etc/sushimax/production"
        );
    });

    it("refuses a start without a marker", () => {
        assertRefused(
            productionInput(START, {}, "absent"),
            "/etc/sushimax/production"
        );
    });

    it("refuses to start a local build", () => {
        assertRefused(
            { ...localBuildInput(), phase: START },
            "/etc/sushimax/production"
        );
    });

    it("refuses a production start with the local flag", () => {
        assertRefused(
            productionInput(START, { SUSHIMAX_LOCAL_BUILD: "1" }),
            "SUSHIMAX_LOCAL_BUILD"
        );
    });

    it("refuses an unknown phase", () => {
        assertRefused({ ...devInput(), phase: "phase-test" }, "phase");
    });

    for (const value of ["", "0", "true", "2"]) {
        it(`refuses the flag value ${JSON.stringify(value)}`, () => {
            assertRefused(
                localBuildInput({ SUSHIMAX_LOCAL_BUILD: value }),
                "SUSHIMAX_LOCAL_BUILD"
            );
        });
    }

    it("refuses a production build with any flag value", () => {
        assertRefused(
            productionInput(BUILD, { SUSHIMAX_LOCAL_BUILD: "0" }),
            "SUSHIMAX_LOCAL_BUILD"
        );
    });
});

describe("resolveRuntime: local settings", () => {
    for (const value of [
        undefined,
        "",
        "not a url",
        PRODUCTION_API,
        "http://localhost:3000",
        "http://0.0.0.0:3000",
        "http://127.0.0.1:3001",
        "http://user:secret@127.0.0.1:3000",
        "http://127.0.0.1:3000/api",
        "https://127.0.0.1:3000",
    ]) {
        it(`refuses the development API ${JSON.stringify(value)}`, () => {
            assertApiRefused(devInput({ NEXT_PUBLIC_API_URL: value }));
        });
    }

    it("refuses a production API in a local build", () => {
        assertApiRefused(
            localBuildInput({ NEXT_PUBLIC_API_URL: PRODUCTION_API })
        );
    });

    for (const value of [
        undefined,
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://0.0.0.0:3001",
        "https://127.0.0.1:3001",
    ]) {
        it(`refuses the development origin ${JSON.stringify(value)}`, () => {
            assertRefused(
                devInput({ __NEXT_PRIVATE_ORIGIN: value }),
                "dev:local"
            );
        });
    }
});

describe("resolveRuntime: production settings", () => {
    for (const value of [
        undefined,
        "",
        "not a url",
        "ftp://api.example.test",
        "https://user:secret@api.example.test",
        "http://localhost:3000",
        "http://localhost.:3000",
        "http://127.0.0.1:3000",
        "http://0.0.0.0:3000",
        "http://[::1]:3000",
        "http://[::ffff:127.0.0.1]:3000",
        "http://10.0.0.5",
        "http://192.168.1.5",
        "http://172.16.0.5",
    ]) {
        it(`refuses the production API ${JSON.stringify(value)}`, () => {
            assertApiRefused(
                productionInput(BUILD, { NEXT_PUBLIC_API_URL: value })
            );
        });
    }

    it("refuses a production start with a local API", () => {
        assertApiRefused(
            productionInput(START, { NEXT_PUBLIC_API_URL: LOCAL_API })
        );
    });
});

describe("resolveRuntime: conflicting runtime value", () => {
    it("refuses a production value in development", () => {
        assertRefused(
            devInput({ NEXT_PUBLIC_SUSHIMAX_RUNTIME: "production" }),
            "NEXT_PUBLIC_SUSHIMAX_RUNTIME"
        );
    });

    it("refuses a local value in a production build", () => {
        assertRefused(
            productionInput(BUILD, { NEXT_PUBLIC_SUSHIMAX_RUNTIME: "local" }),
            "NEXT_PUBLIC_SUSHIMAX_RUNTIME"
        );
    });
});

const MARKER_DIRECTORY = "/etc/sushimax";
const MARKER_PATH = "/etc/sushimax/production";
const NOFOLLOW = 0x100;

function fsError(code) {
    return Object.assign(new Error(code), { code });
}

function createStats({ type, mode, uid = 0, ino, size = 0 }) {
    return {
        uid,
        mode,
        ino,
        size,
        dev: 1,
        isFile: () => type === "file",
        isDirectory: () => type === "directory",
        isSymbolicLink: () => type === "symlink",
    };
}

function createFs({
    content = "production\n",
    directory = {},
    file = {},
    opened = {},
    lstatError = {},
    openError,
} = {}) {
    const bytes = new TextEncoder().encode(content);
    const directoryStats = {
        type: "directory",
        mode: 0o755,
        ino: 10,
        ...directory,
    };
    const fileStats = {
        type: "file",
        mode: 0o644,
        ino: 20,
        size: bytes.length,
        ...file,
    };
    const calls = { opened: [], closed: [] };
    let position = 0;

    return {
        calls,
        constants: { O_RDONLY: 0, O_NOFOLLOW: NOFOLLOW, O_NONBLOCK: 0x4 },
        lstatSync(target) {
            if (lstatError[target]) throw fsError(lstatError[target]);
            if (target === MARKER_DIRECTORY) return createStats(directoryStats);
            if (target === MARKER_PATH) return createStats(fileStats);
            throw fsError("ENOENT");
        },
        openSync(target, flags) {
            if (openError) throw fsError(openError);
            calls.opened.push({ target, flags });
            return 7;
        },
        fstatSync() {
            return createStats({ ...fileStats, ...opened });
        },
        readSync(fd, buffer, offset, length) {
            const chunk = bytes.subarray(position, position + length);
            buffer.set(chunk, offset);
            position += chunk.length;
            return chunk.length;
        },
        closeSync(fd) {
            calls.closed.push(fd);
        },
    };
}

describe("readProductionMarker", () => {
    for (const content of ["production", "production\n"]) {
        it(`accepts the content ${JSON.stringify(content)}`, () => {
            assert.equal(
                readProductionMarker({ fs: createFs({ content }) }),
                "valid"
            );
        });
    }

    for (const target of [MARKER_DIRECTORY, MARKER_PATH]) {
        it(`reports absent when ${target} does not exist`, () => {
            const fs = createFs({ lstatError: { [target]: "ENOENT" } });
            assert.equal(readProductionMarker({ fs }), "absent");
        });
    }

    for (const content of [
        "Production",
        "production\n\n",
        "production\r\n",
        " production",
        "",
    ]) {
        it(`rejects the content ${JSON.stringify(content)}`, () => {
            assert.equal(
                readProductionMarker({ fs: createFs({ content }) }),
                "invalid"
            );
        });
    }

    for (const [name, options] of [
        ["a symlinked directory", { directory: { type: "symlink" } }],
        ["a directory not owned by root", { directory: { uid: 501 } }],
        ["a group-writable directory", { directory: { mode: 0o775 } }],
        ["a symlinked file", { file: { type: "symlink" } }],
        ["a file not owned by root", { file: { uid: 501 } }],
        ["a group-writable file", { file: { mode: 0o664 } }],
        ["a world-writable file", { file: { mode: 0o646 } }],
        ["a directory in place of the file", { file: { type: "directory" } }],
        ["an unreadable path", { lstatError: { [MARKER_PATH]: "EACCES" } }],
        ["a file that cannot be opened", { openError: "EACCES" }],
        ["a file replaced before opening", { opened: { ino: 21 } }],
        ["an oversized file", { content: "p".repeat(65) }],
    ]) {
        it(`rejects ${name}`, () => {
            assert.equal(
                readProductionMarker({ fs: createFs(options) }),
                "invalid"
            );
        });
    }

    it("opens the marker without following symlinks", () => {
        const fs = createFs();
        readProductionMarker({ fs });

        assert.equal(fs.calls.opened.length, 1);
        assert.equal(fs.calls.opened[0].target, MARKER_PATH);
        assert.equal(fs.calls.opened[0].flags & NOFOLLOW, NOFOLLOW);
    });

    it("closes the descriptor after an invalid read", () => {
        const fs = createFs({ content: "other" });
        readProductionMarker({ fs });

        assert.deepEqual(fs.calls.closed, [7]);
    });
});

describe("getClientRuntime", () => {
    it("keeps the current production addresses", () => {
        assert.deepEqual(getClientRuntime("production"), {
            geocoderUrl: "https://nominatim.openstreetmap.org",
            tileUrl: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            adminLoginUrl: "https://sushimax.cz/admin/login",
        });
    });

    it("uses only local addresses in local mode", () => {
        assert.deepEqual(getClientRuntime("local"), {
            geocoderUrl: "http://127.0.0.1:4010/nominatim",
            tileUrl: null,
            adminLoginUrl: "/admin/login",
        });
    });

    for (const value of [undefined, "", "staging"]) {
        it(`refuses the runtime ${JSON.stringify(value)}`, () => {
            const error = captureError(() => getClientRuntime(value));

            assert.ok(error, "expected a refusal");
            assert.equal(error.name, "IsolationError");
            assert.ok(error.message.includes("NEXT_PUBLIC_SUSHIMAX_RUNTIME"));
        });
    }
});

function parseCsp(policy) {
    return Object.fromEntries(
        policy
            .split(";")
            .map((directive) => directive.trim())
            .filter(Boolean)
            .map((directive) => {
                const [name, ...sources] = directive.split(/\s+/);
                return [name, sources.sort()];
            })
    );
}

describe("buildLocalCsp", () => {
    it("allows only the agreed sources", () => {
        assert.deepEqual(parseCsp(buildLocalCsp()), {
            "connect-src": [
                "'self'",
                "http://127.0.0.1:3000",
                "http://127.0.0.1:4010",
                "ws://127.0.0.1:3001",
            ].sort(),
            "img-src": [
                "'self'",
                "data:",
                "blob:",
                "https://joinposter.com",
                "https://www.sushimax.cz",
                "https://images.unsplash.com",
                "https://res.cloudinary.com",
                "https://lh3.googleusercontent.com",
                "https://api.dicebear.com",
            ].sort(),
            "font-src": ["'self'", "data:"].sort(),
        });
    });

    it("does not allow OpenStreetMap or wildcards", () => {
        const policy = buildLocalCsp();

        assert.ok(!policy.includes("openstreetmap"));
        assert.ok(!policy.includes("*"));
    });
});
