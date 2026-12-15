# WFM SmartClean

A proof of concept for WFM, a commercial janitorial company. It turns a supervisor's walkthrough video of an area into reviewed, bilingual cleaning instructions for the crew.

- **Supervisor** records a short video (and optional photos) of an area while talking through how to clean it.
- **AI** transcribes the video and drafts step-by-step instructions in English and Spanish, each step tied to a line of the client contract.
- **Manager** reviews, edits and publishes the draft, and can add new properties, departments and areas.
- **Employee** sees the published instructions as a daily checklist, with a Listen button and a language switch.

The app is an Expo (React Native) app for Android and iOS. The API runs on Google Cloud Run with Firestore, Cloud Storage and Gemini on Vertex AI.

> This is a proof of concept. Read [Known limitations](#known-limitations) before showing it to anyone or putting real data in it.

## Contents

- [Quick start: run the app on your phone](#quick-start-run-the-app-on-your-phone)
- [Using the app](#using-the-app)
- [How it works](#how-it-works)
- [Repository layout](#repository-layout)
- [Running the API locally](#running-the-api-locally)
- [Configuration](#configuration)
- [API reference](#api-reference)
- [Sites data](#sites-data)
- [Deploying the API](#deploying-the-api)
- [Checks](#checks)
- [Known limitations](#known-limitations)

## Quick start: run the app on your phone

You do not need a Google Cloud account for this. The app talks to the API that is already deployed.

**You need**

- Node.js 22 or newer
- The **Expo Go** app on your phone (App Store or Play Store)
- The file `apps/mobile/.env.local`, which is not in this repository. Ask the project owner for it.

**Steps**

```bash
git clone <this repository>
cd wfm-smartclean
npm install
```

Put the `.env.local` file you were given at `apps/mobile/.env.local`. It has two lines, in the format shown in `apps/mobile/.env.example`:

```
EXPO_PUBLIC_API_URL=https://<cloud-run-service-url>
EXPO_PUBLIC_API_KEY=<shared key set on the API>
```

Start the app:

```bash
npm run mobile
```

A QR code appears in the terminal. With your phone on the same Wi-Fi as your computer:

- **iPhone:** scan the QR code with the Camera app.
- **Android:** scan it from inside Expo Go.

To use an emulator instead, press `a` (Android emulator) or `i` (iOS simulator) in that terminal.

If the phone cannot reach your computer (some office and guest networks block it), run `npx expo start --tunnel` from `apps/mobile` instead.

**Expo Go's floating gear button** is a developer menu, not part of the app. Drag it aside if it covers something.

## Using the app

The first screen asks you to pick a role. There is no sign-in; the role only decides which screens you see.

### Add your own property (manager)

1. Pick **Manager**, open the properties list and tap **Add property**. Give it a name.
2. On the new property, tap **Add department** (for a home, something like "Ground floor").
3. In the department, tap **Add area**. Enter a name and the cleaning tasks, one per line.

Saving an area takes 5–10 seconds, because the server translates the tasks into the other language. You can type the tasks in English or Spanish.

Every area needs at least one task. The AI only keeps instructions that match a task line, so the tasks you enter define what a walkthrough can produce.

Names must be unique within their parent. There is no rename or delete in the app yet.

### Record a walkthrough (supervisor)

1. Pick **Supervisor**, open an area and start a new walkthrough.
2. Record or choose a video, talking through how the area should be cleaned. Add reference photos if you like.
3. Tap **Upload and create instructions**. The screen shows progress through upload, transcript and draft. A one-minute clip takes about 30 seconds.

### Review and publish (manager)

1. Pick **Manager** and open the drafts inbox.
2. Open a draft to see the steps, warnings, access notes, transcript and anything the supervisor said that is not in the contract.
3. Edit the wording, remove steps or photos, then **Publish** or **Reject**.

Managers can reword and remove steps but cannot add them. A draft with no steps cannot be published.

### Follow the instructions (employee)

Pick **Employee**, open an area, and tick tasks off as you go. Ticks are saved on the phone and reset each day. Use the EN/ES switch in the header to change language.

Areas without a published walkthrough show the contract task lines as the checklist.

## How it works

### What happens when a video is uploaded

1. The app registers the walkthrough with the API, which checks the area exists and returns signed upload URLs.
2. The phone uploads the video and photos straight to Cloud Storage.
3. The app tells the API the upload is finished. The API confirms the files arrived and replies immediately; processing continues in the background.
4. **Gemini call 1** transcribes the video into timed segments.
5. **Gemini call 2** receives the transcript and the area's numbered contract lines and returns a structured draft in English and Spanish: overview, steps, warnings, access notes, time and deadline (only if spoken), things said that are not in the contract, and follow-up questions.
6. The server checks the draft (see below) and saves it as pending review.
7. The app polls the walkthrough status every 3 seconds until the draft is ready.
8. A manager publishes it, which copies the content into the area's manual. That is what employees see.

### Guardrails

The AI must never invent work that is not in the contract. These rules are enforced in server code, not left to the model:

- A step that does not point at a real contract line is moved to "mentioned, but not in the contract" and can never be published.
- The list of contract lines the walkthrough did not cover is computed by the server.
- Nothing reaches employees until a manager publishes it.
- A draft can be reviewed once. Managers can reword or remove steps but not add them.

### Architecture

```
Expo app (apps/mobile)
   │  HTTPS, x-api-key
   ▼
API on Cloud Run (apps/api, Hono on Node)
   ├── Firestore        properties, departments, areas, walkthroughs, drafts, manuals
   ├── Cloud Storage    videos and photos (private bucket, signed URLs)
   └── Vertex AI        Gemini: transcript, draft, translation
```

The API code is layered: `routes` (HTTP) → `services` (rules) → `repositories`, `storage` and `ai` (interfaces with a Google implementation and an in-memory one). Request and response shapes are zod schemas in `packages/shared`, used by both the API and the app.

## Repository layout

```
apps/
  api/                     The API
    src/
      routes/              HTTP endpoints
      services/            Business rules
      repositories/        Firestore and in-memory data stores
      storage/             Cloud Storage and in-memory media stores
      ai/                  Gemini client, prompts and the AI interface
      walkthroughs/        Background processing and draft guardrails
      scope-import/        Parser for WFM scope-of-work documents
      config.ts            Environment validation
      backend.ts           Chooses the memory or Google backend
    scripts/               import-scope, translate-seed, publish-property
    seed/                  Galpin Motors sample site
    test/                  API tests (vitest)
  mobile/                  The Expo app
    src/
      app/                 Screens (expo-router, file-based routes)
      features/            Feature code (checklist, manual, sites, speech, walkthrough)
      session/             Selected role and language
      theme/               Colours, spacing and type
      components/          Shared UI components
      api/                 API client and React Query hooks
      i18n/                English and Spanish strings
packages/
  shared/                  zod schemas and types shared by the API and the app
scripts/
  deploy-api.sh            Deploys the API to Cloud Run
  emulator/                Helpers that open screens and tap in the emulators
Dockerfile                 API image, built from the repository root
```

## Running the API locally

```bash
npm run api
```

This starts the API on port 8080 with the **memory backend**: the Galpin Motors sample site is loaded from `apps/api/seed/`, everything else is kept in memory and lost on restart, and no Google credentials are read.

To point the app at it, remove or rename `apps/mobile/.env.local` and restart `npm run mobile`. With no API URL set, the app uses port 8080 on the computer running the Expo dev server.

Limits of the memory backend:

- **No AI.** Walkthrough processing and adding an area (which needs translation) fail, because Gemini is only available on the Google backend.
- Browsing properties, departments and areas works.

For the full flow, use the deployed API.

## Configuration

### App (`apps/mobile/.env.local`, not committed)

| Variable              | Purpose                                                                         |
| --------------------- | ------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL` | Base URL of the API. Unset means port 8080 on the dev machine.                  |
| `EXPO_PUBLIC_API_KEY` | Shared key sent as `x-api-key`. It ships inside the app, so it is not a secret. |

### API (environment variables)

| Variable               | Default            | Purpose                                                                  |
| ---------------------- | ------------------ | ------------------------------------------------------------------------ |
| `PORT`                 | `8080`             | Port to listen on.                                                       |
| `BACKEND`              | `memory`           | `memory` or `gcp` (Firestore, Cloud Storage, Gemini).                    |
| `GOOGLE_CLOUD_PROJECT` |                    | Required when `BACKEND=gcp`.                                             |
| `MEDIA_BUCKET`         |                    | Cloud Storage bucket for videos and photos. Required when `BACKEND=gcp`. |
| `VERTEX_LOCATION`      | `global`           | Vertex AI location.                                                      |
| `GEMINI_MODEL`         | `gemini-3.8-flash` | Gemini model id.                                                         |
| `API_KEY`              |                    | When set, every `/v1` request must send it as `x-api-key`. Min 16 chars. |
| `ADMIN_API_KEY`        |                    | Enables `/v1/admin` routes, sent as `x-admin-key`. Min 24 chars.         |

`API_KEY` and `ADMIN_API_KEY` are both required when `BACKEND=gcp`. The deployed values live in `apps/api/.env.deploy`, which is not committed.

## API reference

All `/v1` routes need the `x-api-key` header. Admin routes need `x-admin-key` instead.

| Method | Path                                                         | Purpose                                           |
| ------ | ------------------------------------------------------------ | ------------------------------------------------- |
| GET    | `/health`                                                    | Health check (no key)                             |
| GET    | `/v1/properties`                                             | List properties                                   |
| POST   | `/v1/properties`                                             | Add a property                                    |
| GET    | `/v1/properties/:propertyId/departments`                     | List departments                                  |
| POST   | `/v1/properties/:propertyId/departments`                     | Add a department                                  |
| GET    | `/v1/properties/:propertyId/departments/:departmentId/areas` | List areas                                        |
| POST   | `/v1/properties/:propertyId/departments/:departmentId/areas` | Add an area with task lines (translated on save)  |
| GET    | `/v1/properties/:propertyId/areas/:areaId`                   | Area detail: contract lines and published manual  |
| POST   | `/v1/walkthroughs`                                           | Register a walkthrough, get upload URLs           |
| GET    | `/v1/walkthroughs`                                           | Recent walkthroughs                               |
| GET    | `/v1/walkthroughs/:walkthroughId`                            | Walkthrough status                                |
| POST   | `/v1/walkthroughs/:walkthroughId/complete`                   | Upload finished, start processing                 |
| GET    | `/v1/walkthroughs/:walkthroughId/photos/:photoId`            | A reference photo                                 |
| GET    | `/v1/drafts`                                                 | Drafts inbox                                      |
| GET    | `/v1/drafts/:draftId`                                        | A draft                                           |
| PUT    | `/v1/drafts/:draftId/content`                                | Save a manager's edits (re-translated)            |
| POST   | `/v1/drafts/:draftId/review`                                 | Publish or reject                                 |
| PUT    | `/v1/admin/properties/:propertyId`                           | Replace a whole property from a seed file (admin) |

Adding a site returns `409` when the name is already used under the same parent.

## Sites data

A site is a property with departments, areas, and task lines taken from the client contract. Each task line has English text and a Spanish translation. Sites live in Firestore.

There are two ways to add one.

**From the app.** A manager adds a property, departments and areas by hand, as described above. Best for small sites.

**From a WFM scope-of-work document.** Best for a full contract such as Galpin Motors (9 departments, 45 areas, 238 task lines).

```bash
# 1. Convert the Word document into a seed file
npm run import-scope -w @wfm/api -- <scope.docx> "<Property name>" seed/<file>.json

# 2. Add machine Spanish translations (needs access to the Google Cloud project)
GOOGLE_ACCESS_TOKEN=$(CLOUDSDK_ACTIVE_CONFIG_NAME=wfm gcloud auth print-access-token) \
GOOGLE_CLOUD_PROJECT=wfm-smartclean \
  npm run translate-seed -w @wfm/api -- seed/<file>.json

# 3. Publish it through the API (needs the admin key, no Google credentials)
API_URL=<api url> ADMIN_API_KEY=<admin key> \
  npm run publish-property -w @wfm/api -- seed/<file>.json
```

Publishing **replaces** the property. Departments and areas that are no longer in the file are removed, and any manuals or drafts for those areas are left orphaned. The admin key can overwrite any property, so share it carefully.

## Deploying the API

The API is deployed to Cloud Run in the `wfm-smartclean` Google Cloud project.

| Resource        | Value                                            |
| --------------- | ------------------------------------------------ |
| Cloud Run       | service `wfm-api`, region `us-central1`          |
| Firestore       | native mode, `(default)` database                |
| Cloud Storage   | private bucket `wfm-smartclean-walkthroughs`     |
| Service account | `wfm-api@wfm-smartclean.iam.gserviceaccount.com` |

To deploy you need the gcloud CLI with a configuration named `wfm` whose project is `wfm-smartclean`, and the two keys in `apps/api/.env.deploy`:

```
API_KEY=<app key>
ADMIN_API_KEY=<admin key>
```

Then:

```bash
set -a && . apps/api/.env.deploy && set +a && scripts/deploy-api.sh
```

The script always runs under the `wfm` gcloud configuration, whatever the machine's default is, and refuses to deploy if that configuration points at any other project.

Changing `API_KEY` means updating `apps/mobile/.env.local` for everyone running the app.

## Checks

Run all of these from the repository root:

```bash
npm test               # API tests
npm run typecheck      # TypeScript, all workspaces
npm run lint           # ESLint (app)
npm run format:check   # Prettier
```

The tests run against the in-memory backend with a fake AI. The Firestore, Cloud Storage and Gemini implementations have no automated tests; they have only been checked against the live project.

## Known limitations

**Security**

- **No sign-in.** The role is a picker. Anyone with the app can act as a manager: add properties, edit and publish drafts.
- **The app key is not a secret.** It ships inside the app and only keeps casual traffic away from the public API URL.
- Do not store door codes or other sensitive site details until sign-in exists.

**Reliability**

- Video processing runs inside the API instance with no queue. If the instance restarts mid-job, the walkthrough stays on "processing". There is no automatic retry.
- Saving an area depends on a Gemini translation call. It gives up after 25 seconds, retries once, and the app waits up to 60 seconds.
- No budget alert is set on the Google Cloud project.

**Features not built**

- Renaming, editing or deleting properties, departments, areas and task lines.
- Managers cannot add steps to a draft, and rejecting a draft sends no reason back to the supervisor.
- Deadlines are free text taken from speech. There are no reminders.
- Checklist ticks stay on the phone. Managers cannot see what was completed.
- Properties added in the app have no scheduling note, and existing scheduling notes are English only.

**Not yet tested**

- Recording video or taking photos with a real phone camera (only gallery files on an emulator).
- The Listen button's audio.
- Tapping through the flows on iOS. Screens were checked there by screenshot only.
- Real walkthrough footage: a real room, background noise, natural or Spanish speech, long videos. The AI has only seen one short synthetic clip.
- Spanish contract lines are machine translated and unreviewed.

**Shared data**

- Everyone running the app uses the same database. It contains Galpin Motors, a "Sample Home" test property, and manuals and drafts created during testing.
- The app runs in Expo Go. There are no installable Android or iOS builds yet.
