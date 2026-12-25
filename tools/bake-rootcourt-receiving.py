"""Bake the existing Rootcourt light at 840x212; start Vite before invoking.
Usage: python tools/bake-rootcourt-receiving.py http://localhost:5173 /path/to/chrome
Needs Playwright and cwebp. No application state or browser profile is used.
"""
import argparse
import base64
from pathlib import Path
import subprocess
import tempfile

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('vite_url')
parser.add_argument('chrome')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
destination = root / 'assets/world/rootcourt-path-light.webp'
url = args.vite_url.rstrip('/') + '/bake-rootcourt'
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chrome)
    page = browser.new_page()
    page.route(url, lambda route: route.fulfill(content_type='text/html', body='<!doctype html><title>Bake Rootcourt</title>'))
    page.goto(url)
    data = page.evaluate("""async () => {
      const {paintStageLight,stageFamily} = await import('/src/game/animation/stageDepth.ts');
      const canvas = document.createElement('canvas');
      canvas.width = 840; canvas.height = 212;
      let seed = 7;
      for (const ch of 'd_rootcourt_path') seed = (Math.imul(seed,31) + ch.charCodeAt(0)) >>> 0;
      paintStageLight(canvas.getContext('2d', {willReadFrequently:true}),stageFamily('ashwood'),seed);
      return canvas.toDataURL('image/png').split(',')[1];
    }""")
    browser.close()
with tempfile.TemporaryDirectory(prefix='rootcourt-light-') as directory:
    png = Path(directory) / 'light.png'
    png.write_bytes(base64.b64decode(data))
    subprocess.run(['cwebp','-lossless','-exact','-z','8',str(png),'-o',str(destination)],check=True)
