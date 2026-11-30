# scripts/build_figure_augmentations.py
import json

svg_map = {}

def svg_wrap(content):
    return f'<svg width="240" height="200" viewBox="0 0 240 200" xmlns="http://www.w3.org/2000/svg" style="background:#0f172a;border-radius:8px;display:block;margin:12px auto;">{content}</svg>'

# ==========================================
# 5.2.3 SQUARE FIGURES
# ==========================================

# 1. Square ABCD with side 12 cm and diagonal AC
svg_map["MH-9-MTH2-5-5.2.3-OSC-001"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="110" y="188" fill="#f59e0b" font-size="10" font-family="sans-serif">s = 12 cm</text>'
    '<text x="100" y="95" fill="#f43f5e" font-size="10" font-family="sans-serif">AC = ?</text>'
)

# 2. Square ABCD with diagonal 10*sqrt(2) cm
svg_map["MH-9-MTH2-5-5.2.3-OSC-002"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="75" y="105" fill="#f59e0b" font-size="10" font-family="sans-serif">d = 10\u221a2 cm</text>'
)

# 3. Square ABCD with diagonals intersecting at O, OA = 6 cm
svg_map["MH-9-MTH2-5-5.2.3-OSC-003"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="55" y1="40" x2="185" y2="170" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="100" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="70" y="145" fill="#f59e0b" font-size="10" font-family="sans-serif">OA = 6 cm</text>'
)

# 4. Square ABCD, diagonal AC, angle BAC
svg_map["MH-9-MTH2-5-5.2.3-OSC-004"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5"/>'
    '<path d="M 85,170 A 30 30 0 0 0 76,149" fill="none" stroke="#f59e0b" stroke-width="1.5"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="88" y="160" fill="#f59e0b" font-size="10" font-family="sans-serif">\u2220BAC = ?</text>'
)

# 5. Square ABCD, Area = 72 cm^2, diagonal d
svg_map["MH-9-MTH2-5-5.2.3-OSC-005"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="90" y="115" fill="#38bdf8" font-size="11" font-family="sans-serif">Area = 72 cm\u00b2</text>'
    '<text x="110" y="85" fill="#f59e0b" font-size="10" font-family="sans-serif">d = ?</text>'
)

# 6. Square ABCD, center O, OA = 7 cm, diagonal BD = ?
svg_map["MH-9-MTH2-5-5.2.3-OSC-006"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="55" y1="40" x2="185" y2="170" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="65" y="145" fill="#f59e0b" font-size="10" font-family="sans-serif">OA = 7 cm</text>'
    '<text x="135" y="145" fill="#38bdf8" font-size="10" font-family="sans-serif">BD = ?</text>'
)

# 7. Square ABCD with diagonal = 16 cm
svg_map["MH-9-MTH2-5-5.2.3-OSC-007"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="85" y="110" fill="#f59e0b" font-size="10" font-family="sans-serif">AC = 16 cm</text>'
    '<text x="100" y="145" fill="#38bdf8" font-size="10" font-family="sans-serif">Area = ?</text>'
)

# 9. Square ABCD, triangle AOB shaded
svg_map["MH-9-MTH2-5-5.2.3-OSC-009"] = svg_wrap(
    '<polygon points="55,170 185,170 120,105" fill="#38bdf8" fill-opacity="0.25"/>'
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="55" y1="40" x2="185" y2="170" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="95" y="150" fill="#38bdf8" font-size="10" font-weight="bold" font-family="sans-serif">\u25b3AOB</text>'
)

# 11. Square ABCD, AC = 3x - 4, BD = x + 12
svg_map["MH-9-MTH2-5-5.2.3-OSC-011"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="55" y1="40" x2="185" y2="170" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="70" y="90" fill="#f59e0b" font-size="10" font-family="sans-serif">AC = 3x - 4</text>'
    '<text x="110" y="150" fill="#38bdf8" font-size="10" font-family="sans-serif">BD = x + 12</text>'
)

# 14. Square ABCD, AC = 8 cm, perimeter of triangle AOB
svg_map["MH-9-MTH2-5-5.2.3-OSC-014"] = svg_wrap(
    '<polygon points="55,170 185,170 120,105" fill="#f43f5e" fill-opacity="0.2"/>'
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="55" y1="40" x2="185" y2="170" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="80" y="80" fill="#f59e0b" font-size="10" font-family="sans-serif">AC = 8 cm</text>'
)

