const MARKER_DIRECTORY = "/etc/sushimax";
const MARKER_PATH = "/etc/sushimax/production";
const MAX_MARKER_BYTES = 64;
const READ_LIMIT_BYTES = MAX_MARKER_BYTES + 1;
const VALID_MARKER_CONTENTS = ["production", "production\n"];
const GROUP_OR_WORLD_WRITABLE = 0o022;

const DEV_PHASE = "phase-development-server";
const BUILD_PHASE = "phase-production-build";
const START_PHASE = "phase-production-server";

const LOCAL_ORIGIN = "http://127.0.0.1:3001";
const LOCAL_API_URL = "http://127.0.0.1:3000";
const LOCAL_GEOCODER_URL = "http://127.0.0.1:4010";

const CLIENT_RUNTIMES = {
    local: {
        geocoderUrl: `${LOCAL_GEOCODER_URL}/nominatim`,
        tileUrl: null,
        adminLoginUrl: "/admin/login",
    },
    production: {
        geocoderUrl: "https://nominatim.openstreetmap.org",
        tileUrl: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        adminLoginUrl: "https://sushimax.cz/admin/login",
    },
};

const NON_PUBLIC_HOSTS = [
    /^(?:.+\.)?localhost$/,
    /^0\.0\.0\.0$/,
    /^127\.\d+\.\d+\.\d+$/,
    /^10\.\d+\.\d+\.\d+$/,
    /^192\.168\.\d+\.\d+$/,
    /^172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+$/,
    /^\[::1?\]$/,
    /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]+\]$/,
];

class IsolationError extends Error {
    constructor(message) {
        super(message);
        this.name = "IsolationError";
    }
}

const hasSafeOwnership = (stats) =>
    stats.uid === 0 && (stats.mode & GROUP_OR_WORLD_WRITABLE) === 0;

const isSafeDirectory = (stats) =>
    stats.isDirectory() && hasSafeOwnership(stats);

const isSafeMarkerFile = (stats) =>
    stats.isFile() && hasSafeOwnership(stats) && stats.size <= MAX_MARKER_BYTES;

function inspectPath(fs, target, isSafe) {
    try {
        const stats = fs.lstatSync(target);
        return { status: isSafe(stats) ? "valid" : "invalid", stats };
    } catch (error) {
        return { status: error?.code === "ENOENT" ? "absent" : "invalid" };
    }
}

function readBounded(fs, fd) {
    const buffer = new Uint8Array(READ_LIMIT_BYTES);
    let totalBytes = 0;

    while (totalBytes < READ_LIMIT_BYTES) {
        const bytesRead = fs.readSync(
            fd,
            buffer,
            totalBytes,
            READ_LIMIT_BYTES - totalBytes,
            null
        );

        if (bytesRead === 0) break;
        totalBytes += bytesRead;
    }

    return buffer.subarray(0, totalBytes);
}

function hasValidOpenedMarker(fs, fd, expectedStats) {
    const stats = fs.fstatSync(fd);

    if (
        !isSafeMarkerFile(stats) ||
        stats.dev !== expectedStats.dev ||
        stats.ino !== expectedStats.ino
    ) {
        return false;
    }

    const content = readBounded(fs, fd);

    return (
        content.length <= MAX_MARKER_BYTES &&
        VALID_MARKER_CONTENTS.includes(
            new TextDecoder("utf-8", { ignoreBOM: true }).decode(content)
        )
    );
}

export function readProductionMarker({ fs }) {
    const directory = inspectPath(fs, MARKER_DIRECTORY, isSafeDirectory);
    if (directory.status !== "valid") return directory.status;

    const marker = inspectPath(fs, MARKER_PATH, isSafeMarkerFile);
    if (marker.status !== "valid") return marker.status;

    const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = fs.constants;

    if (![O_RDONLY, O_NOFOLLOW, O_NONBLOCK].every(Number.isInteger)) {
        return "invalid";
    }

    try {
        const fd = fs.openSync(MARKER_PATH, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);

        try {
            return hasValidOpenedMarker(fs, fd, marker.stats)
                ? "valid"
                : "invalid";
        } finally {
            fs.closeSync(fd);
        }
    } catch {
        return "invalid";
    }
}

