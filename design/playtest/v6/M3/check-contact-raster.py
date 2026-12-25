"""White-contact fragment QA on a real grunt and boss cel; not screenshots or engine clocks.
Run in repository root. Reuse M2's unmodified native EGL/Phaser shader driver, not a browser:
python3 design/playtest/v6/M3/check-contact-raster.py
"""
import contextlib
import hashlib
import io
import json
from pathlib import Path
import runpy
import sys

import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
# The M2 harness initializes a local/offscreen ES2 surface and also rechecks the colored
# role-rim baseline. Its CLI is independent of this no-argument check.
if len(sys.argv) != 1:
    raise SystemExit(__doc__)
with contextlib.redirect_stdout(io.StringIO()):
    egl = runpy.run_path(str(here.parent / "M2/verify-rim-pbuffer.py"))
rows = []
for enemy in ("melee", "rootwarden"):
    base = Path("assets/sprites_v2") / enemy
    frame = json.loads((base / "supplement-v21.json").read_text())
    action = frame["actions"]["hurt"]
    # The streaming loader selects this WebP, not the artist's source PNG.
    asset, = (base / "processed/stream").glob("hurt-*.webp")
    pixels = np.asarray(Image.open(asset).convert("RGBA"))[::-1].copy()
    height, width = frame["frameHeight"], frame["frameWidth"]
    assert height == pixels.shape[0] and action["frameCount"] * width == pixels.shape[1]
    box = 0, 0, width, height
    # 280px viewport, four pixel atlas gutter at the perimeter.
    camera = -4, width + 4, -4, height + 4
    attr4 = egl["gl"]("VertexAttrib4f", None, egl["U"], *([egl["F"]] * 4))
    for flipping in (False, True):
        output = []
        for alpha in (1., .36):
            attr4(egl["attr"]("inTint"), 1., 1., 1., alpha)
            attr4(egl["attr"]("inTintEffect"), 1., 1., 1., 1/255)
            im = egl["sample"](pixels, box, camera, flipping)
            assert np.all(im[..., :3] == im[..., 3, None]), "a live edge is not unmixed white"
            output.append(im)
        bright, quiet = output[0][..., 3], output[1][..., 3]
        lit = np.count_nonzero(bright)
        ratio = quiet.astype(float).sum() / bright.astype(float).sum()
        assert lit > 150 and abs(ratio-.36) < .006
        # Contaminate adjacent packed frames to check that the white wave never inked them.
        neighbor = np.full_like(pixels, 255)
        neighbor[:, :width] = pixels[:, :width]
        check = egl["sample"](neighbor, box, camera, flipping)
        assert np.array_equal(check, output[1])
        rows.append(dict(enemy=enemy,texture=str(asset),asset_sha256=hashlib.sha256(asset.read_bytes()).hexdigest(),
                         frame="hurt/0",mirror=flipping,nontransparent_edge_pixels=int(lit),
                         quiet_to_normal_alpha_mass=round(float(ratio),5),max_quiet_alpha=int(quiet.max()),
                         non_white_coloured_pixels=0,changed_by_neighbor_fills=0))
report = dict(method="Local ES2 SwiftShader pbuffer; no browser/game scene; pure-white premultiplied equality "
                     "and low-flash coverage verified on production hurt cels. Timing is a separate behavioral test.",
              shader_sha256=egl["stats"]["shader_sha256"],renderer=egl["renderer"],
              opaque_control_interior_max_alpha=egl["stats"]["synthetic"]["alpha_at_opaque_interior_max"],results=rows)
(here / "enemy-contact-raster.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(report,ensure_ascii=False))
