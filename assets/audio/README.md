# Kwatha audio manifest

All notifications and the three-note C5, E5, G5 signature use Web Audio.
Every non-speech track starts with procedural audio, including white and brown noise.
No external audio service is required.

## Adding studio recordings

Place a short seamless loop with one of these names in the matching folder.
Use either .mp3 or .ogg. Kwatha checks MP3 first, then Ogg, and fades to the
recording over 800 ms once decoded. Keep files short because they decode in memory.
Serve the folders with the app over localhost or HTTPS. Reload after adding files.
A missing or unsupported recording leaves the generated track running.
Opening the HTML directly with file:// uses synthesized tracks because browser
security can block local file requests.

| Folder | File names without extension |
| --- | --- |
| focus/ | rain, ocean, fireplace, forest, birds |
| focus/ | coffee-shop, brown-noise, white-noise, piano, singing-bowls |
| quit/ | breathing-tones, heartbeat, wind-chimes, meditation-hum |
| quit/ | voice-prompts (spoken once per prompt, no looping) |

The breathing guide rises for four seconds, holds for two and falls for six.
Voice prompts use an English device-local Web Speech voice when available.
If unavailable, Kwatha tries quit/voice-prompts.mp3 and .ogg, then the included
quit/voice-prompts.wav generated with Windows speech synthesis. Keep the WAV
as a fallback. The app preloads it while online. No journal text is spoken.

## Controls and playback

Open Journal, then Sound & haptics. Preview all sounds lets you audition a sound
without changing preferences. A second tap stops the preview. Tone previews
last up to 4.2 seconds and track previews last eight seconds.

Start a Focus timer to play the selected background. Pausing, resetting or
finishing stops it. Keep playing across pages retains the player during normal
same-tab navigation. A reload or a new tab creates a new audio context and
may require a tap. Quit Mode takes priority while its check-in dialog is open.

Silent mode mutes playback and haptics. With silent mode off, vibration is
independent of the sound switch. Playback, vibration and background timers
remain subject to browser permissions and device power policies.
Settings are saved in the same encrypted browser storage as habits.
Audio generation works offline once Kwatha has loaded. A fresh app load
still uses the existing Firebase sign-in flow.
