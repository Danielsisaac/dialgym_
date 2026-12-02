# DialGym

Next.js App Router app for private, role-aware conversation practice.

## Step 1: scaffold and run locally

From the project directory in PowerShell:

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

To preview just the public homepage, you can run without `.env.local`; the auth refresh proxy skips Supabase when its public URL/key are absent. Signup, sign-in, the practice page, and uploads require a configured Supabase project.

Fill `.env.local` with your Supabase project URL and publishable key. Keep `SUPABASE_SECRET_KEY` server-only; never prefix it with `NEXT_PUBLIC_` or expose it in browser code. Session writes use this key after the server authenticates and checks the user's ownership. The app also accepts the older `SUPABASE_SERVICE_ROLE_KEY` variable for existing setups.

Use Node.js 20.16 or newer (required by the current PDF parser package).

Create a Supabase project, then run `supabase/schema.sql` followed by `supabase/policies.sql` in the SQL editor. The bucket is private, limited to PDF, DOCX, and TXT, and capped at 4 MiB per file. Users can only access objects whose first path segment is their auth user UUID (for example `<user-id>/<uuid>.pdf`).

In Supabase Auth URL Configuration:

- Set the Site URL to `http://localhost:3000` for local development.
- Add `http://localhost:3000/auth/callback` to Redirect URLs.
- Enable email confirmations.
- Before production, configure a production Site URL and exact production callback URL, and configure custom SMTP. The built-in mailer is intended for low-volume testing.

The signup page calls Supabase Auth with an email redirect to `/auth/callback`. The callback exchanges the PKCE code for a cookie-backed session and redirects to the requested same-site path. The `next` parameter is restricted to local absolute paths to prevent open redirects. New users choose their practice role on the first page after registration; existing profiles default to cold caller and can change it, set default difficulty and conversation style, choose a theme, and update account email or password in Settings.

## Manual Step 1 check

After applying the SQL and setting the environment variables, run `npm run dev`, open `http://localhost:3000/login`, sign up with an address authorized by your current SMTP setup, and follow the verification email. You should land on `/practice/new`; opening that route in a signed-out browser should redirect to `/login`. Then sign in with the verified account and confirm the profile row exists in `public.profiles`. The Supabase built-in mailer only sends to pre-authorized team addresses and is capped at 2 messages per hour, so use custom SMTP for broader testing.

## Step 2: private script upload and extraction

The authenticated `POST /api/upload` route accepts PDF, DOCX, or UTF-8 TXT files, extracts text on the Node.js server, and returns it to the upload page's in-memory state. The original file and extracted text are not persisted by upload. When roleplay starts, the server saves the text privately for the active session and clears it when the last active session ends. Refreshing the upload page requires another upload. The route enforces a 4 MiB upload cap, a 100-page PDF cap, and a 150,000-character extracted-text cap. The 4 MiB limit leaves room for multipart overhead under Vercel Functions' 4.5 MB request-body limit.

Manual check: sign in, upload one small file of each supported type and confirm each becomes ready only in the current page. Refresh before starting and confirm the script must be uploaded again. Try an unsupported extension, a renamed non-PDF file, an empty or scanned PDF, and a file above the cap; each should be rejected.

## Put the current app online

1. Create a Supabase project and run both SQL files. In Auth URL Configuration, set the Site URL to the deployed URL and add its `/auth/callback` URL to Redirect URLs. Configure custom SMTP before inviting users.
2. Push this folder to a GitHub repository. Include the source files and `package-lock.json`; do not commit `.env.local` or any service/API keys. `.gitignore` excludes `.env*` except `.env.example`.
3. In Vercel, choose **New Project**, import that repository, and deploy with the detected Next.js settings.
4. In Vercel Project Settings -> Environment Variables, add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `LLM_PROVIDER=groq`, and `GROQ_API_KEY` for Production (and Preview if needed). Keep secret/API keys server-only. Redeploy after changing variables.
5. Visit the `*.vercel.app` deployment URL. For a custom domain, add it in Vercel Project Settings -> Domains and follow its DNS instructions.

This deploys the current app. The public homepage, Supabase email auth, script upload and extraction, AI roleplay, coaching scores, saved sessions (latest 20), progress history, voice recording/transcription, and round-specific coach questions are implemented. The original uploaded file is not retained. Extracted script text stays in the upload page until a roleplay starts, is stored privately during the active session, and is cleared when its last active session ends. Refreshing the upload page requires uploading the script again. Live objection search, billing, quota enforcement, and production privacy/legal review are still outstanding.

## Step 3: text roleplay and saved learning history

