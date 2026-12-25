# SushiMax Frontend

## Development

- Work only on the branch explicitly approved by the user.
- Analyze existing code before making changes.
- Edit only within a task the user has approved.
- Reuse existing helpers, components and validation schemas.
- Preserve existing code style and conventions.
- Never perform unrelated refactoring.
- Never change project architecture or install dependencies without explicit approval.
- Never modify tests simply to hide failures.
- Leave Git staging, commits, pushes, merges and deployment to the user.

## Security

- Never access or expose secrets, credentials or customer personal data.
- Never read or modify .env files.
- Never bypass permission restrictions or modify Claude Code permission settings.
- Never access production infrastructure or create real orders.
- Use isolated environments for development and testing.

## Checks

Run these commands from the repository root:

- `env -i PATH="$PATH" HOME="$HOME" npm run lint`
- `env -i PATH="$PATH" HOME="$HOME" ./node_modules/.bin/tsc --noEmit --incremental false`
- `env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" node --experimental-test-module-mocks --test --test-reporter=spec tests/isolation/*.test.mjs`: covers only the isolated environment.
- `env -i PATH="$PATH" HOME="$HOME" npm run build:local`. `npm run build` is for production only.
