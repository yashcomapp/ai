# scripts/generate_mth2_ch5_522.py
# Generates 55 questions for MH-9-MTH2-5-5.2.2: Diagonals of rhombus are perpendicular bisectors
# (32 exam, 13 practice, 10 foundation)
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

TC = 'MH-9-MTH2-5-5.2.2'
NAME = 'Diagonals of rhombus are perpendicular bisectors'
qs = []

# 32 Exam questions
e = [
    ("The diagonals of a rhombus have lengths \\(16\\text{ cm}\\) and \\(12\\text{ cm}\\). Find the length of each side of the rhombus.",
     ["\\(8\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(20\\text{ cm}\\)"], "B",
     "The diagonals of a rhombus are perpendicular bisectors of each other, forming four congruent right-angled triangles.",
     "The semi-diagonals are \\(8\\text{ cm}\\) and \\(6\\text{ cm}\\). Side \\(s = \\sqrt{8^2 + 6^2} = \\sqrt{64 + 36} = \\sqrt{100} = 10\\text{ cm}\\).",
     "Option B is \\(10\\text{ cm}\\)."),

    ("What is the area of a rhombus whose diagonals measure \\(24\\text{ cm}\\) and \\(18\\text{ cm}\\)?",
     ["\\(108\\text{ cm}^2\\)", "\\(216\\text{ cm}^2\\)", "\\(324\\text{ cm}^2\\)", "\\(432\\text{ cm}^2\\)"], "B",
     "The area of a rhombus is \\(\\frac{1}{2} d_1 d_2\\).",
     "\\(\\text{Area} = \\frac{1}{2} \\times 24 \\times 18 = 12 \\times 18 = 216\\text{ cm}^2\\).",
     "Option B is \\(216\\text{ cm}^2\\)."),

    ("If the perimeter of a rhombus is \\(52\\text{ cm}\\) and one diagonal is \\(10\\text{ cm}\\), find the length of the other diagonal.",
     ["\\(18\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(26\\text{ cm}\\)"], "C",
     "Side \\(s = \\frac{P}{4}\\), and \\((\\frac{d_1}{2})^2 + (\\frac{d_2}{2})^2 = s^2\\).",
     "\\(s = \\frac{52}{4} = 13\\text{ cm}\\). With \\(\\frac{d_1}{2} = 5\\text{ cm}\\), \\(5^2 + (\\frac{d_2}{2})^2 = 13^2 \\implies 25 + (\\frac{d_2}{2})^2 = 169 \\implies \\frac{d_2}{2} = 12\\text{ cm}\\). Thus \\(d_2 = 24\\text{ cm}\\).",
     "Option C is \\(24\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), diagonals intersect at \\(O\\). What is the exact measure of \\(\\angle AOB\\)?",
     ["\\(45^\\circ\\)", "\\(60^\\circ\\)", "\\(90^\\circ\\)", "\\(120^\\circ\\)"], "C",
     "The diagonals of a rhombus are perpendicular to each other.",
     "By theorem, \\(AC \\perp BD\\), which means the angle between the diagonals \\(\\angle AOB = 90^\\circ\\).",
     "Option C is \\(90^\\circ\\)."),

    ("In rhombus \\(ABCD\\), diagonal \\(AC\\) makes an angle of \\(35^\\circ\\) with side \\(AB\\). Find the measure of \\(\\angle ABC\\).",
     ["\\(70^\\circ\\)", "\\(100^\\circ\\)", "\\(110^\\circ\\)", "\\(120^\\circ\\)"], "C",
     "A diagonal of a rhombus bisects the vertex angle.",
     "Since \\(AC\\) bisects \\(\\angle A\\), \\(\\angle A = 2 \\times 35^\\circ = 70^\\circ\\). Adjacent angles in a rhombus are supplementary, so \\(\\angle ABC = 180^\\circ - 70^\\circ = 110^\\circ\\).",
     "Option C is \\(110^\\circ\\)."),

    ("If one angle of a rhombus is \\(60^\\circ\\) and the length of each side is \\(8\\text{ cm}\\), find the length of the shorter diagonal.",
     ["\\(4\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(8\\sqrt{3}\\text{ cm}\\)", "\\(16\\text{ cm}\\)"], "B",
     "The diagonal opposite the \\(60^\\circ\\) angle forms an equilateral triangle with the two adjacent sides.",
     "In \\(\\triangle ABD\\), \\(AB = AD = 8\\text{ cm}\\) and \\(\\angle A = 60^\\circ\\), so \\(\\triangle ABD\\) is equilateral. Therefore, diagonal \\(BD = 8\\text{ cm}\\).",
     "Option B is \\(8\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), one angle is \\(60^\\circ\\) and side is \\(10\\text{ cm}\\). What is the length of the longer diagonal?",
     ["\\(10\\sqrt{2}\\text{ cm}\\)", "\\(10\\sqrt{3}\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(20\\text{ cm}\\)"], "B",
     "In a \\(60^\\circ - 120^\\circ\\) rhombus, the longer diagonal is \\(s\\sqrt{3}\\).",
     "The semi-angle is \\(30^\\circ\\). The semi-diagonal \\(\\frac{d_1}{2} = 10 \\cos 30^\\circ = 10 \\times \\frac{\\sqrt{3}}{2} = 5\\sqrt{3}\\text{ cm}\\). Full diagonal \\(d_1 = 10\\sqrt{3}\\text{ cm}\\).",
     "Option B is \\(10\\sqrt{3}\\text{ cm}\\)."),

    ("The diagonals of a rhombus are in the ratio \\(3:4\\). If its area is \\(96\\text{ cm}^2\\), find the length of its side.",
     ["\\(8\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(15\\text{ cm}\\)"], "B",
     "\\(\\text{Area} = \\frac{1}{2} d_1 d_2\\) and \\(s = \\sqrt{(\\frac{d_1}{2})^2 + (\\frac{d_2}{2})^2}\\).",
     "Let diagonals be \\(3x\\) and \\(4x\\). \\(\\frac{1}{2}(3x)(4x) = 6x^2 = 96 \\implies x^2 = 16 \\implies x = 4\\). Diagonals are \\(12\\text{ cm}\\) and \\(16\\text{ cm}\\). Side \\(s = \\sqrt{6^2 + 8^2} = 10\\text{ cm}\\).",
     "Option B is \\(10\\text{ cm}\\)."),

    ("Find the perimeter of a rhombus whose diagonals are \\(30\\text{ cm}\\) and \\(40\\text{ cm}\\).",
     ["\\(80\\text{ cm}\\)", "\\(100\\text{ cm}\\)", "\\(120\\text{ cm}\\)", "\\(140\\text{ cm}\\)"], "B",
     "\\(s = \\sqrt{15^2 + 20^2} = 25\\text{ cm}\\), and \\(P = 4s\\).",
     "\\(P = 4 \\times 25 = 100\\text{ cm}\\).",
     "Option B is \\(100\\text{ cm}\\)."),

    ("The side of a rhombus is \\(13\\text{ cm}\\) and one diagonal is \\(24\\text{ cm}\\). Find the altitude of the rhombus.",
     ["\\(\\frac{120}{13}\\text{ cm}\\)", "\\(\\frac{240}{13}\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "A",
     "\\(\\text{Area} = \\frac{1}{2} d_1 d_2 = \\text{side} \\times \\text{altitude}\\).",
     "Semi-diagonal is \\(12\\text{ cm}\\). Other semi-diagonal \\(= \\sqrt{13^2 - 12^2} = 5\\text{ cm}\\), so \\(d_2 = 10\\text{ cm}\\). \\(\\text{Area} = \\frac{1}{2}(24)(10) = 120\\text{ cm}^2\\). Altitude \\(h = \\frac{120}{13}\\text{ cm}\\).",
     "Option A is \\(\\frac{120}{13}\\text{ cm}\\)."),

    ("A rhombus has perimeter \\(100\\text{ cm}\\) and one diagonal \\(30\\text{ cm}\\). What is the area of this rhombus?",
     ["\\(300\\text{ cm}^2\\)", "\\(500\\text{ cm}^2\\)", "\\(600\\text{ cm}^2\\)", "\\(1200\\text{ cm}^2\\)"], "C",
     "Side \\(s = \\frac{100}{4} = 25\\text{ cm}\\). In the right-angled triangle of half-diagonals, \\(s^2 = (\\frac{d_1}{2})^2 + (\\frac{d_2}{2})^2\\).",
     "One semi-diagonal is \\(15\\text{ cm}\\). The second semi-diagonal is \\(\\sqrt{25^2 - 15^2} = \\sqrt{625 - 225} = 20\\text{ cm}\\), so \\(d_2 = 40\\text{ cm}\\). Total area is \\(\\frac{1}{2}(30)(40) = 600\\text{ cm}^2\\).",
     "Option C is \\(600\\text{ cm}^2\\)."),

    ("If the diagonals of a parallelogram bisect each other at right angles, what type of quadrilateral is it?",
     ["A rectangle", "A rhombus", "A trapezium", "A kite only"], "B",
     "Theorem: A parallelogram with perpendicular diagonals is a rhombus.",
     "Perpendicular diagonals bisecting each other ensure that all four right-angled triangles are congruent by SAS, making all four sides equal. Thus it is a rhombus.",
     "Option B is a rhombus."),

    ("In rhombus \\(ABCD\\), \\(\\angle BAC = (3x - 5)^\\circ\\) and \\(\\angle DAC = (2x + 10)^\\circ\\). What is the measure of angle \\(\\angle BAD\\)?",
     ["\\(40^\\circ\\)", "\\(60^\\circ\\)", "\\(70^\\circ\\)", "\\(80^\\circ\\)"], "D",
     "Diagonal \\(AC\\) bisects angle \\(\\angle BAD\\).",
     "\\(3x - 5 = 2x + 10 \\implies x = 15\\). Then \\(\\angle BAC = 3(15) - 5 = 40^\\circ\\). Total \\(\\angle BAD = 2(40^\\circ) = 80^\\circ\\).",
     "Option D is \\(80^\\circ\\)."),

    ("The sum of the squares of the diagonals of a rhombus is \\(400\\text{ cm}^2\\). What is the length of each side of the rhombus?",
     ["\\(8\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(20\\text{ cm}\\)"], "B",
     "Relation: \\(d_1^2 + d_2^2 = 4s^2\\).",
     "\\(4s^2 = 400 \\implies s^2 = 100 \\implies s = 10\\text{ cm}\\).",
     "Option B is \\(10\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), diagonal \\(BD = 14\\text{ cm}\\) and side \\(AB = 25\\text{ cm}\\). Find the length of diagonal \\(AC\\).",
     ["\\(36\\text{ cm}\\)", "\\(40\\text{ cm}\\)", "\\(48\\text{ cm}\\)", "\\(50\\text{ cm}\\)"], "C",
     "\\((\\frac{d_1}{2})^2 = s^2 - (\\frac{d_2}{2})^2\\).",
     "\\(s = 25\\), \\(\\frac{d_2}{2} = 7\\). \\(\\frac{d_1}{2} = \\sqrt{25^2 - 7^2} = \\sqrt{625 - 49} = \\sqrt{576} = 24\\text{ cm}\\). Diagonal \\(AC = 2(24) = 48\\text{ cm}\\).",
     "Option C is \\(48\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), \\(\\angle B = 130^\\circ\\). What is the measure of \\(\\angle ACD\\)?",
     ["\\(25^\\circ\\)", "\\(35^\\circ\\)", "\\(50^\\circ\\)", "\\(65^\\circ\\)"], "A",
     "Consecutive angles are supplementary and diagonals bisect vertex angles.",
     "\\(\\angle C = 180^\\circ - 130^\\circ = 50^\\circ\\). Diagonal \\(AC\\) bisects \\(\\angle C\\), so \\(\\angle ACD = \\frac{50^\\circ}{2} = 25^\\circ\\).",
     "Option A is \\(25^\\circ\\)."),

    ("A rhombus has diagonals \\(2\\sqrt{5}\\text{ cm}\\) and \\(4\\sqrt{5}\\text{ cm}\\). What is its perimeter?",
     ["\\(16\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(25\\text{ cm}\\)"], "B",
     "\\(s = \\sqrt{(\\sqrt{5})^2 + (2\\sqrt{5})^2} = \\sqrt{5 + 20} = \\sqrt{25} = 5\\text{ cm}\\).",
     "Perimeter \\(P = 4s = 4(5) = 20\\text{ cm}\\).",
     "Option B is \\(20\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), \\(O\\) is the intersection of diagonals. If the area of \\(\\triangle AOB\\) is \\(25\\text{ cm}^2\\), what is the total area of the rhombus?",
     ["\\(50\\text{ cm}^2\\)", "\\(75\\text{ cm}^2\\)", "\\(100\\text{ cm}^2\\)", "\\(125\\text{ cm}^2\\)"], "C",
     "The four right-angled triangles formed by the diagonals of a rhombus have equal area.",
     "\\(\\text{Area}(ABCD) = 4 \\times \\text{Area}(\\triangle AOB) = 4 \\times 25 = 100\\text{ cm}^2\\).",
     "Option C is \\(100^\\circ\\text{ or } 100\\text{ cm}^2\\)."),

    ("If the diagonals of a rhombus are equal in length, what special quadrilateral is it?",
     ["A rectangle only", "A square", "A parallelogram with \\(60^\\circ\\) angles", "A general kite"], "B",
     "A rhombus with equal diagonals is a square.",
     "A rhombus already has four equal sides and perpendicular diagonals. If the diagonals are also equal, all vertex angles become \\(90^\\circ\\), which makes it a square.",
     "Option B is a square."),

    ("In rhombus \\(ABCD\\), diagonal \\(AC = 16\\text{ cm}\\) and diagonal \\(BD = 12\\text{ cm}\\). What is the perimeter of \\(\\triangle AOB\\)?",
     ["\\(20\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(28\\text{ cm}\\)", "\\(32\\text{ cm}\\)"], "B",
     "\\(OA = 8\\text{ cm}\\), \\(OB = 6\\text{ cm}\\), \\(AB = 10\\text{ cm}\\).",
     "Perimeter \\(= 8 + 6 + 10 = 24\\text{ cm}\\).",
     "Option B is \\(24\\text{ cm}\\)."),

    ("The area of a rhombus is \\(84\\text{ cm}^2\\). If one diagonal is \\(14\\text{ cm}\\), find the other diagonal.",
     ["\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(16\\text{ cm}\\)"], "B",
     "\\(\\text{Area} = \\frac{1}{2} d_1 d_2\\).",
     "\\(84 = \\frac{1}{2}(14)(d_2) \\implies 7d_2 = 84 \\implies d_2 = 12\\text{ cm}\\).",
     "Option B is \\(12\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), \\(O\\) is the intersection of diagonals. If \\(\\angle OAB = 28^\\circ\\), find \\(\\angle OBA\\).",
     ["\\(28^\\circ\\)", "\\(56^\\circ\\)", "\\(62^\\circ\\)", "\\(72^\\circ\\)"], "C",
     "\\(\\triangle AOB\\) is a right-angled triangle at \\(O\\).",
     "\\(\\angle OAB + \\angle OBA = 90^\\circ \\implies 28^\\circ + \\angle OBA = 90^\\circ \\implies \\angle OBA = 62^\\circ\\).",
     "Option C is \\(62^\\circ\\)."),

    ("In rhombus \\(ABCD\\), side \\(s = 15\\text{ cm}\\) and altitude \\(h = 8\\text{ cm}\\). What is the area of the rhombus?",
     ["\\(60\\text{ cm}^2\\)", "\\(100\\text{ cm}^2\\)", "\\(120\\text{ cm}^2\\)", "\\(240\\text{ cm}^2\\)"], "C",
     "Area of any rhombus can also be calculated as \\(\\text{base} \\times \\text{height}\\).",
     "\\(\\text{Area} = s \\times h = 15 \\times 8 = 120\\text{ cm}^2\\).",
     "Option C is \\(120\\text{ cm}^2\\)."),

    ("If the diagonals of a rhombus are \\(2m\\) and \\(2n\\), what is the length of its side in terms of \\(m\\) and \\(n\\)?",
     ["\\(m + n\\)", "\\(\\sqrt{m^2 + n^2}\\)", "\\(2\\sqrt{m^2 + n^2}\\)", "\\(m^2 + n^2\\)"], "B",
     "Semi-diagonals are \\(m\\) and \\(n\\).",
     "By Pythagoras theorem, \\(s = \\sqrt{m^2 + n^2}\\).",
     "Option B is \\(\\sqrt{m^2 + n^2}\\)."),

    ("In rhombus \\(ABCD\\), diagonal \\(AC = 10\\text{ cm}\\) and diagonal \\(BD = 24\\text{ cm}\\). Find the inradius of the rhombus (radius of inscribed circle).",
     ["\\(\\frac{45}{13}\\text{ cm}\\)", "\\(\\frac{60}{13}\\text{ cm}\\)", "\\(5\\text{ cm}\\)", "\\(6\\text{ cm}\\)"], "B",
     "Inradius \\(r = \\frac{\\text{Area}}{\\text{semi-perimeter}} = \\frac{\\frac{1}{2} d_1 d_2}{2s}\\).",
     "\\(s = \\sqrt{5^2 + 12^2} = 13\\text{ cm}\\). \\(\\text{Area} = \\frac{1}{2}(10)(24) = 120\\text{ cm}^2\\). Semi-perimeter \\(= 2(13) = 26\\text{ cm}\\). Thus \\(r = \\frac{120}{26} = \\frac{60}{13}\\text{ cm}\\).",
     "Option B is \\(\\frac{60}{13}\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), diagonals intersect at \\(O\\). If \\(OA = 3x - 4\\) and \\(OC = x + 6\\), find \\(OA\\).",
     ["\\(9\\text{ units}\\)", "\\(11\\text{ units}\\)", "\\(13\\text{ units}\\)", "\\(15\\text{ units}\\)"], "B",
     "\\(OA = OC\\).",
     "\\(3x - 4 = x + 6 \\implies 2x = 10 \\implies x = 5\\). Thus \\(OA = 3(5) - 4 = 11\\text{ units}\\).",
     "Option B is \\(11\\text{ units}\\)."),

    ("In rhombus \\(ABCD\\), if \\(\\angle A = 100^\\circ\\), find the angle made by diagonal \\(BD\\) with side \\(AB\\).",
     ["\\(40^\\circ\\)", "\\(50^\\circ\\)", "\\(80^\\circ\\)", "\\(100^\\circ\\)"], "A",
     "Consecutive angle \\(\\angle B = 180^\\circ - 100^\\circ = 80^\\circ\\). Diagonal \\(BD\\) bisects \\(\\angle B\\).",
     "\\(\\angle ABD = \\frac{80^\\circ}{2} = 40^\\circ\\).",
     "Option A is \\(40^\\circ\\)."),

    ("A rhombus has perimeter \\(104\\text{ cm}\\) and one diagonal \\(48\\text{ cm}\\). What is its area?",
     ["\\(240\\text{ cm}^2\\)", "\\(360\\text{ cm}^2\\)", "\\(480\\text{ cm}^2\\)", "\\(960\\text{ cm}^2\\)"], "C",
     "Side \\(s = 26\\text{ cm}\\). Semi-diagonal \\(= 24\\text{ cm}\\).",
     "Other semi-diagonal \\(= \\sqrt{26^2 - 24^2} = \\sqrt{676 - 576} = 10\\text{ cm}\\). Full diagonal \\(d_2 = 20\\text{ cm}\\). Area \\(= \\frac{1}{2}(48)(20) = 480\\text{ cm}^2\\).",
     "Option C is \\(480\\text{ cm}^2\\)."),

    ("In rhombus \\(ABCD\\), side length is \\(a\\) and one of the vertex angles measures \\(120^\\circ\\). What is the exact length of the longer diagonal?",
     ["\\(a\\)", "\\(a\\sqrt{2}\\)", "\\(a\\sqrt{3}\\)", "\\(2a\\)"], "C",
     "The longer diagonal lies opposite the \\(120^\\circ\\) angle and divides the rhombus into two congruent isosceles triangles with vertex angle \\(120^\\circ\\).",
     "By Law of Cosines or using semi-angles: \\(d_1 = 2a \\cos 30^\\circ = 2a \\left(\\frac{\\sqrt{3}}{2}\\right) = a\\sqrt{3}\\).",
     "Option C is \\(a\\sqrt{3}\\)."),

    ("In rhombus \\(ABCD\\), \\(AB = 20\\text{ cm}\\) and diagonal \\(AC = 32\\text{ cm}\\). Find the length of diagonal \\(BD\\).",
     ["\\(18\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(28\\text{ cm}\\)"], "C",
     "\\(\\frac{d_2}{2} = \\sqrt{s^2 - (\\frac{d_1}{2})^2}\\).",
     "\\(\\frac{d_2}{2} = \\sqrt{20^2 - 16^2} = \\sqrt{400 - 256} = 12\\text{ cm}\\). Thus \\(BD = 24\\text{ cm}\\).",
     "Option C is \\(24\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), diagonal \\(AC\\) has length \\(14\\text{ cm}\\) and diagonal \\(BD\\) has length \\(48\\text{ cm}\\). Find the perimeter of the rhombus.",
     ["\\(80\\text{ cm}\\)", "\\(96\\text{ cm}\\)", "\\(100\\text{ cm}\\)", "\\(104\\text{ cm}\\)"], "C",
     "\\(s = \\sqrt{7^2 + 24^2} = 25\\text{ cm}\\).",
     "Perimeter \\(= 4(25) = 100\\text{ cm}\\).",
     "Option C is \\(100\\text{ cm}\\)."),

    ("The side of a rhombus is \\(10\\text{ cm}\\) and its area is \\(80\\text{ cm}^2\\). What is the distance between any pair of its opposite parallel sides?",
     ["\\(6\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "B",
     "Distance between parallel sides is the altitude \\(h = \\frac{\\text{Area}}{\\text{side}}\\).",
     "\\(h = \\frac{80}{10} = 8\\text{ cm}\\).",
     "Option B is \\(8\\text{ cm}\\).")
]

for item in e:
    qs.append(make_q(TC, NAME, 'exam', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 13 Practice questions
p = [
    ("In rhombus \\(ABCD\\), diagonals intersect at \\(O\\). If \\(OA = 8\\text{ cm}\\) and \\(OB = 15\\text{ cm}\\), find the perimeter of the rhombus.",
     ["\\(52\\text{ cm}\\)", "\\(60\\text{ cm}\\)", "\\(68\\text{ cm}\\)", "\\(76\\text{ cm}\\)"], "C",
     "\\(s = \\sqrt{8^2 + 15^2} = \\sqrt{64 + 225} = 17\\text{ cm}\\).",
     "Perimeter \\(P = 4(17) = 68\\text{ cm}\\).",
     "Option C is \\(68\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), \\(\\angle ADC = 140^\\circ\\). What is the measure of \\(\\angle BAC\\)?",
     ["\\(20^\\circ\\)", "\\(40^\\circ\\)", "\\(70^\\circ\\)", "\\(90^\\circ\\)"], "A",
     "\\(\\angle A = 180^\\circ - 140^\\circ = 40^\\circ\\). Diagonal \\(AC\\) bisects \\(\\angle A\\).",
     "\\(\\angle BAC = \\frac{40^\\circ}{2} = 20^\\circ\\).",
     "Option A is \\(20^\\circ\\)."),

    ("The area of a rhombus is \\(150\\text{ cm}^2\\). If one diagonal is \\(20\\text{ cm}\\), find the other diagonal.",
     ["\\(12\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(18\\text{ cm}\\)", "\\(25\\text{ cm}\\)"], "B",
     "\\(\\text{Area} = \\frac{1}{2} d_1 d_2\\).",
     "\\(150 = \\frac{1}{2}(20)(d_2) \\implies 10 d_2 = 150 \\implies d_2 = 15\\text{ cm}\\).",
     "Option B is \\(15\\text{ cm}\\)."),

    ("If the perimeter of a rhombus is \\(40\\text{ cm}\\) and one diagonal is \\(12\\text{ cm}\\), find its area.",
     ["\\(48\\text{ cm}^2\\)", "\\(96\\text{ cm}^2\\)", "\\(120\\text{ cm}^2\\)", "\\(144\\text{ cm}^2\\)"], "B",
     "\\(s = 10\\text{ cm}\\). Semi-diagonal is \\(6\\text{ cm}\\). Other semi-diagonal \\(= \\sqrt{10^2 - 6^2} = 8\\text{ cm}\\).",
     "\\(d_2 = 16\\text{ cm}\\). Area \\(= \\frac{1}{2}(12)(16) = 96\\text{ cm}^2\\).",
     "Option B is \\(96\\text{ cm}^2\\)."),

    ("In rhombus \\(ABCD\\), diagonals intersect at \\(O\\). If \\(\\angle ODC = 52^\\circ\\), what is \\(\\angle OCD\\)?",
     ["\\(38^\\circ\\)", "\\(48^\\circ\\)", "\\(52^\\circ\\)", "\\(90^\\circ\\)"], "A",
     "In right triangle \\(\\triangle OCD\\), acute angles sum to \\(90^\\circ\\).",
     "\\(\\angle OCD = 90^\\circ - 52^\\circ = 38^\\circ\\).",
     "Option A is \\(38^\\circ\\)."),

    ("A rhombus has diagonals \\(10\\text{ cm}\\) and \\(10\\sqrt{3}\\text{ cm}\\). What are its interior angle measures?",
     ["\\(45^\\circ\\text{ and } 135^\\circ\\)", "\\(60^\\circ\\text{ and } 120^\\circ\\)", "\\(75^\\circ\\text{ and } 105^\\circ\\)", "\\(90^\\circ\\text{ and } 90^\\circ\\)"], "B",
     "\\(\\tan(\\frac{\\theta}{2}) = \\frac{5}{5\\sqrt{3}} = \\frac{1}{\\sqrt{3}} \\implies \\frac{\\theta}{2} = 30^\\circ\\).",
     "The angles are \\(2(30^\\circ) = 60^\\circ\\) and \\(180^\\circ - 60^\\circ = 120^\\circ\\).",
     "Option B is \\(60^\\circ\\text{ and } 120^\\circ\\)."),

    ("In rhombus \\(ABCD\\), diagonal \\(AC = 18\\text{ cm}\\) and diagonal \\(BD = 24\\text{ cm}\\). Find the length of side \\(BC\\).",
     ["\\(12\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(16\\text{ cm}\\)", "\\(18\\text{ cm}\\)"], "B",
     "The diagonals of a rhombus are perpendicular bisectors, so \\(s = \\sqrt{(d_1/2)^2 + (d_2/2)^2}\\).",
     "Semi-diagonals are \\(9\\text{ cm}\\) and \\(12\\text{ cm}\\). Side \\(s = \\sqrt{9^2 + 12^2} = \\sqrt{81 + 144} = \\sqrt{225} = 15\\text{ cm}\\).",
     "Option B is \\(15\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), \\(\\angle B = 100^\\circ\\). The bisector of \\(\\angle A\\) meets diagonal \\(BD\\) at which point?",
     ["At vertex \\(B\\)", "At the center \\(O\\) where diagonals intersect", "At the midpoint of side \\(AD\\)", "Outside the rhombus boundary"], "B",
     "The diagonal \\(AC\\) is the bisector of \\(\\angle A\\).",
     "Since \\(AC\\) is the angle bisector of \\(\\angle A\\), it intersects diagonal \\(BD\\) exactly at the intersection point \\(O\\).",
     "Option B is correct."),

    ("If a rhombus has side \\(17\\text{ cm}\\) and one diagonal \\(16\\text{ cm}\\), find the length of the second diagonal.",
     ["\\(20\\text{ cm}\\)", "\\(25\\text{ cm}\\)", "\\(30\\text{ cm}\\)", "\\(34\\text{ cm}\\)"], "C",
     "\\(\\frac{d_2}{2} = \\sqrt{17^2 - 8^2} = \\sqrt{289 - 64} = 15\\text{ cm}\\).",
     "\\(d_2 = 2(15) = 30\\text{ cm}\\).",
     "Option C is \\(30\\text{ cm}\\)."),

    ("What is the ratio of the area of a rhombus to the product of its diagonals?",
     ["\\(1:4\\)", "\\(1:2\\)", "\\(1:1\\)", "\\(2:1\\)"], "B",
     "Formula: \\(\\text{Area} = \\frac{1}{2} d_1 d_2\\).",
     "The ratio is \\(\\frac{\\text{Area}}{d_1 d_2} = \\frac{1}{2}\\), so \\(1:2\\).",
     "Option B is \\(1:2\\)."),

    ("In rhombus \\(ABCD\\), diagonals intersect at \\(O\\). If \\(OB = 3\\text{ cm}\\) and \\(AB = 5\\text{ cm}\\), find the length of diagonal \\(AC\\).",
     ["\\(4\\text{ cm}\\)", "\\(6\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(10\\text{ cm}\\)"], "C",
     "\\(OA = \\sqrt{5^2 - 3^2} = 4\\text{ cm}\\).",
     "\\(AC = 2(4) = 8\\text{ cm}\\).",
     "Option C is \\(8\\text{ cm}\\)."),

    ("The perimeter of a rhombus is \\(80\\text{ cm}\\) and its height is \\(7\\text{ cm}\\). Find its area.",
     ["\\(70\\text{ cm}^2\\)", "\\(140\\text{ cm}^2\\)", "\\(210\\text{ cm}^2\\)", "\\(280\\text{ cm}^2\\)"], "B",
     "Side \\(s = \\frac{80}{4} = 20\\text{ cm}\\).",
     "\\(\\text{Area} = s \\times h = 20 \\times 7 = 140\\text{ cm}^2\\).",
     "Option B is \\(140\\text{ cm}^2\\)."),

    ("In rhombus \\(ABCD\\), \\(\\angle C = 84^\\circ\\). What is the angle between side \\(BC\\) and diagonal \\(BD\\)?",
     ["\\(42^\\circ\\)", "\\(48^\\circ\\)", "\\(84^\\circ\\)", "\\(96^\\circ\\)"], "B",
     "\\(\\angle B = 180^\\circ - 84^\\circ = 96^\\circ\\). Diagonal \\(BD\\) bisects \\(\\angle B\\).",
     "Angle is \\(\\frac{96^\\circ}{2} = 48^\\circ\\).",
     "Option B is \\(48^\\circ\\).")
]

for item in p:
    qs.append(make_q(TC, NAME, 'practice', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 10 Foundation questions
f = [
    ("In rhombus \\(ABCD\\), \\(AC = d_1\\) and \\(BD = d_2\\). What is the radius \\(r\\) of the circle tangent to all four sides of the rhombus?",
     ["\\(\\frac{d_1 d_2}{2\\sqrt{d_1^2 + d_2^2}}\\)", "\\(\\frac{d_1 d_2}{\\sqrt{d_1^2 + d_2^2}}\\)", "\\(\\frac{2d_1 d_2}{\\sqrt{d_1^2 + d_2^2}}\\)", "\\(\\frac{d_1 + d_2}{4}\\)"], "A",
     "Inradius \\(r\\) equals the altitude from \\(O\\) to side \\(AB\\) in right triangle \\(\\triangle AOB\\).",
     "In right triangle \\(\\triangle AOB\\), legs are \\(\\frac{d_1}{2}\\) and \\(\\frac{d_2}{2}\\), hypotenuse is \\(s = \\frac{1}{2}\\sqrt{d_1^2 + d_2^2}\\). The altitude to hypotenuse is \\(r = \\frac{\\text{leg}_1 \\times \\text{leg}_2}{\\text{hypotenuse}} = \\frac{\\frac{d_1}{2} \\times \\frac{d_2}{2}}{\\frac{1}{2}\\sqrt{d_1^2 + d_2^2}} = \\frac{d_1 d_2}{2\\sqrt{d_1^2 + d_2^2}}\\).",
     "Option A is correct."),

    ("In rhombus \\(ABCD\\), diagonal \\(AC = 30\\text{ cm}\\) and diagonal \\(BD = 40\\text{ cm}\\). Find the radius of the inscribed circle.",
     ["\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(20\\text{ cm}\\)"], "B",
     "\\(r = \\frac{d_1 d_2}{2\\sqrt{d_1^2 + d_2^2}}\\).",
     "\\(\\sqrt{30^2 + 40^2} = 50\\text{ cm}\\). Thus \\(r = \\frac{30 \\times 40}{2 \\times 50} = \\frac{1200}{100} = 12\\text{ cm}\\).",
     "Option B is \\(12\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), points \\(E, F, G, H\\) are midpoints of sides \\(AB, BC, CD, DA\\). If \\(AC = 16\\text{ cm}\\) and \\(BD = 12\\text{ cm}\\), find the area of rectangle \\(EFGH\\).",
     ["\\(24\\text{ cm}^2\\)", "\\(48\\text{ cm}^2\\)", "\\(96\\text{ cm}^2\\)", "\\(192\\text{ cm}^2\\)"], "B",
     "The area of the midpoint quadrilateral is half the area of the original rhombus.",
     "\\(\\text{Area}(ABCD) = \\frac{1}{2}(16)(12) = 96\\text{ cm}^2\\). Thus \\(\\text{Area}(EFGH) = \\frac{1}{2}(96) = 48\\text{ cm}^2\\).",
     "Option B is \\(48\\text{ cm}^2\\)."),

    ("In rhombus \\(ABCD\\), \\(\\angle A = 60^\\circ\\). What is the ratio of the area of the circumscribed circle of \\(\\triangle ABD\\) to the area of the inscribed circle of \\(ABCD\\)?",
     ["\\(4:3\\)", "\\(16:9\\)", "\\(2:1\\)", "\\(16:3\\)"], "B",
     "\\(\\triangle ABD\\) is equilateral with side \\(s\\), circumradius \\(R = \\frac{s}{\\sqrt{3}}\\). For \\(ABCD\\), inradius \\(r = \\frac{s\\sqrt{3}}{4}\\).",
     "\\(\\frac{R^2}{r^2} = \\frac{s^2/3}{3s^2/16} = \\frac{16}{9}\\).",
     "Option B is \\(16:9\\)."),

    ("A rhombus has diagonals along lines \\(3x - 4y = 0\\) and \\(4x + 3y = 0\\). What does this confirm about the angles between the diagonals?",
     ["They meet at \\(45^\\circ\\)",
      "They are perpendicular because \\(m_1 m_2 = (\\frac{3}{4})(-\\frac{4}{3}) = -1\\)",
      "They meet at \\(60^\\circ\\)",
      "They are parallel lines"], "B",
     "Perpendicular lines have product of slopes equal to \\(-1\\).",
     "The slopes are \\(m_1 = \\frac{3}{4}\\) and \\(m_2 = -\\frac{4}{3}\\). Product is \\(-1\\), proving perpendicularity.",
     "Option B is correct."),

    ("In rhombus \\(ABCD\\), \\(O\\) is the center. Let \\(P\\) be any point on diagonal \\(AC\\). Which relation holds between segments \\(PB\\) and \\(PD\\)?",
     ["\\(PB > PD\\)", "\\(PB = PD\\)", "\\(PB + PD = AC\\)", "\\(PB \\perp PD\\)"], "B",
     "Reflection symmetry across diagonal \\(AC\\).",
     "Diagonal \\(AC\\) is the perpendicular bisector of diagonal \\(BD\\). Any point on the perpendicular bisector is equidistant from the endpoints \\(B\\) and \\(D\\), so \\(PB = PD\\).",
     "Option B is \\(PB = PD\\)."),

    ("In rhombus \\(ABCD\\), \\(\\angle A = 120^\\circ\\) and \\(AC = 6\\text{ cm}\\). Find the perimeter of the rhombus.",
     ["\\(12\\sqrt{3}\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(24\\sqrt{3}\\text{ cm}\\)", "\\(36\\text{ cm}\\)"], "B",
     "In a \\(120^\\circ\\) rhombus, the shorter diagonal \\(AC = s\\) (or \\(BD = s\\)).",
     "Here \\(\\angle A = 120^\\circ\\) is obtuse, so diagonal \\(AC\\) connects obtuse angles, making it the shorter diagonal! Thus \\(s = AC = 6\\text{ cm}\\). (Or \\(\\frac{AC}{2} = s \\sin 30^\\circ = \\frac{s}{2} \\implies AC = s\\)). Perimeter \\(P = 4s = 4(6) = 24\\text{ cm}\\).",
     "Option B is \\(24\\text{ cm}\\)."),

    ("In rhombus \\(ABCD\\), side \\(s = 25\\text{ cm}\\). Diagonals \\(d_1\\) and \\(d_2\\) are integers with \\(d_1 > d_2\\). If the area is \\(336\\text{ cm}^2\\), find \\(d_1 - d_2\\).",
     ["\\(14\\text{ cm}\\)", "\\(28\\text{ cm}\\)", "\\(32\\text{ cm}\\)", "\\(34\\text{ cm}\\)"], "B",
     "\\(d_1^2 + d_2^2 = 4s^2 = 4(625) = 2500\\) and \\(d_1 d_2 = 2(336) = 672\\).",
     "\\((d_1 - d_2)^2 = (d_1^2 + d_2^2) - 2d_1 d_2 = 2500 - 2(672) = 2500 - 1344 = 1156\\). Thus \\(d_1 - d_2 = \\sqrt{1156} = 34\\text{ cm}\\)!",
     "Option D is \\(34\\text{ cm}\\)."),

    ("Let \\(ABCD\\) be a rhombus with center \\(O\\). Perpendiculars from \\(O\\) are dropped to the four sides, meeting them at \\(P, Q, R, S\\). What geometric figure is \\(PQRS\\)?",
     ["A general parallelogram", "A cyclic quadrilateral and a rectangle", "A rhombus", "A square only"], "B",
     "The four feet of perpendiculars from the incenter form a cyclic rectangle.",
     "Since \\(OP = OQ = OR = OS = r\\), all four points lie on the inscribed circle (cyclic). The opposite sides are parallel and adjacent sides meet at right angles, making \\(PQRS\\) a rectangle.",
     "Option B is correct."),

    ("In rhombus \\(ABCD\\), diagonal \\(AC = 12\\text{ cm}\\) and diagonal \\(BD = 16\\text{ cm}\\). A line parallel to \\(BD\\) intersects sides \\(AB\\) and \\(AD\\) at points \\(X\\) and \\(Y\\) such that \\(AX = \\frac{1}{4}AB\\). Find the length of \\(XY\\).",
     ["\\(3\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(6\\text{ cm}\\)", "\\(8\\text{ cm}\\)"], "B",
     "By similarity of triangles \\(\\triangle AXY \\sim \\triangle ABD\\).",
     "Since \\(XY \\parallel BD\\), \\(\\frac{XY}{BD} = \\frac{AX}{AB} = \\frac{1}{4}\\). Thus \\(XY = \\frac{1}{4}(16) = 4\\text{ cm}\\).",
     "Option B is \\(4\\text{ cm}\\).")
]

for item in f:
    qs.append(make_q(TC, NAME, 'foundation', 'hard', item[0], item[1], item[2], item[3], item[4], item[5]))

print(f"Subtopic 5.2.2 completed: {len(qs)} questions (Target: 55).")

with open('scripts/mth2_522.json', 'w') as out:
    json.dump(qs, out, indent=2)
