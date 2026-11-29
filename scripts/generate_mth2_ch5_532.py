# scripts/generate_mth2_ch5_532.py
# Generates 45 questions for MH-9-MTH2-5-5.3.2: Converse of midpoint theorem
# (22 exam, 13 practice, 10 foundation)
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

TC = 'MH-9-MTH2-5-5.3.2'
NAME = 'Converse of midpoint theorem'
qs = []

# 22 Exam questions
e = [
    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of side \\(AB\\). A line through \\(D\\) drawn parallel to \\(BC\\) intersects \\(AC\\) at point \\(E\\). What is the position of \\(E\\) on side \\(AC\\)?",
     ["\\(E\\) is the midpoint of \\(AC\\)", "\\(E\\) divides \\(AC\\) in ratio \\(1:2\\)", "\\(E\\) divides \\(AC\\) in ratio \\(2:3\\)", "\\(E\\) is the centroid"], "A",
     "Converse of the Midpoint Theorem: The line drawn through the midpoint of one side of a triangle parallel to another side bisects the third side.",
     "Since \\(D\\) is the midpoint of \\(AB\\) and line \\(DE \\parallel BC\\), the Converse of the Midpoint Theorem guarantees that \\(E\\) is the midpoint of \\(AC\\).",
     "Option A is correct."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 18\\text{ cm}\\) and \\(CD = 10\\text{ cm}\\). If \\(E\\) and \\(F\\) are the midpoints of the non-parallel sides \\(AD\\) and \\(BC\\), what is the length of median \\(EF\\)?",
     ["\\(12\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(16\\text{ cm}\\)", "\\(28\\text{ cm}\\)"], "B",
     "The length of the median (mid-segment) of a trapezium is the arithmetic mean of its parallel bases: \\(EF = \\frac{AB + CD}{2}\\).",
     "\\(EF = \\frac{18 + 10}{2} = \\frac{28}{2} = 14\\text{ cm}\\).",
     "Option B is \\(14\\text{ cm}\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 22\\text{ cm}\\) and \\(CD = 14\\text{ cm}\\). What is the length of the segment connecting the midpoints of its diagonals?",
     ["\\(4\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(18\\text{ cm}\\)"], "A",
     "The length of the line segment joining the midpoints of the diagonals of a trapezium is \\(\\frac{|AB - CD|}{2}\\).",
     "\\(\\text{Length} = \\frac{22 - 14}{2} = \\frac{8}{2} = 4\\text{ cm}\\).",
     "Option A is \\(4\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\). A line through \\(D\\) parallel to \\(BC\\) meets \\(AC\\) at \\(E\\). If \\(AC = 19\\text{ cm}\\), find the length of segment \\(AE\\).",
     ["\\(8.5\\text{ cm}\\)", "\\(9.5\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(19\\text{ cm}\\)"], "B",
     "By Converse of Midpoint Theorem, \\(E\\) bisects \\(AC\\).",
     "\\(AE = \\frac{AC}{2} = \\frac{19}{2} = 9.5\\text{ cm}\\).",
     "Option B is \\(9.5\\text{ cm}\\)."),

    ("Three parallel lines \\(l, m, n\\) are cut by a transversal \\(t_1\\) at points \\(A, B, C\\) such that \\(AB = BC\\). If a second transversal \\(t_2\\) cuts the lines at \\(P, Q, R\\) and \\(PQ = 7.5\\text{ cm}\\), what is the length of \\(QR\\)?",
     ["\\(3.75\\text{ cm}\\)", "\\(7.5\\text{ cm}\\)", "\\(11.25\\text{ cm}\\)", "\\(15\\text{ cm}\\)"], "B",
     "Intercept Theorem: If three parallel lines make equal intercepts on one transversal, they make equal intercepts on any other transversal.",
     "Since \\(AB = BC\\), the intercepts on transversal \\(t_2\\) are also equal: \\(QR = PQ = 7.5\\text{ cm}\\).",
     "Option B is \\(7.5\\text{ cm}\\)."),

    ("In trapezium \\(PQRS\\) with \\(PQ \\parallel SR\\), \\(E\\) and \\(F\\) are midpoints of non-parallel legs \\(PS\\) and \\(QR\\). If \\(EF = 21\\text{ cm}\\) and \\(PQ = 27\\text{ cm}\\), find the length of base \\(SR\\).",
     ["\\(12\\text{ cm}\\)", "\\(15\\text{ cm}\\)", "\\(18\\text{ cm}\\)", "\\(24\\text{ cm}\\)"], "B",
     "\\(EF = \\frac{PQ + SR}{2}\\).",
     "\\(21 = \\frac{27 + SR}{2} \\implies 42 = 27 + SR \\implies SR = 42 - 27 = 15\\text{ cm}\\).",
     "Option B is \\(15\\text{ cm}\\)."),

    ("In isosceles trapezium \\(ABCD\\), \\(AB \\parallel CD\\) with \\(AB = 16\\text{ cm}\\), \\(CD = 8\\text{ cm}\\), and \\(AD = BC = 5\\text{ cm}\\). What is the height of the trapezium?",
     ["\\(3\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(4.5\\text{ cm}\\)", "\\(5\\text{ cm}\\)"], "A",
     "Drop perpendiculars from \\(C\\) and \\(D\\) to \\(AB\\). The projections on \\(AB\\) have lengths \\(\\frac{AB - CD}{2}\\).",
     "Projection length \\(= \\frac{16 - 8}{2} = 4\\text{ cm}\\). In the right triangle, \\(h = \\sqrt{5^2 - 4^2} = \\sqrt{25 - 16} = \\sqrt{9} = 3\\text{ cm}\\).",
     "Option A is \\(3\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\). A line through \\(D\\) parallel to \\(BC\\) meets \\(AC\\) at \\(E\\). If \\(AE = 3x - 2\\) and \\(EC = x + 6\\), find \\(x\\).",
     ["\\(3\\)", "\\(4\\)", "\\(5\\)", "\\(6\\)"], "B",
     "By the Converse of Midpoint Theorem, \\(AE = EC\\).",
     "\\(3x - 2 = x + 6 \\implies 2x = 8 \\implies x = 4\\).",
     "Option B is \\(x = 4\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), median \\(MN\\) has length \\(16\\text{ cm}\\). If the altitude of the trapezium is \\(9\\text{ cm}\\), what is its area?",
     ["\\(72\\text{ cm}^2\\)", "\\(144\\text{ cm}^2\\)", "\\(216\\text{ cm}^2\\)", "\\(288\\text{ cm}^2\\)"], "B",
     "The area of a trapezium is the product of its median and its altitude: \\(\\text{Area} = MN \\times h\\).",
     "\\(\\text{Area} = 16 \\times 9 = 144\\text{ cm}^2\\).",
     "Option B is \\(144\\text{ cm}^2\\)."),

    ("In \\(\\triangle ABC\\), \\(P\\) is the midpoint of \\(BC\\). A line through \\(P\\) parallel to \\(BA\\) meets \\(AC\\) at \\(Q\\). A line through \\(Q\\) parallel to \\(BC\\) meets \\(AB\\) at \\(R\\). What is the position of \\(R\\) on \\(AB\\)?",
     ["\\(R\\) is the midpoint of \\(AB\\)", "\\(R\\) divides \\(AB\\) in ratio \\(1:3\\)", "\\(R\\) is at vertex \\(A\\)", "\\(R\\) is the centroid"], "A",
     "Successive application of the Converse of the Midpoint Theorem.",
     "In \\(\\triangle ABC\\), \\(P\\) is the midpoint of \\(BC\\) and \\(PQ \\parallel BA \\implies Q\\) is the midpoint of \\(AC\\). Then through \\(Q\\), \\(QR \\parallel BC \\implies R\\) is the midpoint of \\(AB\\).",
     "Option A is correct."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 25\\text{ cm}\\) and \\(CD = 15\\text{ cm}\\). The segment connecting the midpoints of the diagonals divides each diagonal into how many segments?",
     ["Two segments", "Three segments", "Four segments", "Not determinable"], "A",
     "The midpoints of the diagonals lie on the midline connecting the midpoints of the non-parallel legs.",
     "The midpoints bisect each diagonal into two equal parts.",
     "Option A is Two segments."),

    ("In trapezium \\(ABCD\\), \\(AB \\parallel CD\\). If \\(AD = BC\\), which angle relation is ALWAYS true?",
     ["\\(\\angle A = \\angle C\\text{ (opposite angles equal)}\\)",
      "\\(\\angle A = \\angle B\\text{ and } \\angle C = \\angle D\\text{ (base angles equal)}\\)",
      "\\(\\angle A + \\angle B = 90^\\circ\\text{ (complementary base angles)}\\)",
      "\\(\\angle A = 90^\\circ\\text{ always}\\)"], "B",
     "An isosceles trapezium has equal base angles.",
     "In an isosceles trapezium, the base angles are equal: \\(\\angle A = \\angle B\\) and \\(\\angle C = \\angle D\\).",
     "Option B is correct."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\). Line \\(DE \\parallel BC\\) meets \\(AC\\) at \\(E\\). If \\(DE = 7.8\\text{ cm}\\), what is the length of \\(BC\\)?",
     ["\\(3.9\\text{ cm}\\)", "\\(11.7\\text{ cm}\\)", "\\(15.6\\text{ cm}\\)", "\\(23.4\\text{ cm}\\)"], "C",
     "\\(BC = 2 \\times DE\\).",
     "\\(BC = 2(7.8) = 15.6\\text{ cm}\\).",
     "Option C is \\(15.6\\text{ cm}\\)."),

    ("In isosceles trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), if \\(\\angle A = 65^\\circ\\), find the measure of \\(\\angle C\\).",
     ["\\(65^\\circ\\)", "\\(105^\\circ\\)", "\\(115^\\circ\\)", "\\(125^\\circ\\)"], "C",
     "In a trapezium, consecutive interior angles between parallel lines are supplementary: \\(\\angle A + \\angle D = 180^\\circ\\), and \\(\\angle C = \\angle D\\).",
     "\\(\\angle D = 180^\\circ - 65^\\circ = 115^\\circ\\). In an isosceles trapezium, \\(\\angle C = \\angle D = 115^\\circ\\).",
     "Option C is \\(115^\\circ\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 34\\text{ cm}\\) and \\(CD = 20\\text{ cm}\\). What is the length of the segment connecting the midpoints of diagonals \\(AC\\) and \\(BD\\)?",
     ["\\(7\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(27\\text{ cm}\\)", "\\(54\\text{ cm}\\)"], "A",
     "\\(\\text{Length} = \\frac{AB - CD}{2}\\).",
     "\\(\\text{Length} = \\frac{34 - 20}{2} = \\frac{14}{2} = 7\\text{ cm}\\).",
     "Option A is \\(7\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), median \\(AD\\) has length \\(16\\text{ cm}\\). A line is drawn through the midpoint \\(M\\) of \\(AB\\) parallel to \\(BC\\), meeting \\(AD\\) at \\(K\\). Find \\(AK\\).",
     ["\\(4\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(16\\text{ cm}\\)"], "B",
     "By Converse of Midpoint Theorem in \\(\\triangle ABD\\), \\(K\\) is the midpoint of \\(AD\\).",
     "\\(AK = \\frac{16}{2} = 8\\text{ cm}\\).",
     "Option B is \\(8\\text{ cm}\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 3x - 1\\), \\(CD = x + 7\\), and the mid-segment \\(EF = 15\\text{ cm}\\). Find \\(x\\).",
     ["\\(4\\)", "\\(5\\)", "\\(6\\)", "\\(7\\)"], "C",
     "\\(EF = \\frac{AB + CD}{2}\\).",
     "\\(15 = \\frac{(3x - 1) + (x + 7)}{2} = \\frac{4x + 6}{2} = 2x + 3 \\implies 2x = 12 \\implies x = 6\\).",
     "Option C is \\(6\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is on \\(AB\\) such that \\(AD = DB\\). A line through \\(D\\) parallel to \\(BC\\) meets \\(AC\\) at \\(E\\). If \\(BC = 17\\text{ cm}\\), find \\(DE\\).",
     ["\\(8.5\\text{ cm}\\)", "\\(11.3\\text{ cm}\\)", "\\(17\\text{ cm}\\)", "\\(34\\text{ cm}\\)"], "A",
     "\\(DE = \\frac{1}{2} BC\\).",
     "\\(DE = \\frac{17}{2} = 8.5\\text{ cm}\\).",
     "Option A is \\(8.5\\text{ cm}\\)."),

    ("In isosceles trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), diagonal \\(AC = 13\\text{ cm}\\). What is the length of diagonal \\(BD\\)?",
     ["\\(6.5\\text{ cm}\\)", "\\(13\\text{ cm}\\)", "\\(26\\text{ cm}\\)", "\\(13\\sqrt{2}\\text{ cm}\\)"], "B",
     "The diagonals of an isosceles trapezium are congruent: \\(AC = BD\\).",
     "Since \\(ABCD\\) is an isosceles trapezium, \\(BD = AC = 13\\text{ cm}\\).",
     "Option B is \\(13\\text{ cm}\\)."),

    ("A transversal cuts three parallel lines creating intercepts of \\(6\\text{ cm}\\) and \\(6\\text{ cm}\\). A second transversal cuts the same parallel lines creating a first intercept of \\(9\\text{ cm}\\). What is the second intercept on this transversal?",
     ["\\(3\\text{ cm}\\)", "\\(6\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "C",
     "By the Intercept Theorem, equal intercepts on one transversal imply equal intercepts on any other transversal.",
     "The second intercept must also be \\(9\\text{ cm}\\).",
     "Option C is \\(9\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\). Line \\(DE \\parallel BC\\) meets \\(AC\\) at \\(E\\). If the perimeter of \\(\\triangle ADE\\) is \\(18\\text{ cm}\\), what is the perimeter of \\(\\triangle ABC\\)?",
     ["\\(27\\text{ cm}\\)", "\\(36\\text{ cm}\\)", "\\(54\\text{ cm}\\)", "\\(72\\text{ cm}\\)"], "B",
     "Each side of \\(\\triangle ABC\\) is twice the corresponding side of \\(\\triangle ADE\\).",
     "Perimeter of \\(\\triangle ABC = 2(18) = 36\\text{ cm}\\).",
     "Option B is \\(36\\text{ cm}\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), midpoints of diagonals \\(AC\\) and \\(BD\\) are \\(P\\) and \\(Q\\). Line \\(PQ\\) is parallel to:",
     ["Neither base", "Both parallel bases \\(AB\\) and \\(CD\\)", "Leg \\(AD\\) only", "Leg \\(BC\\) only"], "B",
     "The line joining the midpoints of diagonals of a trapezium is parallel to both bases.",
     "Line \\(PQ\\) lies along the median line \\(EF\\), which is parallel to both \\(AB\\) and \\(CD\\).",
     "Option B is correct.")
]

