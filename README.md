# Alive Frequency

**Every state has a sound. Every sound can become a doorway.**

Alive Frequency is an embodied sound experience for moving between inner states through interactive music, movement, reflection, and living visuals. It is a product of [Alive Systems Lab](https://alive-systems-lab.vercel.app/).

This repository contains the first complete browser prototype. It is intentionally not a conventional music player, meditation library, or mood tracker. The person remains the author of the experience.

## The experience

1. **Arrive** — name the inner weather that feels closest: scattered, heavy, numb, tender, restless, charged, or unclear.
2. **Choose a direction** — ground, release, awaken, focus, soften, expand, or return to yourself.
3. **Choose a crossing** — stay for 7, 11, or 22 minutes.
4. **Shape the field** — invite atmosphere, rhythm, harmony, melody, and bass closer or let them move outward.
5. **Let the body participate** — receive occasional, optional invitations to breathe, move, soften, or notice.
6. **Leave a trace** — name what shifted, write one sentence, or leave without recording anything.

Saved traces form a personal state constellation. They are not a score or streak and remain only in the current browser through `localStorage`.

## Music architecture

Alive Frequency streams the original music layers from [Soundscape](https://soundscape.world/) by Mark Racette:

- **Swamp** · 75 bpm · E♭ minor
- **Mornings** · 92 bpm · E♭ major
- **Moonrise** · 120 bpm · G minor

The experience uses Soundscape's ambient, rhythm, harmony, melody, bass, and texture layers. It does not copy or store the audio files in this repository.

## Design principles

The build follows the Imani Website Experience Blueprint:

- human first;
- calm but alive;
- minimal but not empty;
- quietly futuristic, organic, atmospheric, editorial, and warm;
- one contained experience instead of an endless marketing page;
- fully designed dark and light modes;
- purposeful ambient motion with a persistent reduced-motion control;
- functional controls, visible focus, keyboard access, and deliberate mobile recomposition;
- no diagnosis, forced emotional outcome, gamified streak, or claim that the system knows the person better than they know themselves.

## Run locally

No build step or package installation is required.

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

Audio requires an internet connection and a browser with the Web Audio API.

## Product lineage

Alive Frequency is the sonic experience layer of Alive Systems Lab. The longer product architecture and its future relationships to Alive Places, AliveAthleteOS, PHIL, Operating Signature, retreats, and WOW are preserved in [PRODUCT.md](./PRODUCT.md).

## Attribution and use

Music and original Soundscape media are by Mark Racette and are licensed under [Creative Commons Attribution-NonCommercial-ShareAlike 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Alive Frequency is currently a non-commercial prototype.

See [NOTICE.md](./NOTICE.md) for the complete attribution note. No license has been granted for the original Alive Frequency source code in this repository.