function isPublicApiUrl(value) {
    let url;

    try {
        url = new URL(value);
    } catch {
        return false;
    }

    const hostname = url.hostname.replace(/\.$/, "");

    return (
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !NON_PUBLIC_HOSTS.some((pattern) => pattern.test(hostname))
    );
}

function resolveMode({ phase, marker, env }) {
    const localBuild = env.SUSHIMAX_LOCAL_BUILD;

    if (![DEV_PHASE, BUILD_PHASE, START_PHASE].includes(phase)) {
        throw new IsolationError(
            "Unsupported Next.js phase. Only dev, build and start are allowed."
        );
    }

    if (marker === "valid") {
        if (phase === DEV_PHASE) {
            throw new IsolationError(
                `Development is not allowed on a machine with the production marker ${MARKER_PATH}.`
            );
        }

        if (localBuild !== undefined) {
            throw new IsolationError(
                `SUSHIMAX_LOCAL_BUILD conflicts with the production marker ${MARKER_PATH}. Remove SUSHIMAX_LOCAL_BUILD.`
            );
        }

        return "production";
    }

    if (marker !== "absent") {
        throw new IsolationError(
            `The production marker ${MARKER_PATH} is invalid. Check its type, owner, permissions and content.`
        );
    }

    if (phase === START_PHASE) {
        throw new IsolationError(
            `Start requires the production marker ${MARKER_PATH}. For local work, use npm run dev:local.`
        );
    }

    if (localBuild !== undefined && localBuild !== "1") {
        throw new IsolationError(
            "SUSHIMAX_LOCAL_BUILD is invalid. Set it to 1 or remove it."
        );
    }

    if (phase === BUILD_PHASE && localBuild === undefined) {
        throw new IsolationError(
            `Build requires the production marker ${MARKER_PATH}. For a local build, use npm run build:local.`
        );
    }

    return "local";
}

function checkSettings({ phase, runtime, env }) {
    const apiUrl = env.NEXT_PUBLIC_API_URL;

    if (runtime === "production") {
        const isOptional = phase === START_PHASE && apiUrl === undefined;

        if (!isOptional && !isPublicApiUrl(apiUrl)) {
            throw new IsolationError(
                "NEXT_PUBLIC_API_URL is missing or unsafe. Set it to the public production API URL without credentials."
            );
        }
    } else {
        if (apiUrl !== LOCAL_API_URL) {
            throw new IsolationError(
                `NEXT_PUBLIC_API_URL must be exactly ${LOCAL_API_URL}. Use npm run dev:local or npm run build:local.`
            );
        }

        if (
            phase === DEV_PHASE &&
            env.__NEXT_PRIVATE_ORIGIN !== LOCAL_ORIGIN
        ) {
            throw new IsolationError(
                `The development server must listen on ${LOCAL_ORIGIN}. Use npm run dev:local.`
            );
        }
    }

    const inheritedRuntime = env.NEXT_PUBLIC_SUSHIMAX_RUNTIME;

    if (inheritedRuntime !== undefined && inheritedRuntime !== runtime) {
        throw new IsolationError(
            "NEXT_PUBLIC_SUSHIMAX_RUNTIME conflicts with the detected mode. Remove it: next.config.ts sets it."
        );
    }
}

export function resolveRuntime({ phase, marker, env }) {
    const runtime = resolveMode({ phase, marker, env });
    checkSettings({ phase, runtime, env });
    return runtime;
}

export function getClientRuntime(runtime) {
    if (!Object.hasOwn(CLIENT_RUNTIMES, runtime)) {
        throw new IsolationError(
            "NEXT_PUBLIC_SUSHIMAX_RUNTIME is missing or invalid. Start the app through next.config.ts."
        );
    }

    return CLIENT_RUNTIMES[runtime];
}

export function buildLocalCsp() {
    return [
        `connect-src 'self' ${LOCAL_API_URL} ${LOCAL_GEOCODER_URL} ws://127.0.0.1:3001`,
        [
            "img-src 'self' data: blob:",
            "https://joinposter.com",
            "https://www.sushimax.cz",
            "https://images.unsplash.com",
            "https://res.cloudinary.com",
            "https://lh3.googleusercontent.com",
            "https://api.dicebear.com",
        ].join(" "),
        "font-src 'self' data:",
    ].join("; ");
}
