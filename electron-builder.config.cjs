// electron-builder configuration for Peeko.
//
// Code signing (Azure Trusted Signing) switches on automatically when these
// environment variables are set; without them the build is unsigned.
// See docs/CODE_SIGNING.md for the one-time Azure setup.
//   PEEKO_SIGN_ENDPOINT   e.g. https://eus.codesigning.azure.net   (your account's region)
//   PEEKO_SIGN_ACCOUNT    Trusted Signing account name
//   PEEKO_SIGN_PROFILE    Certificate profile name
//   PEEKO_SIGN_PUBLISHER  Publisher name exactly as on the certificate (e.g. "Jahidul Islam")
//   AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET   (app registration with the
//   "Trusted Signing Certificate Profile Signer" role)

const env = process.env
const azureSigning =
  env.PEEKO_SIGN_ENDPOINT && env.PEEKO_SIGN_ACCOUNT && env.PEEKO_SIGN_PROFILE && env.PEEKO_SIGN_PUBLISHER
    ? {
        publisherName: env.PEEKO_SIGN_PUBLISHER,
        endpoint: env.PEEKO_SIGN_ENDPOINT,
        codeSigningAccountName: env.PEEKO_SIGN_ACCOUNT,
        certificateProfileName: env.PEEKO_SIGN_PROFILE
      }
    : null

if (azureSigning) console.log(`• code signing with Azure Trusted Signing as "${azureSigning.publisherName}"`)
else console.log('• PEEKO_SIGN_* not set: building an UNSIGNED installer (see docs/CODE_SIGNING.md)')

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'com.local.peeko',
  productName: 'Peeko',
  copyright: 'Copyright © 2026 Jahidul Islam',
  directories: { buildResources: 'build', output: 'release' },
  files: ['out/**', 'package.json'],
  extraResources: [
    // Tray/window icons
    { from: 'resources', to: 'icons', filter: ['*.png'] },
    // LGPL FFmpeg (fetched by `npm run fetch-ffmpeg`, never committed)
    { from: 'resources/ffmpeg', to: 'ffmpeg' },
    // EULA, privacy policy and third-party notices, readable offline from Settings → About
    { from: 'resources/legal', to: 'legal' }
  ],
  win: {
    icon: 'build/icon.ico',
    target: ['nsis'],
    artifactName: '${productName}-Setup-${version}.${ext}',
    ...(azureSigning ? { azureSignOptions: azureSigning } : {})
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    // Buyers must accept the EULA before installing.
    license: 'build/license.txt'
  }
}
