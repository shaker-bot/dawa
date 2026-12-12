# Dawa

A medication tracker for people who look after someone else's medicines: a parent, a partner, a child.

- **People and medicines.** Add each person you care for, their allergies, and their medicines. Medicine names are searched in the US National Library of Medicine's RxNorm list, so you pick the exact strength and form. Anything not listed (vitamins, herbal products) can be added as typed.
- **Today.** Every dose due today, grouped by time, with Given and Skip buttons, an undo, and who gave it. As-needed medicines show when the next dose is allowed.
- **Side effects.** Each medicine shows its FDA label: the boxed warning, the most common side effects, and the full warnings and adverse reaction sections.
- **Interactions.** Each person's medicines are checked against each other and against their allergies. A finding shows what the label says, quoted, with a link to the label on DailyMed.
- **Refills and reminders.** Track pills on hand and get a refill warning. Reminders are sent as phone notifications.
- **Dark mode.** Follows the device or browser setting by default. You can choose Light or Dark in Settings.

It runs on iOS, Android and the web from one codebase ([Expo](https://expo.dev) and React Native, routes with Expo Router).

## Running it

Requires Node 22.13 or later.

```bash
npm install
```

```bash
npx expo start
```

Then press `w` for the web, `i` for the iOS simulator, `a` for the Android emulator, or scan the QR code with the Expo Go app on a phone.

### Checks

```bash
npm test            # unit tests: label parsing, interaction matching, schedules, the store
npm run typecheck
npm run lint
npm run fixtures    # re-downloads the 10 drug profiles the tests use, and prints what the checker finds
```

`npm run fixtures` calls the live drug APIs. Behind a proxy, set `NODE_USE_ENV_PROXY=1`.

### Dependency notes

- **`overrides` in `package.json`.** Jest 30 and `jest-expo` still depend on old versions of `glob`, `test-exclude`, `minimatch` and `jsdom`. Those old versions are deprecated, and `npm audit` reports them as vulnerable. The overrides swap in current versions. They only affect the test tools, not the app. Remove them once a Jest or `jest-expo` release ships these versions itself, and check that `npm audit` stays clean.
- **`allowScripts` in `package.json`.** npm 12 blocks dependencies' install scripts unless they are listed here. `esbuild`, `@parcel/watcher` and `fsevents` are denied because none of them needs its script: each ships a prebuilt binary. Older npm versions ignore this field.
- **ESLint 9 is deprecated, but stays.** Expo's lint config (`eslint-config-expo`, including the SDK 59 release) only supports ESLint below 10. Upgrade ESLint when Expo's config does.

### Building for the stores

Builds and store uploads use [EAS](https://docs.expo.dev/eas/), so no local Xcode or Android Studio is needed:

```bash
npx eas-cli@latest build --profile development --platform all
```

```bash
npx eas-cli@latest build --profile production --platform all
```

```bash
npx eas-cli@latest submit --platform all
```

Run `npx eas-cli@latest build:configure` once first to create `eas.json`. The first build asks for a bundle identifier (for example `com.yourname.dawa`). Publishing needs an Apple Developer account and a Google Play developer account.

For the web, `npm run export:web` writes a static single-page app to `dist/`. Any static host works, as long as unknown paths are served `index.html`.

To host it on Vercel, import this repo as a project in the Vercel dashboard. [`vercel.json`](vercel.json) sets the build command, the output folder and the rewrite that sends every path to the app, so the default settings work. Set the project's Node.js version to 22.x or newer. You can also deploy from your computer with the Vercel CLI: `vercel` for a preview and `vercel --prod` for production. No environment variables are needed.

## Where the drug information comes from

All sources are free, public, and need no API key. Everything fetched is cached on the device for 30 days.

| What | Source |
| --- | --- |
| Medicine names, strengths, ingredients, brands | [RxNorm](https://lhncbc.nlm.nih.gov/RxNav/APIs/RxNormAPIs.html) (National Library of Medicine) |
| Drug classes and mechanisms (e.g. "NSAID", "CYP3A4 inhibitor") | [RxClass](https://lhncbc.nlm.nih.gov/RxNav/APIs/RxClassAPIs.html), from DailyMed |
| Side effects, warnings, interaction sections | [openFDA drug labels](https://open.fda.gov/apis/drug/label/) |

### How the interaction check works, and its limits

The National Library of Medicine's free interaction API was shut down in 2024, and the remaining interaction databases are licensed. So Dawa reads the labels themselves:

1. For each pair of a person's medicines, it searches each label's interaction, contraindication and boxed warning sections for the other medicine's ingredients, brand names, drug classes and mechanisms.
2. The wording nearest the mention sets the level: **Strong warning** ("contraindicated", "avoid"), **Caution** ("monitor", "may increase"), **Mentioned**, or **Studied: no significant effect**. On over-the-counter labels, the section sets it: "Do not use" is a strong warning, "Ask a doctor" is a caution.
3. It also flags the same ingredient in two medicines (for example two products with acetaminophen), two medicines from the same class, and medicines that match an allergy.

This finds what the labels say. It is not a clinical severity rating, and it can miss interactions a label doesn't name, or that a label describes with words the checker doesn't know. The app says this wherever findings are shown, and tells people to ask a pharmacist.

Code: [`src/lib/drugs/`](src/lib/drugs/). Tests run against real labels saved in [`src/lib/drugs/__fixtures__/`](src/lib/drugs/__fixtures__/).

## Data and privacy

Everything is stored on the device (AsyncStorage on phones, local storage on the web). There is no account and no server. The drug lookups send only medicine names and RxNorm IDs to the public APIs above. Settings has an "Erase all data" button.

## Project layout

```
src/app/          screens (Expo Router: every file is a route)
src/lib/drugs/    RxNorm, RxClass and openFDA clients, label parsing, the interaction checker
src/lib/          data model, schedules, reminders
src/store/        app state (zustand, saved to the device) and the drug information cache
src/ui/           shared components, theme (light and dark), forms
scripts/          fetch-fixtures.ts
```

## Not done yet

- **Sharing between caregivers.** Several people looking after one person, seeing the same doses. The plan is Supabase (accounts, a shared database, row-level security per household). This needs a Supabase project.
- **Reminders on the web.** Reminders work on iOS and Android only.
- **Scanning a pill bottle** to add a medicine.
- **A licensed interaction database** (such as First Databank or Medi-Span) for clinical severity ratings, if the app is published widely.
- **App icon and splash artwork.** The current images are Expo's defaults.
- **Native testing.** The web app and the unit tests have been run; the iOS and Android builds have not been tried on a device yet.

## Disclaimer

Dawa is not medical advice. Drug information comes from FDA labels and may be incomplete or out of date. Always check with a doctor or pharmacist.