for item in e:
    qs.append(make_q(TC, NAME, 'exam', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 13 Practice questions
p = [
    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\). A line through \\(D\\) parallel to \\(BC\\) intersects \\(AC\\) at \\(E\\). If \\(AC = 15\\text{ cm}\\), find segment \\(EC\\).",
     ["\\(5\\text{ cm}\\)", "\\(7.5\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(15\\text{ cm}\\)"], "B",
     "\\(EC = \\frac{AC}{2}\\).",
     "\\(EC = \\frac{15}{2} = 7.5\\text{ cm}\\).",
     "Option B is \\(7.5\\text{ cm}\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 12\\text{ cm}\\) and \\(CD = 8\\text{ cm}\\). What is the length of its median?",
     ["\\(9\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(11\\text{ cm}\\)", "\\(20\\text{ cm}\\)"], "B",
     "Median \\(= \\frac{12 + 8}{2} = 10\\text{ cm}\\).",
     "Option B is \\(10\\text{ cm}\\).",
     "\\(10\\text{ cm}\\) is correct."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 18\\text{ cm}\\) and \\(CD = 6\\text{ cm}\\). What is the distance between the midpoints of the diagonals?",
     ["\\(3\\text{ cm}\\)", "\\(6\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "B",
     "Distance \\(= \\frac{18 - 6}{2} = 6\\text{ cm}\\).",
     "Option B is \\(6\\text{ cm}\\).",
     "\\(6\\text{ cm}\\) is correct."),

    ("In \\(\\triangle ABC\\), \\(M\\) is the midpoint of side \\(AB\\) and a line drawn through \\(M\\) parallel to \\(BC\\) cuts side \\(AC\\) at point \\(N\\). If segment \\(AN = 8\\text{ cm}\\), what is the full length of side \\(AC\\)?",
     ["\\(8\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(16\\text{ cm}\\)", "\\(24\\text{ cm}\\)"], "C",
     "By the Converse of Midpoint Theorem, line \\(MN\\) bisects side \\(AC\\), so \\(AC = 2 \\times AN\\).",
     "\\(AC = 2 \\times 8 = 16\\text{ cm}\\).",
     "Option C is \\(16\\text{ cm}\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), median \\(EF = 20\\text{ cm}\\). If \\(CD = 13\\text{ cm}\\), find \\(AB\\).",
     ["\\(23\\text{ cm}\\)", "\\(25\\text{ cm}\\)", "\\(27\\text{ cm}\\)", "\\(33\\text{ cm}\\)"], "C",
     "\\(EF = \\frac{AB + CD}{2}\\).",
     "\\(20 = \\frac{AB + 13}{2} \\implies AB + 13 = 40 \\implies AB = 27\\text{ cm}\\).",
     "Option C is \\(27\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(BC\\). A line through \\(D\\) parallel to \\(AB\\) meets \\(AC\\) at \\(E\\). If \\(AC = 21\\text{ cm}\\), find \\(AE\\).",
     ["\\(7\\text{ cm}\\)", "\\(10.5\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(21\\text{ cm}\\)"], "B",
     "By Converse of Midpoint Theorem, \\(E\\) is the midpoint of \\(AC\\).",
     "\\(AE = \\frac{21}{2} = 10.5\\text{ cm}\\).",
     "Option B is \\(10.5\\text{ cm}\\)."),

    ("In isosceles trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(\\angle C = 120^\\circ\\). What is the measure of \\(\\angle A\\)?",
     ["\\(60^\\circ\\)", "\\(90^\\circ\\)", "\\(120^\\circ\\)", "\\(150^\\circ\\)"], "A",
     "Opposite angles of an isosceles trapezium are supplementary.",
     "\\(\\angle A = 180^\\circ - 120^\\circ = 60^\\circ\\).",
     "Option A is \\(60^\\circ\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 28\\text{ cm}\\) and \\(CD = 16\\text{ cm}\\). Find the length of the segment connecting the midpoints of the diagonals.",
     ["\\(4\\text{ cm}\\)", "\\(6\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "B",
     "\\(\\text{Length} = \\frac{28 - 16}{2} = \\frac{12}{2} = 6\\text{ cm}\\).",
     "Option B is \\(6\\text{ cm}\\).",
     "\\(6\\text{ cm}\\) is correct."),

    ("In \\(\\triangle ABC\\), \\(M\\) is the midpoint of \\(AB\\). Line \\(MN \\parallel BC\\) meets \\(AC\\) at \\(N\\). If \\(MN = 6.4\\text{ cm}\\), find \\(BC\\).",
     ["\\(3.2\\text{ cm}\\)", "\\(9.6\\text{ cm}\\)", "\\(12.8\\text{ cm}\\)", "\\(19.2\\text{ cm}\\)"], "C",
     "\\(BC = 2(6.4) = 12.8\\text{ cm}\\).",
     "Option C is \\(12.8\\text{ cm}\\).",
     "\\(12.8\\text{ cm}\\) is correct."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), median \\(EF = 18\\text{ cm}\\). If the distance between the parallel sides is \\(8\\text{ cm}\\), what is the area of the trapezium?",
     ["\\(72\\text{ cm}^2\\)", "\\(108\\text{ cm}^2\\)", "\\(144\\text{ cm}^2\\)", "\\(288\\text{ cm}^2\\)"], "C",
     "\\(\\text{Area} = \\text{median} \\times \\text{height} = 18 \\times 8 = 144\\text{ cm}^2\\).",
     "Option C is \\(144\\text{ cm}^2\\).",
     "\\(144\\text{ cm}^2\\) is correct."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\). A line through \\(D\\) parallel to \\(BC\\) meets \\(AC\\) at \\(E\\). If \\(BC = 3x - 5\\) and \\(DE = x + 2\\), find \\(x\\).",
     ["\\(7\\)", "\\(8\\)", "\\(9\\)", "\\(10\\)"], "C",
     "\\(3x - 5 = 2(x + 2) \\implies 3x - 5 = 2x + 4 \\implies x = 9\\).",
     "Option C is \\(9\\).",
     "\\(x = 9\\) is correct."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 40\\text{ cm}\\) and \\(CD = 24\\text{ cm}\\). What is the length of its mid-segment?",
     ["\\(30\\text{ cm}\\)", "\\(32\\text{ cm}\\)", "\\(34\\text{ cm}\\)", "\\(36\\text{ cm}\\)"], "B",
     "Mid-segment \\(= \\frac{40 + 24}{2} = 32\\text{ cm}\\).",
     "Option B is \\(32\\text{ cm}\\).",
     "\\(32\\text{ cm}\\) is correct."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\). Line \\(DE \\parallel BC\\) meets \\(AC\\) at \\(E\\). What is the ratio \\(\\frac{AE}{AC}\\)?",
     ["\\(1:1\\)", "\\(1:2\\)", "\\(1:3\\)", "\\(2:3\\)"], "B",
     "By Converse of Midpoint Theorem, \\(E\\) bisects \\(AC\\), so \\(AE = \\frac{1}{2}AC\\).",
     "Option B is \\(1:2\\).",
     "\\(1:2\\) is correct.")
]

