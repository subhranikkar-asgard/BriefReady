"""Check files from tests/studio.mjs using an independent PDF reader (pypdf)."""

import re
from pathlib import Path

from pypdf import PdfReader

folder = Path("test-results/studio")


def check(text, internal):
    text = " ".join(text.split())
    assert ("PRIVATE-CANARY-9" in text) == internal
    assert "₹40,000" in text and "No online payments" in text
    assert "restaurant site" in text.lower() or "restaurant website" in text.lower()
    assert "Deferred · Add a menu page" in text
    assert text.index("target launch date") < text.index("features do you require")
    assert "leave for a later phase?" in text
    assert "Record written approval separately" in text
    if internal:
        assert "Sample · Restaurant" in text and "Support local bookings." not in text
    else:
        assert "Restaurant · Detailed project specification" in text
        assert "Deliverable 1" in text and "Deliverable 2" not in text
        assert text.count("Support local bookings.") == 180
        assert not re.search(r"\b[0-9a-f]{8}\b", text)


check((folder / "client.md").read_text(encoding="utf8"), False)
for stem in ("client", "print", "internal"):
    path = folder / (stem + ".pdf")
    assert path.read_bytes().startswith(b"%PDF-")
    pdf = PdfReader(path)
    # Browser print intentionally skips pdfmake's cover and table of contents.
    assert len(pdf.pages) >= (2 if stem == "print" else 3)
    check("\n".join(page.extract_text() for page in pdf.pages), stem == "internal")
    print(stem, len(pdf.pages), "pages verified")