# 16. Square ABCD, OA = 2y - 1, OB = y + 5
svg_map["MH-9-MTH2-5-5.2.3-OSC-016"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="55" y1="40" x2="185" y2="170" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="60" y="145" fill="#f59e0b" font-size="9" font-family="sans-serif">OA = 2y - 1</text>'
    '<text x="135" y="145" fill="#38bdf8" font-size="9" font-family="sans-serif">OB = y + 5</text>'
)

# 20. Square ABCD, E is midpoint of BC, segment AE
svg_map["MH-9-MTH2-5-5.2.3-OSC-020"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="105" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="185" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="192" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">E</text>'
    '<text x="100" y="150" fill="#f59e0b" font-size="10" font-family="sans-serif">AE = ?</text>'
)

# 21. Square ABCD inscribed in circle
svg_map["MH-9-MTH2-5-5.2.3-OSC-021"] = svg_wrap(
    '<circle cx="120" cy="105" r="65" fill="none" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<rect x="74" y="59" width="92" height="92" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="105" x2="166" y2="59" stroke="#f59e0b" stroke-width="1.5"/>'
    '<circle cx="120" cy="105" r="2.5" fill="#f8fafc"/>'
    '<text x="60" y="158" fill="#f8fafc" font-size="10" font-family="sans-serif">A</text>'
    '<text x="172" y="158" fill="#f8fafc" font-size="10" font-family="sans-serif">B</text>'
    '<text x="172" y="55" fill="#f8fafc" font-size="10" font-family="sans-serif">C</text>'
    '<text x="60" y="55" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="135" y="80" fill="#f59e0b" font-size="10" font-family="sans-serif">R = 7 cm</text>'
)

# 22. Square ABCD circumscribed about circle
svg_map["MH-9-MTH2-5-5.2.3-OSC-022"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<circle cx="120" cy="105" r="65" fill="none" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f59e0b" stroke-width="1.5"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="105" fill="#f59e0b" font-size="10" font-family="sans-serif">r = 5 cm</text>'
)

# 23. Square ABCD, AC = 18 cm, distance from B to AC (altitude BO)
svg_map["MH-9-MTH2-5-5.2.3-OSC-023"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="55" y1="170" x2="185" y2="40" stroke="#f43f5e" stroke-width="1.5"/>'
    '<line x1="185" y1="170" x2="120" y2="105" stroke="#f59e0b" stroke-width="2"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="110" y="100" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="80" y="75" fill="#f43f5e" font-size="10" font-family="sans-serif">AC = 18 cm</text>'
    '<text x="145" y="145" fill="#f59e0b" font-size="10" font-family="sans-serif">BO \u22a5 AC</text>'
)

# 25. Square ABCD, midpoints M of AB and N of AD joined
svg_map["MH-9-MTH2-5-5.2.3-OSC-025"] = svg_wrap(
    '<rect x="55" y="40" width="130" height="130" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="170" x2="55" y2="105" stroke="#f59e0b" stroke-width="2"/>'
    '<line x1="185" y1="170" x2="55" y2="40" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="170" r="3" fill="#f8fafc"/>'
    '<circle cx="55" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="40" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="192" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="192" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="40" y="38" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="118" y="185" fill="#f8fafc" font-size="10" font-family="sans-serif">M</text>'
    '<text x="40" y="108" fill="#f8fafc" font-size="10" font-family="sans-serif">N</text>'
    '<text x="68" y="150" fill="#f59e0b" font-size="10" font-family="sans-serif">MN = 5 cm</text>'
)

# ==========================================
# 5.3.1 MIDPOINT THEOREM FIGURES
# ==========================================

# 1. Triangle ABC, P and Q midpoints of AB and AC, BC = 18 cm
svg_map["MH-9-MTH2-5-5.3.1-OSC-126"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="62" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">P</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">Q</text>'
    '<text x="110" y="182" fill="#f59e0b" font-size="10" font-family="sans-serif">BC = 18 cm</text>'
    '<text x="110" y="92" fill="#f43f5e" font-size="10" font-family="sans-serif">PQ = ?</text>'
)

