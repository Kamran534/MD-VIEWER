# Deploy to AWS Amplify

The `amplify.yml` at the repo root configures the build and adds cache + security headers. Hosting is auto-deployed from `main`.

## One-time Console setup

1. Push the repo to GitHub (`origin/main`).
2. Open the [AWS Amplify Console](https://console.aws.amazon.com/amplify).
3. **New app** → **Host web app** → connect GitHub → pick this repo + `main` branch.
4. Amplify auto-detects `amplify.yml`. Click **Save and deploy**.
5. After the first build, you'll get a URL like `https://main.<id>.amplifyapp.com`.

## CI/CD behavior

- **Push to `main`** → Amplify webhook → build → deploy. ~1–3 minutes end-to-end.
- Every commit produces a new production deployment. The Console keeps full deploy history with one-click revert.
- Email notifications on build failure by default.

## Recommended extras

- **PR previews** — App settings → Previews → Enable. Each PR gets a unique URL.
- **Custom domain** — App settings → Domain management → add domain. Amplify provisions an ACM certificate automatically.
- **SPA rewrite** (only if you add a client-side router later):
  ```
  Source:  </^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|webmanifest)$)([^.]+$)/>
  Target:  /index.html
  Type:    200 (Rewrite)
  ```

## Cache strategy (set in `amplify.yml`)

| Pattern | Cache-Control |
|---|---|
| `/sw.js`, `/workbox-*.js`, `/registerSW.js` | `max-age=0, must-revalidate` |
| `/manifest.webmanifest` | `max-age=0, must-revalidate` + correct content-type |
| `**/*.html` | `max-age=0, must-revalidate` |
| `/assets/**` | `max-age=31536000, immutable` (hashed filenames) |

This ensures users always get the latest service worker + manifest, while versioned assets are cached aggressively for performance.
