# scripts/generate_mth2_ch5_531.py
# Generates 60 questions for MH-9-MTH2-5-5.3.1: Midpoint theorem
# (30 exam, 20 practice, 10 foundation)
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

TC = 'MH-9-MTH2-5-5.3.1'
NAME = 'Midpoint theorem: Segment joining midpoints of two sides is parallel to third side and half of it'
qs = []

# 30 Exam questions
e = [
    ("In \\(\\triangle ABC\\), \\(P\\) and \\(Q\\) are the midpoints of sides \\(AB\\) and \\(AC\\) respectively. If \\(BC = 18\\text{ cm}\\), what is the length of segment \\(PQ\\)?",
     ["\\(6\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(36\\text{ cm}\\)"], "B",
     "Midpoint Theorem: The segment joining the midpoints of two sides of a triangle is parallel to the third side and half of it in length.",
     "\\(PQ = \\frac{1}{2} BC = \\frac{1}{2}(18) = 9\\text{ cm}\\).",
     "Option B is \\(9\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), the lengths of sides are \\(AB = 12\\text{ cm}\\), \\(BC = 16\\text{ cm}\\), and \\(AC = 20\\text{ cm}\\). Points \\(D, E, F\\) are the midpoints of \\(AB, BC, AC\\). What is the perimeter of \\(\\triangle DEF\\)?",
     ["\\(24\\text{ cm}\\)", "\\(28\\text{ cm}\\)", "\\(32\\text{ cm}\\)", "\\(48\\text{ cm}\\)"], "A",
     "The perimeter of the medial triangle is half the perimeter of the original triangle.",
     "Perimeter of \\(\\triangle ABC = 12 + 16 + 20 = 48\\text{ cm}\\). The perimeter of \\(\\triangle DEF = \\frac{1}{2}(48) = 24\\text{ cm}\\).",
     "Option A is \\(24\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of sides \\(AB\\) and \\(AC\\). If \\(\\angle AED = 62^\\circ\\), what is the measure of angle \\(\\angle ACB\\)?",
     ["\\(28^\\circ\\)", "\\(59^\\circ\\)", "\\(62^\\circ\\)", "\\(118^\\circ\\)"], "C",
     "By the Midpoint Theorem, \\(DE \\parallel BC\\), so corresponding angles are congruent.",
     "Since \\(DE \\parallel BC\\), \\(\\angle AED\\) and \\(\\angle ACB\\) are corresponding angles along transversal \\(AC\\). Therefore, \\(\\angle ACB = 62^\\circ\\).",
     "Option C is \\(62^\\circ\\)."),

    ("If the area of \\(\\triangle ABC\\) is \\(64\\text{ cm}^2\\) and \\(D, E, F\\) are the midpoints of its three sides, what is the area of triangle \\(\\triangle DEF\\)?",
     ["\\(8\\text{ cm}^2\\)", "\\(16\\text{ cm}^2\\)", "\\(24\\text{ cm}^2\\)", "\\(32\\text{ cm}^2\\)"], "B",
     "The medial triangle divides the original triangle into four triangles of equal area.",
     "\\(\\text{Area}(\\triangle DEF) = \\frac{1}{4}\\text{Area}(\\triangle ABC) = \\frac{64}{4} = 16\\text{ cm}^2\\).",
     "Option B is \\(16\\text{ cm}^2\\)."),

    ("In \\(\\triangle ABC\\), \\(P\\) is the midpoint of \\(AB\\) and \\(Q\\) is the midpoint of \\(AC\\). If \\(PQ = (3x - 1)\\text{ cm}\\) and \\(BC = (4x + 6)\\text{ cm}\\), find \\(x\\).",
     ["\\(3\\)", "\\(4\\)", "\\(5\\)", "\\(6\\)"], "B",
     "By Midpoint Theorem, \\(BC = 2 \\times PQ\\).",
     "\\(4x + 6 = 2(3x - 1) \\implies 4x + 6 = 6x - 2 \\implies 2x = 8 \\implies x = 4\\).",
     "Option B is \\(x = 4\\)."),

    ("In quadrilateral \\(ABCD\\), diagonal \\(AC = 26\\text{ cm}\\). Points \\(P\\) and \\(Q\\) are midpoints of sides \\(AB\\) and \\(BC\\), while points \\(R\\) and \\(S\\) are midpoints of \\(CD\\) and \\(DA\\). What is the length of segment \\(PQ\\)?",
     ["\\(6.5\\text{ cm}\\)", "\\(13\\text{ cm}\\)", "\\(19.5\\text{ cm}\\)", "\\(26\\text{ cm}\\)"], "B",
     "By Midpoint Theorem in \\(\\triangle ABC\\), \\(PQ = \\frac{1}{2} AC\\).",
     "\\(PQ = \\frac{1}{2}(26) = 13\\text{ cm}\\).",
     "Option B is \\(13\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). Points \\(M\\) and \\(N\\) are midpoints of \\(AD\\) and \\(AE\\). If \\(BC = 32\\text{ cm}\\), find the length of segment \\(MN\\).",
     ["\\(4\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(16\\text{ cm}\\)"], "B",
     "Repeated application of the Midpoint Theorem.",
     "By midpoint theorem on \\(\\triangle ABC\\), \\(DE = \\frac{1}{2}BC = 16\\text{ cm}\\). By midpoint theorem on \\(\\triangle ADE\\), \\(MN = \\frac{1}{2}DE = \\frac{1}{2}(16) = 8\\text{ cm}\\).",
     "Option B is \\(8\\text{ cm}\\)."),

    ("Quadrilateral \\(ABCD\\) has diagonals of lengths \\(18\\text{ cm}\\) and \\(24\\text{ cm}\\). What is the perimeter of the Varignon parallelogram formed by joining the midpoints of its four sides?",
     ["\\(21\\text{ cm}\\)", "\\(42\\text{ cm}\\)", "\\(48\\text{ cm}\\)", "\\(84\\text{ cm}\\)"], "B",
     "The perimeter of the Varignon parallelogram equals the sum of the diagonals of the original quadrilateral: \\(P = d_1 + d_2\\).",
     "\\(P = 18 + 24 = 42\\text{ cm}\\).",
     "Option B is \\(42\\text{ cm}\\)."),

    ("If the diagonals of a quadrilateral \\(ABCD\\) are perpendicular, what special geometric figure is formed by joining the midpoints of its four sides?",
     ["A general parallelogram with acute angles", "A rectangle", "A rhombus", "A trapezium"], "B",
     "The sides of the midpoint quadrilateral are parallel to the diagonals of the quadrilateral.",
     "Since the diagonals are perpendicular, adjacent sides of the midpoint quadrilateral meet at \\(90^\\circ\\), which makes it a rectangle.",
     "Option B is a rectangle."),

    ("If the diagonals of a quadrilateral \\(ABCD\\) are equal in length, what figure is formed by joining the midpoints of its four sides in order?",
     ["A rectangle", "A rhombus", "A square", "A deltoid kite"], "B",
     "The sides of the midpoint quadrilateral have lengths equal to half of the diagonals.",
     "Since the diagonals are equal, all four sides of the midpoint quadrilateral are equal, which proves it is a rhombus.",
     "Option B is a rhombus."),

    ("In \\(\\triangle PQR\\), \\(M\\) and \\(N\\) are the midpoints of \\(PQ\\) and \\(PR\\). If the perimeter of \\(\\triangle PMN\\) is \\(21\\text{ cm}\\), what is the perimeter of \\(\\triangle PQR\\)?",
     ["\\(31.5\\text{ cm}\\)", "\\(42\\text{ cm}\\)", "\\(52.5\\text{ cm}\\)", "\\(63\\text{ cm}\\)"], "B",
     "Each side of \\(\\triangle PMN\\) is half the corresponding side of \\(\\triangle PQR\\).",
     "Perimeter of \\(\\triangle PQR = 2 \\times \\text{Perimeter}(\\triangle PMN) = 2(21) = 42\\text{ cm}\\).",
     "Option B is \\(42\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). What fraction of the area of \\(\\triangle ABC\\) is quadrilateral \\(BDEC\\)?",
     ["\\(\\frac{1}{2}\\)", "\\(\\frac{2}{3}\\)", "\\(\\frac{3}{4}\\)", "\\(\\frac{5}{6}\\)"], "C",
     "\\(\\text{Area}(\\triangle ADE) = \\frac{1}{4}\\text{Area}(\\triangle ABC)\\).",
     "\\(\\text{Area}(BDEC) = \\text{Area}(\\triangle ABC) - \\text{Area}(\\triangle ADE) = 1 - \\frac{1}{4} = \\frac{3}{4}\\text{Area}(\\triangle ABC)\\).",
     "Option C is \\(\\frac{3}{4}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). If \\(BC = 15\\text{ cm}\\) and altitude from \\(A\\) to \\(BC\\) is \\(10\\text{ cm}\\), what is the area of trapezoid \\(BDEC\\)?",
     ["\\(37.5\\text{ cm}^2\\)", "\\(56.25\\text{ cm}^2\\)", "\\(75\\text{ cm}^2\\)", "\\(112.5\\text{ cm}^2\\)"], "B",
     "Total area is \\(\\frac{1}{2}(15)(10) = 75\\text{ cm}^2\\), and the trapezoid has area \\(\\frac{3}{4}\\) of the total.",
     "\\(\\text{Area}(BDEC) = \\frac{3}{4}(75) = 56.25\\text{ cm}^2\\).",
     "Option B is \\(56.25\\text{ cm}^2\\)."),

    ("In \\(\\triangle ABC\\), median \\(AD\\) is drawn. \\(E\\) is the midpoint of \\(AD\\). What fraction of the area of \\(\\triangle ABC\\) is triangle \\(\\triangle ABE\\)?",
     ["\\(\\frac{1}{2}\\)", "\\(\\frac{1}{3}\\)", "\\(\\frac{1}{4}\\)", "\\(\\frac{1}{6}\\)"], "C",
     "A median bisects the area of a triangle.",
     "Median \\(AD\\) gives \\(\\text{Area}(\\triangle ABD) = \\frac{1}{2}\\text{Area}(\\triangle ABC)\\). Median \\(BE\\) in \\(\\triangle ABD\\) gives \\(\\text{Area}(\\triangle ABE) = \\frac{1}{2}\\text{Area}(\\triangle ABD) = \\frac{1}{4}\\text{Area}(\\triangle ABC)\\).",
     "Option C is \\(\\frac{1}{4}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). If \\(DE = 7\\text{ cm}\\), find the sum \\(DE + BC\\).",
     ["\\(14\\text{ cm}\\)", "\\(21\\text{ cm}\\)", "\\(28\\text{ cm}\\)", "\\(35\\text{ cm}\\)"], "B",
     "\\(BC = 2 \\times DE\\).",
     "\\(BC = 2(7) = 14\\text{ cm}\\). Then \\(DE + BC = 7 + 14 = 21\\text{ cm}\\).",
     "Option B is \\(21\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D, E, F\\) are the midpoints of sides \\(BC, CA, AB\\) respectively. If the perimeter of \\(\\triangle DEF\\) is \\(19\\text{ cm}\\), what is the sum of side lengths \\(AB + BC + CA\\)?",
     ["\\(28.5\\text{ cm}\\)", "\\(38\\text{ cm}\\)", "\\(57\\text{ cm}\\)", "\\(76\\text{ cm}\\)"], "B",
     "The perimeter of \\(\\triangle ABC\\) is twice the perimeter of the medial triangle.",
     "\\(AB + BC + CA = 2(19) = 38\\text{ cm}\\).",
     "Option B is \\(38\\text{ cm}\\)."),

    ("In right-angled triangle \\(\\triangle ABC\\) with \\(\\angle B = 90^\\circ\\), \\(AB = 6\\text{ cm}\\) and \\(BC = 8\\text{ cm}\\). Points \\(P\\) and \\(Q\\) are midpoints of \\(AB\\) and \\(BC\\). What is the length of segment \\(PQ\\)?",
     ["\\(3\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(5\\text{ cm}\\)", "\\(10\\text{ cm}\\)"], "C",
     "Hypotenuse \\(AC = \\sqrt{6^2 + 8^2} = 10\\text{ cm}\\), and \\(PQ = \\frac{1}{2} AC\\).",
     "\\(PQ = \\frac{10}{2} = 5\\text{ cm}\\).",
     "Option C is \\(5\\text{ cm}\\)."),

    ("In quadrilateral \\(ABCD\\), points \\(P, Q, R, S\\) are midpoints of sides \\(AB, BC, CD, DA\\). If the area of \\(ABCD\\) is \\(120\\text{ cm}^2\\), what is the area of quadrilateral \\(PQRS\\)?",
     ["\\(30\\text{ cm}^2\\)", "\\(40\\text{ cm}^2\\)", "\\(60\\text{ cm}^2\\)", "\\(80\\text{ cm}^2\\)"], "C",
     "Varignon's Theorem: The area of the Varignon parallelogram is half the area of the original quadrilateral.",
     "\\(\\text{Area}(PQRS) = \\frac{1}{2}(120) = 60\\text{ cm}^2\\).",
     "Option C is \\(60\\text{ cm}^2\\)."),

    ("In \\(\\triangle ABC\\), \\(P\\) and \\(Q\\) are the midpoints of \\(AB\\) and \\(AC\\). If \\(\\angle APQ = 48^\\circ\\) and \\(\\angle A = 72^\\circ\\), find the measure of \\(\\angle C\\).",
     ["\\(48^\\circ\\)", "\\(60^\\circ\\)", "\\(72^\\circ\\)", "\\(80^\\circ\\)"], "B",
     "\\(PQ \\parallel BC\\) gives corresponding angle \\(\\angle B = \\angle APQ = 48^\\circ\\).",
     "In \\(\\triangle ABC\\), \\(\\angle C = 180^\\circ - (72^\\circ + 48^\\circ) = 180^\\circ - 120^\\circ = 60^\\circ\\).",
     "Option B is \\(60^\\circ\\)."),

    ("In isosceles triangle \\(\\triangle ABC\\) with \\(AB = AC = 13\\text{ cm}\\) and base \\(BC = 10\\text{ cm}\\), points \\(D\\) and \\(E\\) are midpoints of \\(AB\\) and \\(AC\\). Find the length of segment \\(DE\\).",
     ["\\(5\\text{ cm}\\)", "\\(6.5\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(13\\text{ cm}\\)"], "A",
     "By the Midpoint Theorem, \\(DE = \\frac{1}{2} BC\\).",
     "\\(DE = \\frac{10}{2} = 5\\text{ cm}\\).",
     "Option A is \\(5\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). If \\(DE = (x + 5)\\text{ cm}\\) and \\(BC = (3x + 2)\\text{ cm}\\), find the length of \\(BC\\).",
     ["\\(13\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(26\\text{ cm}\\)", "\\(32\\text{ cm}\\)"], "C",
     "\\(BC = 2 \\times DE\\).",
     "\\(3x + 2 = 2(x + 5) \\implies 3x + 2 = 2x + 10 \\implies x = 8\\). Thus \\(BC = 3(8) + 2 = 26\\text{ cm}\\).",
     "Option C is \\(26\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(BC\\), \\(E\\) is the midpoint of \\(AD\\), and \\(F\\) is the midpoint of \\(BE\\). What fraction of the area of \\(\\triangle ABC\\) is triangle \\(\\triangle ABF\\)?",
     ["\\(\\frac{1}{4}\\)", "\\(\\frac{1}{6}\\)", "\\(\\frac{1}{8}\\)", "\\(\\frac{1}{12}\\)"], "C",
     "\\(\\text{Area}(\\triangle ABD) = \\frac{1}{2}\\text{Area}(\\triangle ABC)\\), \\(\\text{Area}(\\triangle ABE) = \\frac{1}{4}\\text{Area}(\\triangle ABC)\\).",
     "Median \\(AF\\) in \\(\\triangle ABE\\) gives \\(\\text{Area}(\\triangle ABF) = \\frac{1}{2}\\text{Area}(\\triangle ABE) = \\frac{1}{8}\\text{Area}(\\triangle ABC)\\).",
     "Option C is \\(\\frac{1}{8}\\)."),

    ("In \\(\\triangle ABC\\), points \\(D\\) and \\(E\\) are on sides \\(AB\\) and \\(AC\\) such that \\(AD = \\frac{1}{2}AB\\) and \\(AE = \\frac{1}{2}AC\\). What is the ratio of \\(\\text{Area}(\\triangle ADE)\\) to \\(\\text{Area}(\\triangle ABC)\\)?",
     ["\\(1:2\\)", "\\(1:3\\)", "\\(1:4\\)", "\\(1:8\\)"], "C",
     "Ratio of areas of similar triangles is the square of the ratio of corresponding sides.",
     "\\(\\frac{\\text{Area}(\\triangle ADE)}{\\text{Area}(\\triangle ABC)} = \\left(\\frac{1}{2}\\right)^2 = \\frac{1}{4}\\).",
     "Option C is \\(1:4\\)."),

    ("In quadrilateral \\(ABCD\\), \\(AC = 16\\text{ cm}\\) and \\(BD = 12\\text{ cm}\\). If \\(AC \\perp BD\\), find the area of the Varignon rectangle formed by joining midpoints of the sides of \\(ABCD\\).",
     ["\\(24\\text{ cm}^2\\)", "\\(48\\text{ cm}^2\\)", "\\(96\\text{ cm}^2\\)", "\\(192\\text{ cm}^2\\)"], "B",
     "Sides of the Varignon rectangle are \\(\\frac{AC}{2} = 8\\text{ cm}\\) and \\(\\frac{BD}{2} = 6\\text{ cm}\\).",
     "\\(\\text{Area} = 8 \\times 6 = 48\\text{ cm}^2\\).",
     "Option B is \\(48\\text{ cm}^2\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). If \\(BC = 11.4\\text{ cm}\\), find the length of \\(DE\\).",
     ["\\(5.2\\text{ cm}\\)", "\\(5.7\\text{ cm}\\)", "\\(6.2\\text{ cm}\\)", "\\(7.6\\text{ cm}\\)"], "B",
     "\\(DE = \\frac{1}{2} BC\\).",
     "\\(DE = \\frac{11.4}{2} = 5.7\\text{ cm}\\).",
     "Option B is \\(5.7\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), sides \\(AB = 9\\text{ cm}\\), \\(BC = 11\\text{ cm}\\), and \\(CA = 14\\text{ cm}\\). Points \\(P, Q, R\\) are midpoints of \\(AB, BC, CA\\). Which side of \\(\\triangle PQR\\) is the longest, and what is its length?",
     ["Side \\(PQ = 7\\text{ cm}\\)", "Side \\(PR = 5.5\\text{ cm}\\)", "Side \\(QR = 4.5\\text{ cm}\\)", "Side \\(RQ = 4.0\\text{ cm}\\)"], "A",
     "The longest side of the medial triangle corresponds to the longest side of \\(\\triangle ABC\\).",
     "The longest side of \\(\\triangle ABC\\) is \\(CA = 14\\text{ cm}\\). The segment connecting the midpoints of the other two sides (\\(P\\) and \\(Q\\)) has length \\(\\frac{14}{2} = 7\\text{ cm}\\).",
     "Option A is \\(7\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). If \\(BC = 22\\text{ cm}\\) and \\(DE = (2k - 1)\\text{ cm}\\), find \\(k\\).",
     ["\\(5\\)", "\\(6\\)", "\\(7\\)", "\\(8\\)"], "B",
     "\\(DE = 11\\text{ cm}\\).",
     "\\(2k - 1 = 11 \\implies 2k = 12 \\implies k = 6\\).",
     "Option B is \\(6\\)."),

    ("In quadrilateral \\(ABCD\\), \\(P, Q, R, S\\) are midpoints of sides \\(AB, BC, CD, DA\\). If the perimeter of \\(PQRS\\) is \\(50\\text{ cm}\\), what is the sum of the diagonals \\(AC + BD\\)?",
     ["\\(25\\text{ cm}\\)", "\\(50\\text{ cm}\\)", "\\(75\\text{ cm}\\)", "\\(100\\text{ cm}\\)"], "B",
     "Perimeter of the Varignon parallelogram equals \\(AC + BD\\).",
     "\\(AC + BD = 50\\text{ cm}\\).",
     "Option B is \\(50\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). If \\(\\angle B = 75^\\circ\\), what is \\(\\angle ADE\\)?",
     ["\\(15^\\circ\\)", "\\(75^\\circ\\)", "\\(105^\\circ\\)", "\\(115^\\circ\\)"], "B",
     "\\(DE \\parallel BC\\) implies corresponding angles are equal.",
     "\\(\\angle ADE = \\angle B = 75^\\circ\\).",
     "Option B is \\(75^\\circ\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). If \\(BC = 24\\text{ cm}\\), find the length of the segment connecting the midpoints of \\(AD\\) and \\(AE\\).",
     ["\\(6\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(16\\text{ cm}\\)"], "A",
     "The segment connecting the quarter-points has length \\(\\frac{1}{4} BC\\).",
     "Length \\(= \\frac{1}{4}(24) = 6\\text{ cm}\\).",
     "Option A is \\(6\\text{ cm}\\).")
]

