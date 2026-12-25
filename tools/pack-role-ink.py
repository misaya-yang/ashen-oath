"""Downsample the project's archived AGY profession VFX by cell (offline only)."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1] / "assets" / "overhaul"
target = root / "role-ink"
target.mkdir(exist_ok=True)
for role in ("swordsman", "mage", "paladin", "assassin", "guardian", "priest", "elementalist"):
    with Image.open(root / f"vfx-{role}.webp") as source:
        assert source.size == (1536, 1024) and source.mode == "RGBA"
        atlas = Image.new("RGBA", (768, 512))
        for i in range(6):
            x, y = (i % 3) * 512, (i // 3) * 512
            # Resize each cell on premultiplied alpha. Transparent gutters keep
            # adjacent shapes out of linear filtering even at fractional zoom.
            cell = source.crop((x, y, x + 512, y + 512))
            cell = cell.convert("RGBa").resize((252, 252), Image.Resampling.LANCZOS).convert("RGBA")
            atlas.paste(cell, (x // 2 + 2, y // 2 + 2))
        dest = target / (role + ".webp")
        atlas.save(dest, quality=85, method=6, exact=True)
        print(role, dest.stat().st_size)