# 2. Triangle ABC, sides 12, 16, 20 cm, medial triangle
svg_map["MH-9-MTH2-5-5.3.1-OSC-127"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<polygon points="80,100 160,100 120,165" fill="#f43f5e" fill-opacity="0.2" stroke="#f43f5e" stroke-width="1.5"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="120" cy="165" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="50" y="95" fill="#38bdf8" font-size="9" font-family="sans-serif">12 cm</text>'
    '<text x="175" y="95" fill="#38bdf8" font-size="9" font-family="sans-serif">20 cm</text>'
    '<text x="110" y="182" fill="#38bdf8" font-size="9" font-family="sans-serif">16 cm</text>'
)

# 3. Triangle ABC, angle AED = 62 deg
svg_map["MH-9-MTH2-5-5.3.1-OSC-128"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="65" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">E</text>'
    '<text x="135" y="92" fill="#f59e0b" font-size="10" font-family="sans-serif">62\u00b0</text>'
)

# 4. Triangle ABC with 4 medial triangles
svg_map["MH-9-MTH2-5-5.3.1-OSC-129"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<polygon points="80,100 160,100 120,165" fill="none" stroke="#f43f5e" stroke-width="1.5"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="120" cy="165" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="65" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">E</text>'
    '<text x="118" y="180" fill="#f8fafc" font-size="10" font-family="sans-serif">F</text>'
    '<text x="100" y="130" fill="#38bdf8" font-size="10" font-family="sans-serif">Area = 64</text>'
)

# 5. Triangle ABC, PQ = 3x - 1, BC = 4x + 6
svg_map["MH-9-MTH2-5-5.3.1-OSC-130"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="62" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">P</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">Q</text>'
    '<text x="95" y="92" fill="#f43f5e" font-size="9" font-family="sans-serif">3x - 1</text>'
    '<text x="100" y="182" fill="#f59e0b" font-size="9" font-family="sans-serif">4x + 6</text>'
)

# 6. Quadrilateral ABCD, diagonal AC = 26 cm, midsegment PQ
svg_map["MH-9-MTH2-5-5.3.1-OSC-131"] = svg_wrap(
    '<polygon points="40,120 100,40 200,80 160,170" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="40" y1="120" x2="200" y2="80" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="70" y1="80" x2="150" y2="60" stroke="#f59e0b" stroke-width="2"/>'
    '<circle cx="70" cy="80" r="3" fill="#f8fafc"/>'
    '<circle cx="150" cy="60" r="3" fill="#f8fafc"/>'
    '<text x="25" y="125" fill="#f8fafc" font-size="10" font-family="sans-serif">A</text>'
    '<text x="95" y="32" fill="#f8fafc" font-size="10" font-family="sans-serif">B</text>'
    '<text x="208" y="82" fill="#f8fafc" font-size="10" font-family="sans-serif">C</text>'
    '<text x="165" y="180" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="62" y="70" fill="#f8fafc" font-size="10" font-family="sans-serif">P</text>'
    '<text x="152" y="52" fill="#f8fafc" font-size="10" font-family="sans-serif">Q</text>'
    '<text x="110" y="115" fill="#f43f5e" font-size="9" font-family="sans-serif">AC = 26 cm</text>'
)

# 7. Triangle ABC, midpoints D, E and midpoints M, N
svg_map["MH-9-MTH2-5-5.3.1-OSC-132"] = svg_wrap(
    '<polygon points="120,30 40,170 200,170" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#38bdf8" stroke-width="1.5"/>'
    '<line x1="100" y1="65" x2="140" y2="65" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="100" cy="65" r="2.5" fill="#f8fafc"/>'
    '<circle cx="140" cy="65" r="2.5" fill="#f8fafc"/>'
    '<text x="115" y="22" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="175" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="65" y="105" fill="#f8fafc" font-size="9" font-family="sans-serif">D</text>'
    '<text x="168" y="105" fill="#f8fafc" font-size="9" font-family="sans-serif">E</text>'
    '<text x="85" y="65" fill="#f8fafc" font-size="9" font-family="sans-serif">M</text>'
    '<text x="145" y="65" fill="#f8fafc" font-size="9" font-family="sans-serif">N</text>'
)

