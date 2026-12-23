# Commercial model

_Status: draft for legal review (EF-58). Nothing here is final until counsel
approves it._

## Current state

Element Forge is released under the **PolyForm Noncommercial 1.0.0**
(`LICENSE`) for research, education and personal use. The organisation holds
ISO/IEC 27001:2022 certification (India & USA entities). Commercial licensing is
being explored - contact **info@cttdepeace.com**.

## Proposed licensing model (for counsel)

**Dual licensing.**

1. **Open core - PolyForm Noncommercial 1.0.0** stays for non-commercial
   research, education and personal use. It is source-available, not OSI-open.
2. **Commercial license** for companies, paid research services and product
   embedding. Terms to be drafted:
   - per-seat subscription, or
   - per-deployment/annual license for hosted services.

Decision needed from counsel:
- [ ] Is PolyForm NC acceptable for the public repository long-term, or should
      the core move to an OSI license (e.g. Apache-2.0) with a separate
      commercial offering on top?
- [ ] Contributor license agreement / DCO for outside contributions?
- [ ] Trademark registration for "Element Forge" (currently policy only, see
      `TRADEMARK.md`)?
- [ ] Entity of record for commercial contracts: CTTD EPEACE PRIVATE LIMITED
      (India) or CTTD EPEACE LLC (USA)?

## Pricing sketch

Illustrative only, to be validated with research partners:

| Tier | Audience | Includes | Price |
| --- | --- | --- | --- |
| Research | Academics, students, hobbyists | Full app, local data, community support | Free |
| Team | Labs, groups | Shared workspaces, collections sync, priority support | Per seat / month |
| Compute | Anyone needing real QC | Backend xTB / RDKit jobs, usage metered | Pay per compute |

Instrumentation (Mixpanel, opt-in) supplies the usage evidence for this
decision; no personal data is collected.

## Terms of service changes for accounts

The current `TERMS.md` covers anonymous use. Accounts add:
- account creation, security and acceptable-use clauses,
- subscription, renewal, cancellation and refund terms,
- service-level expectations for the paid compute,
- data ownership and export/delete rights,
- governing law and dispute resolution (currently India, Chennai courts),
- a clear statement that results are research estimates, not advice.

## Privacy / GDPR considerations for accounts and saved data

- **Lawful basis:** contract (account + saved runs), consent (analytics).
- **Data minimisation:** email + password hash (or OAuth identity), saved
  manifests, no raw scanned text.
- **Storage:** EU/US region choice must be documented; Mixpanel is EU-hosted.
- **Rights:** export (JSON already supported) and delete of all user data.
- **Retention:** delete on account removal; backups rotated.
- **Sub-processors:** Mixpanel, ScamShield-AI, hosting provider, payment
  provider - each needs a DPA and a privacy-policy entry.
- **ISO/IEC 27001:** access control, logging and incident response must follow
  the organisation's ISMS policies for the new account service.

## Open questions

1. Which entity signs commercial contracts?
2. Hosted or self-hosted compute for paid tiers?
3. Is a free public demo (no account) kept forever?
4. Which jurisdiction and tax treatment apply to subscriptions?

## Acceptance

- [x] Written decision draft on the licensing model (this document)
- [ ] Terms and privacy drafts reviewed by counsel
- [ ] Pricing validated with research partners (EF-62)
