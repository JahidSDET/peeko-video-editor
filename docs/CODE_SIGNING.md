# Code-signing the Peeko installer

Signing proves to Windows that the installer really comes from you and hasn't been tampered with.
Without it, buyers see **"Windows protected your PC"** from SmartScreen, and many won't install.

Peeko's build is already prepared: once the environment variables below are set, `npm run dist`
signs `Peeko.exe`, the bundled FFmpeg, the installer and the uninstaller automatically
(see `electron-builder.config.cjs`).

## Recommended: Azure Trusted Signing

Microsoft's signing service. As an individual developer in the **United States**, you're eligible.
It costs about **US$10 per month** (Basic plan; check current pricing), and needs no hardware token.

> Names in the Azure portal change from time to time ("Trusted Signing" may appear as "Artifact
> Signing"). If a menu below looks different, search the portal for "Trusted Signing".

### One-time setup (about 1 hour plus identity review, usually 1–7 days)

1. **Create an Azure account** at https://azure.microsoft.com (pay-as-you-go; a card is required).
2. **Register the resource provider:** Azure portal → *Subscriptions* → your subscription →
   *Resource providers* → find **Microsoft.CodeSigning** → *Register*.
3. **Create a Trusted Signing account:** search the portal for **Trusted Signing Accounts** →
   *Create*. Choose a resource group (e.g. `peeko`), a name (e.g. `peeko-signing`), a region near you
   (e.g. *East US*), and the **Basic** plan.
   Note the account's **endpoint**, e.g. `https://eus.codesigning.azure.net`.
4. **Give yourself permission:** on the new account → *Access control (IAM)* → *Add role assignment* →
   **Trusted Signing Identity Verifier** → assign to your own user.
5. **Verify your identity:** account → *Identity validation* → *New identity* → **Public** →
   **Individual**. Enter your legal name (**Jahidul Islam**) and address exactly as on your ID, then
   complete the ID check through the link Microsoft emails you. Wait until the status is
   **Completed**.
6. **Create a certificate profile:** account → *Certificate profiles* → *Create* →
   **Public Trust**. Name it (e.g. `peeko-public`) and select the identity from step 5.
7. **Create credentials for the build:** search **Microsoft Entra ID** → *App registrations* →
   *New registration* (name `peeko-build-signing`). Note the **Application (client) ID** and
   **Directory (tenant) ID**. Then *Certificates & secrets* → *New client secret*, and copy the
   **secret value** (shown only once).
8. **Allow that app to sign:** back on the Trusted Signing account → *Access control (IAM)* →
   *Add role assignment* → **Trusted Signing Certificate Profile Signer** → assign to
   `peeko-build-signing`.

### Every release: build a signed installer

In PowerShell, from the Peeko folder:

```powershell
$env:PEEKO_SIGN_ENDPOINT  = "https://eus.codesigning.azure.net"   # your endpoint from step 3
$env:PEEKO_SIGN_ACCOUNT   = "peeko-signing"                       # account name from step 3
$env:PEEKO_SIGN_PROFILE   = "peeko-public"                        # profile name from step 6
$env:PEEKO_SIGN_PUBLISHER = "Jahidul Islam"                       # exactly as on the certificate
$env:AZURE_TENANT_ID      = "<directory (tenant) ID>"
$env:AZURE_CLIENT_ID      = "<application (client) ID>"
$env:AZURE_CLIENT_SECRET  = "<client secret value>"
npm run dist
```

The build log should say `code signing with Azure Trusted Signing as "Jahidul Islam"`.

**Check the signature:** right-click `release\Peeko-Setup-<version>.exe` → *Properties* →
*Digital Signatures*. It should list **Jahidul Islam**.

Keep the secret out of git, chat and screenshots. If it ever leaks, delete it in Entra ID and create
a new one.

## Alternative: a certificate from a certificate authority

If Azure doesn't work for you, buy an **OV code-signing certificate** for individuals from a
certificate authority (e.g. SSL.com, Sectigo, Certum). Since 2023 these are delivered on a
hardware token or a cloud signing service, typically **US$200–400 per year**. Follow the CA's
instructions for electron-builder; for a `.pfx` file:

```powershell
$env:CSC_LINK = "C:\path\to\certificate.pfx"
$env:CSC_KEY_PASSWORD = "<password>"
npm run dist
```

## About SmartScreen reputation

Signing removes the "unknown publisher" warning. SmartScreen may still show a milder warning for a
brand-new app until enough people have installed it. This builds up automatically over the first
weeks of sales. You can speed it up by submitting the signed installer to Microsoft at
https://www.microsoft.com/wdsi/filesubmission ("Software developer" → incorrectly detected / no
detection).
