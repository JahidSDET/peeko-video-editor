# Releasing and selling Peeko

The steps here can't be done in code: they need accounts, certificates, money or a lawyer. Work
through them before your first sale, then use the release checklist for every version.

## 1. Legal review (before the first sale)

- [x] Seller details, emails, URLs, refund days (30) and install limit (3) are filled in `docs/legal/`.
- [ ] Have a lawyer in your country review `EULA.md`, `PRIVACY_POLICY.md` and `TERMS_OF_SALE_AND_REFUNDS.md`.
- [ ] Ask them specifically about:
  - **FFmpeg (LGPL v3):** Peeko runs it as a separate program, ships its licence and source location, and lets users replace it. The BtbN build used is a general-purpose build that also contains codecs Peeko does not use, including OpenH264. A slim custom build containing only what Peeko uses (WebM decoding, scaling, h264_mf, AAC, MP4, MJPEG) would reduce both size and legal surface.
  - **H.264:** Peeko encodes with Microsoft Media Foundation, which is part of Windows. It does not ship its own H.264 encoder in use.
- [ ] Run `npm run legal` after editing anything in `docs/legal/`. It regenerates the files shipped in the app and the installer.
- [ ] Then run `npm run publish-site` so the website's Privacy, Terms and EULA pages match.

## 2. Trademark check for "Peeko"

Search before you spend money on branding:

- [ ] USPTO trademark search: https://tmsearch.uspto.gov
- [ ] EU (EUIPO) and international (WIPO Global Brand Database): https://branddb.wipo.int
- [ ] Your own country's trademark office.
- [ ] Microsoft Store, Google and app directories for existing apps named Peeko.
- [ ] Domain availability (e.g. peeko.app).

If the name is taken in software (class 9 / 42), rename now: change `productName` in `package.json` and
`electron-builder.config.cjs`, update the docs, then `npm run icons` if the logo changes.

## 3. Code signing (strongly recommended)

Without it, Windows SmartScreen warns buyers "Windows protected your PC", and many won't install.
Follow **[CODE_SIGNING.md](CODE_SIGNING.md)**: Azure Trusted Signing (about US$10/month, open to
individuals in the US), or a certificate from a certificate authority. The build signs automatically
once the environment variables are set.

## 4. Payment provider (Paddle or Lemon Squeezy)

Both act as **merchant of record**: they sell on your behalf, handle VAT/sales tax worldwide, invoices,
fraud checks and refunds.

- [ ] Create a seller account and complete identity/tax verification.
- [ ] Create the product "Peeko" with price, description, screenshots and the installer as the delivered file (or a download link).
- [ ] Add your refund policy (`TERMS_OF_SALE_AND_REFUNDS.md`) and privacy policy URLs.
- [ ] Set the support email, then place a test order and do a test refund.

## 5. Website or sales page

Publish: product page with screenshots and demo video, pricing and checkout button, System
Requirements, FAQ, Privacy Policy, Terms of Sale and Refunds, EULA, Support contact, Changelog.
All of these exist in `docs/`; convert them to web pages.

## 6. Release checklist (every version)

1. [ ] Bump `version` in `package.json` (the app reads it automatically).
2. [ ] Add a section to `CHANGELOG.md`.
3. [ ] `npm install` (fetches the LGPL FFmpeg if missing), then `npm run typecheck`.
4. [ ] Test on a clean Windows 10 and Windows 11 PC: record a screen and a window, with mic and system audio, webcam and click effects; pause/resume; rename, delete and play a recording; light and dark themes.
5. [ ] Set the signing variables, then `npm run dist`. This fetches FFmpeg, rebuilds the legal files, builds and packages.
6. [ ] Install `release/Peeko-Setup-<version>.exe` on a clean PC: check the EULA page, the shortcuts, Settings → About → licence links, and uninstall.
7. [ ] Upload the installer to Paddle / Lemon Squeezy and your site, and publish release notes.
8. [ ] Tag the release in git: `git tag v<version>`.
