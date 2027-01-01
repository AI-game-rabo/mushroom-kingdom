# Audio sources

Current SFX: 効果音ラボ, https://soundeffect-lab.info/ . Used as in-game operation and combat effects under https://soundeffect-lab.info/agreement/ . The agreement explicitly permits app operation sounds even when files are exposed. These sounds are not CC0 and may not be redistributed as standalone assets. Source originals are not included. Current deployed mapping/hashes: `manifest.json`. Historical Kenney originals and licenses below are retained only for previous versions.

# Existing CC0 audio

No generated music or synthesized game sounds are included. These are recordings published under the CC0 public-domain dedication by their creators.

- Juhani Junkala (SubspaceAudio): [5 Chiptunes (Action)](https://opengameart.org/content/5-chiptunes-action), Level 1 / Level 2 / Level 3 / Title Screen / Ending. Author's CC0 statement preserved in `bgm-license.txt`. Selected WAV audio preserved losslessly as FLAC.
- Kenney: [Interface Sounds](https://kenney.nl/assets/interface-sounds), [Impact Sounds](https://kenney.nl/assets/impact-sounds), [Music Jingles](https://kenney.nl/assets/music-jingles). Distribution license files retained. Selected original OGG recordings in `selected/`.

`manifest.json` maps each production MP3 to its original file, source page, license and SHA-256. BGM was loudness-normalized to -20 LUFS/-3 dBTP and encoded at 128 kbps. SFX was converted to mono MP3 with a peak limiter. Original license texts were not edited. Production credits are available from game settings.

Audio is independent of player saves. Preferences use `mushroom-audio-v1`. Playback waits for a user interaction; failure to fetch/decode never blocks the game. Music streams only for the current scene. SFX buffers are reused; repeated cues are throttled, at most eight sources play, and a compressor provides headroom. Hidden tabs stop audio and haptics. Web vibration works only where `navigator.vibrate` is supported (not iPhone Safari).

Music routing: home/news/settings → Level 1; story/combat → Level 3; summon/events → Level 2; jobs/upgrades/herb garden/daily → Title Screen; collection/shops/mastery/missions/victory → Ending. Scenes sharing a track keep playback position. Crossfade cleanup checks the currently selected element, so repeated taps cannot leave faded tracks running.
