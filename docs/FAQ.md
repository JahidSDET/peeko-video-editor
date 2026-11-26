# Peeko FAQ and troubleshooting

## General

**Does Peeko upload my recordings anywhere?**
No. Peeko works offline. Recordings, settings and thumbnails stay on your computer. See the Privacy Policy.

**What format are recordings saved in?**
MP4 with H.264 video and AAC audio, ready to upload to YouTube, Vimeo, social media or a course platform, or to open in any video editor.

**Does Peeko add a watermark?**
No.

**Is there a time limit?**
No. Recordings can be as long as your free disk space allows. While recording, Peeko needs space for a temporary file plus the finished MP4.

**How do I start and stop without the app in the way?**
Use **Ctrl + Shift + R** to start or stop and **Ctrl + Shift + P** to pause, or the small control bar that stays on top. That bar never appears in your video.

## Audio

**My microphone isn't listed, or the level meter doesn't move.**
1. Open **Windows Settings → Privacy & security → Microphone** and turn on **Microphone access** and **Let desktop apps access your microphone**.
2. Check the microphone works in **Windows Settings → System → Sound → Input**.
3. In Peeko, pick the microphone from the list and speak: the meter should light up.

**My voice is too quiet or too loud.**
Use the volume slider under the microphone. Aim for the meter to sit in the green and touch yellow when you speak loudly, never red.

**System audio isn't recorded.**
Make sure **System audio** is on before you start, and that the sound plays through your default Windows output device.

**The audio is out of sync.**
Peeko records audio and video on the same clock, so this shouldn't happen. If it does, please send us the recording length, your settings and your Windows version.

## Webcam

**My webcam shows a black picture.**
Most often the camera's **privacy shutter** is closed, or a **camera-off key** (often F8 or F10 with a camera icon) is active. Open the shutter or press the key, then turn the webcam off and on in Peeko.

**"The webcam is in use by another app."**
Close Zoom, Teams, Discord, OBS or the Camera app, then try again.

**"Camera permission was denied."**
Open **Windows Settings → Privacy & security → Camera** and allow camera access for desktop apps.

**No webcam is detected.**
Connect the camera, wait a few seconds, then click the refresh button in the Webcam card.

## Mouse effects

**Click highlights don't appear in my video.**
Make sure **Mouse effects** is on and at least one of **Left click** / **Right click** is enabled before you start recording. Clicks on Peeko's own control bar are deliberately not highlighted.

**My antivirus warns about Peeko watching the mouse.**
Click highlighting uses a standard Windows mouse hook, which some security tools flag. Peeko only reads click positions, only while recording with click highlighting on, and never records keystrokes. You can allow Peeko in your antivirus, or turn mouse effects off.

## Saving

**Saving takes a long time.**
Longer, higher-resolution or 60 fps recordings take longer to convert to MP4. Computers without hardware H.264 encoding use Windows' slower software encoder. Lower the resolution or frame rate for faster saving.

**"Saving the MP4 failed."**
Peeko keeps your raw recording as a `.webm` file in your recordings folder, so nothing is lost. Common causes:
- **Windows N/KN edition:** install the free Media Feature Pack from Microsoft.
- **Disk full:** free up space or choose another save folder.
Please contact support with the error message.

**Where are my recordings?**
In **Videos\Peeko** by default. Click **Save folder** in the sidebar, or **Show in folder** on any recording.

## Display

**Some resolutions are greyed out.**
Peeko never upscales. If your screen is 1080p, 1440p is disabled because it would only make the file bigger, not sharper.

**I can see a "Windows protected your PC" warning when installing.**
See the install guide. Click **More info → Run anyway**.

---

Still stuck? Contact support: see SUPPORT.md.
