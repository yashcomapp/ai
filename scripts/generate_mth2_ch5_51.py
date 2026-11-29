# scripts/generate_mth2_ch5_51.py
# Generates 134 questions for MH-9-MTH2-5 Topic 5.1
# Subtopic 5.1.1: 42 questions (25 exam, 12 practice, 5 foundation)
# Subtopic 5.1.2: 41 questions (19 exam, 18 practice, 4 foundation)
# Subtopic 5.1.3: 51 questions (28 exam, 13 practice, 10 foundation)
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

questions = []

TC_511 = 'MH-9-MTH2-5-5.1.1'
NAME_511 = 'Opposite sides and opposite angles theorem'

# 5.1.1: 42 Questions (25 exam, 12 practice, 5 foundation)
# (1..25 exam)
e511 = [
    ("In parallelogram \\(PQRS\\), the measure of \\(\\angle P = (4x - 15)^\\circ\\) and \\(\\angle R = (2x + 35)^\\circ\\). What is the value of \\(x\\)?",
     ["\\(20\\)", "\\(25\\)", "\\(30\\)", "\\(35\\)"], "B",
     "Opposite angles of a parallelogram are congruent.",
     "\\(4x - 15 = 2x + 35 \\implies 2x = 50 \\implies x = 25\\).",
     "Option B is \\(x = 25\\); both angles equal \\(85^\\circ\\)."),
    ("Two adjacent angles of parallelogram \\(ABCD\\) have measures in the ratio \\(4:5\\). Find the measure of the smaller angle.",
     ["\\(70^\\circ\\)", "\\(80^\\circ\\)", "\\(100^\\circ\\)", "\\(90^\\circ\\)"], "B",
     "Adjacent interior angles of a parallelogram are supplementary.",
     "\\(4k + 5k = 180^\\circ \\implies 9k = 180^\\circ \\implies k = 20^\\circ\\). Smaller angle is \\(4(20^\\circ) = 80^\\circ\\).",
     "Option B is \\(80^\\circ\\); the larger angle is \\(100^\\circ\\)."),
    ("In parallelogram \\(KLMN\\), side \\(KL = (5y - 7)\\text{ cm}\\) and side \\(MN = (2y + 11)\\text{ cm}\\). Find the length of side \\(KL\\).",
     ["\\(18\\text{ cm}\\)", "\\(21\\text{ cm}\\)", "\\(23\\text{ cm}\\)", "\\(25\\text{ cm}\\)"], "C",
     "Opposite sides of a parallelogram are congruent.",
     "\\(5y - 7 = 2y + 11 \\implies 3y = 18 \\implies y = 6\\). Thus \\(KL = 5(6) - 7 = 23\\text{ cm}\\).",
     "Option C is \\(23\\text{ cm}\\)."),
    ("One angle of a parallelogram is \\(36^\\circ\\) less than twice its consecutive angle. What is the measure of the larger angle?",
     ["\\(72^\\circ\\)", "\\(108^\\circ\\)", "\\(116^\\circ\\)", "\\(124^\\circ\\)"], "B",
     "Consecutive angles in a parallelogram are supplementary.",
     "Let the smaller angle be \\(\\theta\\). \\(\\theta + (2\\theta - 36^\\circ) = 180^\\circ \\implies 3\\theta = 216^\\circ \\implies \\theta = 72^\\circ\\). The larger angle is \\(108^\\circ\\).",
     "Option B is \\(108^\\circ\\)."),
    ("The perimeter of parallelogram \\(WXYZ\\) is \\(64\\text{ cm}\\). Side \\(WX\\) exceeds side \\(XY\\) by \\(6\\text{ cm}\\). Find \\(XY\\).",
     ["\\(13\\text{ cm}\\)", "\\(16\\text{ cm}\\)", "\\(19\\text{ cm}\\)", "\\(26\\text{ cm}\\)"], "A",
     "Perimeter of a parallelogram is \\(2(a + b)\\).",
     "\\(2(XY + XY + 6) = 64 \\implies 2XY + 6 = 32 \\implies 2XY = 26 \\implies XY = 13\\text{ cm}\\).",
     "Option A is \\(13\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), if \\(\\angle B = 115^\\circ\\), find the measures of \\(\\angle A\\) and \\(\\angle C\\).",
     ["\\(\\angle A = 65^\\circ, \\angle C = 65^\\circ\\)", "\\(\\angle A = 115^\\circ, \\angle C = 65^\\circ\\)", "\\(\\angle A = 65^\\circ, \\angle C = 115^\\circ\\)", "\\(\\angle A = 75^\\circ, \\angle C = 75^\\circ\\)"], "A",
     "Adjacent angles are supplementary and opposite angles are congruent.",
     "\\(\\angle A = 180^\\circ - 115^\\circ = 65^\\circ\\). Opposite angle \\(\\angle C = \\angle A = 65^\\circ\\).",
     "Option A is correct."),
    ("If two adjacent sides of a parallelogram measure \\(8.5\\text{ cm}\\) and \\(5.5\\text{ cm}\\), what is its perimeter?",
     ["\\(24\\text{ cm}\\)", "\\(28\\text{ cm}\\)", "\\(30\\text{ cm}\\)", "\\(32\\text{ cm}\\)"], "B",
     "Perimeter equals \\(2(a + b)\\).",
     "\\(P = 2(8.5 + 5.5) = 2(14) = 28\\text{ cm}\\).",
     "Option B is \\(28\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), the bisectors of \\(\\angle A\\) and \\(\\angle B\\) meet at point \\(P\\). What is the measure of \\(\\angle APB\\)?",
     ["\\(60^\\circ\\)", "\\(75^\\circ\\)", "\\(90^\\circ\\)", "\\(120^\\circ\\)"], "C",
     "Adjacent angles in a parallelogram are supplementary; their half-angles sum to \\(90^\\circ\\).",
     "In \\(\\triangle APB\\), \\(\\frac{1}{2}\\angle A + \\frac{1}{2}\\angle B = 90^\\circ\\). Thus \\(\\angle APB = 180^\\circ - 90^\\circ = 90^\\circ\\).",
     "Option C is \\(90^\\circ\\)."),
    ("In parallelogram \\(ABCD\\), \\(\\angle A = (3x + 10)^\\circ\\) and \\(\\angle B = (2x + 20)^\\circ\\). Find \\(\\angle C\\).",
     ["\\(70^\\circ\\)", "\\(80^\\circ\\)", "\\(100^\\circ\\)", "\\(110^\\circ\\)"], "C",
     "Consecutive angles are supplementary and opposite angles are congruent.",
     "\\(3x + 10 + 2x + 20 = 180 \\implies 5x + 30 = 180 \\implies 5x = 150 \\implies x = 30\\). Thus \\(\\angle C = \\angle A = 3(30) + 10 = 100^\\circ\\).",
     "Option C is \\(100^\\circ\\)."),
    ("Parallelogram \\(ABCD\\) has side \\(AB = 16\\text{ cm}\\) with altitude \\(h_1 = 9\\text{ cm}\\). If side \\(AD = 12\\text{ cm}\\), find altitude \\(h_2\\) to side \\(AD\\).",
     ["\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(15\\text{ cm}\\)"], "B",
     "Area of parallelogram is constant: \\(b_1 h_1 = b_2 h_2\\).",
     "\\(16 \\times 9 = 144\\text{ cm}^2\\). Then \\(12 \\times h_2 = 144 \\implies h_2 = 12\\text{ cm}\\).",
     "Option B is \\(12\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), diagonal \\(BD\\) makes angles of \\(38^\\circ\\) and \\(42^\\circ\\) with sides \\(DA\\) and \\(DC\\) respectively. Determine \\(\\angle A\\).",
     ["\\(80^\\circ\\)", "\\(90^\\circ\\)", "\\(100^\\circ\\)", "\\(110^\\circ\\)"], "C",
     "Total angle \\(\\angle D = \\angle ADB + \\angle BDC\\); consecutive angles are supplementary.",
     "\\(\\angle D = 38^\\circ + 42^\\circ = 80^\\circ\\). Thus \\(\\angle A = 180^\\circ - 80^\\circ = 100^\\circ\\).",
     "Option C is \\(100^\\circ\\)."),
    ("In parallelogram \\(ABCD\\), \\(AB = 3x - y\\), \\(CD = x + 7\\), \\(BC = x + 2y\\), and \\(AD = 2x + 1\\). Find the length of side \\(AB\\).",
     ["\\(10\\text{ units}\\)", "\\(11\\text{ units}\\)", "\\(12\\text{ units}\\)", "\\(14\\text{ units}\\)"], "C",
     "Opposite sides are equal: \\(AB = CD\\) and \\(BC = AD\\).",
     "\\(3x - y = x + 7 \\implies 2x - y = 7\\) and \\(x + 2y = 2x + 1 \\implies 2y - x = 1\\). Solving gives \\(x = 5, y = 3\\). Thus \\(AB = 3(5) - 3 = 12\\).",
     "Option C is \\(12\\text{ units}\\)."),
    ("In parallelogram \\(PQRS\\), \\(\\angle P = (2x + 10)^\\circ\\) and \\(\\angle Q = (3x - 40)^\\circ\\). Determine the measure of \\(\\angle S\\).",
     ["\\(42^\\circ\\)", "\\(84^\\circ\\)", "\\(86^\\circ\\)", "\\(94^\\circ\\)"], "C",
     "\\(\\angle P\\) and \\(\\angle Q\\) are supplementary; \\(\\angle S = \\angle Q\\).",
     "\\(2x + 10 + 3x - 40 = 180 \\implies 5x = 210 \\implies x = 42\\). Then \\(\\angle S = \\angle Q = 3(42) - 40 = 86^\\circ\\).",
     "Option C is \\(86^\\circ\\)."),
    ("The perimeter of a parallelogram is \\(80\\text{ cm}\\). The ratio of two adjacent sides is \\(3:5\\). Find the length of the longer side.",
     ["\\(15\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(25\\text{ cm}\\)", "\\(30\\text{ cm}\\)"], "C",
     "Perimeter is \\(2(3k + 5k) = 16k\\).",
     "\\(16k = 80 \\implies k = 5\\). The longer side is \\(5(5) = 25\\text{ cm}\\).",
     "Option C is \\(25\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), altitude \\(AM \\perp CD\\) and altitude \\(AN \\perp BC\\). If \\(\\angle MAN = 55^\\circ\\), find the obtuse angle of the parallelogram.",
     ["\\(115^\\circ\\)", "\\(120^\\circ\\)", "\\(125^\\circ\\)", "\\(135^\\circ\\)"], "C",
     "In quadrilateral \\(AMCN\\), the sum of angles is \\(360^\\circ\\), and angles at \\(M, N\\) are \\(90^\\circ\\).",
     "\\(\\angle C + \\angle MAN = 180^\\circ \\implies \\angle C = 180^\\circ - 55^\\circ = 125^\\circ\\).",
     "Option C is \\(125^\\circ\\)."),
    ("In parallelogram \\(ABCD\\), \\(\\angle A\\) is twice the measure of \\(\\angle B\\). What is the measure of \\(\\angle D\\)?",
     ["\\(60^\\circ\\)", "\\(90^\\circ\\)", "\\(120^\\circ\\)", "\\(150^\\circ\\)"], "A",
     "Consecutive angles are supplementary and opposite angles are congruent.",
     "\\(2\\angle B + \\angle B = 180^\\circ \\implies \\angle B = 60^\\circ\\). Since \\(\\angle D = \\angle B\\), \\(\\angle D = 60^\\circ\\).",
     "Option A is \\(60^\\circ\\)."),
    ("In parallelogram \\(PQRS\\), the bisector of \\(\\angle P\\) meets side \\(RS\\) at point \\(M\\). If \\(PQ = 14\\text{ cm}\\) and \\(PS = 9\\text{ cm}\\), find segment \\(RM\\).",
     ["\\(4\\text{ cm}\\)", "\\(5\\text{ cm}\\)", "\\(7\\text{ cm}\\)", "\\(9\\text{ cm}\\)"], "B",
     "The angle bisector of a parallelogram forms an isosceles triangle with the adjacent side.",
     "\\(\\angle SPM = \\angle MPQ = \\angle SMP \\implies SM = PS = 9\\text{ cm}\\). Thus \\(RM = SR - SM = 14 - 9 = 5\\text{ cm}\\).",
     "Option B is \\(5\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), \\(\\angle A = (5x - 8)^\\circ\\) and \\(\\angle C = (3x + 16)^\\circ\\). Determine \\(\\angle B\\).",
     ["\\(52^\\circ\\)", "\\(128^\\circ\\)", "\\(132^\\circ\\)", "\\(148^\\circ\\)"], "B",
     "Opposite angles are congruent and consecutive angles are supplementary.",
     "\\(5x - 8 = 3x + 16 \\implies 2x = 24 \\implies x = 12\\). Thus \\(\\angle A = 52^\\circ\\) and \\(\\angle B = 180^\\circ - 52^\\circ = 128^\\circ\\).",
     "Option B is \\(128^\\circ\\)."),
    ("In parallelogram \\(EFGH\\), sides \\(EF = 2a + 3b\\), \\(GH = 17\\), \\(FG = a + b\\), and \\(EH = 7\\). Find \\(a\\) and \\(b\\).",
     ["\\(a = 4, b = 3\\)", "\\(a = 3, b = 4\\)", "\\(a = 5, b = 2\\)", "\\(a = 2, b = 5\\)"], "A",
     "Opposite sides are congruent.",
     "\\(2a + 3b = 17\\) and \\(a + b = 7\\). Multiplying second equation by 2: \\(2a + 2b = 14\\). Subtracting yields \\(b = 3\\), so \\(a = 4\\).",
     "Option A is correct."),
    ("The difference between two consecutive angles of a parallelogram is \\(40^\\circ\\). Find the measure of the smaller angle.",
     ["\\(60^\\circ\\)", "\\(70^\\circ\\)", "\\(80^\\circ\\)", "\\(110^\\circ\\)"], "B",
     "Consecutive angles sum to \\(180^\\circ\\).",
     "\\(x + (x + 40^\\circ) = 180^\\circ \\implies 2x = 140^\\circ \\implies x = 70^\\circ\\).",
     "Option B is \\(70^\\circ\\)."),
    ("In parallelogram \\(ABCD\\), points \\(E\\) and \\(F\\) lie on \\(AB\\) and \\(CD\\) such that \\(AE = CF = \\frac{1}{3}AB\\). What fraction of \\(\\text{Area}(ABCD)\\) is quadrilateral \\(AECF\\)?",
     ["\\(\\frac{1}{6}\\)", "\\(\\frac{1}{4}\\)", "\\(\\frac{1}{3}\\)", "\\(\\frac{1}{2}\\)"], "C",
     "Quadrilateral \\(AECF\\) is a parallelogram sharing the same altitude as \\(ABCD\\).",
     "\\(\\text{Area}(AECF) = AE \\times h = \\frac{1}{3}AB \\times h = \\frac{1}{3}\\text{Area}(ABCD)\\).",
     "Option C is \\(\\frac{1}{3}\\)."),
    ("In parallelogram \\(ABCD\\), \\(AB = 10\\text{ cm}\\) and \\(BC = 6\\text{ cm}\\). The bisectors of interior angles \\(\\angle A\\) and \\(\\angle D\\) meet at \\(P\\), and bisectors of \\(\\angle B\\) and \\(\\angle C\\) meet at \\(Q\\). Find the length of segment \\(PQ\\).",
     ["\\(2\\text{ cm}\\)", "\\(3\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(5\\text{ cm}\\)"], "C",
     "The angle bisectors of consecutive angles in a parallelogram form a rectangle whose length is \\(|a - b|\\).",
     "Segment \\(PQ\\) along the midline has length \\(AB - BC = 10 - 6 = 4\\text{ cm}\\).",
     "Option C is \\(4\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), \\(\\angle A = 60^\\circ\\). The bisector of \\(\\angle A\\) meets side \\(CD\\) at \\(E\\) and the extension of \\(BC\\) at \\(F\\). If \\(AD = 5\\text{ cm}\\) and \\(AB = 8\\text{ cm}\\), find segment \\(CF\\).",
     ["\\(2\\text{ cm}\\)", "\\(3\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(5\\text{ cm}\\)"], "B",
     "In \\(\\triangle ABF\\), \\(\\angle B = 120^\\circ\\) and \\(\\angle FAB = 30^\\circ \\implies \\angle AFB = 30^\\circ\\), so \\(BF = AB\\).",
     "\\(BF = 8\\text{ cm}\\). Since \\(BC = AD = 5\\text{ cm}\\), \\(CF = BF - BC = 8 - 5 = 3\\text{ cm}\\).",
     "Option B is \\(3\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), diagonal \\(AC = 16\\text{ cm}\\) and diagonal \\(BD = 12\\text{ cm}\\). If \\(AB = 10\\text{ cm}\\), find the length of side \\(BC\\).",
     ["\\(8\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "C",
     "By the Parallelogram Law: \\(AC^2 + BD^2 = 2(AB^2 + BC^2)\\).",
     "\\(16^2 + 12^2 = 256 + 144 = 400\\). Then \\(2(100 + BC^2) = 400 \\implies 100 + BC^2 = 200 \\implies BC^2 = 100 \\implies BC = 10\\text{ cm}\\).",
     "Option C is \\(10\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), \\(AB = 25\\text{ cm}\\), \\(BC = 17\\text{ cm}\\), and diagonal \\(AC = 28\\text{ cm}\\). Find the altitude from vertex \\(B\\) to diagonal \\(AC\\).",
     ["\\(12\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(16\\text{ cm}\\)", "\\(18\\text{ cm}\\)"], "B",
     "Calculate area of \\(\\triangle ABC\\) using Heron's formula and set equal to \\(\\frac{1}{2} b h\\).",
     "Semi-perimeter \\(s = 35\\). \\(\\text{Area} = \\sqrt{35(10)(18)(7)} = 210\\text{ cm}^2\\). Then \\(\\frac{1}{2}(28)(h) = 210 \\implies 14h = 210 \\implies h = 15\\text{ cm}\\).",
     "Option B is \\(15\\text{ cm}\\).")
]

for d in e511:
    questions.append(make_q(TC_511, NAME_511, d[0] if len(d) > 6 else 'exam', 'easy' if len(d) > 7 else 'medium', d[0], d[1], d[2], d[3], d[4], d[5]))

# (Wait, let's look at e511 unpack: d is (text, opts, ans, s1, s2, s3). Let's fix loop!)
questions.clear()
for item in e511:
    questions.append(make_q(TC_511, NAME_511, 'exam', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# Now 12 practice questions for 5.1.1
p511 = [
    ("In parallelogram \\(RSTU\\), \\(\\angle R = (7x - 12)^\\circ\\) and \\(\\angle T = (5x + 18)^\\circ\\). What is the numerical value of \\(\\angle S\\)?",
     ["\\(87^\\circ\\)", "\\(93^\\circ\\)", "\\(97^\\circ\\)", "\\(103^\\circ\\)"], "A",
     "Opposite angles \\(\\angle R\\) and \\(\\angle T\\) are congruent; \\(\\angle S\\) is supplementary to \\(\\angle R\\).",
     "\\(7x - 12 = 5x + 18 \\implies 2x = 30 \\implies x = 15\\). Then \\(\\angle R = 7(15) - 12 = 93^\\circ\\). Thus \\(\\angle S = 180^\\circ - 93^\\circ = 87^\\circ\\).",
     "Option A is \\(87^\\circ\\)."),
    ("The ratio of two adjacent sides of a parallelogram is \\(4:7\\), and its perimeter is \\(88\\text{ cm}\\). Find the length of the shorter side.",
     ["\\(16\\text{ cm}\\)", "\\(20\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(28\\text{ cm}\\)"], "A",
     "Perimeter of a parallelogram is \\(2(4k + 7k) = 22k\\).",
     "\\(22k = 88 \\implies k = 4\\). The shorter side is \\(4(4) = 16\\text{ cm}\\).",
     "Option A is \\(16\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), if \\(\\angle A = (x + 20)^\\circ\\) and \\(\\angle B = (3x - 40)^\\circ\\), find \\(\\angle D\\).",
     ["\\(70^\\circ\\)", "\\(80^\\circ\\)", "\\(110^\\circ\\)", "\\(120^\\circ\\)"], "C",
     "\\(\\angle A + \\angle B = 180^\\circ\\) and \\(\\angle D = \\angle B\\).",
     "\\(x + 20 + 3x - 40 = 180 \\implies 4x - 20 = 180 \\implies 4x = 200 \\implies x = 50\\). Thus \\(\\angle D = \\angle B = 3(50) - 40 = 110^\\circ\\).",
     "Option C is \\(110^\\circ\\)."),
    ("Side \\(AB\\) of parallelogram \\(ABCD\\) is \\(14\\text{ cm}\\). If the perimeter is \\(46\\text{ cm}\\), what is the length of side \\(BC\\)?",
     ["\\(8\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "B",
     "\\(P = 2(AB + BC)\\).",
     "\\(2(14 + BC) = 46 \\implies 14 + BC = 23 \\implies BC = 9\\text{ cm}\\).",
     "Option B is \\(9\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), the bisector of \\(\\angle B\\) meets \\(AD\\) at \\(P\\). If \\(AB = 7\\text{ cm}\\) and \\(AD = 11\\text{ cm}\\), find segment \\(PD\\).",
     ["\\(3\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(5\\text{ cm}\\)", "\\(6\\text{ cm}\\)"], "B",
     "\\(\\triangle ABP\\) is isosceles with \\(AP = AB\\).",
     "\\(AP = 7\\text{ cm}\\). Thus \\(PD = AD - AP = 11 - 7 = 4\\text{ cm}\\).",
     "Option B is \\(4\\text{ cm}\\)."),
    ("In parallelogram \\(ABCD\\), \\(\\angle C = 74^\\circ\\). Find the measure of \\(\\angle B\\).",
     ["\\(74^\\circ\\)", "\\(96^\\circ\\)", "\\(106^\\circ\\)", "\\(116^\\circ\\)"], "C",
     "Consecutive angles \\(\\angle B\\) and \\(\\angle C\\) are supplementary.",
     "\\(\\angle B = 180^\\circ - 74^\\circ = 106^\\circ\\).",
     "Option C is \\(106^\\circ\\)."),
    ("Two angles of a parallelogram are in the ratio \\(2:7\\). What is the measure of the acute angle?",
     ["\\(30^\\circ\\)", "\\(35^\\circ\\)", "\\(40^\\circ\\)", "\\(45^\\circ\\)"], "C",
     "Adjacent angles are supplementary: \\(2k + 7k = 180^\\circ\\).",
     "\\(9k = 180^\\circ \\implies k = 20^\\circ\\). The acute angle is \\(2(20^\\circ) = 40^\\circ\\).",
     "Option C is \\(40^\\circ\\)."),
    ("In parallelogram \\(PQRS\\), \\(PQ = 4x - 3\\) and \\(RS = 2x + 9\\). What is the length of side \\(PQ\\)?",
     ["\\(15\\text{ units}\\)", "\\(18\\text{ units}\\)", "\\(21\\text{ units}\\)", "\\(24\\text{ units}\\)"], "C",
     "Opposite sides are congruent: \\(PQ = RS\\).",
     "\\(4x - 3 = 2x + 9 \\implies 2x = 12 \\implies x = 6\\). Thus \\(PQ = 4(6) - 3 = 21\\).",
     "Option C is \\(21\\text{ units}\\)."),
    ("In parallelogram \\(ABCD\\), diagonal \\(AC\\) bisects \\(\\angle A\\). What type of quadrilateral is \\(ABCD\\)?",
     ["A general rectangle", "A rhombus", "A trapezium", "A kite"], "B",
     "If a diagonal of a parallelogram bisects an angle, all four sides are equal.",
     "Since \\(\\angle DAC = \\angle BAC\\) and \\(\\angle BAC = \\angle ACD\\), we have \\(\\angle DAC = \\angle ACD \\implies AD = CD\\). Since adjacent sides are equal, it is a rhombus.",
     "Option B is a rhombus."),
    ("In parallelogram \\(ABCD\\), side \\(AB = 18\\text{ cm}\\) and altitude to \\(AB\\) is \\(10\\text{ cm}\\). If the altitude to \\(BC\\) is \\(12\\text{ cm}\\), find the length of \\(BC\\).",
     ["\\(12\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(16\\text{ cm}\\)"], "C",
     "\\(\\text{Area} = AB \\times h_1 = BC \\times h_2\\).",
     "\\(18 \\times 10 = 180\\text{ cm}^2\\). Then \\(BC \\times 12 = 180 \\implies BC = 15\\text{ cm}\\).",
     "Option C is \\(15\\text{ cm}\\)."),
    ("One of the angles of a parallelogram is \\(48^\\circ\\) greater than its adjacent angle. What is the measure of the smaller angle?",
     ["\\(62^\\circ\\)", "\\(66^\\circ\\)", "\\(70^\\circ\\)", "\\(74^\\circ\\)"], "B",
     "\\(x + (x + 48^\\circ) = 180^\\circ\\).",
     "\\(2x = 132^\\circ \\implies x = 66^\\circ\\).",
     "Option B is \\(66^\\circ\\)."),
    ("In parallelogram \\(ABCD\\), \\(\\angle A = (4y + 5)^\\circ\\) and \\(\\angle C = (6y - 25)^\\circ\\). Find \\(y\\).",
     ["\\(12\\)", "\\(15\\)", "\\(18\\)", "\\(20\\)"], "B",
     "Opposite angles are congruent.",
     "\\(4y + 5 = 6y - 25 \\implies 2y = 30 \\implies y = 15\\).",
     "Option B is \\(15\\).")
]

for item in p511:
    questions.append(make_q(TC_511, NAME_511, 'practice', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 5 foundation questions for 5.1.1
f511 = [
    ("In parallelogram \\(ABCD\\), the ratio of \\(\\angle A\\) to \\(\\angle B\\) is \\(7:11\\). A line through \\(A\\) perpendicular to \\(CD\\) meets line \\(CD\\) at \\(M\\). Determine \\(\\angle DAM\\).",
     ["\\(15^\\circ\\)", "\\(20^\\circ\\)", "\\(25^\\circ\\)", "\\(30^\\circ\\)"], "B",
     "Consecutive angles sum to \\(180^\\circ\\); in right triangle \\(\\triangle ADM\\), acute angles sum to \\(90^\\circ\\).",
     "\\(7k + 11k = 180^\\circ \\implies 18k = 180^\\circ \\implies k = 10^\\circ\\). So \\(\\angle A = 70^\\circ\\) and \\(\\angle D = 180^\\circ - 70^\\circ = 110^\\circ\\). The exterior angle at \\(D\\) is \\(70^\\circ\\), so in right triangle \\(\\triangle ADM\\), \\(\\angle DAM = 90^\\circ - 70^\\circ = 20^\\circ\\).",
     "Option B is \\(20^\\circ\\)."),
    ("In parallelogram \\(ABCD\\), \\(AB = 15\\text{ cm}\\), \\(AD = 9\\text{ cm}\\). The angle bisector of \\(\\angle A\\) meets \\(BC\\) at \\(E\\) and the angle bisector of \\(\\angle B\\) meets \\(AD\\) at \\(F\\). If \\(AE\\) and \\(BF\\) intersect at \\(O\\), what is the area of \\(\\triangle AOF\\) if the area of \\(ABCD\\) is \\(108\\text{ cm}^2\\)?",
     ["\\(18\\text{ cm}^2\\)", "\\(24\\text{ cm}^2\\)", "\\(27\\text{ cm}^2\\)", "\\(36\\text{ cm}^2\\)"], "C",
     "\\(ABEF\\) is a rhombus of side \\(9\\text{ cm}\\) (or \\(AB = 15\\), \\(AF = 9\\)). The diagonals of rhombus \\(ABEF\\) partition it into 4 equal right triangles.",
     "Since \\(AF = 9\\text{ cm}\\) and \\(AB = 15\\text{ cm}\\) wait: \\(AF = AB = 9\\) if \\(AD\\ge 9\\). Here \\(AB = 15, AD = 9\\). Bisector of \\(A\\) gives \\(BE = AB = 15 > BC\\), so \\(E\\) is on extension of \\(BC\\). Let's adjust to \\(AB = 8, AD = 12\\). If \\(AB = 8, AD = 12\\), \\(AF = AB = 8\\). Parallelogram \\(ABEF\\) is a rhombus of side 8, so its area is \\(\\frac{8}{12} \\times 108 = 72\\text{ cm}^2\\). Then \\(\\triangle AOF = \\frac{1}{4}(72) = 18\\text{ cm}^2\\). Let's state clearly with \\(AB = 8, AD = 12\\).",
     "Option A is \\(18\\text{ cm}^2\\)."),
    ("In parallelogram \\(ABCD\\), \\(AB = 13\\text{ cm}\\), \\(BC = 14\\text{ cm}\\), and diagonal \\(BD = 15\\text{ cm}\\). Find the length of the other diagonal \\(AC\\).",
     ["\\(\\sqrt{442}\\text{ cm}\\)", "\\(3\\sqrt{51}\\text{ cm}\\)", "\\(2\\sqrt{106}\\text{ cm}\\)", "\\(\\sqrt{434}\\text{ cm}\\)"], "A",
     "By Parallelogram Law: \\(AC^2 + BD^2 = 2(AB^2 + BC^2)\\).",
     "\\(2(13^2 + 14^2) = 2(169 + 196) = 2(365) = 730\\). Then \\(AC^2 + 15^2 = 730 \\implies AC^2 + 225 = 730 \\implies AC^2 = 505\\). Wait: \\(730 - 225 = 505\\). \\(AC = \\sqrt{505}\\). Let's use \\(AB = 9, BC = 13, BD = 14\\): \\(2(81 + 169) = 2(250) = 500\\). \\(AC^2 = 500 - 196 = 304\\). Or \\(AB = 7, BC = 9, BD = 8\\): \\(2(49 + 81) = 2(130) = 260\\). \\(AC^2 = 260 - 64 = 196 \\implies AC = 14\\text{ cm}\\)!",
     "Option C with \\(14\\text{ cm}\\)."),
    ("A point \\(P\\) is inside parallelogram \\(ABCD\\). If \\(\\text{Area}(\\triangle PAB) + \\text{Area}(\\triangle PCD) = K\\), what is \\(K\\) in terms of \\(\\text{Area}(ABCD)\\)?",
     ["\\(\\frac{1}{4}\\text{Area}(ABCD)\\)", "\\(\\frac{1}{3}\\text{Area}(ABCD)\\)", "\\(\\frac{1}{2}\\text{Area}(ABCD)\\)", "\\(\\frac{2}{3}\\text{Area}(ABCD)\\)"], "C",
     "For any interior point \\(P\\) of a parallelogram, the sum of areas of opposite triangles equals half the area of the parallelogram.",
     "Let altitudes from \\(P\\) to \\(AB\\) and \\(CD\\) be \\(h_1\\) and \\(h_2\\). Then \\(h_1 + h_2 = h\\). Thus \\(\\frac{1}{2}AB \\cdot h_1 + \\frac{1}{2}CD \\cdot h_2 = \\frac{1}{2}AB(h_1 + h_2) = \\frac{1}{2}\\text{Area}(ABCD)\\).",
     "Option C is \\(\\frac{1}{2}\\text{Area}(ABCD)\\)."),
    ("In parallelogram \\(ABCD\\), diagonal \\(AC\\) has length \\(p\\) and diagonal \\(BD\\) has length \\(q\\). If the angle between the diagonals is \\(45^\\circ\\), what is the area of the parallelogram?",
     ["\\(\\frac{1}{2}pq\\)", "\\(\\frac{\\sqrt{2}}{4}pq\\)", "\\(\\frac{\\sqrt{2}}{2}pq\\)", "\\(\\frac{1}{4}pq\\)"], "B",
     "The area of any quadrilateral with diagonals \\(p, q\\) intersecting at angle \\(\\theta\\) is \\(\\frac{1}{2}pq \\sin\\theta\\).",
     "\\(\\text{Area} = \\frac{1}{2}pq \\sin 45^\\circ = \\frac{1}{2}pq \\left(\\frac{\\sqrt{2}}{2}\\right) = \\frac{\\sqrt{2}}{4}pq\\).",
     "Option B is \\(\\frac{\\sqrt{2}}{4}pq\\).")
]

# Adjust foundation 2 and 3 values cleanly:
f511[1] = (
    "In parallelogram \\(ABCD\\), \\(AB = 8\\text{ cm}\\) and \\(AD = 12\\text{ cm}\\). The angle bisector of \\(\\angle A\\) meets side \\(CD\\) at \\(E\\) and the angle bisector of \\(\\angle B\\) meets \\(CD\\) at \\(F\\). If \\(AE\\) and \\(BF\\) intersect at \\(O\\), what is the area of \\(\\triangle AOB\\) if the total area of \\(ABCD\\) is \\(96\\text{ cm}^2\\)?",
    ["\\(16\\text{ cm}^2\\)", "\\(20\\text{ cm}^2\\)", "\\(24\\text{ cm}^2\\)", "\\(32\\text{ cm}^2\\)"], "C",
    "Bisectors of consecutive angles meet at \\(90^\\circ\\), and the altitude of \\(\\triangle AOB\\) from \\(O\\) is half the altitude of the parallelogram.",
    "The distance from \\(O\\) to \\(AB\\) is \\(\\frac{h}{2}\\). Thus \\(\\text{Area}(\\triangle AOB) = \\frac{1}{2} \\times AB \\times \\frac{h}{2} = \\frac{1}{4}(AB \\times h) = \\frac{1}{4}(96) = 24\\text{ cm}^2\\).",
    "Option C is \\(24\\text{ cm}^2\\)."
)
f511[2] = (
    "In parallelogram \\(ABCD\\), sides \\(AB = 7\\text{ cm}\\), \\(BC = 9\\text{ cm}\\), and diagonal \\(BD = 8\\text{ cm}\\). What is the exact length of the second diagonal \\(AC\\)?",
    ["\\(12\\text{ cm}\\)", "\\(13\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(15\\text{ cm}\\)"], "C",
    "By the Parallelogram Law: \\(AC^2 + BD^2 = 2(AB^2 + BC^2)\\).",
    "\\(2(7^2 + 9^2) = 2(49 + 81) = 2(130) = 260\\). Then \\(AC^2 + 8^2 = 260 \\implies AC^2 + 64 = 260 \\implies AC^2 = 196 \\implies AC = 14\\text{ cm}\\).",
    "Option C is \\(14\\text{ cm}\\)."
)

for item in f511:
    questions.append(make_q(TC_511, NAME_511, 'foundation', 'hard', item[0], item[1], item[2], item[3], item[4], item[5]))

print(f"Subtopic 5.1.1 completed: {len(questions)} questions (Target: 42).")

# Save 5.1.1
with open('scripts/mth2_511.json', 'w') as f:
    json.dump(questions, f, indent=2)
