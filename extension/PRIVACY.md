# Secret Share extension privacy draft

Secret Share uses your email and password to authenticate with the configured Supabase project. The extension stores its session in Chrome's local extension storage so you can stay signed in. Signing out clears the local session.

When you choose Share, the selected text, link or image is sent to the Secret Share Supabase project. Shared items are visible to devices signed in to the same account. Images are marked to expire after one hour and can be deleted immediately. The backend also creates a temporary PNG for clipboard copying. Scheduled cleanup may take additional time after expiry.

Right-click actions place a pending selection in Chrome session storage until you use or dismiss it. Importing an image from a website requires optional permission for that site's host. The extension fetches the image without website credentials and uploads it only when you choose Share. You can revoke site access in Chrome's extension settings.

The extension contacts the Secret Share web server to prepare clipboard PNGs, using your authenticated session. It does not include advertising or analytics code. Hosting providers may process operational logs under their own policies. Copies you make to the system clipboard or download are controlled by your device and are not removed by Secret Share expiry.

Before publishing, the operator should add their contact details, applicable retention and hosting policies, and host this policy at a public URL.
