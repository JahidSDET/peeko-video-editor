# Installing and uninstalling Peeko

## Install

1. Download **Peeko-Setup-[VERSION].exe** from the link in your purchase email.
2. Double-click the file.
   - If Windows shows **"Windows protected your PC"**, click **More info → Run anyway**. This appears for new apps until Windows has seen enough installs of a signed app. [Remove this note once the installer is code-signed and has built SmartScreen reputation.]
3. Read and accept the **licence agreement**.
4. Choose an install folder (the default is fine) and click **Install**.
5. Peeko opens when installation finishes. A shortcut is added to the Start menu and the desktop.

### First run

- Windows may ask whether Peeko can use your **microphone** or **camera** the first time you turn them on. Click **Allow**.
- Recordings are saved in **Videos\Peeko**. Change this in **Settings → Save location**.
- Open **How to Use** in the sidebar for a seven-step guide.

## Update

Download and run the new installer. It replaces the old version and keeps your settings and recordings.

## Uninstall

1. Open **Windows Settings → Apps → Installed apps**.
2. Find **Peeko**, click **⋯ → Uninstall**, and confirm.

Uninstalling does **not** delete your recordings. To remove everything:

- delete your recordings folder (default `Videos\Peeko`), and
- delete Peeko's settings and thumbnails folder: press **Win + R**, type `%APPDATA%\Peeko`, press Enter, and delete the folder.

## Where Peeko keeps things

| What | Location |
| --- | --- |
| The app | `C:\Users\<you>\AppData\Local\Programs\Peeko` (default) |
| Your recordings | `Videos\Peeko` (changeable in Settings) |
| Settings and thumbnails | `%APPDATA%\Peeko` |
| Licence agreement, privacy policy, open-source licences | `resources\legal` inside the app folder, or **Settings → About** |
