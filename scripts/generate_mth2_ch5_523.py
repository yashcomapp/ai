# scripts/generate_mth2_ch5_523.py
# Generates 65 questions for MH-9-MTH2-5-5.2.3: Diagonals of square are congruent and perpendicular bisectors
# (35 exam, 20 practice, 10 foundation)
import json

def make_q(tc, subtopic, vault, diff, text, opts, ans, s1, s2, s3):
    options = [{'id': l, 'text': str(t), 'isCorrect': (l == ans)} for l, t in zip(['A', 'B', 'C', 'D'], opts)]
    sol = f"**Step 1: Conceptual Principle:** {s1}\n\n**Step 2: Detailed Calculation / Proof:** {s2}\n\n**Step 3: Verification & Distractor Analysis:** {s3}"
    return {
        'boardCode': 'MH',
        'board': 'Maharashtra Board',
        'class': '9',
        'subjectCode': 'MTH2',
        'subject': 'Mathematics Part - 2 (Geometry)',
        'chapterNumber': 5,
        'chapterName': 'Quadrilaterals',
        'topicCode': tc,
        'topic': subtopic,
        'subtopic': subtopic,
        'type': 'OSC',
        'difficulty': diff,
        'marks': 4,
        'vault': vault,
        'isPractice': (vault == 'practice'),
        'isExam': (vault == 'exam'),
        'isFoundation': (vault == 'foundation'),
        'text': text,
        'options': options,
        'correctAnswer': ans,
        'solution': sol,
        'explanation': sol
    }

TC = 'MH-9-MTH2-5-5.2.3'
NAME = 'Diagonals of square are congruent and perpendicular bisectors'
qs = []