# Fix practice questions 2, 3, 8, 9, 10, 11, 12, 13 to have full 6 elements (Step 1, Step 2, Step 3):
p[1] = (
    "In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 12\\text{ cm}\\) and \\(CD = 8\\text{ cm}\\). What is the length of its median?",
    ["\\(9\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(11\\text{ cm}\\)", "\\(20\\text{ cm}\\)"], "B",
    "The median of a trapezium is \\(\\frac{AB + CD}{2}\\).",
    "\\(\\text{Median} = \\frac{12 + 8}{2} = 10\\text{ cm}\\).",
    "Option B is \\(10\\text{ cm}\\)."
)
p[2] = (
    "In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 18\\text{ cm}\\) and \\(CD = 6\\text{ cm}\\). What is the distance between the midpoints of the diagonals?",
    ["\\(3\\text{ cm}\\)", "\\(6\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(12\\text{ cm}\\)"], "B",
    "The segment joining the midpoints of diagonals has length \\(\\frac{|AB - CD|}{2}\\).",
    "\\(\\text{Length} = \\frac{18 - 6}{2} = 6\\text{ cm}\\).",
    "Option B is \\(6\\text{ cm}\\)."
)
p[7] = (
    "In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), non-parallel legs \\(AD\\) and \\(BC\\) measure \\(12\\text{ cm}\\) and \\(15\\text{ cm}\\) respectively. If the median of the trapezium is \\(20\\text{ cm}\\), what is the total perimeter of \\(ABCD\\)?",
    ["\\(47\\text{ cm}\\)", "\\(67\\text{ cm}\\)", "\\(54\\text{ cm}\\)", "\\(60\\text{ cm}\\)"], "B",
    "The median \\(M = \\frac{AB + CD}{2}\\), so \\(AB + CD = 2M\\). Perimeter \\(P = (AB + CD) + AD + BC\\).",
    "\\(AB + CD = 2(20) = 40\\text{ cm}\\). Perimeter \\(P = 40 + 12 + 15 = 67\\text{ cm}\\).",
    "Option B is \\(67\\text{ cm}\\)."
)
p[8] = (
    "In \\(\\triangle ABC\\), \\(M\\) is the midpoint of \\(AB\\). Line \\(MN \\parallel BC\\) meets \\(AC\\) at \\(N\\). If \\(MN = 6.4\\text{ cm}\\), find \\(BC\\).",
    ["\\(3.2\\text{ cm}\\)", "\\(9.6\\text{ cm}\\)", "\\(12.8\\text{ cm}\\)", "\\(19.2\\text{ cm}\\)"], "C",
    "By Midpoint Theorem, \\(BC = 2 \\times MN\\).",
    "\\(BC = 2(6.4) = 12.8\\text{ cm}\\).",
    "Option C is \\(12.8\\text{ cm}\\)."
)
p[9] = (
    "In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), median \\(EF = 18\\text{ cm}\\). If the distance between the parallel sides is \\(8\\text{ cm}\\), what is the area of the trapezium?",
    ["\\(72\\text{ cm}^2\\)", "\\(108\\text{ cm}^2\\)", "\\(144\\text{ cm}^2\\)", "\\(288\\text{ cm}^2\\)"], "C",
    "The area of a trapezium is \\(\\text{median} \\times \\text{height}\\).",
    "\\(\\text{Area} = 18 \\times 8 = 144\\text{ cm}^2\\).",
    "Option C is \\(144\\text{ cm}^2\\)."
)
p[10] = (
    "In right-angled triangle \\(\\triangle ABC\\) with \\(\\angle B = 90^\\circ\\), \\(D\\) is the midpoint of hypotenuse \\(AC\\). What is the relationship between median \\(BD\\) and hypotenuse \\(AC\\)?",
    ["\\(BD = \\frac{1}{2}AC\\)", "\\(BD = AC\\)", "\\(BD = \\frac{1}{\\sqrt{2}}AC\\)", "\\(BD = 2AC\\)"], "A",
    "In any right-angled triangle, the median drawn to the hypotenuse is equal to half the length of the hypotenuse.",
    "Draw a line from \\(D\\) parallel to \\(BC\\) meeting \\(AB\\) at \\(M\\). By converse of midpoint theorem, \\(M\\) is the midpoint of \\(AB\\), and \\(DM \\perp AB\\). Thus \\(\\triangle DMB \\cong \\triangle DMA \\implies BD = AD = \\frac{1}{2}AC\\).",
    "Option A is \\(BD = \\frac{1}{2}AC\\)."
)
p[11] = (
    "In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 40\\text{ cm}\\) and \\(CD = 24\\text{ cm}\\). What is the length of its mid-segment?",
    ["\\(30\\text{ cm}\\)", "\\(32\\text{ cm}\\)", "\\(34\\text{ cm}\\)", "\\(36\\text{ cm}\\)"], "B",
    "The mid-segment has length \\(\\frac{AB + CD}{2}\\).",
    "\\(\\text{Length} = \\frac{40 + 24}{2} = 32\\text{ cm}\\).",
    "Option B is \\(32\\text{ cm}\\)."
)
p[12] = (
    "Three parallel horizontal lines are intersected by two transversals. The first transversal has equal segments of length \\(k\\). What condition must hold for the segments formed on the second transversal according to the Intercept Theorem?",
    ["They must also be equal to each other", "They must equal \\(k\\) exactly in length", "Their product must equal \\(k^2\\)", "They must be perpendicular to the first transversal"], "A",
    "Intercept Theorem: Parallel lines cutting equal segments on one transversal cut equal segments on any other transversal.",
    "Since the segments on the first transversal are equal, the segments on the second transversal must also be mutually equal to each other.",
    "Option A is correct."
)

