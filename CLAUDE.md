# WFM SmartClean

Expo app (`apps/mobile`) and Hono API (`apps/api`) that turn a supervisor's walkthrough video into reviewed, bilingual cleaning instructions. Read `README.md` for setup, the upload flow, endpoints, configuration and known limitations. Read `apps/mobile/AGENTS.md` before touching Expo code.

## The stack is newer than your training data

Expo 58, expo-router 58, React Native 0.88, React 19.3, TypeScript 6, zod 4, hono 5, vitest 5, React Query 5. Do not write these APIs from memory. Check the installed package's types in `node_modules` or the versioned docs first. Add app dependencies with `npx expo install`, not `npm install`.

## Product rules that must not break

The AI must never create work that is not in the client contract. These are enforced in server code (`apps/api/src/walkthroughs/build-draft.ts`, `services/draft-service.ts`) and have tests. Keep them when changing anything nearby:

- A drafted step with no valid contract line index is moved to `saidButNotInScope`. It is never published.
- `scopeLinesNotCovered` is computed by the server, never taken from the model.
- Nothing reaches employees without a manager publishing it. A draft is reviewed once (409 after).
- Managers can reword and remove steps but not add them. A draft with zero steps cannot be published.

Never rely on a prompt to enforce a rule. Validate the model's output in code.

## Code conventions

- **Layers:** `routes` (HTTP only) → `services` (rules) → `repositories` / `storage` / `ai` (interfaces). Routes never touch Firestore, Cloud Storage or Gemini directly.
- **Every interface has two implementations:** a Google one and an in-memory one. Tests run against the in-memory one, so add or change both together and cover the behaviour in `apps/api/test`.
- **Shared schemas first.** Request, response and domain shapes are zod schemas in `packages/shared`. Change them there, then the API, then the app. The app parses every response with them.
- **No `any`, no unchecked casts.** Validate external data (HTTP bodies, Firestore documents, model output) with zod.
- **Firestore:** equality filters only, sort in memory. Do not add queries that need composite indexes.
- **App text:** every user-facing string goes in `apps/mobile/src/i18n/strings.ts` in both English and Spanish. No hard-coded text in screens.
- **App structure:** screens in `src/app` stay thin; logic goes in `src/features`, shared UI in `src/components`, colours and spacing from `src/theme`. Add a `testID` to anything a test needs to tap.
- **Roles:** manager-only and supervisor-only controls are hidden by role in the app. There is no sign-in, so the server does not enforce roles. Do not describe a role check as security.

## Google Cloud safety

- Local code must never use the machine's default Google credentials. The API defaults to `BACKEND=memory`; Google SDKs are only constructed when `BACKEND=gcp`, which is for Cloud Run.
- Scripts that need Google take an explicit access token or go through the API. Do not add code that falls back to application default credentials.
- Run every `gcloud` command with `CLOUDSDK_ACTIVE_CONFIG_NAME=wfm` and check the project is `wfm-smartclean`. Never change the machine's active gcloud configuration, and never touch any other project.
- Deploy only with `scripts/deploy-api.sh`, and only when asked. It changes the API everyone is using.
- The database is shared and live. Do not delete or overwrite data in it, including through `publish-property`, without asking.

## Secrets

`apps/mobile/.env.local` and `apps/api/.env.deploy` are not committed and must stay that way. Never print their values, paste them into chat, or write them into any tracked file. This repository is public.

## Before saying a change is done

Run from the repository root and report the real results:

```bash
npm test
npm run typecheck
npm run lint
npm run format:check
```

These do not exercise Firestore, Cloud Storage, Gemini or the app's screens. For a change to any of those, test it for real or say plainly that it was not tested.

## Testing the app on emulators

Start `npm run mobile` (it needs a terminal; with `CI=1` file watching is off and new routes are not picked up). The app runs in Expo Go. Two helpers in `scripts/emulator` drive it:

```bash
scripts/emulator/open-screen.sh /properties            # open a screen on both emulators
scripts/emulator/open-screen.sh /drafts android        # or only android / ios

scripts/emulator/android-ui.py ids                     # testIDs on screen
scripts/emulator/android-ui.py texts                   # visible text
scripts/emulator/android-ui.py tap add-property        # tap by testID
scripts/emulator/android-ui.py tap-text "Back"         # tap by visible text
scripts/emulator/android-ui.py type "Ground floor"     # type into the focused field
scripts/emulator/android-ui.py screenshot /tmp/a.png
```

- They find `adb` on `PATH` or under `$ANDROID_HOME`, and the dev server at this machine's LAN address (override with `EXPO_HOST`).
- **Android** can be driven fully. Tap a field before `type`.
- **iOS simulator:** `open-screen.sh` and `xcrun simctl io booted screenshot <file>` work, but there is no command-line tap, so say so when a flow was only checked on Android.
- The role is chosen on the first screen and saved on the device. Manager-only and supervisor-only controls stay hidden until that role is picked there.
- The app talks to the shared live database unless `apps/mobile/.env.local` is removed. Do not save test data through the app without saying so.

## Git

Commit and push only when asked. Never commit generated folders (`dist`, `.expo`, `node_modules`).