# 35 Exam questions
e = [
    ("The length of each side of a square is \\(12\\text{ cm}\\). What is the exact length of its diagonal?",
     ["\\(12\\text{ cm}\\)", "\\(12\\sqrt{2}\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(12\\sqrt{3}\\text{ cm}\\)"], "B",
     "The diagonal of a square of side \\(s\\) is given by \\(d = s\\sqrt{2}\\).",
     "\\(d = \\sqrt{s^2 + s^2} = \\sqrt{12^2 + 12^2} = \\sqrt{288} = 12\\sqrt{2}\\text{ cm}\\).",
     "Option B is \\(12\\sqrt{2}\\text{ cm}\\)."),

    ("If the diagonal of a square is \\(10\\sqrt{2}\\text{ cm}\\), find the perimeter of the square.",
     ["\\(20\\text{ cm}\\)", "\\(30\\text{ cm}\\)", "\\(40\\text{ cm}\\)", "\\(50\\text{ cm}\\)"], "C",
     "Side \\(s = \\frac{d}{\\sqrt{2}}\\), and perimeter \\(P = 4s\\).",
     "\\(s = \\frac{10\\sqrt{2}}{\\sqrt{2}} = 10\\text{ cm}\\). Perimeter \\(P = 4 \\times 10 = 40\\text{ cm}\\).",
     "Option C is \\(40\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonals intersect at \\(O\\). If the distance from \\(O\\) to each of the four vertices is \\(6\\text{ cm}\\), what is the area of square \\(ABCD\\)?",
     ["\\(36\\text{ cm}^2\\)", "\\(48\\text{ cm}^2\\)", "\\(72\\text{ cm}^2\\)", "\\(144\\text{ cm}^2\\)"], "C",
     "The distance from center \\(O\\) to a vertex is the semi-diagonal \\(\\frac{d}{2} = 6\\text{ cm}\\), so diagonal \\(d = 12\\text{ cm}\\).",
     "Area of the square is \\(\\frac{1}{2} d^2 = \\frac{1}{2}(12^2) = \\frac{144}{2} = 72\\text{ cm}^2\\).",
     "Option C is \\(72\\text{ cm}^2\\)."),

    ("In square \\(ABCD\\), diagonal \\(AC\\) makes an angle with side \\(AB\\). What is the measure of \\(\\angle BAC\\)?",
     ["\\(30^\\circ\\)", "\\(45^\\circ\\)", "\\(60^\\circ\\)", "\\(90^\\circ\\)"], "B",
     "A diagonal of a square bisects the \\(90^\\circ\\) corner angle.",
     "\\(\\angle BAC = \\frac{90^\\circ}{2} = 45^\\circ\\).",
     "Option B is \\(45^\\circ\\)."),

    ("The area of a square is \\(72\\text{ cm}^2\\). What is the length of its diagonal?",
     ["\\(6\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(14\\text{ cm}\\)"], "C",
     "The area of a square in terms of diagonal \\(d\\) is \\(\\frac{1}{2} d^2\\).",
     "\\(\\frac{1}{2} d^2 = 72 \\implies d^2 = 144 \\implies d = 12\\text{ cm}\\).",
     "Option C is \\(12\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonals intersect at \\(O\\). If \\(OA = 7\\text{ cm}\\), what is the full length of diagonal \\(BD\\)?",
     ["\\(7\\text{ cm}\\)", "\\(10.5\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(21\\text{ cm}\\)"], "C",
     "Diagonals of a square are congruent and bisect each other: \\(BD = AC = 2 \\times OA\\).",
     "\\(BD = 2 \\times 7 = 14\\text{ cm}\\).",
     "Option C is \\(14\\text{ cm}\\)."),

    ("The diagonal of a square is \\(16\\text{ cm}\\). What is the area of the square?",
     ["\\(64\\text{ cm}^2\\)", "\\(128\\text{ cm}^2\\)", "\\(196\\text{ cm}^2\\)", "\\(256\\text{ cm}^2\\)"], "B",
     "\\(\\text{Area} = \\frac{1}{2} d^2\\).",
     "\\(\\text{Area} = \\frac{1}{2}(16^2) = \\frac{1}{2}(256) = 128\\text{ cm}^2\\).",
     "Option B is \\(128\\text{ cm}^2\\)."),

    ("Which statement is FALSE regarding the diagonals of a square?",
     ["They are equal in length",
      "They bisect each other at \\(90^\\circ\\)",
      "They are parallel to each other",
      "They bisect the opposite angles of the square"], "C",
     "Diagonals of a square intersect and are perpendicular, never parallel.",
     "The diagonals cross each other at right angles at the center \\(O\\), so they cannot be parallel lines.",
     "Option C is the false statement."),

    ("In square \\(ABCD\\), diagonals meet at \\(O\\). What type of triangle is \\(\\triangle AOB\\)?",
     ["Equilateral triangle", "Isosceles right-angled triangle", "Scalene acute triangle", "Obtuse isosceles triangle"], "B",
     "\\(OA = OB\\) and \\(\\angle AOB = 90^\\circ\\).",
     "Since \\(OA = OB\\) and the angle between them is \\(90^\\circ\\), \\(\\triangle AOB\\) is an isosceles right-angled triangle.",
     "Option B is an isosceles right-angled triangle."),

    ("If the perimeter of a square is \\(32\\sqrt{2}\\text{ cm}\\), what is the length of its diagonal?",
     ["\\(8\\text{ cm}\\)", "\\(16\\text{ cm}\\)", "\\(16\\sqrt{2}\\text{ cm}\\)", "\\(32\\text{ cm}\\)"], "B",
     "Side \\(s = \\frac{P}{4}\\), and diagonal \\(d = s\\sqrt{2}\\).",
     "\\(s = \\frac{32\\sqrt{2}}{4} = 8\\sqrt{2}\\text{ cm}\\). Then \\(d = (8\\sqrt{2})\\sqrt{2} = 8 \\times 2 = 16\\text{ cm}\\).",
     "Option B is \\(16\\text{ cm}\\)."),

    ("In square \\(ABCD\\), \\(AC = 3x - 4\\) and \\(BD = x + 12\\). Find the value of \\(x\\).",
     ["\\(6\\)", "\\(7\\)", "\\(8\\)", "\\(9\\)"], "C",
     "Diagonals of a square are congruent: \\(AC = BD\\).",
     "\\(3x - 4 = x + 12 \\implies 2x = 16 \\implies x = 8\\).",
     "Option C is \\(8\\)."),

    ("If the length of the diagonal of a square is increased from \\(10\\text{ cm}\\) to \\(14\\text{ cm}\\), what is the increase in the area of the square?",
     ["\\(24\\text{ cm}^2\\)", "\\(48\\text{ cm}^2\\)", "\\(96\\text{ cm}^2\\)", "\\(98\\text{ cm}^2\\)"], "B",
     "Area of a square in terms of diagonal is \\(\\frac{1}{2} d^2\\).",
     "\\(\\text{Area}_1 = \\frac{1}{2}(10^2) = 50\\text{ cm}^2\\), and \\(\\text{Area}_2 = \\frac{1}{2}(14^2) = 98\\text{ cm}^2\\). The increase is \\(98 - 50 = 48\\text{ cm}^2\\).",
     "Option B is \\(48\\text{ cm}^2\\)."),

    ("In square \\(ABCD\\), diagonals intersect at \\(O\\). If point \\(M\\) lies on diagonal \\(AC\\) such that \\(AM = 3\\text{ cm}\\) and \\(MC = 9\\text{ cm}\\), what is the distance from \\(M\\) to the center \\(O\\)?",
     ["\\(2\\text{ cm}\\)", "\\(3\\text{ cm}\\)", "\\(4.5\\text{ cm}\\)", "\\(6\\text{ cm}\\)"], "B",
     "The center \\(O\\) is the midpoint of diagonal \\(AC\\).",
     "Total length \\(AC = AM + MC = 3 + 9 = 12\\text{ cm}\\). The midpoint \\(O\\) is at distance \\(OA = \\frac{12}{2} = 6\\text{ cm}\\) from \\(A\\). Thus \\(OM = OA - AM = 6 - 3 = 3\\text{ cm}\\).",
     "Option B is \\(3\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonal \\(AC = 8\\text{ cm}\\). What is the perimeter of \\(\\triangle AOB\\), where \\(O\\) is the center?",
     ["\\(8 + 4\\sqrt{2}\\text{ cm}\\)", "\\(8 + 8\\sqrt{2}\\text{ cm}\\)", "\\(16\\text{ cm}\\)", "\\(4 + 8\\sqrt{2}\\text{ cm}\\)"], "A",
     "\\(OA = OB = \\frac{1}{2}AC = 4\\text{ cm}\\), and side \\(AB = \\frac{AC}{\\sqrt{2}} = 4\\sqrt{2}\\text{ cm}\\).",
     "Perimeter of \\(\\triangle AOB = OA + OB + AB = 4 + 4 + 4\\sqrt{2} = 8 + 4\\sqrt{2}\\text{ cm}\\).",
     "Option A is \\(8 + 4\\sqrt{2}\\text{ cm}\\)."),

    ("If the diagonal of a square is increased by \\(20\\%\\), by what percentage does the area of the square increase?",
     ["\\(20\\%\\)", "\\(40\\%\\)", "\\(44\\%\\)", "\\(48\\%\\)"], "C",
     "\\(\\text{Area} \\propto d^2\\).",
     "\\(d_{\\text{new}} = 1.2 d \\implies \\text{Area}_{\\text{new}} = (1.2)^2 \\text{Area} = 1.44 \\text{Area}\\), which is a \\(44\\%\\) increase.",
     "Option C is \\(44\\%\\)."),

    ("In square \\(ABCD\\), diagonals intersect at \\(O\\). If \\(OA = 2y - 1\\) and \\(OB = y + 5\\), determine the length of side \\(AB\\).",
     ["\\(6\\sqrt{2}\\text{ units}\\)", "\\(11\\sqrt{2}\\text{ units}\\)", "\\(12\\sqrt{2}\\text{ units}\\)", "\\(22\\text{ units}\\)"], "B",
     "\\(OA = OB\\) in a square, and \\(AB = OA\\sqrt{2}\\).",
     "\\(2y - 1 = y + 5 \\implies y = 6\\). Thus \\(OA = 2(6) - 1 = 11\\). Therefore, \\(AB = 11\\sqrt{2}\\text{ units}\\).",
     "Option B is \\(11\\sqrt{2}\\text{ units}\\)."),

    ("What is the ratio of the perimeter of a square to the length of its diagonal?",
     ["\\(2\\sqrt{2}\\)", "\\(4\\sqrt{2}\\)", "\\(2\\)", "\\(\\sqrt{2}\\)"], "A",
     "\\(P = 4s\\) and \\(d = s\\sqrt{2}\\).",
     "\\(\\frac{P}{d} = \\frac{4s}{s\\sqrt{2}} = \\frac{4}{\\sqrt{2}} = 2\\sqrt{2}\\).",
     "Option A is \\(2\\sqrt{2}\\)."),

    ("The sum of the lengths of the two diagonals of a square is \\(28\\text{ cm}\\). What is the area of the square?",
     ["\\(49\\text{ cm}^2\\)", "\\(98\\text{ cm}^2\\)", "\\(196\\text{ cm}^2\\)", "\\(392\\text{ cm}^2\\)"], "B",
     "Diagonals are equal: \\(2d = 28 \\implies d = 14\\text{ cm}\\).",
     "\\(\\text{Area} = \\frac{1}{2} d^2 = \\frac{1}{2}(14^2) = \\frac{1}{2}(196) = 98\\text{ cm}^2\\).",
     "Option B is \\(98\\text{ cm}^2\\)."),

    ("In square \\(ABCD\\), side \\(s = 6\\text{ cm}\\). Points \\(P\\) and \\(Q\\) are midpoints of diagonals \\(AC\\) and \\(BD\\). What is the distance between \\(P\\) and \\(Q\\)?",
     ["\\(0\\text{ cm}\\)", "\\(3\\text{ cm}\\)", "\\(3\\sqrt{2}\\text{ cm}\\)", "\\(6\\text{ cm}\\)"], "A",
     "Diagonals of a square bisect each other at a single common center point.",
     "Both \\(P\\) and \\(Q\\) are the center \\(O\\) of the square. Hence the distance is \\(0\\text{ cm}\\).",
     "Option A is \\(0\\text{ cm}\\)."),

    ("In square \\(ABCD\\), \\(E\\) is the midpoint of side \\(BC\\). What is the length of segment \\(AE\\) if the side of the square is \\(8\\text{ cm}\\)?",
     ["\\(4\\sqrt{3}\\text{ cm}\\)", "\\(4\\sqrt{5}\\text{ cm}\\)", "\\(6\\sqrt{2}\\text{ cm}\\)", "\\(10\\text{ cm}\\)"], "B",
     "Apply Pythagoras theorem in right triangle \\(\\triangle ABE\\).",
     "\\(AB = 8\\text{ cm}\\) and \\(BE = 4\\text{ cm}\\). \\(AE = \\sqrt{8^2 + 4^2} = \\sqrt{64 + 16} = \\sqrt{80} = 4\\sqrt{5}\\text{ cm}\\).",
     "Option B is \\(4\\sqrt{5}\\text{ cm}\\)."),

    ("If a square is inscribed in a circle of radius \\(R = 7\\text{ cm}\\), what is the area of the square?",
     ["\\(49\\text{ cm}^2\\)", "\\(98\\text{ cm}^2\\)", "\\(147\\text{ cm}^2\\)", "\\(196\\text{ cm}^2\\)"], "B",
     "The diagonal of the inscribed square is the diameter of the circle: \\(d = 2R\\).",
     "\\(d = 2(7) = 14\\text{ cm}\\). \\(\\text{Area} = \\frac{1}{2} d^2 = \\frac{1}{2}(14^2) = 98\\text{ cm}^2\\).",
     "Option B is \\(98\\text{ cm}^2\\)."),

    ("If a square is circumscribed about a circle of radius \\(r = 5\\text{ cm}\\), what is the length of its diagonal?",
     ["\\(10\\text{ cm}\\)", "\\(10\\sqrt{2}\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(20\\text{ cm}\\)"], "B",
     "The side of the circumscribed square equals the diameter of the circle: \\(s = 2r\\).",
     "\\(s = 2(5) = 10\\text{ cm}\\). Diagonal \\(d = s\\sqrt{2} = 10\\sqrt{2}\\text{ cm}\\).",
     "Option B is \\(10\\sqrt{2}\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonal \\(AC\\) has length \\(18\\text{ cm}\\). What is the distance from vertex \\(B\\) to diagonal \\(AC\\)?",
     ["\\(4.5\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(9\\sqrt{2}\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "B",
     "The distance from vertex \\(B\\) to \\(AC\\) is the half-diagonal \\(OB\\).",
     "Since \\(BD \\perp AC\\) and \\(BD = AC = 18\\text{ cm}\\), the distance is \\(OB = \\frac{18}{2} = 9\\text{ cm}\\).",
     "Option B is \\(9\\text{ cm}\\)."),

    ("A square park of side \\(20\\text{ m}\\) has two cross paths running along its diagonals. What is the total length of the two diagonal paths combined?",
     ["\\(40\\text{ m}\\)", "\\(40\\sqrt{2}\\text{ m}\\)", "\\(80\\text{ m}\\)", "\\(60\\sqrt{2}\\text{ m}\\)"], "B",
     "Each diagonal has length \\(s\\sqrt{2}\\).",
     "Each diagonal is \\(20\\sqrt{2}\\text{ m}\\). Both paths combined measure \\(2 \\times 20\\sqrt{2} = 40\\sqrt{2}\\text{ m}\\).",
     "Option B is \\(40\\sqrt{2}\\text{ m}\\)."),

    ("In square \\(ABCD\\), the line joining the midpoints of \\(AB\\) and \\(AD\\) has length \\(5\\text{ cm}\\). What is the length of diagonal \\(BD\\)?",
     ["\\(5\\text{ cm}\\)", "\\(7.5\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(10\\sqrt{2}\\text{ cm}\\)"], "C",
     "By the Midpoint Theorem in \\(\\triangle ABD\\), the segment joining midpoints is parallel to \\(BD\\) and half its length.",
     "\\(BD = 2 \\times 5 = 10\\text{ cm}\\).",
     "Option C is \\(10\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonal \\(BD = 22\\text{ cm}\\). What is the area of triangle \\(\\triangle BCD\\)?",
     ["\\(60.5\\text{ cm}^2\\)", "\\(121\\text{ cm}^2\\)", "\\(242\\text{ cm}^2\\)", "\\(484\\text{ cm}^2\\)"], "B",
     "Diagonal \\(BD\\) divides the square into two congruent right-angled triangles.",
     "Total area \\(= \\frac{1}{2} d^2 = \\frac{1}{2}(22^2) = 242\\text{ cm}^2\\). Area of \\(\\triangle BCD = \\frac{1}{2}(242) = 121\\text{ cm}^2\\).",
     "Option B is \\(121\\text{ cm}^2\\)."),

    ("If the ratio of the diagonal of square \\(S_1\\) to square \\(S_2\\) is \\(3:5\\), what is the ratio of their areas?",
     ["\\(3:5\\)", "\\(6:10\\)", "\\(9:25\\)", "\\(27:125\\)"], "C",
     "The ratio of areas of similar figures is the square of the ratio of linear dimensions.",
     "\\(\\frac{\\text{Area}_1}{\\text{Area}_2} = \\left(\\frac{d_1}{d_2}\\right)^2 = \\left(\\frac{3}{5}\\right)^2 = \\frac{9}{25}\\).",
     "Option C is \\(9:25\\)."),

    ("In square \\(ABCD\\), \\(O\\) is the intersection of diagonals. If the coordinates are \\(A(0, 0)\\) and \\(C(4, 4)\\), what are the coordinates of \\(O\\)?",
     ["\\((1, 1)\\)", "\\((2, 2)\\)", "\\((2, 0)\\)", "\\((0, 2)\\)"], "B",
     "Center \\(O\\) is the midpoint of diagonal \\(AC\\).",
     "\\(O = \\left(\\frac{0+4}{2}, \\frac{0+4}{2}\\right) = (2, 2)\\).",
     "Option B is \\((2, 2)\\)."),

    ("In square \\(ABCD\\), diagonal \\(AC = 14\\sqrt{2}\\text{ cm}\\). What is the side length \\(AB\\)?",
     ["\\(7\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(14\\sqrt{2}\\text{ cm}\\)", "\\(28\\text{ cm}\\)"], "B",
     "\\(s = \\frac{d}{\\sqrt{2}}\\).",
     "\\(s = \\frac{14\\sqrt{2}}{\\sqrt{2}} = 14\\text{ cm}\\).",
     "Option B is \\(14\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonals intersect at \\(O\\). If \\(\\angle AOD = (5k - 10)^\\circ\\), what is the value of \\(k\\)?",
     ["\\(16\\)", "\\(18\\)", "\\(20\\)", "\\(22\\)"], "C",
     "Diagonals of a square are perpendicular: \\(\\angle AOD = 90^\\circ\\).",
     "\\(5k - 10 = 90 \\implies 5k = 100 \\implies k = 20\\).",
     "Option C is \\(20\\)."),

    ("What fraction of the total area of square \\(ABCD\\) is occupied by \\(\\triangle AOB\\), where \\(O\\) is the center?",
     ["\\(\\frac{1}{2}\\)", "\\(\\frac{1}{3}\\)", "\\(\\frac{1}{4}\\)", "\\(\\frac{1}{8}\\)"], "C",
     "The diagonals divide the square into four congruent triangles of equal area.",
     "\\(\\text{Area}(\\triangle AOB) = \\frac{1}{4}\\text{Area}(ABCD)\\).",
     "Option C is \\(\\frac{1}{4}\\)."),

    ("In square \\(ABCD\\), \\(AC = 30\\text{ cm}\\). What is the perimeter of the square?",
     ["\\(30\\sqrt{2}\\text{ cm}\\)", "\\(60\\sqrt{2}\\text{ cm}\\)", "\\(60\\text{ cm}\\)", "\\(120\\text{ cm}\\)"], "B",
     "Side \\(s = \\frac{30}{\\sqrt{2}} = 15\\sqrt{2}\\text{ cm}\\), so \\(P = 4s\\).",
     "\\(P = 4(15\\sqrt{2}) = 60\\sqrt{2}\\text{ cm}\\).",
     "Option B is \\(60\\sqrt{2}\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonal \\(BD\\) is drawn. A line through \\(A\\) perpendicular to \\(BD\\) passes through which point?",
     ["Corner vertex \\(B\\)", "Center \\(O\\) where diagonals intersect", "Midpoint of side \\(BC\\)", "Opposite corner vertex \\(C\\)"], "B",
     "The diagonal \\(AC\\) is the perpendicular bisector of \\(BD\\).",
     "The line through \\(A\\) perpendicular to \\(BD\\) is the diagonal \\(AC\\), which passes through the center \\(O\\).",
     "Option B is Center \\(O\\)."),

    ("If the area of a square is \\(50\\text{ cm}^2\\), what is the length of its diagonal?",
     ["\\(5\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(10\\sqrt{2}\\text{ cm}\\)", "\\(25\\text{ cm}\\)"], "B",
     "\\(\\text{Area} = \\frac{1}{2} d^2\\).",
     "\\(50 = \\frac{1}{2} d^2 \\implies d^2 = 100 \\implies d = 10\\text{ cm}\\).",
     "Option B is \\(10\\text{ cm}\\)."),

    ("In square \\(ABCD\\), \\(AB = 4\\text{ cm}\\). What is the length of segment \\(OA\\), where \\(O\\) is the center?",
     ["\\(2\\text{ cm}\\)", "\\(2\\sqrt{2}\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(4\\sqrt{2}\\text{ cm}\\)"], "B",
     "Diagonal \\(AC = 4\\sqrt{2}\\text{ cm}\\), and \\(OA = \\frac{1}{2}AC\\).",
     "\\(OA = \\frac{4\\sqrt{2}}{2} = 2\\sqrt{2}\\text{ cm}\\).",
     "Option B is \\(2\\sqrt{2}\\text{ cm}\\).")
]

for item in e:
    qs.append(make_q(TC, NAME, 'exam', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 20 Practice questions
p = [
    ("The side of square \\(ABCD\\) is \\(15\\text{ cm}\\). What is the length of its diagonal \\(AC\\)?",
     ["\\(15\\text{ cm}\\)", "\\(15\\sqrt{2}\\text{ cm}\\)", "\\(30\\text{ cm}\\)", "\\(15\\sqrt{3}\\text{ cm}\\)"], "B",
     "\\(d = s\\sqrt{2}\\).",
     "\\(d = 15\\sqrt{2}\\text{ cm}\\).",
     "Option B is \\(15\\sqrt{2}\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonal \\(AC = 20\\text{ cm}\\). What is the area of the square?",
     ["\\(100\\text{ cm}^2\\)", "\\(200\\text{ cm}^2\\)", "\\(300\\text{ cm}^2\\)", "\\(400\\text{ cm}^2\\)"], "B",
     "\\(\\text{Area} = \\frac{1}{2} d^2\\).",
     "\\(\\text{Area} = \\frac{1}{2}(20^2) = \\frac{1}{2}(400) = 200\\text{ cm}^2\\).",
     "Option B is \\(200\\text{ cm}^2\\)."),

    ("In square \\(ABCD\\), diagonals intersect at \\(O\\). If \\(OA = 9\\text{ cm}\\), what is \\(OB\\)?",
     ["\\(4.5\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(9\\sqrt{2}\\text{ cm}\\)", "\\(18\\text{ cm}\\)"], "B",
     "All half-diagonals of a square are congruent: \\(OA = OB = OC = OD\\).",
     "\\(OB = OA = 9\\text{ cm}\\).",
     "Option B is \\(9\\text{ cm}\\)."),

    ("The perimeter of a square is \\(48\\text{ cm}\\). Find the length of its diagonal.",
     ["\\(12\\text{ cm}\\)", "\\(12\\sqrt{2}\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(24\\sqrt{2}\\text{ cm}\\)"], "B",
     "Side \\(s = \\frac{48}{4} = 12\\text{ cm}\\).",
     "Diagonal \\(d = 12\\sqrt{2}\\text{ cm}\\).",
     "Option B is \\(12\\sqrt{2}\\text{ cm}\\)."),

    ("In square \\(ABCD\\), \\(\\angle BAC = 45^\\circ\\). What is the measure of angle \\(\\angle CAD\\)?",
     ["\\(30^\\circ\\)", "\\(45^\\circ\\)", "\\(60^\\circ\\)", "\\(90^\\circ\\)"], "B",
     "\\(\\angle A = 90^\\circ\\), so \\(\\angle CAD = 90^\\circ - 45^\\circ = 45^\\circ\\).",
     "\\(\\angle CAD = 45^\\circ\\).",
     "Option B is \\(45^\\circ\\)."),

    ("If the area of a square is \\(162\\text{ cm}^2\\), what is its diagonal?",
     ["\\(12\\text{ cm}\\)", "\\(18\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(27\\text{ cm}\\)"], "B",
     "\\(\\frac{1}{2} d^2 = 162 \\implies d^2 = 324\\).",
     "\\(d = \\sqrt{324} = 18\\text{ cm}\\).",
     "Option B is \\(18\\text{ cm}\\)."),

    ("In square \\(ABCD\\), \\(AC = 4x - 6\\) and \\(BD = 2x + 10\\). Find the length of diagonal \\(AC\\).",
     ["\\(22\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(26\\text{ cm}\\)", "\\(28\\text{ cm}\\)"], "C",
     "\\(4x - 6 = 2x + 10 \\implies 2x = 16 \\implies x = 8\\).",
     "\\(AC = 4(8) - 6 = 32 - 6 = 26\\text{ cm}\\).",
     "Option C is \\(26\\text{ cm}\\)."),

    ("If a square has a diagonal of length \\(d\\), what is its perimeter expressed as a function of \\(d\\)?",
     ["\\(\\sqrt{2} d\\)", "\\(2\\sqrt{2} d\\)", "\\(4\\sqrt{2} d\\)", "\\(2 d\\)"], "B",
     "Side \\(s = \\frac{d}{\\sqrt{2}}\\), and perimeter \\(P = 4s\\).",
     "\\(P = 4\\left(\\frac{d}{\\sqrt{2}}\\right) = \\frac{4}{\\sqrt{2}} d = 2\\sqrt{2} d\\).",
     "Option B is \\(2\\sqrt{2} d\\)."),

    ("In square \\(ABCD\\), diagonal \\(AC = 6\\sqrt{2}\\text{ cm}\\). Find the perimeter of the square.",
     ["\\(12\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(24\\sqrt{2}\\text{ cm}\\)", "\\(36\\text{ cm}\\)"], "B",
     "Side \\(s = 6\\text{ cm}\\).",
     "Perimeter \\(P = 4(6) = 24\\text{ cm}\\).",
     "Option B is \\(24\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonals intersect at \\(O\\). If \\(OA = 5\\text{ cm}\\), what is the area of \\(\\triangle AOB\\)?",
     ["\\(12.5\\text{ cm}^2\\)", "\\(25\\text{ cm}^2\\)", "\\(50\\text{ cm}^2\\)", "\\(100\\text{ cm}^2\\)"], "A",
     "\\(\\triangle AOB\\) is a right isosceles triangle with legs \\(OA = OB = 5\\text{ cm}\\).",
     "\\(\\text{Area} = \\frac{1}{2}(5)(5) = 12.5\\text{ cm}^2\\).",
     "Option A is \\(12.5\\text{ cm}^2\\)."),

    ("If diagonal \\(AC\\) of square \\(ABCD\\) is along the x-axis with length \\(8\\text{ cm}\\) centered at the origin, what are the coordinates of vertex \\(B\\)?",
     ["\\((0, 4)\\)", "\\((4, 0)\\)", "\\((4, 4)\\)", "\\((0, 8)\\)"], "A",
     "Diagonal \\(BD\\) lies on the y-axis, has length \\(8\\text{ cm}\\), and is bisected at the origin.",
     "The coordinates of \\(B\\) and \\(D\\) are \\((0, 4)\\) and \\((0, -4)\\).",
     "Option A is \\((0, 4)\\)."),

    ("The sum of all four sides of a square is \\(20\\text{ cm}\\). Find the diagonal.",
     ["\\(5\\text{ cm}\\)", "\\(5\\sqrt{2}\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(10\\sqrt{2}\\text{ cm}\\)"], "B",
     "Side \\(s = \\frac{20}{4} = 5\\text{ cm}\\).",
     "Diagonal \\(d = 5\\sqrt{2}\\text{ cm}\\).",
     "Option B is \\(5\\sqrt{2}\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonals meet at \\(O\\). What is the perimeter of square \\(ABCD\\) if \\(OA = 3\\sqrt{2}\\text{ cm}\\)?",
     ["\\(12\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(24\\sqrt{2}\\text{ cm}\\)", "\\(36\\text{ cm}\\)"], "B",
     "Diagonal \\(AC = 2(3\\sqrt{2}) = 6\\sqrt{2}\\text{ cm}\\), so side \\(s = 6\\text{ cm}\\).",
     "Perimeter \\(P = 4(6) = 24\\text{ cm}\\).",
     "Option B is \\(24\\text{ cm}\\)."),

    ("If a square has diagonal \\(28\\text{ cm}\\), what is its semi-perimeter?",
     ["\\(14\\sqrt{2}\\text{ cm}\\)", "\\(28\\sqrt{2}\\text{ cm}\\)", "\\(56\\text{ cm}\\)", "\\(56\\sqrt{2}\\text{ cm}\\)"], "B",
     "Side \\(s = \\frac{28}{\\sqrt{2}} = 14\\sqrt{2}\\text{ cm}\\). Semi-perimeter is \\(2s\\).",
     "Semi-perimeter \\(= 2(14\\sqrt{2}) = 28\\sqrt{2}\\text{ cm}\\).",
     "Option B is \\(28\\sqrt{2}\\text{ cm}\\)."),

    ("In square \\(ABCD\\), \\(\\angle AOD = 90^\\circ\\). What theorem directly states this property?",
     ["Opposite angles theorem",
      "Theorem on diagonals of a square being perpendicular bisectors",
      "Midpoint theorem",
      "Intercept theorem"], "B",
     "Diagonals of a square are perpendicular bisectors of each other.",
     "The theorem establishes that the diagonals of a square bisect each other at right angles.",
     "Option B is correct."),

    ("A square has area \\(200\\text{ cm}^2\\). What is the length of its diagonal?",
     ["\\(10\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(20\\sqrt{2}\\text{ cm}\\)", "\\(40\\text{ cm}\\)"], "B",
     "\\(\\frac{1}{2} d^2 = 200 \\implies d^2 = 400\\).",
     "\\(d = \\sqrt{400} = 20\\text{ cm}\\).",
     "Option B is \\(20\\text{ cm}\\)."),

    ("In square \\(ABCD\\), diagonal \\(BD\\) is \\(10\\text{ cm}\\). What is the area of triangle \\(\\triangle ABD\\)?",
     ["\\(25\\text{ cm}^2\\)", "\\(50\\text{ cm}^2\\)", "\\(75\\text{ cm}^2\\)", "\\(100\\text{ cm}^2\\)"], "A",
     "Total area \\(= \\frac{1}{2}(10^2) = 50\\text{ cm}^2\\).",
     "\\(\\text{Area}(\\triangle ABD) = \\frac{1}{2}(50) = 25\\text{ cm}^2\\).",
     "Option A is \\(25\\text{ cm}^2\\)."),

    ("In square \\(ABCD\\), \\(O\\) is the center. What is \\(\\angle OCB\\)?",
     ["\\(30^\\circ\\)", "\\(45^\\circ\\)", "\\(60^\\circ\\)", "\\(90^\\circ\\)"], "B",
     "Diagonals bisect vertex angles of \\(90^\\circ\\).",
     "\\(\\angle OCB = \\frac{90^\\circ}{2} = 45^\\circ\\).",
     "Option B is \\(45^\\circ\\)."),

    ("The diagonal of square \\(A\\) is twice the diagonal of square \\(B\\). What is the ratio of the area of \\(A\\) to \\(B\\)?",
     ["\\(2:1\\)", "\\(4:1\\)", "\\(8:1\\)", "\\(16:1\\)"], "B",
     "Area scales with the square of the diagonal.",
     "\\(\\frac{\\text{Area}_A}{\\text{Area}_B} = 2^2 = 4\\). Thus \\(4:1\\).",
     "Option B is \\(4:1\\)."),

    ("In square \\(ABCD\\), \\(AC = 16\\text{ cm}\\). What is the radius of the circle passing through all four vertices?",
     ["\\(4\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(8\\sqrt{2}\\text{ cm}\\)", "\\(16\\text{ cm}\\)"], "B",
     "The circumradius is half the diagonal: \\(R = \\frac{d}{2}\\).",
     "\\(R = \\frac{16}{2} = 8\\text{ cm}\\).",
     "Option B is \\(8\\text{ cm}\\).")
]

for item in p:
    qs.append(make_q(TC, NAME, 'practice', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 10 Foundation questions
f = [
    ("What geometric figure is formed by joining the midpoints of the four sides of a square in order?",
     ["A rectangle with unequal sides", "A square whose area is half the original square", "A rhombus with acute angles", "A trapezium"], "B",
     "Varignon's Theorem on a square.",
     "The diagonals of a square are equal and perpendicular. Therefore, the midpoint quadrilateral has equal sides and right angles, making it another square. Its area is \\(\\frac{1}{2} s^2\\).",
     "Option B is correct."),

    ("If a square of side \\(s\\) has inscribed circle radius \\(r\\) and circumscribed circle radius \\(R\\), what is the ratio \\(\\frac{R}{r}\\)?",
     ["\\(\\sqrt{2}\\)", "\\(2\\)", "\\(\\frac{\\sqrt{2}}{2}\\)", "\\(2\\sqrt{2}\\)"], "A",
     "\\(r = \\frac{s}{2}\\) and \\(R = \\frac{s\\sqrt{2}}{2}\\).",
     "\\(\\frac{R}{r} = \\frac{s\\sqrt{2}/2}{s/2} = \\sqrt{2}\\).",
     "Option A is \\(\\sqrt{2}\\)."),

    ("What is the ratio of the area of the circumscribed circle to the area of the inscribed circle of any square?",
     ["\\(2:1\\)", "\\(\\sqrt{2}:1\\)", "\\(4:1\\)", "\\(3:2\\)"], "A",
     "The ratio of circle areas is \\(\\left(\\frac{R}{r}\\right)^2\\).",
     "Since \\(\\frac{R}{r} = \\sqrt{2}\\), the area ratio is \\((\\sqrt{2})^2 = 2\\), which is \\(2:1\\).",
     "Option A is \\(2:1\\)."),

    ("Let \\(ABCD\\) be a square of side \\(s\\). Midpoints of sides are joined to form square \\(S_1\\), midpoints of \\(S_1\\) are joined to form square \\(S_2\\), and so on infinitely. What is the sum of the areas of all these squares?",
     ["\\(s^2\\)", "\\(2s^2\\)", "\\(3s^2\\)", "\\(4s^2\\)"], "B",
     "Sum of an infinite geometric progression: \\(S = \\frac{a}{1 - r}\\).",
     "Each successive square has half the area of the preceding one: \\(r = \\frac{1}{2}\\). Sum \\(= \\frac{s^2}{1 - 1/2} = 2s^2\\).",
     "Option B is \\(2s^2\\)."),

    ("In square \\(ABCD\\), \\(P\\) is any point on the circumscribed circle. What is the value of \\(PA^2 + PB^2 + PC^2 + PD^2\\) in terms of diameter \\(d\\)?",
     ["\\(d^2\\)", "\\(2d^2\\)", "\\(4d^2\\)", "\\(\\frac{1}{2}d^2\\)"], "B",
     "Use opposite vertex relations on a circle.",
     "Since \\(AC\\) is a diameter, \\(\\triangle PAC\\) is a right triangle, so \\(PA^2 + PC^2 = d^2\\). Similarly, \\(BD\\) is a diameter, so \\(PB^2 + PD^2 = d^2\\). The total sum is \\(d^2 + d^2 = 2d^2\\).",
     "Option B is \\(2d^2\\)."),

    ("Let \\(ABCD\\) be a square of side \\(10\\text{ cm}\\). Points \\(P, Q, R, S\\) lie on sides \\(AB, BC, CD, DA\\) such that \\(AP = BQ = CR = DS = 2\\text{ cm}\\). What is the area of quadrilateral \\(PQRS\\)?",
     ["\\(64\\text{ cm}^2\\)", "\\(68\\text{ cm}^2\\)", "\\(72\\text{ cm}^2\\)", "\\(80\\text{ cm}^2\\)"], "B",
     "Quadrilateral \\(PQRS\\) is a square whose side is the hypotenuse of the four corner triangles.",
     "The four corner right triangles have legs \\(2\\text{ cm}\\) and \\(8\\text{ cm}\\). Each has area \\(\\frac{1}{2}(2)(8) = 8\\text{ cm}^2\\). Total area of four corners \\(= 4 \\times 8 = 32\\text{ cm}^2\\). Area of \\(PQRS = 100 - 32 = 68\\text{ cm}^2\\).",
     "Option B is \\(68\\text{ cm}^2\\)."),

    ("In square \\(ABCD\\), \\(O\\) is the center. Let \\(P\\) be an interior point such that \\(\\triangle PBC\\) is equilateral. What is the measure of angle \\(\\angle APD\\)?",
     ["\\(120^\\circ\\)", "\\(135^\\circ\\)", "\\(150^\\circ\\)", "\\(160^\\circ\\)"], "C",
     "Use isosceles triangles and angle chasing in a square.",
     "\\(BC = AB\\). Since \\(\\triangle PBC\\) is equilateral, \\(PB = BC = AB\\). In \\(\\triangle ABP\\), \\(\\angle ABP = 90^\\circ - 60^\\circ = 30^\\circ\\). Since \\(AB = PB\\), base angles are \\(\\frac{180^\\circ - 30^\\circ}{2} = 75^\\circ\\), so \\(\\angle APB = 75^\\circ\\). By symmetry, \\(\\angle DPC = 75^\\circ\\). Around point \\(P\\), \\(\\angle APD = 360^\\circ - (75^\\circ + 75^\\circ + 60^\\circ) = 360^\\circ - 210^\\circ = 150^\\circ\\).",
     "Option C is \\(150^\\circ\\)."),

    ("In square \\(ABCD\\) of side \\(a\\), what is the length of the segment connecting the centroid of \\(\\triangle ABC\\) to the centroid of \\(\\triangle ADC\\)?",
     ["\\(\\frac{a\\sqrt{2}}{3}\\)", "\\(\\frac{2a\\sqrt{2}}{3}\\)", "\\(\\frac{a}{3}\\)", "\\(\\frac{a\\sqrt{2}}{6}\\)"], "A",
     "Centroids lie along diagonal \\(BD\\) at \\(\\frac{1}{3}\\) from the center \\(O\\).",
     "The distance from each centroid to \\(O\\) is \\(\\frac{1}{3} OB = \\frac{1}{3}(\\frac{a\\sqrt{2}}{2}) = \\frac{a\\sqrt{2}}{6}\\). The distance between the two centroids is \\(2 \\times \\frac{a\\sqrt{2}}{6} = \\frac{a\\sqrt{2}}{3}\\).",
     "Option A is \\(\\frac{a\\sqrt{2}}{3}\\)."),

    ("In square \\(ABCD\\), diagonal \\(AC\\) has length \\(10\\text{ cm}\\). A circle is inscribed inside triangle \\(\\triangle ABC\\). What is the inradius of \\(\\triangle ABC\\)?",
     ["\\(5(\\sqrt{2} - 1)\\text{ cm}\\)", "\\(5(2 - \\sqrt{2})\\text{ cm}\\)", "\\(\\frac{5}{2}\\text{ cm}\\)", "\\(5\\sqrt{2}\\text{ cm}\\)"], "A",
     "For a right-angled triangle with legs \\(a, a\\) and hypotenuse \\(c = 10\\), inradius \\(r = \\frac{2a - c}{2}\\).",
     "\\(a = \\frac{10}{\\sqrt{2}} = 5\\sqrt{2}\\text{ cm}\\). Then \\(r = \\frac{2(5\\sqrt{2}) - 10}{2} = 5\\sqrt{2} - 5 = 5(\\sqrt{2} - 1)\\text{ cm}\\).",
     "Option A is \\(5(\\sqrt{2} - 1)\\text{ cm}\\)."),

    ("In square \\(ABCD\\), \\(M\\) is the midpoint of side \\(CD\\). Diagonal \\(BD\\) intersects segment \\(AM\\) at point \\(P\\). What is the ratio \\(\\frac{AP}{PM}\\)?",
     ["\\(1:1\\)", "\\(2:1\\)", "\\(3:2\\)", "\\(3:1\\)"], "B",
     "By similarity of triangles \\(\\triangle ABP \\sim \\triangle MDP\\).",
     "Since \\(AB \\parallel CD\\), \\(\\triangle ABP \\sim \\triangle MDP\\). Therefore \\(\\frac{AP}{PM} = \\frac{AB}{DM} = \\frac{AB}{AB/2} = \\frac{2}{1} = 2:1\\).",
     "Option B is \\(2:1\\).")
]

for item in f:
    qs.append(make_q(TC, NAME, 'foundation', 'hard', item[0], item[1], item[2], item[3], item[4], item[5]))

print(f"Subtopic 5.2.3 completed: {len(qs)} questions (Target: 65).")

with open('scripts/mth2_523.json', 'w') as out:
    json.dump(qs, out, indent=2)