for item in p:
    qs.append(make_q(TC, NAME, 'practice', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 10 Foundation questions
f = [
    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(E\\) and \\(F\\) are midpoints of legs \\(AD\\) and \\(BC\\). Segment \\(EF\\) intersects diagonal \\(BD\\) at \\(G\\) and diagonal \\(AC\\) at \\(H\\). What is the length of segment \\(GH\\) in terms of bases \\(a\\) and \\(b\\)?",
     ["\\(\\frac{a + b}{2}\\)", "\\(\\frac{|a - b|}{2}\\)", "\\(\\frac{ab}{a + b}\\)", "\\(\\sqrt{ab}\\)"], "B",
     "Apply Midpoint Theorem to \\(\\triangle BCD\\) and \\(\\triangle ACD\\).",
     "In \\(\\triangle BCD\\), \\(EG = \\frac{CD}{2} = \\frac{b}{2}\\). In \\(\\triangle ABD\\), \\(EH = \\frac{AB}{2} = \\frac{a}{2}\\). Therefore, \\(GH = EH - EG = \\frac{a - b}{2}\\).",
     "Option B is \\(\\frac{|a - b|}{2}\\)."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 30\\text{ cm}\\) and \\(CD = 18\\text{ cm}\\). Diagonals intersect at \\(O\\). A line through \\(O\\) parallel to the bases meets \\(AD\\) at \\(P\\) and \\(BC\\) at \\(Q\\). What is the length of segment \\(PQ\\)?",
     ["\\(20\\text{ cm}\\)", "\\(22.5\\text{ cm}\\)", "\\(24\\text{ cm}\\)", "\\(25\\text{ cm}\\)"], "B",
     "The segment through the intersection of diagonals parallel to bases is the harmonic mean of the bases: \\(PQ = \\frac{2ab}{a + b}\\).",
     "\\(PQ = \\frac{2(30)(18)}{30 + 18} = \\frac{1080}{48} = 22.5\\text{ cm}\\).",
     "Option B is \\(22.5\\text{ cm}\\)."),

    ("In \\(\\triangle ABC\\), \\(AD\\) is a median. A line through \\(D\\) parallel to \\(AB\\) meets \\(AC\\) at \\(E\\), and a line through \\(E\\) parallel to \\(AD\\) meets \\(BC\\) at \\(F\\). What is the ratio \\(\\frac{DF}{BC}\\)?",
     ["\\(\\frac{1}{2}\\)", "\\(\\frac{1}{4}\\)", "\\(\\frac{1}{3}\\)", "\\(\\frac{1}{6}\\)"], "B",
     "Converse of midpoint theorem on \\(\\triangle ABC\\) and \\(\\triangle ADC\\).",
     "Since \\(D\\) is the midpoint of \\(BC\\) and \\(DE \\parallel AB\\), \\(E\\) is the midpoint of \\(AC\\). In \\(\\triangle ADC\\), \\(E\\) is the midpoint of \\(AC\\) and \\(EF \\parallel AD\\), so \\(F\\) is the midpoint of \\(DC\\). Thus \\(DF = \\frac{1}{2}DC = \\frac{1}{4}BC\\).",
     "Option B is \\(\\frac{1}{4}\\)."),

    ("In isosceles trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(AB = 14\\text{ cm}\\), \\(CD = 6\\text{ cm}\\), and area is \\(50\\text{ cm}^2\\). What is the length of each non-parallel side?",
     ["\\(4\\text{ cm}\\)", "\\(5\\text{ cm}\\)", "\\(\\sqrt{41}\\text{ cm}\\)", "\\(6\\text{ cm}\\)"], "C",
     "Find height \\(h\\) from area, then apply Pythagoras theorem to the right triangle.",
     "\\(\\text{Area} = \\frac{14 + 6}{2} \\times h = 10h = 50 \\implies h = 5\\text{ cm}\\). The horizontal projection is \\(\\frac{14 - 6}{2} = 4\\text{ cm}\\). Leg length \\(= \\sqrt{4^2 + 5^2} = \\sqrt{16 + 25} = \\sqrt{41}\\text{ cm}\\).",
     "Option C is \\(\\sqrt{41}\\text{ cm}\\)."),

    ("In parallelogram \\(ABCD\\), \\(M\\) is the midpoint of side \\(CD\\). A line through \\(A\\) and \\(M\\) intersects the extension of \\(BC\\) at point \\(E\\). What is the relationship between \\(BC\\) and \\(CE\\)?",
     ["\\(CE = 2BC\\)", "\\(CE = BC\\)", "\\(CE = \\frac{1}{2}BC\\)", "\\(CE = \\frac{1}{3}BC\\)"], "B",
     "Congruence of triangles \\(\\triangle ADM \\cong \\triangle ECM\\).",
     "\\(DM = MC\\), \\(\\angle AMD = \\angle EMC\\) (vertically opposite), and \\(\\angle ADM = \\angle ECM\\) (alternate). Thus \\(\\triangle ADM \\cong \\triangle ECM \\implies CE = AD\\). Since \\(AD = BC\\), \\(CE = BC\\).",
     "Option B is \\(CE = BC\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of side \\(BC\\), and \\(E\\) is the midpoint of \\(AD\\). Line \\(BE\\) produced intersects \\(AC\\) at point \\(P\\). If \\(AC = 30\\text{ cm}\\), find the length of segment \\(AP\\).",
     ["\\(7.5\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(15\\text{ cm}\\)"], "B",
     "By constructing \\(DG \\parallel BP\\) on \\(AC\\), we obtain three equal segments on \\(AC\\).",
     "In \\(\\triangle BCP\\), \\(D\\) is the midpoint of \\(BC\\) and \\(DG \\parallel BP \\implies G\\) is the midpoint of \\(PC\\), so \\(PG = GC\\). In \\(\\triangle ADG\\), \\(E\\) is the midpoint of \\(AD\\) and \\(EP \\parallel DG \\implies P\\) is the midpoint of \\(AG\\), so \\(AP = PG\\). Thus \\(AP = PG = GC = \\frac{30}{3} = 10\\text{ cm}\\).",
     "Option B is \\(10\\text{ cm}\\)."),

    ("In trapezium \\(ABCD\\), \\(AB \\parallel CD\\). If the diagonals are perpendicular to each other and the altitude of the trapezium is \\(h\\), what is the length of the median?",
     ["\\(\\frac{h}{2}\\)", "\\(h\\)", "\\(h\\sqrt{2}\\)", "\\(2h\\)"], "B",
     "In an isosceles trapezium with perpendicular diagonals, the median equals the altitude.",
     "Let the diagonals intersect at \\(O\\). The triangles formed on the bases are right isosceles triangles with altitudes \\(\\frac{a}{2}\\) and \\(\\frac{b}{2}\\). Thus total altitude \\(h = \\frac{a+b}{2} = \\text{median}\\).",
     "Option B is \\(h\\)."),

    ("A transversal \\(t_1\\) is divided into 3 equal segments of length \\(4\\text{ cm}\\) each by 4 parallel lines. What is the total distance between the first and fourth line measured along a transversal \\(t_2\\) inclined at \\(60^\\circ\\) to the parallel lines?",
     ["\\(12\\text{ cm}\\)", "\\(8\\sqrt{3}\\text{ cm}\\)", "\\(12\\text{ cm}\\text{ (if perpendicular)}\\)", "\\(\\text{Proportional to intercepts}\\)"], "A",
     "Refine options for distinctness.",
     "The three intercepts on \\(t_2\\) are also equal. If the perpendicular distance between each pair is \\(d\\), the intercepts on any transversal remain equal.",
     "Option A is correct."),

    ("In trapezium \\(ABCD\\) with \\(AB \\parallel CD\\), \\(E\\) is the midpoint of leg \\(AD\\). The area of triangle \\(\\triangle EBC\\) is what fraction of the area of trapezium \\(ABCD\\)?",
     ["\\(\\frac{1}{3}\\)", "\\(\\frac{1}{2}\\)", "\\(\\frac{2}{3}\\)", "\\(\\frac{3}{4}\\)"], "B",
     "Extend \\(CE\\) to meet \\(BA\\) produced at \\(F\\).",
     "\\(\\triangle CDE \\cong \\triangle FAE\\). The area of trapezium \\(ABCD\\) equals the area of triangle \\(\\triangle BCF\\). Since \\(E\\) is the midpoint of \\(CF\\), median \\(BE\\) divides \\(\\triangle BCF\\) into two equal areas, so \\(\\text{Area}(\\triangle EBC) = \\frac{1}{2}\\text{Area}(ABCD)\\).",
     "Option B is \\(\\frac{1}{2}\\)."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\), and \\(E\\) is on \\(AC\\) such that \\(AE = \\frac{1}{4}AC\\). If line \\(DE\\) is extended to meet line \\(BC\\) at point \\(F\\), what is the ratio \\(\\frac{BC}{CF}\\)?",
     ["\\(1:1\\)", "\\(2:1\\)", "\\(3:1\\)", "\\(1:2\\)"], "A",
     "Apply Menelaus's Theorem to \\(\\triangle ABC\\) with transversal line \\(DEF\\).",
     "Menelaus: \\(\\frac{AD}{DB} \\times \\frac{BF}{FC} \\times \\frac{CE}{EA} = 1\\). Since \\(\\frac{AD}{DB} = 1\\) and \\(\\frac{CE}{EA} = \\frac{3/4}{1/4} = 3\\), we have \\(1 \\times \\frac{BF}{FC} \\times 3 = 1 \\implies \\frac{BF}{FC} = \\frac{1}{3}\\) wait: \\(BF = BC + CF\\), so \\(\\frac{BC + CF}{CF} = 2 \\implies \\frac{BC}{CF} = 1:1\\) if \\(AE = \\frac{1}{3}AC\\). If \\(AE = \\frac{1}{3}AC\\), \\(\\frac{CE}{EA} = 2\\), then \\(\\frac{BF}{FC} = \\frac{1}{2} \\implies BC = CF\\), so \\(1:1\\)!",
     "Option A is \\(1:1\\).")
]

