"""Inspect client exports from tests/fight.mjs and tests/intake.mjs with pypdf.

Check Indic script shaping separately in rendered pages. Text extraction can
reorder complex-script glyphs or warn about embedded font subset mappings.
"""
from pathlib import Path
from pypdf import PdfReader

root = Path("test-results/fight")
for name in ("bakery", "en", "bn", "hi", "mixed"):
    pdf = PdfReader(root / (name + ".pdf"))
    assert len(pdf.pages) >= 3
    pages = [" ".join(page.extract_text().split()) for page in pdf.pages]
    content = " ".join(pages)
    assert "INTERNAL-ONLY-123" not in content
    assert "₹40,000" in content
    if name == "bakery":
        for expected in ("under 2 seconds", "Include a contact form.", "Customers pay at pickup."):
            assert expected in content, expected
        assert "must pay online" not in content
        assert "2 seconds or less" not in content
        assert any("Client approval and sign-off" in p and "Check scope and exclusions" in p
                   and "Record written approval separately" in p for p in pages[2:])
    else:
        assert "2027" in content
    print(name, len(pages), "pages checked")