# 8. Quadrilateral ABCD with Varignon parallelogram
svg_map["MH-9-MTH2-5-5.3.1-OSC-133"] = svg_wrap(
    '<polygon points="40,110 110,40 200,90 150,170" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="2,2"/>'
    '<polygon points="75,75 155,65 175,130 95,140" fill="#f43f5e" fill-opacity="0.2" stroke="#f43f5e" stroke-width="2"/>'
    '<line x1="40" y1="110" x2="200" y2="90" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="3,3"/>'
    '<line x1="110" y1="40" x2="150" y2="170" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="3,3"/>'
    '<text x="25" y="115" fill="#f8fafc" font-size="10" font-family="sans-serif">A</text>'
    '<text x="105" y="32" fill="#f8fafc" font-size="10" font-family="sans-serif">B</text>'
    '<text x="208" y="95" fill="#f8fafc" font-size="10" font-family="sans-serif">C</text>'
    '<text x="150" y="185" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="85" y="110" fill="#f43f5e" font-size="9" font-family="sans-serif">d1=18, d2=24</text>'
)

# 9. Triangle PQR, midpoints M and N
svg_map["MH-9-MTH2-5-5.3.1-OSC-136"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">P</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">Q</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">R</text>'
    '<text x="62" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">M</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">N</text>'
    '<text x="100" y="90" fill="#f59e0b" font-size="9" font-family="sans-serif">\u25b3PMN</text>'
)

# 10. Triangle ABC, fraction of area ADE vs ABC
svg_map["MH-9-MTH2-5-5.3.1-OSC-137"] = svg_wrap(
    '<polygon points="120,35 80,100 160,100" fill="#38bdf8" fill-opacity="0.25"/>'
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="65" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">E</text>'
    '<text x="105" y="75" fill="#38bdf8" font-size="10" font-family="sans-serif">Area ?</text>'
)

# 11. Triangle ABC, DE = 7 cm, find DE + BC
svg_map["MH-9-MTH2-5-5.3.1-OSC-140"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="65" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">E</text>'
    '<text x="100" y="92" fill="#f43f5e" font-size="10" font-family="sans-serif">DE = 7 cm</text>'
    '<text x="110" y="182" fill="#f59e0b" font-size="10" font-family="sans-serif">BC = ?</text>'
)

# 12. Right triangle ABC, B = 90 deg, AB = 6, BC = 8
svg_map["MH-9-MTH2-5-5.3.1-OSC-142"] = svg_wrap(
    '<polygon points="50,45 50,165 190,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<polyline points="50,150 65,150 65,165" fill="none" stroke="#f8fafc" stroke-width="1.2"/>'
    '<line x1="50" y1="105" x2="120" y2="105" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="50" cy="105" r="3" fill="#f8fafc"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="45" y="35" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="35" y="172" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="195" y="172" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="35" y="108" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="125" y="105" fill="#f8fafc" font-size="10" font-family="sans-serif">E</text>'
    '<text x="25" y="80" fill="#38bdf8" font-size="9" font-family="sans-serif">6</text>'
    '<text x="110" y="180" fill="#38bdf8" font-size="9" font-family="sans-serif">8</text>'
)

# 13. Quadrilateral ABCD, Varignon PQRS
svg_map["MH-9-MTH2-5-5.3.1-OSC-143"] = svg_wrap(
    '<polygon points="40,110 110,40 200,90 150,170" fill="none" stroke="#38bdf8" stroke-width="1.5"/>'
    '<polygon points="75,75 155,65 175,130 95,140" fill="#38bdf8" fill-opacity="0.2" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="75" cy="75" r="2.5" fill="#f8fafc"/>'
    '<circle cx="155" cy="65" r="2.5" fill="#f8fafc"/>'
    '<circle cx="175" cy="130" r="2.5" fill="#f8fafc"/>'
    '<circle cx="95" cy="140" r="2.5" fill="#f8fafc"/>'
    '<text x="25" y="115" fill="#f8fafc" font-size="10" font-family="sans-serif">A</text>'
    '<text x="105" y="32" fill="#f8fafc" font-size="10" font-family="sans-serif">B</text>'
    '<text x="208" y="95" fill="#f8fafc" font-size="10" font-family="sans-serif">C</text>'
    '<text x="150" y="185" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="65" y="70" fill="#f43f5e" font-size="9" font-family="sans-serif">P</text>'
    '<text x="162" y="62" fill="#f43f5e" font-size="9" font-family="sans-serif">Q</text>'
    '<text x="180" y="140" fill="#f43f5e" font-size="9" font-family="sans-serif">R</text>'
    '<text x="82" y="150" fill="#f43f5e" font-size="9" font-family="sans-serif">S</text>'
)

