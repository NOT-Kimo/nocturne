# Nocturne

[Watch Nocturne](https://not-kimo.github.io/nocturne/)

Watch a meteor shower over a moonlit sea, launch fireworks and release a wish among a thousand floating lanterns. Watch lightning cross the water and stay for sunrise as gulls cross the light over the waves. Nocturne runs in a WebGL 2 browser. All imagery is procedural. For offline viewing, [build the project](#build) and open `dist/index.html`. The single file includes Three.js and the soundtrack.

## Together

The homepage opens on the ocean. On your first visit, choose **Create your Keeper** beside the person and star below Play. If you already have Keepers, use that same **Meet the Keeper** button to edit them.

1. Choose **Start from scratch** to begin with a bare head and a plain crewneck. The original Keepers, **Sam** and **Lou**, are available as optional presets alongside Ember and Luna. All choices are available to either Keeper.
2. **Hair** includes short cuts, curls and facial hair. In **Outfit**, choose clothing, round or square glasses, a star pin and hoops. For the scarf, choose **Flowing** to let it trail in the breeze, **Draped** to wear it down the front or **None**. Use **Details** for height and mood.
3. In **Colors**, tap the square next to the part you want to change. The scarf shares its color with the outfit’s trim. Jewelry colors apply to the star and hoops. Scroll inside the editor on smaller screens.
4. **Save solo** keeps the first Keeper. **Add a Keeper** saves the first one and starts a separate second design. Choose **Finish pair** when ready. **Keep solo** discards the unfinished second design. You can add another Keeper later with **Pair**.

- **My Together** saves completed Keepers in this browser. Later edits save automatically. Choose either name to edit that Keeper. **Solo** keeps an existing companion and gestures for when you return to **Pair**. Set **Gestures** and choose **Sit together** to visit the pier.
- **Send a gift** starts with a copy of your characters. Customize it, add a **Note** and try **Preview** before choosing **Copy link** or **Save gift**. Changes to the draft stay in this tab until you reload or close it.
- **Gift copy** appears in the editor when you open a received link or file. Editing or sharing that copy leaves both your saved characters and your own draft alone. Choose **My Together** to return to your characters, or **Return to ocean** to leave the pier. Older single-Keeper links still open in Solo.

Choose **Note** to write up to 180 characters. Select **Preview** to see the same opening as the recipient. In Pair, the sender waits by the lamp. The recipient walks down the pier, sits beside them and returns a smile. After about 12 seconds the camera settles behind them in **Sea**. Tap either Keeper or choose **Open your note** to read the dedication. With no names or message, tap an individual Keeper for a wave.

**Skip arrival** goes straight to the seated pair. **Replay arrival** starts the walk again and clears any active wish. On small screens look for the circular arrow with a play triangle. **Space** pauses the walk and the camera together. Dragging takes over the camera while the Keepers continue. Reduced motion opens directly in Sea with the note available. Solo keeps its portrait greeting.

**My Together** remembers the last Portrait, Angle or Sea button you chose at your pier. Editing uses Portrait so you can see your changes. **Sit together** or **Visit pier** restores your preferred view. Manual orbits and zooms are temporary. Use **Weather** at the pier to save the time, cycle, weather and atmosphere sliders for your visits. Returning to the ocean restores its own settings.

Preview and received gifts start at midnight with the gift’s rain choice. The gift editor recovers its own weather and time when you return, unless you changed them during the preview. Gift settings stay separate from your personal pier.

In **Pair → Gestures**, choose how to sit. **Side by side** is the default, including for older pair links. **Hold hands** keeps the inside hands together while either Keeper points. **Head on shoulder** lets the shorter Keeper lean in, or **Me** at equal heights. They sit up for the shooting star and settle back together afterward.

- **Rain & shared umbrella** adds rain to this pair’s gift. The umbrella also appears when you choose rainy weather at the pier. Choosing a condition in Weather clears the rain override for the current pair.
- **Wish lantern** gives the viewer a **Make a wish** button. In Preview or a gift, type up to 100 characters and choose **Release lantern**. Watch the Keepers lift it together in Portrait, or try Sea to see it drift away. With reduced motion, they hold the light still. The option travels with the gift. The words stay in this tab and disappear after 12 seconds or when you leave the preview.

In **Pair**, wait a few seconds after the arrival. One Keeper spots a shooting star and points. Watch the other follow their gaze and return a smile. **Portrait** gives the clearest view of their faces. They take turns spotting stars if you stay. Between meteors, they sometimes catch each other’s eye, swing their feet in time or share a laugh. Tapping a Keeper or launching a meteor interrupts the moment. Space pauses it and reduced motion disables it.

Select **Star** (the circular arrow with a star on small screens) to replay the meteor with the other Keeper pointing. Tap the sky for your own meteor or tap a Keeper to interrupt. Closing a note restarts the wait for a shooting star. Reduced motion skips the automatic meteor and hides both replay buttons.

Switch between **Portrait**, **Angle** and **Sea** to see the faces, watch from beside the pier or look out over the water. Drag to take over the orbit, pinch or scroll to zoom and tap the sky for a meteor. Press **H** to hide or restore the interface. Reduced motion keeps both Keepers still and cuts directly between views. **Return to ocean**, **Home** or starting a show leaves the pier.

- On a web server, **Copy link** puts the designs, names, gestures and note in the URL fragment. A link made on localhost is for testing on that computer.
- When you open `dist/index.html` directly, **Save gift** downloads a self-contained `Nocturne.html`. Open the file in a WebGL 2 browser. Some messaging services block HTML attachments.
- Anyone with the link or file can read the names and note. Your saved characters use local storage for this site and browser profile. Clearing site data removes them. When storage is unavailable, they last only in the tab. Notes and wishes are excluded from personal storage. Apart from the rain option in Gestures, your weather settings stay separate, as do custom songs and wishes.

See the [Together working plan](TOGETHER.md) for milestones and review questions.

## Controls and weather

- The right-hand dock has controls for the tour, Keeper, scenes, weather, presets, sound mixer, settings and hiding the interface. Hover or focus a button for its name. In short landscape windows the dock sits at the top right. Open **Settings → Display** for shooting stars, cinematic bars, fullscreen and resetting the view.
- Select the **eye** or press **H** to hide the controls while the scene continues. Press **H** or **Escape** to bring them back, or use the small arrow at the bottom right. The arrow fades when idle and reappears with pointer movement.
- Open **Weather** for three views. **Weather** lets you choose Clear, Cloudy, Rain or Storm. Adjust cloud cover, rain intensity and lightning brightness there. Set brightness to zero to keep the thunder without flashes.
- **Evolving storm** brings a front across the horizon. Distant lightning and muffled thunder give way to gusts, heavier rain and stronger waves. The rain recedes, the clouds clear and the 108-second cycle repeats. Use **Storm** for continuous rain and lightning.
- **Time** blends between Midnight, Dawn, Sunrise, Sunset and Twilight. Pick a time to keep that light while you explore, or check **Cycle every 30 seconds** to move through all five. You can combine any time with any weather.
- **Atmosphere** controls fog, wind speed, wave intensity, cloud movement and moon brightness. **Reset atmosphere** restores the five sliders without changing the weather or time.
- Shows use their own lighting and weather. Your settings return when playback ends. Changing the environment during playback exits the show. The browser remembers slider levels when storage is available. Each visit starts at midnight with Clear selected.

## Sound and presets

- **Sound mixer** has five independent levels. Waves and wind follow the environment. Rain and thunder come in with the weather. Music plays in shows or the tour. A moving equalizer marks enabled audio. Use **M** or the mixer's mute button to silence all scene sounds, including effects.
- Open **Presets** for *Midnight Storm*, *Misty Dawn*, *Golden Silence* and *Distant Thunder*. Golden Silence turns down the five mixer channels. Distant Thunder uses the evolving storm with softer flashes and thunder.
- **Save current mix** stores the time, cycle setting, weather, atmosphere and five sound levels under a name you choose. Select a name to recall that mix or use **Delete** and **Confirm** to remove it. Presets stay in the current browser on this device. If storage is unavailable, they last for the current tab. Custom audio files and master mute stay separate.

## Immersive settings

- In **Settings → Immersive**, turn on **Auto-hide controls** and close the panel. After four seconds of inactivity, the dock, player and cursor fade. Move, tap or use the keyboard to bring them back.
- **Camera drift** gently moves around your framing in free view. The tour keeps its own camera path. Reduced motion disables drift and interface animations.
- Pick **5, 15, 30 or 60 minutes** to start the sleep timer. You can change or cancel it in the same panel. During the last minute, sound and picture fade. The scene pauses in darkness until you tap or press a key. The timer only applies to this tab.

## Watch or explore

- Press Play or **T** for the looping 5-minute, 42-second tour. Press Play again to pause or resume. Drag, pinch or tap the scene to take the camera back. Home or **R** restores the opening composition.
- The compact player shows the chapter and elapsed time. Use its arrow to expand or minimize the timeline, or **×** to stop. Expand it to jump to **Sea**, **Boat**, **Eclipse**, **Aurora**, **Meteors** (1:28), **Fireworks** (2:04), **Lanterns** (2:46), **Storm** (3:50) or **Sunrise** (4:50). Drag to any point, even while paused. With the slider focused, Left and Right skip 5 seconds or 10 with Shift. The shorter shows have their own timelines.
- Press the meteor shower button or **S** to watch the 36-second shower on its own. The shower builds to a storm, with short trails near the radiant and longer ones farther out. Press the sunrise button or **D** for the 52-second dawn sequence. Each plays once, then returns to your chosen weather. Press the same button or shortcut again to stop, or use **Space** to pause and resume.
- Press the cloud and lightning button or **B** for the one-minute storm. Rain builds over the sea, the camera dips to follow the drops, and the clouds clear. Press **Space** to pause or **B** to stop. The scene includes bright lightning. Reduced motion replaces the sharp flashes with softer glows.
- Press the fireworks button or **W** to start with the fireworks and continue into the lanterns. Press the lantern button or **L** to start directly with the lanterns. Both shortcuts play the selected sequence once and return to your chosen weather. **Space** pauses or resumes. During either scene, press its own button or shortcut to stop it.
- Select **Make a wish** during the lantern scene. Playback pauses while you write up to 100 characters. Choose **Release lantern** or press Enter to send your words up with a light, or press Escape to cancel. Nocturne keeps your wish in memory only and discards it after the lantern fades. You can release another wish after 12 seconds, until the final 12 seconds of the scene.
- To launch a single firework, **Shift-click** the sky or hold still on the sky for about 0.6 seconds and release. Dragging after the hold still aims a shooting star.
- Press the letterbox button or **C** to toggle black bars at the top and bottom. The whole view fits between the bars, including in fullscreen. The browser remembers this setting when storage is available.
- **Settings → Display → Shooting stars** offers three choices. **1 — Random** gives each new star an equal chance of reaching the sea or burning up. **2 — Hit water** always produces a splash. **3 — Burn up** ends the trail in a fading shower of sparks above the sea. Press the corresponding number key for a shortcut. The choice applies to individual stars in the tour and those you launch yourself. The choreographed meteor shower always burns up in the sky. Stars already in flight keep their course.
- The browser remembers the shooting-star mode and the mixer levels when local storage is available. Press Escape to close a control.
- Drag to turn, scroll or pinch to zoom, or use the arrow and plus/minus keys. Double-click or double-tap to return home. **F** toggles fullscreen where the browser permits it. Space pauses the animation.
- Tap the moon to start the eclipse, then tap again to reverse it. The fishing boat answers a tap with its horn.
- Tap the sky for a meteor or the sea for bioluminescence. Hold for about 0.6 seconds before dragging, or use Shift-drag, to aim a meteor or draw a wake. The gesture responds to hold time, travel speed and pointer pressure when available.
- Enter touches the centre of the view. Reduced motion skips the opening growth and slows the ocean and sky. The guided tour only starts on request.

## Play your music

1. Select **Sound mixer → Custom music**, then **Choose audio file**. Use an MP3, WAV or another format your browser can decode.
2. Drag the start slider or type minutes and seconds (for example, `1:20`) or total seconds (`80`). **Preview** plays from that point.
3. Choose the entire tour, fireworks and lanterns together, or an individual scene (meteor shower, fireworks, lanterns, storm or sunrise). Turn off **Loop from the selected point** to let the track end naturally.
4. Select **Use song**. Start playback with **T**, **S**, **W**, **L**, **B** or **D**. If you were already watching a selected scene, the song starts at the chosen point when you return. Skipping through the show moves the song with it. The **Music** slider in the mixer controls the volume.

For example, choose **Fireworks + lanterns** to start the song with the first launch and keep it playing through the lanterns. Outside the selected scenes the usual soundtrack plays. The file stays in memory in this tab. Choose **Use original music** or reload the page to remove it.

## Build

Use Node.js 22 or newer and npm. Run `npm ci` followed by `npm run build` to produce a single HTML document. Run `npm run dev` to serve it at `http://localhost:3000`. Refresh the browser after edits. No build tools or server are needed to view the finished HTML.

For a local review, run `node build.mjs --together` and open `dist/Together.html`. This builds the usual ocean entry point and a separate offline example gift with Hold hands and Wish lantern selected. To try links locally, serve the output with `python -m http.server 4317 --bind 127.0.0.1 --directory dist` and visit [the sample gift](http://127.0.0.1:4317/Together.html). Use [practice mode](http://127.0.0.1:4317/?fresh=1) to try first-time creation without loading or replacing your saved Keepers, camera or pier atmosphere. Reload to start fresh. General settings like audio still apply. Run `node --test` for the test suite.

## GitHub Pages

In the repository, open **Settings → Pages** and choose **GitHub Actions** as the source. Push to `main` or run **Actions → Publish Nocturne → Run workflow**. The workflow builds the site and deploys only `dist/`. Open the deployment link in the workflow summary to visit the site.

Visitors can choose their own music and write wishes. Both stay in their browser tab.

## Inside the scene

- `src/main.js` coordinates the render passes, interaction events, camera and scene clock. `navigation.js` handles gestures and inertia. `tour.js` contains the camera path. `show.js` schedules launches by working backwards from each burst's musical cue.
- `looks.js` reads legacy six-digit looks and versioned outfits with ten RGB colors. `wardrobe.js` handles live editing. `wanderer.js` builds the clothing, hair and accessories on each animated body.
- `pier.js` manages the editor and starts the same sequence for Preview, links and files. `arrival.js` samples the walk and solves each leg from a moving ankle target. `pier-camera.js` uses the same scene clock for the approach and turn to Sea. Once the pair settles, `together.js` schedules a shared meteor. `keeper-motion.js` samples the two performances with different reaction times and eye lines for each Keeper.
- `gestures.js` fits the arms and resting cheek to the animated bodies. The lantern shares its paper and glow with the lantern show. `umbrella.js` builds the curved fabric panels, ribs, piping and stand.
- Where parallel shader compilation is available, the opening passes compile together. The close-up and effect programs start compiling after the first render.
- `playback.js` controls the timeline and chapters. `music.js` manages local audio selection, cueing and preview. `sound.js` keeps playback synchronized with the tour.
- `shower.js` schedules 1,595 meteor tracks across the sky, including 17 bright fireballs. The chapter clock drives their flights, fading trails and cooling fragments. A texture carries the moving light of the meteors to the water. `dawn.js` moves the moon, sun and gulls while the sky and water shaders share the sun’s direction and the changing light.
- `fireworks.js` and `fireworks.vert.glsl` animate rising shells, rings, spherical bursts and trailing willows. Each shell also supplies a bearing, width and color to the water shader for the reflections.
- `lanterns.js` draws 1,000 paper lanterns and their halos using instanced geometry. `paper.glsl` shades the folds, ribs and flame. The lanterns drift on different currents and light the waves through a shared texture of brightness along the horizon.
- `environment.js` blends the five skies, tracks the storm front and advances wind and clouds independently. `storm.js` generates branching lightning and coordinates the flashes with cloud illumination, wave reflections and delayed thunder. `clouds.glsl` samples the cloud volume. The rain shaders use the same swells as the sea to place the splashes and spreading rings. The mixer controls rain and thunder separately.
- `fields.js` shares 20 Gerstner swells between the ocean mesh and touch picking. It also generates a filtered height and slope map for fine ripples. The renderer skips blocks of ocean outside the camera view, allowing for displacement by every swell and active ripple. Visible blocks retain the original vertex spacing and triangle order.
- `wind.js` evolves two independent wave spectra on the GPU with a 2D inverse FFT. Without floating-point render targets the water uses drifting, filtered ripples. The fragment shader filters the surface by projected pixel size to keep distant reflections smooth.
- `atmosphere.js`, `sky.glsl`, `moon.glsl` and `lights.js` render the cloud layers, moon, stars, the Milky Way, aurora and optical glow. `controls.js` manages the star and ambience preferences. `meteors.js` calculates the flight path, flare, sparks and water impacts in world coordinates.
- `vessel.js` builds the hull, pilot house, mast and rigging. Each cabin pane sits in its own opening, with a steady glow that follows the boat. A reflected camera captures the moving vessel for the sea shader. The directional shadow camera uses a 2048 × 2048 map. `lens.js` resolves a depth buffer and applies a depth-dependent blur at long focal lengths.
- The accelerated renderer requests multisample antialiasing and renders up to a 4K pixel budget at the device pixel ratio (up to 2×). The close-up render target uses up to four samples per pixel. Software WebGL reserves multisampling for the close-ups and lowers resolution during camera motion. Hardware acceleration is recommended.
- `sound.js` crossfades the sea ambience, synchronizes the four original pieces *Meteor Shower*, *Ember*, *Wishes* and *Sunrise* to the show clock and positions effects across the stereo field. Wind uses filtered stereo noise that follows the gusts. The embedded audio in `src/audio` was generated with Sound, edited and encoded as MP3. The shells combine a launch thump, delayed reports, rolling echoes and crackling tails.

- `clips.js` shares audio decodes across requests. The tour loads the next score up to three seconds before a chapter change and releases the previous score. When you jump to an uncached score, the destination frame appears immediately and playback can wait up to 600 milliseconds for audio.

The bundle includes Three.js and its MIT license. esbuild is used during the build.
