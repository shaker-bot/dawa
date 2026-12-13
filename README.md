# Dawa

A medication tracker for people who look after someone else's medicines: a parent, a partner, a child.

- **People and medicines.** Add each person you care for, their allergies, and their medicines. Medicine names are searched in the US National Library of Medicine's RxNorm list, so you pick the exact strength and form. Anything not listed (vitamins, herbal products) can be added as typed.
- **Today.** Every dose due today, grouped by time, with Given and Skip buttons, an undo, and who gave it. As-needed medicines show when the next dose is allowed.
- **Side effects.** Each medicine shows its FDA label: the boxed warning, the most common side effects, and the full warnings and adverse reaction sections.
- **Published studies.** When you ask, Grok searches PubMed, Cochrane, ClinicalTrials.gov and the FDA and summarizes the pages it opened. Nothing is sent until you ask, and a person's name, doses and allergies are not included.
- **Interactions.** Each person's medicines are checked against each other and against their allergies. A finding shows what the label says, quoted, with a link to the label on DailyMed.
- **Refills and reminders.** Track pills on hand and get a refill warning. Reminders are sent as phone notifications.
- **Dark mode.** Follows the device or browser setting by default. You can choose Light or Dark in Settings.
- **Accounts.** Sign up and sign in with [WorkOS AuthKit](https://workos.com/docs/authkit). Each account sees only its own people and medicines, and they follow the account to every device it signs in on. Accounts can be deleted from Settings. Accounts are optional: with no WorkOS client ID set, the app runs with no sign-in.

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

To turn on accounts, copy `.env.example` to `.env.local` and fill it in, following [Accounts](#accounts-workos-authkit). To try sign-in without a WorkOS account, use the [local emulator](#trying-sign-in-without-a-workos-account).

### Checks

```bash
npm test            # unit tests: label parsing, interaction matching, schedules, the store, sign-in, syncing, the API
npm run typecheck
npm run lint
npm run fixtures    # re-downloads the 10 drug profiles the tests use, and prints what the checker finds
```

`npm run fixtures` calls the live drug APIs. Behind a proxy, set `NODE_USE_ENV_PROXY=1`. The sign-in tests start a local WorkOS emulator and need no network.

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

To host it on Vercel, import this repo as a project in the Vercel dashboard. [`vercel.json`](vercel.json) sets the build command, the output folder and the rewrite that sends every path except `/api/` to the app, so the default settings work. The functions in [`api/`](api/) deploy with it; see [Saving data to the account](#saving-data-to-the-account). Set the project's Node.js version to 22.x or newer. You can also deploy from your computer with the Vercel CLI: `vercel` for a preview and `vercel --prod` for production. To turn on accounts, add the WorkOS variables in the project's Environment Variables settings, then redeploy: they are built into the site, so a change needs a new build. Without them, the site runs with no sign-in.

## Accounts (WorkOS AuthKit)

Sign-up, sign-in and password resets happen on WorkOS's hosted AuthKit page, so Dawa never sees a password. The app is a public client: it signs in with the authorization code flow and PKCE, using only the client ID. It never holds a WorkOS API key. Dawa's own API (below) checks the same access tokens to save each account's data.

- **Web:** [`@workos-inc/authkit-js`](https://github.com/workos/authkit-js).
- **iOS and Android:** the sign-in page opens in the system's secure browser sheet (`expo-web-browser`) and returns to `dawa://callback`. The refresh token is kept in the Keychain or Keystore (`expo-secure-store`). The access token is only kept in memory.

Code: [`src/lib/auth/`](src/lib/auth/).

### Setting it up

1. Create a [WorkOS](https://dashboard.workos.com) account and open the Staging environment. Copy the **Client ID** from **API Keys** into `.env.local`, then restart `npx expo start`:

   ```dotenv
   EXPO_PUBLIC_WORKOS_CLIENT_ID=client_...
   ```

2. In **Applications**, open the application and go to its **Redirects** tab:
   - **Redirect URIs:** `dawa://callback` for iOS and Android, `http://localhost:8081` for the web dev server, and the website's address with no path, such as `https://your-app.vercel.app`.
   - **Sign-out URIs:** the same web addresses. Make one of them the default.
   - **Initiate login URI:** the website's sign-in page, such as `https://your-app.vercel.app/sign-in` (`http://localhost:8081/sign-in` while developing). WorkOS sends people there when a sign-in didn't start in the app, for example after a password reset.
3. On the **Authentication** page, open **Configure CORS** and add the same web addresses. The phone apps don't need this.
4. For the real website, use a WorkOS production environment with a custom authentication domain, such as `auth.example.com`, and set `EXPO_PUBLIC_WORKOS_API_URL=https://auth.example.com`. WorkOS then keeps the web session in a secure cookie on that domain.

   Without a custom domain, the web session is kept in the browser's local storage. That happens automatically on `localhost`. A deployed preview that uses the Staging environment needs `EXPO_PUBLIC_WORKOS_DEV_MODE=true` to do the same. Any script running on the page can read local storage, so don't use this for the real site.
5. For phone builds, add the same variables to EAS, because `.env.local` is not uploaded with a build:

   ```bash
   npx eas-cli@latest env:set --name EXPO_PUBLIC_WORKOS_CLIENT_ID --value client_... --environment production --visibility plaintext
   ```

   Repeat with `--environment development` and `--environment preview` for those builds. Sign-in on a phone needs a development or store build: Expo Go doesn't register the `dawa://` address the sign-in page returns to.

The `EXPO_PUBLIC_` values are built into the app, so anyone can read them. Never put a WorkOS API key (`sk_...`) in one: the app stops with an error at startup if it finds one.

### How accounts and data fit together

- Each account's people and medicines are saved on the device under that account. Signing out hides them and cancels reminders. Signing back in on the same device brings them back.
- With Dawa's API set up, each account's data is also saved on the server and follows it to other devices. Without it, data stays on the device. People and medicines are never sent to WorkOS.
- Data saved before accounts were turned on moves to the first account that signs in on that device.
- With no connection, the app stays signed in and keeps working. If WorkOS rejects the session, for example because it was revoked, the app signs out.
- Every sign-in asks for credentials. The app sends `max_age=0`, so AuthKit does not reuse the browser's last session and sign the most recent account back in.
- How long a session lasts is set in the WorkOS dashboard, not in the app. Open the application and its **Sessions** tab. **Maximum session length** is the hard cap, from the moment of sign-in. **Inactivity timeout** ends a session that has not been refreshed in that time. The app refreshes the access token on its own, so **Access token duration** should stay short and does not sign anyone out by itself. A short automatic sign-out is one of those two session settings. Check the values on that tab: the docs do not publish the defaults.

## Saving data to the account

Each account's people, medicines, dose history and settings are saved in Postgres by two small Vercel functions, so they follow the account to every device. The app keeps a copy on the device too, so it works offline.

- `GET` and `PUT /api/care`: the signed-in account's data, as one JSON document. A request needs the account's AuthKit access token, which the functions check against the WorkOS environment's public keys (JWKS). The token's user ID decides whose data it is.
- `DELETE /api/account`: deletes the WorkOS user, with the WorkOS API key, then the account's data. Settings has a **Delete account** button for it, which Apple and Google require.

When an account opens, the app asks the server for its copy and keeps whichever of that and the device copy was saved last. Each change is uploaded a moment after it is made. A change made offline is uploaded once the device is back online and the account is next opened, or the next time anything changes. If two devices change data while one of them is offline, the copy saved last wins as a whole.

Code: [`api/`](api/) (the functions; [`api/_lib/`](api/_lib/) is not deployed as endpoints), [`src/lib/sync.ts`](src/lib/sync.ts) and [`src/store/care.ts`](src/store/care.ts) (the app side).

### Setting it up on Vercel

1. In the Vercel project, open **Storage**, add **Neon** (Postgres) from the Marketplace, and connect it to the project. The free plan is plenty. This sets `DATABASE_URL`. The table is created on first use.
2. In **Environment Variables**, add `WORKOS_API_KEY` with the secret key (`sk_...`) from the WorkOS dashboard's **API Keys** page, for the same environment as the client ID. Don't give it an `EXPO_PUBLIC_` prefix: it must stay on the server. The functions also read `EXPO_PUBLIC_WORKOS_CLIENT_ID` and `EXPO_PUBLIC_WORKOS_API_URL`, which are already set.
3. Redeploy.

The website uses the API on its own address, with no setting. The iOS and Android apps need the website's address, set as `EXPO_PUBLIC_API_URL` (in `.env.local`, and with `eas env:set` for builds, as in step 5 above). Without it, they keep data on the device only.

### Running the API locally

```bash
npm run api:dev
```

This runs the same functions on `http://localhost:3001`, reading `.env.local`. It needs `DATABASE_URL` (any Postgres, such as a free Neon branch or a local one) and `EXPO_PUBLIC_WORKOS_CLIENT_ID`; `WORKOS_API_KEY` is needed only for deleting accounts. Study summaries need `XAI_API_KEY` as well. Point the app at it with `EXPO_PUBLIC_API_URL=http://localhost:3001`. With the WorkOS emulator below, use `WORKOS_API_KEY=sk_test_default`.

### Trying sign-in without a WorkOS account

```bash
npm run auth:emulator
```

This starts the [WorkOS emulator](https://www.npmjs.com/package/@workos/emulate) on port 4100, with two test users from [`scripts/auth-emulator-seed.json`](scripts/auth-emulator-seed.json): sam@example.com and alex@example.com. Point the web app at it in `.env.local`, then run `npx expo start` and press `w`:

```dotenv
EXPO_PUBLIC_WORKOS_CLIENT_ID=client_local
EXPO_PUBLIC_WORKOS_API_URL=http://localhost:4100
```

On the emulator's sign-in page, enter one of the test users' email addresses. The emulator is for the web app only: a phone can't reach `localhost` on your computer.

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

### Published studies, on request

From a medicine or an interaction, a person can ask a question about published studies. Dawa sends that question, plus the medicine's public name, ingredients and classes, to a server function. The function asks Grok (model `grok-4.7`, unless `XAI_MODEL` is set) to search only PubMed, PubMed Central, ClinicalTrials.gov, Cochrane and the FDA, then returns a short summary. A study is shown only when Grok's citation list includes its page. The summary says it is not medical advice.

This is not covered by a Grok subscription. A subscription (grok.com, or Grok inside an X plan) and the xAI API share a sign-in, but the bills are separate: API calls draw prepaid credit in the [xAI console](https://console.x.ai), at the model's token rate, and never from the subscription's usage pool. Create an API key there, buy credit, and set a spend limit.

Set `XAI_API_KEY` for `npm run api:dev`, and in the Vercel project's environment variables for the deployed site. Do not prefix it with `EXPO_PUBLIC_`. Without the key, the button explains that summaries are not turned on.

When accounts are on, only a signed-in person can ask, and each account can ask eight times an hour on a given server instance. When they are off, anyone who can reach the API can spend the key, and that cap is shared, so turn accounts on before exposing this on a public site. An identical question from the same account is reused for a few hours. The cap does not survive a new instance, which is why the console spend limit matters. The request sets Grok's reasoning effort to low and tells it to open at most four pages. grok-4.7 otherwise reasons at high effort, and that plus a web search runs past the server's 50 second cutoff, which is what produces "The search took too long." On Vercel the function is allowed 60 seconds; a plan that stops functions at 10 seconds will cut it off sooner. The change is in the API, so the deployed site needs a new deploy after it lands.

Code: [`api/studies.ts`](api/studies.ts), [`src/ui/studies-ask.tsx`](src/ui/studies-ask.tsx).

## Data and privacy

Data is stored on the device (AsyncStorage on phones, local storage on the web), separately for each account. With accounts and Dawa's API set up, each account's data is also saved in the project's Postgres database, readable only with that account's sign-in. Deleting the account deletes it there too. WorkOS stores each account's name, email address and sign-in details; people and medicines are never sent to it. The drug lookups send only medicine names and RxNorm IDs to the public APIs above. Asking about published studies also sends the medicine name, its ingredients and classes, and the question to xAI. A person's name, doses and allergies are not sent. Dawa tells the API not to store the conversation for later retrieval, and keeps an answer only in the function's memory so the same question can be reused for a few hours. Settings has an "Erase all data" button, which erases the signed-in account's data, on the server too when it is saved there. It does not delete anything already processed by xAI.

## Project layout

```
src/app/          screens (Expo Router: every file is a route)
src/lib/drugs/    RxNorm, RxClass and openFDA clients, label parsing, the interaction checker
src/lib/auth/     WorkOS AuthKit sign-in: PKCE on iOS and Android, authkit-js on the web
src/lib/          data model, schedules, reminders
src/store/        app state (zustand, saved to the device per account and synced to the API), sign-in state, the drug information cache
api/              Vercel functions: per-account data in Postgres, account deletion, study summaries
src/ui/           shared components, theme (light and dark), forms
scripts/          fetch-fixtures.ts, the WorkOS emulator's test users, the local API server
```

## Not done yet

- **Sharing between caregivers.** Several people looking after one person, seeing the same doses. Each account's data is now on the server, as one document per account. Sharing needs data kept per household, with access for each member.
- **Reminders on the web.** Reminders work on iOS and Android only.
- **Scanning a pill bottle** to add a medicine.
- **A licensed interaction database** (such as First Databank or Medi-Span) for clinical severity ratings, if the app is published widely.
- **App icon and splash artwork.** The current images are Expo's defaults.
- **Native testing.** The web app and the unit tests have been run. Sign-in works on the website against a real WorkOS environment, and syncing and account deletion have been tested on the web against the WorkOS emulator and a local Postgres. The iOS and Android builds, sign-in and syncing included, have not been tried on a device yet.

## Disclaimer

Dawa is not medical advice. Drug information comes from FDA labels and may be incomplete or out of date. Always check with a doctor or pharmacist.
