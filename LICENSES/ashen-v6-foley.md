# Ashen Oath · V6 combat Foley / material performances

These 45 new mono Opus files are original arrangements made for this game, not downloads from a sound library. No other game audio, voice actors, commercial soundfonts, generative audio services or microphone recordings were used. The baked output and sample recipes may be used under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The existing 24 Kenney master files are unmodified; their own licenses remain intact.

* **Kenney, Impact Sounds 1.0**: original local impactSoft, impactPunch, impactPlate, impactMetal, impactBell and impactWood source takes. [Creator's source pack](https://kenney.nl/assets/impact-sounds), [bundled CC0 notice](Kenney-Impact-Sounds-CC0.txt).
* **Kenney, RPG Audio**: original local knifeSlice, knifeSlice2 and drawKnife1 source takes. [Creator's source pack](https://kenney.nl/assets/rpg-audio), [bundled CC0 notice](Kenney-RPG-Audio-CC0.txt).
* **Original layers**: seeded air/combustion envelopes, inharmonic bell and shield-body modes, brittle shards, staggered electrical impulses, glottal pulse trains, formant filtering, friction, reflections and pre-shaped tails. The two hero families are entirely synthesized wordless breaths and grunts. The monster roar has a synthetic throat with Kenney impact Foley. Nothing here is a recording of a person, animal, injury or of real combat.

## Distinct families (three round-robin performances each)

| Sound | Actual construction |
|---|---|
| Light cut / heavy sweep / finishing sweep | Existing dry swish, newly drawn cloth/air spectrum, short resonant metal glint; the final sweep has a second separately articulated edge. No body sound on a miss. |
| Flesh tear / heavy tear | CC0 soft/punch takes as stylized body Foley, staggered short friction grains; the heavier version has a distinctly longer low knock and rougher tail. |
| Parry ring / shield bash | The parry blooms into closely spaced inharmonic steel modes; the shield uses damped wood, weight, loose rim and a lower, shorter resonator. |
| Fire burst / ice shatter / lightning crack | Low blast with scattering embers; irregular accelerating/decelerating glass ticks with metallic source grains; tight clusters of electrical snaps and one compact thunder return. |
| Danger chime | Two short descending alert partials over a light plate, distinct from the low, long bell on phase change. |
| Boss roar / boss bell | Breathing, unstable nonverbal two-register formants with wood/impact thuds, or a low CC0 bell onset with hand-tuned beat partials. Neither replaces the 12 different phase motifs. |
| Hero hurt / awakening effort | A descending closed-vowel exhalation vs a drawn breath and rising open exertion. Entirely original synthetic Foley. |

New masters: `assets/audio/sfx/v6-<family>-{1,2,3}.ogg`. Each take has its own articulation, grain timing or source selection; the production sampler additionally avoids immediate repeats. See [recipe](../tools/audio/bake_combat_foley.py), [encoded-asset audit](../tools/audio/check_combat_foley.py), and [per-take source names, encoded SHA, attack, crest, band-energy and 4× true-peak estimates](../design/playtest/v6/M4/combat-foley-assets.json). Rebuild requires Python/NumPy/SciPy and FFmpeg with libopus; normal gameplay needs none of these.
