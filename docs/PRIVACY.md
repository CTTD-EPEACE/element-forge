# Privacy

_Last updated: 2026-12-24_

Element Forge is a research and education tool. It has no accounts and does not
ask for your name, email or address.

## What is stored, and where

| Data | Where | Why |
| --- | --- | --- |
| Anonymous visitor id | `localStorage` (`element-forge:distinct-id`) | Attribute analytics events to one browser, not to a person |
| Session history | `localStorage` | Restore previous runs |
| Collections | `localStorage` | Save named groups of runs |
| Dismissed notice | `localStorage` | Do not show the first-run notice again |

All of it stays in your browser and can be removed at any time by clearing the
site data. Nothing is synced to a server.

## Analytics

When the deployment is configured with a Mixpanel token, the app records
product events - `app_opened`, `element_added` (element symbol only),
`preview_mode_changed`, `donate_opened` - together with the anonymous id and the
page path. IP-address collection is disabled, and the content you type (for
example in the ScamShield check) is never sent to analytics.

## ScamShield-AI check

If you submit text to the ScamShield-AI check, that text is sent through this
app's server-side proxy to ScamShield-AI (`scamshield.epeace.in`) to be
classified. It is not stored by Element Forge. Do not submit personal or
confidential information. ScamShield's own terms apply to its processing.

## Donations

Donations are voluntary and go to CTTD EPEACE PRIVATE LIMITED through the
payment details shown in the dialog (UPI, bank, wire, Airwallex). Payment
providers handle the transaction under their own terms; Element Forge never
sees card or bank credentials.

## Hosting and third parties

The site is served from CTTD EPEACE infrastructure. Depending on the deployment
it may use Mixpanel (analytics), ScamShield-AI (URL/message classification),
GitHub (source code) and Cloudflare/Google DNS (name resolution).

## Children

Element Forge is not directed at children under 13 and collects no personal data
from anyone.

## Your choices

- Clear the site data in your browser to remove everything stored locally.
- Avoid the ScamShield check if you do not want text sent for classification.

## Contact

Questions or requests: **info@cttdepeace.com** or
[cttdepeace.com](https://www.cttdepeace.com).