# 14. Isosceles triangle ABC, AB = AC = 13, BC = 10
svg_map["MH-9-MTH2-5-5.3.1-OSC-145"] = svg_wrap(
    '<polygon points="120,35 50,165 190,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="85" y1="100" x2="155" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="85" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="155" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="35" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="195" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="70" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="162" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">E</text>'
    '<text x="50" y="90" fill="#38bdf8" font-size="9" font-family="sans-serif">13</text>'
    '<text x="165" y="90" fill="#38bdf8" font-size="9" font-family="sans-serif">13</text>'
    '<text x="110" y="180" fill="#f59e0b" font-size="9" font-family="sans-serif">BC = 10</text>'
)

# 15. Triangle ABC, DE = x + 5, BC = 3x + 2
svg_map["MH-9-MTH2-5-5.3.1-OSC-146"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="65" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">E</text>'
    '<text x="95" y="92" fill="#f43f5e" font-size="9" font-family="sans-serif">x + 5</text>'
    '<text x="100" y="182" fill="#f59e0b" font-size="9" font-family="sans-serif">3x + 2</text>'
)

# 16. Triangle ABC, BC = 11.4 cm
svg_map["MH-9-MTH2-5-5.3.1-OSC-150"] = svg_wrap(
    '<polygon points="120,35 40,165 200,165" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="80" y1="100" x2="160" y2="100" stroke="#f43f5e" stroke-width="2"/>'
    '<circle cx="80" cy="100" r="3" fill="#f8fafc"/>'
    '<circle cx="160" cy="100" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="25" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="205" y="170" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="65" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">D</text>'
    '<text x="168" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">E</text>'
    '<text x="100" y="182" fill="#f59e0b" font-size="10" font-family="sans-serif">BC = 11.4 cm</text>'
    '<text x="110" y="92" fill="#f43f5e" font-size="10" font-family="sans-serif">DE = ?</text>'
)

# ==========================================
# 5.2.2 RHOMBUS FIGURES
# ==========================================

# 1. Rhombus ABCD, side = 26 cm, AC = 48 cm, find BD
svg_map["MH-9-MTH2-5-5.2.2-OSC-219"] = svg_wrap(
    '<polygon points="120,35 200,105 120,175 40,105" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="35" x2="120" y2="175" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="40" y1="105" x2="200" y2="105" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="205" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="115" y="190" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="25" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="160" y="65" fill="#38bdf8" font-size="10" font-family="sans-serif">s = 26</text>'
    '<text x="75" y="130" fill="#f59e0b" font-size="10" font-family="sans-serif">AC = 48</text>'
)

# 2. Rhombus ABCD, diagonals 16 cm and 12 cm
svg_map["MH-9-MTH2-5-5.2.2-OSC-220"] = svg_wrap(
    '<polygon points="120,40 190,105 120,170 50,105" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="40" x2="120" y2="170" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="50" y1="105" x2="190" y2="105" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="115" y="30" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="195" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="115" y="185" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="35" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="70" y="125" fill="#f59e0b" font-size="9" font-family="sans-serif">d1=16, d2=12</text>'
)

# 3. Rhombus ABCD, diagonals 24 cm and 18 cm, Area
svg_map["MH-9-MTH2-5-5.2.2-OSC-221"] = svg_wrap(
    '<polygon points="120,35 195,105 120,175 45,105" fill="#38bdf8" fill-opacity="0.15" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="35" x2="120" y2="175" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="45" y1="105" x2="195" y2="105" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="200" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="115" y="190" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="30" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="75" y="125" fill="#f59e0b" font-size="9" font-family="sans-serif">24 cm &times; 18 cm</text>'
)