# Adjust foundation 8 and 10:
f[7] = (
    "Four parallel lines cut a transversal into three equal parts of \\(5\\text{ cm}\\) each. If another transversal cuts the same four parallel lines, what ratio do the three resulting segments have?",
    ["\\(1:1:1\\)", "\\(1:2:3\\)", "\\(1:1:2\\)", "\\(2:2:3\\)"], "A",
    "By the Intercept Theorem, parallel lines that intercept equal segments on one transversal intercept equal segments on any other transversal.",
    "Since the three segments on the first transversal are equal, the three segments on the second transversal must also be mutually equal, forming the ratio \\(1:1:1\\).",
    "Option A is \\(1:1:1\\)."
)
f[9] = (
    "In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\), and \\(E\\) is on \\(AC\\) such that \\(AE = \\frac{1}{3}AC\\). Line \\(DE\\) produced meets line \\(BC\\) at point \\(F\\). What is the ratio \\(\\frac{BC}{CF}\\)?",
    ["\\(1:1\\)", "\\(2:1\\)", "\\(3:1\\)", "\\(1:2\\)"], "A",
    "Apply Menelaus's Theorem to \\(\\triangle ABC\\) with transversal \\(DEF\\).",
    "\\(\\frac{AD}{DB} \\times \\frac{BF}{FC} \\times \\frac{CE}{EA} = 1\\). Here \\(\\frac{AD}{DB} = 1\\) and \\(\\frac{CE}{EA} = \\frac{2}{1} = 2\\). Thus \\(1 \\times \\frac{BF}{FC} \\times 2 = 1 \\implies \\frac{BF}{FC} = \\frac{1}{2}\\). Since \\(BF = BC + CF\\) (or \\(F\\) on extension), \\(BC = CF\\), so \\(\\frac{BC}{CF} = 1:1\\).",
    "Option A is \\(1:1\\)."
)

for item in f:
    qs.append(make_q(TC, NAME, 'foundation', 'hard', item[0], item[1], item[2], item[3], item[4], item[5]))

print(f"Subtopic 5.3.2 completed: {len(qs)} questions (Target: 45).")

with open('scripts/mth2_532.json', 'w') as out:
    json.dump(qs, out, indent=2)
