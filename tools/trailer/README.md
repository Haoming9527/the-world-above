# The World Above • film source

This 82-second film uses the playable desktop world. Its 2,460 frames are native 3840 × 2160, progressive 16:9 at 30 fps, with a 48 kHz stereo mix. The first ten seconds follow one move from the bed to the balcony. After the opening line, the camera follows the neighbourhood without labels until the closing title.

## Edit

The times below include the first frame and exclude the end. The full edit is in [finish.py](finish.py). A camera module can supply multiple views cut into different parts of the film.

| Seconds | Camera | Action |
| --- | --- | --- |
| 0–10 | [Opening](segments/opening.mjs) | Rise from bed, approach the glass and watch a sparrow leave the rail |
| 10–20 | [Apartment](segments/home.mjs) | Breakfast, the tap, the apartment door and the descent in the public lift |
| 20–22.5 | [Opening](segments/opening.mjs) | Follow a pedestrian past Second Bloom |
| 22.5–32.5 | [Architecture](segments/landmarks.mjs) | Tamarind Terrace, Loop Wheel Works, Quay Archive, Swift House, Pine Prospect and the Moon Room |
| 32.5–42.5 | [Quay](segments/quay.mjs) | Pastry counter, flower market, Old Seed Garden and East Lido |
| 42.5–52.5 | [Public works](segments/works.mjs) | Quay Works No. 6, bath arches, Spindle Bridge, North Strand and Tamarind Station |
| 52.5–62.5 | [Transit](segments/transit.mjs) | The gates open, the train crosses the bridge and Gannet rounds the bend |
| 62.5–65 | [Skies](segments/skies.mjs) | Sunset over the water |
| 65–67.5 | [Opening](segments/opening.mjs) | The pier at blue hour |
| 67.5–75 | [Skies](segments/skies.mjs) | Night towers, morning in the wheat and a mountain flight |
| 75–82 | [Opening](segments/opening.mjs) | Sweep over the river toward the closing title |

## Rebuild

Use the project dependencies, GPU-accelerated Chrome, Python with NumPy and SciPy, FFmpeg with libx264, and ffprobe. The release used NumPy 2.4.6, SciPy 1.17.1 and FFmpeg 6.1.1. Allow 40 GB of working space. Run these commands from the repository root.

```sh
npm ci
npm run build
export DIST="$PWD/dist"
node tools/trailer/capture.mjs
for shot in home landmarks quay works transit skies
do
    node tools/trailer/segment.mjs "$shot"
done
node tools/trailer/titles.mjs
python3 tools/trailer/score.py --groove
python3 tools/trailer/finish.py
python3 tools/trailer/verify.py
```

The master goes to `../Deliverables/The-World-Above.mp4`. Intermediate PNGs, title plates, audio and the picture master go under `../private/trailer/`. The [web copy script](web.sh) takes the finished film and the second 4K photograph. Running it updates the 1080p trailer and poster in `public/film/`.

## How the capture works

The recorder opens a loopback preview of the compiled site in Chrome, waits for the app, and advances the normal renderer on a controlled simulation clock. Camera paths use the visitor pose method and the full desktop quality setting. The HTML controls stay outside the recorded canvas. Three renders with different simulation times contribute to each frame over a 180° shutter interval. The opening uses a vertical field of view of 58° to 66°. Each later lens is recorded in its module and the camera logs. The game’s lighting, exposure and display transform stay active. The editor overlays the two short title treatments in RGB before conversion to limited-range Rec. 709 YUV.

The route is choreographed. The camera moves independently of the keyboard, the lift descent is accelerated, departure times are cued, and the sunset uses the game’s time control. These are separate visits to the running world. The shot cuts do not represent continuous travel between doors.

The capture command accepts `CHROME`, `DIST`, `START` and `END`. START and END refer to each module's local frame numbers, starting at zero, with END excluded. Use `--check` for stills in the separate `check` directory. Set `STAMPS=0,74,125` to override check frames. Start a partial render at a cut to allow the exposure history and autonomous actors to settle. The release resumed once at opening frame 169 after Chrome exhausted its temporary image quota. The recorder now clears completed transfers every 30 frames.

[score.py](score.py) synthesizes the orchestral and electronic parts, wind, birds and mechanical accents. It calls [theme.py](theme.py) to render the opening and coda stems. The `--groove` mix includes the bass and percussion heard in the film. To change music without recompressing the image, change the score, run it again and use `python3 tools/trailer/finish.py --mux`. The verifier checks frame timestamps, keyframes, decoded image checksums, dark frames, motion and stereo loudness.

Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo. The film uses the game's Newsreader and Manrope typefaces. See [asset credits](../../docs/credits.md) for the full provenance of the rendered world.
