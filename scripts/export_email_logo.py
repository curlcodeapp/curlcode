"""Export Alerith's SVG brand mark as a 440px transparent PNG using cairosvg (offline only)."""
from pathlib import Path
import cairosvg

root = Path(__file__).resolve().parents[1]
cairosvg.svg2png(url=str(root / "public/alerith-email-rings.svg"), write_to=str(root / "public/alerith-email-rings.png"), output_width=440, output_height=440)
