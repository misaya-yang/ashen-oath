# V6 original score: composition, sound, and reproduction

The five Ogg files below and the drum accent were produced specifically for **Ashen Oath**.
The generator uses no recordings, sample libraries, SoundFonts, third-party MIDI, lyrics,
external music services, artist voices, or arrangements of existing songs. No third-party
music attribution or sample clearance is required for these files. They may be used, modified,
redistributed, and commercially published as part of this project. No exclusive ownership of
a synthesis technique or musical style is implied.

| File under `assets/audio/bgm/` | Score | Music authored for this loop |
|---|---|---|
| `bgm-town.ogg` | 守火庭 · 木灰下的灯 | A solo bowed cello and fingered lute, quiet bass pizzicato. 12 bars of 3/4 at 66 BPM. The answering phrase rises an octave and finally turns toward the first bar. |
| `bgm-dungeon.ogg` | 过闸 · 没寄出的回声 | A broken pizzicato pulse under low strings, hollow wood and brushed frame drums. The hammered-string answer leaves the downbeat of the following bar free. 16 bars of 4/4 at 100 BPM. |
| `bgm-vault.ogg` | 夜幢 · 五步一钟 | 12 bars of 5/4 at 80 BPM, grouped 3+2. A low bowed pedal shifts by semitone under sparsely struck detuned metal bells; an asymmetric long stone-room tail is part of the loop. |
| `bgm-boss.ogg` | 破誓 · 赤冠之潮 | Bowed spiccato strings grouped 3+3+2, sustained upper melody, inner strings and pitched war drums. 16 bars of 4/4 at 144 BPM. |
| `bgm-ending.ogg` | 余火 · 第七扇窗 | Sustained solo violin, inner string section, cello and sparse hammered-string responses, with a minor-fourth chord before the return to C. 12 bars of 4/4 at 72 BPM; no drums. |
| `boss-phase-drum.ogg` | 破誓 · 高鼓应答 | A single 666ms non-looping drum accent derived from the boss ensemble’s low head and frame drum, with a short stereo reflection; **not** a sixth song. |

**Source:** [note-by-note arrangements, room and mastering choices](../tools/audio/ashen_score.py);
[original instrument models and room](../tools/audio/ashen_instruments.py). The string sounds
are generated instrument models, not claims of real recorded orchestral performances. The
reproduction tools (Python 3, NumPy 2.0.2, SciPy 1.13.1 and FFmpeg 8.1.2 with libopus on
the delivery computer) are build-time tools only; they are not shipped in the game and have
not been embedded as samples.

```sh
OPENBLAS_NUM_THREADS=1 python3 tools/audio/ashen_score.py
```

To rebuild a single cue, append `town`, `dungeon`, `vault`, `boss`, or `ending`. Rebuilding
`boss` also rebuilds the standalone phase accent. Seeds are fixed. Source waves and stereo
reflections wrap musically into the last/first bar; no export-stage silence or fade to zero
is appended to the loops. The downbeat is shifted by at most 18ms to a low-level sample near
the join. The output has exact-length 48kHz stereo PCM after Opus pre-skip/end trimming.
Use the whole decoded buffer for playback (no intro region and no runtime loop trimming).
An independent decoded seam delta, neighbour distribution, loudness/true peaks, file sizes,
hashes and decoded sample counts appear in [the delivery measurements](../design/playtest/v6/M4/score-masters.json).
These are technical masters, not a headphone/listening-panel claim.
