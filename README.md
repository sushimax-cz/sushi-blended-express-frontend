# 🍣 SushiMax Frontend

[Čeština](#čeština) | [English](#english)

## Čeština

### O projektu

SushiMax je webová aplikace pro online objednávky ze dvou restaurací v České republice: Kolín a Jihlava. Zákazník si vybere restauraci, sestaví košík a objedná doručení nebo osobní odběr.

Tento repozitář obsahuje frontend. Objednávky, uživatelské účty a výpočet ceny doručení zajišťuje samostatný backend, který předává objednávky do pokladního systému Poster POS.

### Hlavní funkce

- Menu a detail produktu pro každou restauraci
- Košík vždy pro jednu restauraci
- Objednávka s doručením nebo osobním odběrem a s výběrem času
- Vyhledání adresy a výběr místa na mapě
- Registrace, přihlášení a profil zákazníka
- Administrace událostí, galerie a informací o restauraci

### Technologie

| Oblast | Nástroje |
|---|---|
| Aplikace | Next.js 16 (App Router), React 19, TypeScript (strict) |
| Stav a data | Zustand, TanStack Query, Axios |
| Formuláře a validace | React Hook Form, Zod |
| Styly | CSS Modules |
| Mapa | Leaflet, React Leaflet |
| Kvalita kódu | ESLint, TypeScript, Node.js test runner |

### Struktura

```text
app/               stránky a layouty (App Router)
components/        komponenty uživatelského rozhraní
hooks/             sdílené React hooky
lib/               logika aplikace a konfigurace
lib/api/           komunikace s backendem
lib/store/         Zustand store
lib/validations/   validace objednávky
utils/             pomocné funkce a validace účtů
public/            statické soubory
tests/isolation/   testy izolovaného prostředí
```

### Lokální vývoj

Lokální vývoj probíhá v izolovaném prostředí s fiktivními daty. Testovací objednávky a e-maily zůstávají na počítači vývojáře.

1. Nainstalujte závislosti:

   ```bash
   npm ci
   ```

2. Připravte a spusťte lokální backend podle návodu [LOCAL_DEV.md](../Sushi-blended-express/LOCAL_DEV.md). Odkaz funguje, když oba repozitáře leží vedle sebe.
3. Spusťte frontend:

   ```bash
   npm run dev:local
   ```

4. Otevřete `http://127.0.0.1:3001`.

Lokální spuštění nepotřebuje soubor `.env`. Soubor `.env.example` je pouze referenční šablona. Do repozitáře nikdy neukládejte skutečné přístupové údaje.

### Příkazy npm

| Příkaz | Účel |
|---|---|
| `npm run dev:local` | Lokální vývojový server |
| `npm run build:local` | Kontrola buildu, vyžaduje spuštěný lokální backend |
| `npm run test:isolation` | Testy izolovaného prostředí |
| `npm run lint` | Kontrola ESLint |
| `npm run dev` | Základní příkaz Next.js, pro lokální práci použijte `dev:local` |
| `npm run build` | Produkční build, pouze v produkčním prostředí |
| `npm start` | Spuštění produkčního buildu, pouze v produkčním prostředí |

### Kontrola kvality

Před odevzdáním změny spusťte:

```bash
npm run lint
./node_modules/.bin/tsc --noEmit --incremental false
npm run test:isolation
npm run build:local
```

Automatické testy frontendu zatím pokrývají pouze izolované prostředí. Ostatní chování ověřujte ručně v lokálním prostředí.

### Metodika vývoje

Projekt používá Spec-driven development a TDD:

1. **Specifikace:** požadované chování a kritéria přijetí se popíší před implementací.
2. **Plán:** rozsah změn se schválí před úpravou kódu.
3. **RED:** nejprve vznikne test, který selže z očekávaného důvodu.
4. **GREEN:** doplní se nejmenší změna, se kterou test projde.
5. **Refaktoring:** kód se podle potřeby zjednoduší, testy musí dál procházet.
6. **Ověření:** výsledek se porovná s kritérii ve specifikaci.

## English

### About the project

SushiMax is a web application for online orders from two restaurants in the Czech Republic: Kolín and Jihlava. The customer chooses a restaurant, fills the cart and orders delivery or pickup.

This repository contains the frontend. A separate backend handles orders, user accounts and delivery pricing, and sends orders to the Poster POS system.

### Main features

- Menu and product details for each restaurant
- A cart limited to one restaurant at a time
- Checkout with delivery or pickup and a choice of time
- Address search and location selection on a map
- Customer registration, login and profile
- Administration of events, the gallery and restaurant information

### Technology

| Area | Tools |
|---|---|
| Application | Next.js 16 (App Router), React 19, TypeScript (strict) |
| State and data | Zustand, TanStack Query, Axios |
| Forms and validation | React Hook Form, Zod |
| Styles | CSS Modules |
| Map | Leaflet, React Leaflet |
| Code quality | ESLint, TypeScript, Node.js test runner |

### Structure

```text
app/               pages and layouts (App Router)
components/        user interface components
hooks/             shared React hooks
lib/               application logic and configuration
lib/api/           communication with the backend
lib/store/         Zustand store
lib/validations/   checkout validation
utils/             helpers and account validation
public/            static files
tests/isolation/   isolated environment tests
```

### Local development

Local development runs in an isolated environment with fictional data. Test orders and emails stay on the developer's computer.

1. Install the dependencies:

   ```bash
   npm ci
   ```

2. Set up and start the local backend with the [LOCAL_DEV.md](../Sushi-blended-express/LOCAL_DEV.md) guide. The link works when both repositories are in the same parent folder.
3. Start the frontend:

   ```bash
   npm run dev:local
   ```

4. Open `http://127.0.0.1:3001`.

A local run needs no `.env` file. The `.env.example` file is only a reference template. Never commit real credentials.

### npm commands

| Command | Purpose |
|---|---|
| `npm run dev:local` | Local development server |
| `npm run build:local` | Build check, needs a running local backend |
| `npm run test:isolation` | Isolated environment tests |
| `npm run lint` | ESLint check |
| `npm run dev` | Base Next.js command, use `dev:local` for local work |
| `npm run build` | Production build, only in the production environment |
| `npm start` | Start of the production build, only in the production environment |

### Quality checks

Before you submit a change, run:

```bash
npm run lint
./node_modules/.bin/tsc --noEmit --incremental false
npm run test:isolation
npm run build:local
```

Automated frontend tests currently cover only the isolated environment. Check other behaviour manually in the local environment.

### Development method

The project uses spec-driven development and TDD:

1. **Specification:** the required behaviour and acceptance criteria are written before implementation.
2. **Plan:** the scope of the change is approved before the code is edited.
3. **RED:** a test comes first and fails for the expected reason.
4. **GREEN:** the smallest change that makes the test pass is added.
5. **Refactoring:** the code is simplified when needed, and the tests must still pass.
6. **Verification:** the result is compared with the criteria in the specification.
