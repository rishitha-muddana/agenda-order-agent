# The film

`npm run film` renders `public/film/agenda.mp4` at 1920 × 1080 and 60 frames a second. It needs FFmpeg with libx264, Python 3 with NumPy, and Chromium (`npx playwright install chromium`, or `PW_CHANNEL=chrome` to use installed Chrome). `npm run film -- 6.6 28` renders stills at those seconds instead.

- **Picture.** `film/film.tsx` is a web page that draws any moment from a time in seconds. The phone is the app’s own component. The other pictures are simplified so a first-time viewer can follow them, but their figures come from `film/story.ts`, which runs the real engine.
- **Timing.** `film/timeline.json` holds every cue. The picture and the sound both read it, so moving a moment moves its sound.
- **Sound.** `film/score.py` synthesises the music and effects. Nothing is sampled or licensed.
- **Method.** The pacing and review steps follow [Cinetic](https://github.com/Leonxlnx/cinetic). Rendering a web page to video, frame by frame, is the approach used by [HyperFrames](https://github.com/heygen-com/hyperframes). No code from either project is included.

`docs/film.mp4` is a 720p copy with a cover frame. GitHub only plays videos attached through its editor, so the README embeds an upload of that file. The site uses the full version.