for item in e:
    qs.append(make_q(TC, NAME, 'exam', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 20 Practice questions
p = [
    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are midpoints of \\(AB\\) and \\(AC\\). If \\(BC = 28\\text{ cm}\\), what is \\(DE\\)?",
     ["\\(7\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(21\\text{ cm}\\)", "\\(56\\text{ cm}\\)"], "B",
     "\\(DE = \\frac{1}{2} BC\\).",
     "\\(DE = \\frac{28}{2} = 14\\text{ cm}\\).",
     "Option B is \\(14\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D, E, F\\) are the midpoints of sides \\(BC, CA, AB\\). If \\(AB = 10\\text{ cm}, BC = 14\\text{ cm}, CA = 16\\text{ cm}\\), find the perimeter of \\(\\triangle DEF\\).",
     ["\\(15\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(25\\text{ cm}\\)", "\\(40\\text{ cm}\\)"], "B",
     "Perimeter of medial triangle is half the original perimeter.",
     "\\(P(\\triangle ABC) = 10 + 14 + 16 = 40\\text{ cm}\\). Thus \\(P(\\triangle DEF) = 20\\text{ cm}\\).",
     "Option B is \\(20\\text{ cm}\\)."),

    ("If \\(DE \\parallel BC\\) connects midpoints \\(D\\) and \\(E\\) of \\(AB\\) and \\(AC\\) in \\(\\triangle ABC\\), what is the ratio of \\(DE\\) to \\(BC\\)?",
     ["\\(1:4\\)", "\\(1:3\\)", "\\(1:2\\)", "\\(2:3\\)"], "C",
     "By Midpoint Theorem, \\(DE = \\frac{1}{2} BC\\).",
     "Ratio is \\(1:2\\).",
     "Option C is \\(1:2\\)."),

    ("In \\(\\triangle ABC\\), \\(\\text{Area}(\\triangle ABC) = 100\\text{ cm}^2\\). If \\(D, E, F\\) are midpoints of its three sides, what is the area of triangle \\(\\triangle DEF\\)?",
     ["\\(20\\text{ cm}^2\\)", "\\(25\\text{ cm}^2\\)", "\\(33.3\\text{ cm}^2\\)", "\\(50\\text{ cm}^2\\)"], "B",
     "\\(\\text{Area}(\\triangle DEF) = \\frac{1}{4}\\text{Area}(\\triangle ABC)\\).",
     "\\(\\text{Area} = \\frac{100}{4} = 25\\text{ cm}^2\\).",
     "Option B is \\(25\\text{ cm}^2\\)."),

    ("In quadrilateral \\(ABCD\\), diagonals are \\(AC = 30\\text{ cm}\\) and \\(BD = 40\\text{ cm}\\). What is the perimeter of the parallelogram formed by joining the midpoints of its sides?",
     ["\\(35\\text{ cm}\\)", "\\(70\\text{ cm}\\)", "\\(100\\text{ cm}\\)", "\\(140\\text{ cm}\\)"], "B",
     "Perimeter of Varignon parallelogram is \\(AC + BD\\).",
     "\\(P = 30 + 40 = 70\\text{ cm}\\).",
     "Option B is \\(70\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). If \\(\\angle C = 55^\\circ\\), what is \\(\\angle AED\\)?",
     ["\\(35^\\circ\\)", "\\(55^\\circ\\)", "\\(70^\\circ\\)", "\\(125^\\circ\\)"], "B",
     "Corresponding angles along transversal \\(AC\\) are equal because \\(DE \\parallel BC\\).",
     "\\(\\angle AED = \\angle C = 55^\\circ\\).",
     "Option B is \\(55^\\circ\\)."),

    ("In \\(\\triangle ABC\\), \\(P\\) is the midpoint of \\(AB\\) and \\(Q\\) is the midpoint of \\(AC\\). If \\(PQ = 4.5\\text{ cm}\\), find \\(BC\\).",
     ["\\(2.25\\text{ cm}\\)", "\\(6.75\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(13.5\\text{ cm}\\)"], "C",
     "\\(BC = 2 \\times PQ\\).",
     "\\(BC = 2(4.5) = 9\\text{ cm}\\).",
     "Option C is \\(9\\text{ cm}\\)."),

    ("If the midpoints of a rhombus with diagonals \\(10\\text{ cm}\\) and \\(24\\text{ cm}\\) are joined in order, what is the area of the resulting rectangle?",
     ["\\(30\\text{ cm}^2\\)", "\\(60\\text{ cm}^2\\)", "\\(120\\text{ cm}^2\\)", "\\(240\\text{ cm}^2\\)"], "B",
     "Area of midpoint rectangle is half the area of the rhombus.",
     "\\(\\text{Area}(\\text{rhombus}) = \\frac{1}{2}(10)(24) = 120\\text{ cm}^2\\). Midpoint area \\(= \\frac{1}{2}(120) = 60\\text{ cm}^2\\).",
     "Option B is \\(60\\text{ cm}^2\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are midpoints of \\(AB\\) and \\(AC\\). If the perimeter of \\(\\triangle ADE\\) is \\(15\\text{ cm}\\), find the perimeter of \\(\\triangle ABC\\).",
     ["\\(22.5\\text{ cm}\\)", "\\(30\\text{ cm}\\)", "\\(45\\text{ cm}\\)", "\\(60\\text{ cm}\\)"], "B",
     "Perimeter of \\(\\triangle ABC = 2 \\times P(\\triangle ADE)\\).",
     "\\(P = 2(15) = 30\\text{ cm}\\).",
     "Option B is \\(30\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). If \\(BC = 36\\text{ cm}\\) and \\(DE = 3y\\), find \\(y\\).",
     ["\\(3\\)", "\\(6\\)", "\\(9\\)", "\\(12\\)"], "B",
     "\\(DE = \\frac{36}{2} = 18\\text{ cm}\\).",
     "\\(3y = 18 \\implies y = 6\\).",
     "Option B is \\(6\\)."),

    ("In \\(\\triangle ABC\\), \\(M\\) and \\(N\\) are midpoints of \\(AB\\) and \\(AC\\). If \\(\\angle A = 80^\\circ\\) and \\(\\angle B = 60^\\circ\\), what is \\(\\angle ANM\\)?",
     ["\\(40^\\circ\\)", "\\(60^\\circ\\)", "\\(80^\\circ\\)", "\\(100^\\circ\\)"], "A",
     "\\(\\angle C = 180^\\circ - (80^\\circ + 60^\\circ) = 40^\\circ\\). \\(MN \\parallel BC \\implies \\angle ANM = \\angle C\\).",
     "\\(\\angle ANM = 40^\\circ\\).",
     "Option A is \\(40^\\circ\\)."),

    ("A triangle has sides \\(7\\text{ cm}, 9\\text{ cm}, 12\\text{ cm}\\). Find the perimeter of the triangle formed by joining the midpoints of its sides.",
     ["\\(14\\text{ cm}\\)", "\\(21\\text{ cm}\\)", "\\(28\\text{ cm}\\)", "\\(35\\text{ cm}\\)"], "A",
     "Perimeter is half of \\(7 + 9 + 12 = 28\\text{ cm}\\).",
     "\\(P = \\frac{28}{2} = 14\\text{ cm}\\).",
     "Option A is \\(14\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). If quadrilateral \\(BDEC\\) has area \\(45\\text{ cm}^2\\), what is the area of \\(\\triangle ADE\\)?",
     ["\\(11.25\\text{ cm}^2\\)", "\\(15\\text{ cm}^2\\)", "\\(22.5\\text{ cm}^2\\)", "\\(30\\text{ cm}^2\\)"], "B",
     "\\(\\text{Area}(BDEC) = 3 \\times \\text{Area}(\\triangle ADE)\\).",
     "\\(\\text{Area}(\\triangle ADE) = \\frac{45}{3} = 15\\text{ cm}^2\\).",
     "Option B is \\(15\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(P\\) is the midpoint of \\(BC\\) and \\(Q\\) is the midpoint of \\(AB\\). Which side of \\(\\triangle ABC\\) is \\(PQ\\) parallel to?",
     ["The base side \\(AB\\)", "The adjacent side \\(BC\\)", "The third side \\(AC\\)", "None of the sides"], "C",
     "The segment joining midpoints of two sides is parallel to the third side.",
     "\\(PQ\\) connects midpoints of \\(BC\\) and \\(AB\\), so it is parallel to \\(AC\\).",
     "Option C is Side \\(AC\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). If \\(DE = 13.5\\text{ cm}\\), what is the length of side \\(BC\\)?",
     ["\\(6.75\\text{ cm}\\)", "\\(20.25\\text{ cm}\\)", "\\(27\\text{ cm}\\)", "\\(33.75\\text{ cm}\\)"], "C",
     "By the Midpoint Theorem, \\(BC = 2 \\times DE\\).",
     "\\(BC = 2(13.5) = 27\\text{ cm}\\).",
     "Option C is \\(27\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), median \\(AD = 12\\text{ cm}\\). Points \\(M\\) and \\(N\\) are midpoints of \\(AB\\) and \\(AC\\). Segment \\(MN\\) intersects median \\(AD\\) at point \\(K\\). What is the length of \\(AK\\)?",
     ["\\(3\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(6\\text{ cm}\\)", "\\(8\\text{ cm}\\)"], "C",
     "\\(MN\\) bisects any line segment drawn from \\(A\\) to \\(BC\\).",
     "Since \\(MN \\parallel BC\\) and \\(M\\) is the midpoint of \\(AB\\), by converse midpoint theorem in \\(\\triangle ABD\\), \\(K\\) is the midpoint of \\(AD\\). Thus \\(AK = \\frac{12}{2} = 6\\text{ cm}\\).",
     "Option C is \\(6\\text{ cm}\\)."),

    ("In equilateral triangle \\(\\triangle ABC\\) of side \\(10\\text{ cm}\\), \\(D, E, F\\) are the midpoints of the sides. What is the perimeter of \\(\\triangle DEF\\)?",
     ["\\(10\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(30\\text{ cm}\\)"], "B",
     "Each side of \\(\\triangle DEF = \\frac{10}{2} = 5\\text{ cm}\\).",
     "Perimeter \\(= 3(5) = 15\\text{ cm}\\).",
     "Option B is \\(15\\text{ cm}\\)."),

    ("In quadrilateral \\(ABCD\\), \\(AC = 16\\text{ cm}\\) and \\(BD = 16\\text{ cm}\\). The quadrilateral formed by joining the midpoints of the sides of \\(ABCD\\) is:",
     ["A rectangle", "A rhombus", "A square", "A general trapezium"], "B",
     "Equal diagonals produce equal sides in the Varignon parallelogram.",
     "Since \\(AC = BD\\), all four sides of the midpoint quadrilateral are \\(8\\text{ cm}\\), proving it is a rhombus.",
     "Option B is a rhombus."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). If \\(BC = 8\\sqrt{3}\\text{ cm}\\), what is \\(DE\\)?",
     ["\\(4\\text{ cm}\\)", "\\(4\\sqrt{3}\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(16\\sqrt{3}\\text{ cm}\\)"], "B",
     "By the Midpoint Theorem, \\(DE = \\frac{1}{2} BC\\).",
     "\\(DE = \\frac{8\\sqrt{3}}{2} = 4\\sqrt{3}\\text{ cm}\\).",
     "Option B is \\(4\\sqrt{3}\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). If \\(DE = 2x - 3\\) and \\(BC = 3x + 2\\), find \\(x\\).",
     ["\\(6\\)", "\\(7\\)", "\\(8\\)", "\\(9\\)"], "C",
     "By the Midpoint Theorem, \\(BC = 2 \\times DE\\).",
     "\\(3x + 2 = 2(2x - 3) \\implies 3x + 2 = 4x - 6 \\implies x = 8\\).",
     "Option C is \\(8\\).")
]

