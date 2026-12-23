# Secret Share Chrome extension

Chrome 116+ Manifest V3 side panel built with WXT, React, TypeScript and Tailwind. It uses the existing Supabase project and shared inbox service in `src/features/inbox/inbox-service.ts`. No separate database is required.

## Local development

Use Node.js 20.19+ or 22.12+ (Node 24 also works).

```sh
cd extension
npm ci
npm run typecheck
npm run dev
```

WXT opens a development Chrome profile. For an unpacked production build run

```sh
npm run build
```

Open `chrome://extensions`, enable Developer mode, select **Load unpacked**, and choose `extension/.output/chrome-mv3`. Pin Secret Share and click its toolbar icon to open the side panel. Sign in with an existing account. Use the web app to manage your account.

## Release ZIP

```sh
npm run zip
```

Upload `.output/secret-share-extension-1.0.0-chrome.zip` to the Chrome Web Store dashboard. The ZIP contains the manifest at its root. Do not upload the source directory or node_modules.

## Configuration

`config.ts` contains the public Supabase URL, publishable key and web app URL. These are bundled into the extension. Never place service-role keys, database passwords or private tokens here. If changing the project or web URL, update the corresponding host permissions in `wxt.config.ts` by rebuilding. The web app must deploy the bearer-authenticated `/api/clipboard-image` route included in this change.

The extension signs in independently with Supabase email/password. Refresh tokens are stored in Chrome's local extension storage and cleared on local sign-out. They are not encrypted by the extension. Realtime is connected while the panel is open, with periodic refresh to recover missed events. It does not keep a background socket alive when closed.

## Sharing

- Type text or an HTTP(S) link, or attach a PNG, JPEG, WebP or GIF up to 10 MB.
- Right-click selected text, a link or an image and choose the Secret Share action. Review the pending item in the panel before sharing.
- Image import asks for access to that image's site only when you choose **Attach image**. The optional permission remains granted until revoked in Chrome's extension settings. Redirected, authenticated, blob and data URLs are not supported.
- Images expire after one hour. Delete removes the original and clipboard PNG. Server cleanup runs on the existing Supabase schedule.
- Copy image uses the server-prepared PNG (maximum 1536 px on each side, first frame for animated images). Download returns the original. Clipboard access requires a supported browser and user gesture.
- Offline mode shows a warning. Sharing and sync require a connection; there is no offline upload queue.

## Verification

```sh
npm run typecheck
npm run build
npm run zip
CHROMIUM_PATH=/path/to/chrome npm run test:smoke
```

The smoke test serves the production panel with mocked Chrome APIs and Supabase responses. It exercises sign-in, link and image sharing, clipboard writing, deletion and sign-out. It does not verify real Chrome side-panel integration or live Supabase. Also manually load the unpacked extension and verify toolbar opening, right-click actions, permission prompts, session restoration, real cross-device sync, image expiry/deletion and clipboard behavior.

## Chrome Web Store checklist

1. Increment the manifest version in `package.json` and rebuild the ZIP.
2. Verify the ZIP in a clean Chrome profile with the live backend and a test account.
3. Prepare a 128 px store icon, at least one 1280×800 or 640×400 screenshot, a description and support contact.
4. Provide a publicly hosted privacy policy describing account authentication, shared content, temporary image retention, optional site access and deletion. See `PRIVACY.md` for a draft.
5. In the dashboard, explain sidePanel, storage and contextMenus permissions, the two fixed hosts and optional image-site access. Complete the data-use disclosures accurately.
6. Submit the ZIP for review only after the owner approves publication. Review time and acceptance are controlled by Chrome Web Store.

No store submission is performed by the build.

### Paste images

Focus the share composer and press Ctrl+V (Windows/Linux) or Cmd+V (macOS) after copying an image or screenshot. The preview uses the same upload and one-hour expiration flow as attaching a file. Remove any existing draft text or image first. PNG, JPEG, WebP and GIF files up to 10 MB are supported.