The practice flow supports uploaded scripts and AI-generated practice samples. Role, difficulty, and consent are applied before each session. Generated samples can be reviewed and edited before use. The configured AI processor receives the script and practice answers. Set `LLM_PROVIDER=groq`, `GROQ_API_KEY`, and `SUPABASE_SECRET_KEY` in `.env.local` or the host's server environment. `GROQ_MODEL` is optional; the default `openai/gpt-oss-120b` appears on Groq's [current supported models list](https://console.groq.com/docs/models). For local prototype use, install Ollama, pull the model in `OLLAMA_MODEL`, and set `LLM_PROVIDER=ollama`; Ollama is blocked in production.

Apply the current `supabase/schema.sql` and `supabase/policies.sql` in the Supabase SQL editor to add saved role, outcome, and score fields. Existing RLS policies keep session records scoped to their owner. Each trainee answer, conversation partner reply, and coaching note is saved. Sessions end as passed when the role-specific goal is explicitly reached after the stated criteria are met, failed after 10 answers without reaching it, or ended early. These outcomes and per-session score averages appear at `/practice/progress`.

The roleplay evaluates script fidelity, concise delivery, objection handling, and attention recovery. It preserves the script as reference and coaches delivery cues without rewriting company wording. Uploaded originals are parsed in memory and are not uploaded to Supabase Storage. Extracted text stays in the upload page until roleplay starts, is stored in the private scripts table during the active session, then cleared after the last active session ends. Refreshing the upload page requires uploading again. Session history keeps the filename and roleplay transcript. When voice is selected, the trainee must allow microphone access and accept a disclosure. Browser live captions may be processed by the browser's speech provider (for example, Google); after recording stops, the audio is sent to Groq Whisper for a final transcript. Audio is held in the page and is not stored by DialGym. The trainee can edit the transcript and chooses when to send it to the roleplay LLM. Voice pace is estimated from recording duration, including pauses. The app does not currently measure intonation or emotion reliably. A separate “Ask the coach” panel answers questions about a selected round without changing the prospect or score.

Manual check: configure Supabase, Groq, and a supported LLM provider, sign in, upload a short script, and start a roleplay. Try a round-specific coach question and confirm it does not change the round score. Accept the voice disclosure, allow microphone access, record a short reply, check live captions, stop and review the Whisper transcript, edit it, then send. Confirm completed turns and outcomes appear in `/practice/progress`. Voice caption availability depends on browser support and microphone permissions.

Before deploying the upload retention change, run `supabase/retention.sql` once in the Supabase SQL Editor. It deletes originals already saved in the `scripts` bucket, allows empty Storage paths, and removes sessions older than each user's latest 20. Each new session also prunes history beyond 20. This limits persistent database/storage retention; it does not materially change browser RAM or make the running app faster.

## Decisions recorded

## Voice practice

Recorded answers are transcribed by Groq with word timestamps. DialGym estimates speaking pace while speaking and pauses of at least 0.25 seconds; it stores these estimates with the answer and gives them to the coach as context. Audio is not retained by DialGym. To enable spoken prospect replies, set the server-only `ELEVENLABS_API_KEY` and comma-separated `ELEVENLABS_VOICE_IDS` values. DialGym chooses a consistent voice for each session. Pressing “Play prospect voice” sends that prospect reply text to ElevenLabs to generate audio. Without those values, text practice and trainee voice transcription continue to work.

- Roleplay sends the full uploaded script to the selected LLM provider for realism. The practice flow must show this disclosure and obtain confirmation before the first session request.
- Browser live captions may be handled by its speech provider; stopping a recording sends it to Groq Whisper for final transcription. The editable transcript is submitted separately to the roleplay model.
- Paid pricing is fixed at ₦15,000 and $25; free-tier usage limits remain undecided.
- Include Ollama as a local prototype provider. Hosted deployment must not route script text to Ollama running on a developer's machine; the local provider is for local development only.

## Step 1 scaffold commands

To recreate the framework scaffold in a new directory before applying the included files:

```powershell
npx create-next-app@latest dialgym --typescript --tailwind --eslint --app --import-alias "@/*"
```

This repository already contains the scaffold and configuration. Supabase auth, private script upload, text extraction, roleplay, coaching, and saved practice history are implemented. Later features remain to be built.

## Privacy and security notes

- Scripts are stored in the private `scripts` bucket and extracted text remains in a table protected by RLS.
- Client-side auth uses only the publishable/anon key. The service-role key bypasses RLS and must only be used in trusted server code.
- Clients can read their plan but have no profile write policy. Usage rows are readable by the owner but writable only by trusted server code.
- A later session request will send the selected script content to the configured LLM processor. The app must disclose that processing before practice starts; local storage privacy does not mean the model never receives the content.
- Account deletion must remove the user's Storage objects as well as rows. The auth cascade removes database rows, but storage objects need explicit deletion before deleting the auth account.

## Build sequence

1. Scaffold, Supabase schema/RLS, auth and verification (included).
2. File extraction and private upload route (included).
3. Text roleplay, delivery coaching, session outcomes, and learning history (included).
4. Live objection search and caching.
5. Voice input and transcription.
6. Speech output.
7. Practice UI and coaching.
8. Billing, quotas and account management.