for item in p:
    qs.append(make_q(TC, NAME, 'practice', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 10 Foundation questions
f = [
    ("In \\(\\triangle ABC\\), medians \\(AD, BE, CF\\) meet at centroid \\(G\\). Points \\(P, Q, R\\) are midpoints of \\(GD, GE, GF\\). What is the ratio of the area of \\(\\triangle PQR\\) to the area of \\(\\triangle ABC\\)?",
     ["\\(\\frac{1}{12}\\)", "\\(\\frac{1}{16}\\)", "\\(\\frac{1}{24}\\)", "\\(\\frac{1}{36}\\)"], "D",
     "Centroid divides each median in ratio \\(2:1\\); \\(\\triangle DEF\\) is medial triangle with area \\(\\frac{1}{4}\\text{Area}(\\triangle ABC)\\).",
     "\\(P, Q, R\\) are homothetic to \\(D, E, F\\) with factor \\(\\frac{1}{3}\\) from \\(G\\). Thus \\(\\frac{\\text{Area}(\\triangle PQR)}{\\text{Area}(\\triangle DEF)} = (\\frac{1}{3})^2 = \\frac{1}{9}\\). Since \\(\\text{Area}(\\triangle DEF) = \\frac{1}{4}\\text{Area}(\\triangle ABC)\\), the ratio is \\(\\frac{1}{4} \\times \\frac{1}{9} = \\frac{1}{36}\\).",
     "Option D is \\(\\frac{1}{36}\\)."),

    ("In quadrilateral \\(ABCD\\), \\(E, F, G, H\\) are midpoints of sides \\(AB, BC, CD, DA\\). The segments \\(EG\\) and \\(FH\\) connecting opposite midpoints always:",
     ["Bisect each other", "Are perpendicular", "Are equal in length", "Pass through the circumcentre"], "A",
     "Segments connecting opposite midpoints of any quadrilateral are the diagonals of the Varignon parallelogram.",
     "Since \\(EFGH\\) is a parallelogram, its diagonals \\(EG\\) and \\(FH\\) bisect each other.",
     "Option A is correct."),

    ("In \\(\\triangle ABC\\), \\(D\\) is on \\(AB\\) such that \\(AD = \\frac{1}{3}AB\\) and \\(E\\) is on \\(AC\\) such that \\(AE = \\frac{1}{3}AC\\). What fraction of the area of \\(\\triangle ABC\\) is quadrilateral \\(BDEC\\)?",
     ["\\(\\frac{2}{3}\\)", "\\(\\frac{7}{9}\\)", "\\(\\frac{8}{9}\\)", "\\(\\frac{5}{9}\\)"], "C",
     "\\(\\text{Area}(\\triangle ADE) = (\\frac{1}{3})^2 \\text{Area}(\\triangle ABC) = \\frac{1}{9}\\text{Area}(\\triangle ABC)\\).",
     "\\(\\text{Area}(BDEC) = 1 - \\frac{1}{9} = \\frac{8}{9}\\text{Area}(\\triangle ABC)\\).",
     "Option C is \\(\\frac{8}{9}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). If \\(BE\\) and \\(CD\\) intersect at \\(G\\), what is the ratio of \\(\\text{Area}(\\triangle DEG)\\) to \\(\\text{Area}(\\triangle BCG)\\)?",
     ["\\(1:2\\)", "\\(1:3\\)", "\\(1:4\\)", "\\(1:9\\)"], "C",
     "\\(DE \\parallel BC\\) and \\(DE = \\frac{1}{2} BC\\), so \\(\\triangle DEG \\sim \\triangle BCG\\) with ratio \\(1:2\\).",
     "The ratio of their areas is \\((\\frac{1}{2})^2 = \\frac{1}{4}\\).",
     "Option C is \\(1:4\\)."),

    ("In convex quadrilateral \\(ABCD\\), \\(P, Q, R, S\\) are midpoints of sides \\(AB, BC, CD, DA\\). If the area of \\(PQRS\\) is \\(45\\text{ cm}^2\\), what is the area of \\(ABCD\\)?",
     ["\\(60\\text{ cm}^2\\)", "\\(90\\text{ cm}^2\\)", "\\(120\\text{ cm}^2\\)", "\\(135\\text{ cm}^2\\)"], "B",
     "\\(\\text{Area}(ABCD) = 2 \\times \\text{Area}(PQRS)\\).",
     "\\(\\text{Area}(ABCD) = 2(45) = 90\\text{ cm}^2\\).",
     "Option B is \\(90\\text{ cm}^2\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) and \\(E\\) are the midpoints of \\(AB\\) and \\(AC\\). If the altitude of \\(\\triangle ABC\\) from vertex \\(A\\) to \\(BC\\) is \\(h\\), what is the distance between the parallel lines \\(DE\\) and \\(BC\\)?",
     ["\\(\\frac{1}{4}h\\)", "\\(\\frac{1}{3}h\\)", "\\(\\frac{1}{2}h\\)", "\\(\\frac{2}{3}h\\)"], "C",
     "By midpoint theorem, \\(DE\\) bisects the altitude from \\(A\\).",
     "The distance from \\(A\\) to \\(DE\\) is \\(\\frac{1}{2}h\\), and the distance between \\(DE\\) and \\(BC\\) is also \\(\\frac{1}{2}h\\).",
     "Option C is \\(\\frac{1}{2}h\\)."),

    ("Let \\(ABCD\\) be a cyclic quadrilateral. Midpoints of its sides form a parallelogram \\(PQRS\\). If \\(ABCD\\) is an isosceles trapezium, what special figure is \\(PQRS\\)?",
     ["A rectangle", "A rhombus", "A square", "A deltoid kite"], "B",
     "In an isosceles trapezium, the diagonals are equal in length.",
     "Since \\(AC = BD\\), the sides of the Varignon parallelogram are equal, which proves \\(PQRS\\) is a rhombus.",
     "Option B is a rhombus."),

    ("In \\(\\triangle ABC\\), \\(D, E, F\\) are the midpoints of \\(BC, CA, AB\\). Lines \\(AD, BE, CF\\) divide the medial triangle \\(\\triangle DEF\\) into how many regions of equal area?",
     ["3 regions", "4 regions", "6 regions of equal area", "8 regions"], "C",
     "Centroid \\(G\\) is also the centroid of the medial triangle \\(\\triangle DEF\\).",
     "The three medians of \\(\\triangle DEF\\) intersect at \\(G\\), dividing \\(\\triangle DEF\\) into 6 smaller triangles of equal area.",
     "Option C is 6 regions of equal area."),

    ("In quadrilateral \\(ABCD\\), \\(P, Q, R, S\\) are midpoints of sides \\(AB, BC, CD, DA\\). The area of \\(\\triangle APS + \\triangle CQR\\) equals:",
     ["\\(\\frac{1}{4}\\text{Area}(ABCD)\\)", "\\(\\frac{1}{2}\\text{Area}(ABCD)\\)", "\\(\\frac{1}{3}\\text{Area}(ABCD)\\)", "\\(\\frac{3}{8}\\text{Area}(ABCD)\\)"], "A",
     "\\(\\text{Area}(\\triangle APS) = \\frac{1}{4}\\text{Area}(\\triangle ABD)\\) and \\(\\text{Area}(\\triangle CQR) = \\frac{1}{4}\\text{Area}(\\triangle CBD)\\).",
     "Sum \\(= \\frac{1}{4}(\\text{Area}(\\triangle ABD) + \\text{Area}(\\triangle CBD)) = \\frac{1}{4}\\text{Area}(ABCD)\\).",
     "Option A is \\(\\frac{1}{4}\\text{Area}(ABCD)\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(BC\\), and \\(E\\) is the midpoint of \\(AD\\). Line \\(BE\\) meets \\(AC\\) at point \\(F\\). What is the ratio \\(\\frac{AF}{AC}\\)?",
     ["\\(\\frac{1}{2}\\)", "\\(\\frac{1}{3}\\)", "\\(\\frac{1}{4}\\)", "\\(\\frac{2}{3}\\)"], "B",
     "Draw \\(DG \\parallel BF\\) meeting \\(AC\\) at \\(G\\), then apply Midpoint Theorem.",
     "In \\(\\triangle BCF\\), \\(D\\) is the midpoint of \\(BC\\) and \\(DG \\parallel BF \\implies G\\) is the midpoint of \\(FC\\), so \\(FG = GC\\). In \\(\\triangle ADG\\), \\(E\\) is the midpoint of \\(AD\\) and \\(EF \\parallel DG \\implies F\\) is the midpoint of \\(AG\\), so \\(AF = FG\\). Thus \\(AF = FG = GC\\), so \\(AF = \\frac{1}{3}AC\\).",
     "Option B is \\(\\frac{1}{3}\\).")
]

for item in f:
    qs.append(make_q(TC, NAME, 'foundation', 'hard', item[0], item[1], item[2], item[3], item[4], item[5]))

print(f"Subtopic 5.3.1 completed: {len(qs)} questions (Target: 60).")

with open('scripts/mth2_531.json', 'w') as out:
    json.dump(qs, out, indent=2)
