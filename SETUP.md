# Muskaan Admin — Setup Guide

## Prerequisites

- Node.js 18+
- Firebase project: `dental-ai-af2ab` (same as the clinic app)
- Service account JSON downloaded from Firebase Console

---

## 1. Connect to Firebase

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

**Client SDK values** — copy from the clinic app's `.env.local` (same `NEXT_PUBLIC_FIREBASE_*` vars).

**Admin SDK** — generate a service account key:
1. Firebase Console → Project Settings → Service Accounts
2. Click "Generate new private key" → download JSON
3. Base64-encode it:
   ```bash
   base64 -i service-account.json   # macOS/Linux
   # On Windows: certutil -encode service-account.json encoded.txt
   ```
4. Paste the output as `FIREBASE_SERVICE_ACCOUNT` in `.env.local`

---

## 2. Bootstrap the First Super Admin

This is a one-time setup to create the first `super_admin` account. You must do this before logging in.

1. Add a `SETUP_SECRET` to `.env.local`:
   ```
   SETUP_SECRET=some-long-random-secret
   ```

2. Start the dev server or deploy to Vercel:
   ```bash
   npm run dev
   ```

3. Call the setup endpoint (replace values):
   ```bash
   curl -X POST http://localhost:3000/api/admin/setup \
     -H "Content-Type: application/json" \
     -d '{"setupSecret":"some-long-random-secret","superAdminEmail":"you@yourdomain.com"}'
   ```

4. Check your email for the password reset link. Set your password.

5. **Important:** Remove `SETUP_SECRET` from `.env.local` immediately after this step.

6. Log in at `http://localhost:3000/login` (or your deployed URL).

---

## 3. Add `aiUsage` writes to the Clinic App

The `aiUsage` Firestore collection is written by the clinic app's API routes. Add the following snippets:

### Text / Vision calls — `app/api/ai/generate/route.ts`

After a successful Anthropic response:

```typescript
await adminDb.collection('aiUsage').add({
  practiceId: userPracticeId,
  uid: callerUid,
  type: isVision ? 'vision' : 'text',
  model: 'claude-opus-4-6',
  inputTokens: response.usage.input_tokens,
  outputTokens: response.usage.output_tokens,
  estimatedCostUSD:
    (response.usage.input_tokens / 1_000_000 * 15) +
    (response.usage.output_tokens / 1_000_000 * 75),
  feature: featureHint, // pass from client: "chart_note" | "xray_analysis" | "ai_chat" | "treatment_plan"
  createdAt: new Date().toISOString(),
})
```

### Audio transcription — `app/api/recordings/transcribe/route.ts`

After a successful transcription:

```typescript
await adminDb.collection('aiUsage').add({
  practiceId,
  uid: callerUid,
  type: 'audio',
  model: 'gpt-4o-transcribe',
  audioDurationSeconds: durationInSeconds,
  estimatedCostUSD: (durationInSeconds / 60) * 0.006,
  feature: 'transcription',
  createdAt: new Date().toISOString(),
})
```

---

## 4. Required Firestore Indexes

Create these composite indexes in Firebase Console → Firestore → Indexes:

| Collection  | Fields                            | Index type |
|-------------|-----------------------------------|------------|
| `aiUsage`   | `practiceId` ASC, `createdAt` DESC | Composite  |
| `aiUsage`   | `createdAt` DESC                  | Single field |
| `auditLogs` | `practiceId` ASC, `timestamp` DESC | Composite  |
| `auditLogs` | `timestamp` DESC                  | Single field |

---

## 5. Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set environment variables in Vercel dashboard or via CLI:
vercel env add FIREBASE_SERVICE_ACCOUNT
vercel env add SETUP_SECRET  # only until first setup, then remove
```

Make sure all `NEXT_PUBLIC_FIREBASE_*` and `FIREBASE_SERVICE_ACCOUNT` env vars are set in the Vercel project settings before deploying to production.

---

## Development

```bash
npm install
npm run dev
# → http://localhost:3000
```