# 4. Rhombus ABCD, perimeter = 52 cm, diagonal = 10 cm
svg_map["MH-9-MTH2-5-5.2.2-OSC-222"] = svg_wrap(
    '<polygon points="120,40 190,105 120,170 50,105" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="40" x2="120" y2="170" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<line x1="50" y1="105" x2="190" y2="105" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3,3"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="115" y="30" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="195" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="115" y="185" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="35" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="125" y="98" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="155" y="65" fill="#38bdf8" font-size="9" font-family="sans-serif">P = 52 cm</text>'
    '<text x="65" y="120" fill="#f59e0b" font-size="9" font-family="sans-serif">d1 = 10 cm</text>'
)

# 5. Rhombus ABCD, angle AOB
svg_map["MH-9-MTH2-5-5.2.2-OSC-223"] = svg_wrap(
    '<polygon points="120,35 200,105 120,175 40,105" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="35" x2="120" y2="175" stroke="#f43f5e" stroke-width="1.5"/>'
    '<line x1="40" y1="105" x2="200" y2="105" stroke="#f43f5e" stroke-width="1.5"/>'
    '<polyline points="120,95 130,95 130,105" fill="none" stroke="#f8fafc" stroke-width="1.2"/>'
    '<circle cx="120" cy="105" r="3" fill="#f8fafc"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="205" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="115" y="190" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="25" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="135" y="95" fill="#f8fafc" font-size="10" font-family="sans-serif">O</text>'
    '<text x="135" y="130" fill="#f59e0b" font-size="10" font-family="sans-serif">\u2220AOB = ?</text>'
)

# 6. Rhombus ABCD, angle CAB = 35 deg
svg_map["MH-9-MTH2-5-5.2.2-OSC-224"] = svg_wrap(
    '<polygon points="120,35 200,105 120,175 40,105" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="35" x2="120" y2="175" stroke="#f43f5e" stroke-width="1.5"/>'
    '<path d="M 120,60 A 25 25 0 0 0 135,48" fill="none" stroke="#f59e0b" stroke-width="1.5"/>'
    '<text x="115" y="25" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="205" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="115" y="190" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="25" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="138" y="55" fill="#f59e0b" font-size="10" font-family="sans-serif">35\u00b0</text>'
    '<text x="165" y="130" fill="#38bdf8" font-size="10" font-family="sans-serif">\u2220ABC = ?</text>'
)

# 7. Rhombus ABCD, angle 60 deg, side 8 cm, shorter diagonal AC
svg_map["MH-9-MTH2-5-5.2.2-OSC-225"] = svg_wrap(
    '<polygon points="120,45 195,105 120,165 45,105" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="120" y1="45" x2="120" y2="165" stroke="#f59e0b" stroke-width="2"/>'
    '<text x="115" y="35" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="200" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="115" y="180" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="30" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="160" y="70" fill="#38bdf8" font-size="10" font-family="sans-serif">s = 8 cm</text>'
    '<text x="45" y="95" fill="#f59e0b" font-size="10" font-family="sans-serif">60\u00b0</text>'
    '<text x="125" y="110" fill="#f59e0b" font-size="10" font-family="sans-serif">AC = ?</text>'
)

# 8. Rhombus ABCD, angle 60 deg, side 10 cm, longer diagonal BD
svg_map["MH-9-MTH2-5-5.2.2-OSC-226"] = svg_wrap(
    '<polygon points="120,45 205,105 120,165 35,105" fill="none" stroke="#38bdf8" stroke-width="2"/>'
    '<line x1="35" y1="105" x2="205" y2="105" stroke="#f59e0b" stroke-width="2"/>'
    '<text x="115" y="35" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">A</text>'
    '<text x="210" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">B</text>'
    '<text x="115" y="180" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">C</text>'
    '<text x="20" y="110" fill="#f8fafc" font-size="11" font-weight="bold" font-family="sans-serif">D</text>'
    '<text x="165" y="70" fill="#38bdf8" font-size="10" font-family="sans-serif">s = 10 cm</text>'
    '<text x="115" y="125" fill="#f59e0b" font-size="10" font-family="sans-serif">BD = ?</text>'
)

with open('scripts/figure_augmentations.json', 'w') as f:
    json.dump(svg_map, f, indent=2)

print(f"Generated {len(svg_map)} figure augmentations successfully.")
