import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

const root = new URL("../../", import.meta.url);

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (!specifier.startsWith("@/")) {
            return nextResolve(specifier, context);
        }

        const base = new URL(specifier.slice(2), root).href;
        const url = [`${base}.ts`, `${base}/index.ts`, base].find((candidate) =>
            existsSync(new URL(candidate))
        );

        return nextResolve(url ?? specifier, context);
    },
});
