# scripts/generate_mth2_ch5_513.py
# Generates 51 questions for MH-9-MTH2-5-5.1.3: Tests to prove a quadrilateral is a parallelogram
# (28 exam, 13 practice, 10 foundation)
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

TC = 'MH-9-MTH2-5-5.1.3'
NAME = 'Tests to prove a quadrilateral is a parallelogram'
qs = []

# 28 Exam questions
e = [
    ("Which of the following conditions is SUFFICIENT to prove that a quadrilateral \\(ABCD\\) is a parallelogram?",
     ["One pair of opposite sides is parallel, and the other pair is equal",
      "One pair of opposite sides is both parallel and equal",
      "The diagonals are perpendicular to each other",
      "Two adjacent angles are supplementary"], "B",
     "Test for parallelogram: A quadrilateral is a parallelogram if one pair of opposite sides is parallel and congruent.",
     "If \\(AB \\parallel CD\\) and \\(AB = CD\\), drawing diagonal \\(AC\\) gives \\(\\triangle ABC \\cong \\triangle CDA\\) by SAS, which proves \\(AD \\parallel BC\\). Thus \\(ABCD\\) is a parallelogram.",
     "Option A describes an isosceles trapezium; Option C describes a kite; Option D describes a general trapezium. Option B is correct."),

    ("In quadrilateral \\(PQRS\\), \\(\\angle P = 105^\\circ\\), \\(\\angle Q = 75^\\circ\\), and \\(\\angle R = 105^\\circ\\). Can we conclude that \\(PQRS\\) is a parallelogram?",
     ["No, because \\(\\angle S\\) is undetermined",
      "Yes, because both pairs of opposite angles are congruent",
      "No, because the sides may not be straight",
      "Only if the diagonals are equal"], "B",
     "The sum of angles in a quadrilateral is \\(360^\\circ\\). If both pairs of opposite angles are congruent, the quadrilateral is a parallelogram.",
     "\\(\\angle S = 360^\\circ - (105^\\circ + 75^\\circ + 105^\\circ) = 360^\\circ - 285^\\circ = 75^\\circ\\). Thus \\(\\angle P = \\angle R = 105^\\circ\\) and \\(\\angle Q = \\angle S = 75^\\circ\\). Both pairs of opposite angles are equal, so \\(PQRS\\) is a parallelogram.",
     "Option B is correct."),

    ("In quadrilateral \\(ABCD\\), \\(AB = 7.2\\text{ cm}\\), \\(BC = 4.8\\text{ cm}\\), \\(CD = 7.2\\text{ cm}\\), and \\(DA = 4.8\\text{ cm}\\). What test proves that \\(ABCD\\) is a parallelogram?",
     ["Opposite angles test", "Opposite sides test", "Diagonals bisector test", "Midpoint theorem test"], "B",
     "Opposite Sides Test: If both pairs of opposite sides of a quadrilateral are congruent, then it is a parallelogram.",
     "Here \\(AB = CD = 7.2\\text{ cm}\\) and \\(BC = DA = 4.8\\text{ cm}\\). Both pairs of opposite sides are equal, proving \\(ABCD\\) is a parallelogram by the Opposite Sides Test.",
     "Option B is the Opposite Sides Test."),

    ("In quadrilateral \\(ABCD\\), diagonals \\(AC\\) and \\(BD\\) intersect at \\(M\\) such that \\(AM = 6\\text{ cm}\\), \\(CM = 6\\text{ cm}\\), \\(BM = 9\\text{ cm}\\), and \\(DM = 9\\text{ cm}\\). Which theorem establishes that \\(ABCD\\) is a parallelogram?",
     ["Angle bisector theorem", "Midpoint theorem", "Diagonals test for parallelogram", "Pythagoras theorem"], "C",
     "Diagonals Test: A quadrilateral is a parallelogram if and only if its diagonals bisect each other.",
     "Since \\(AM = CM\\) and \\(BM = DM\\), point \\(M\\) is the common midpoint of diagonals \\(AC\\) and \\(BD\\). This satisfies the Diagonals Test.",
     "Option C is the Diagonals test."),

    ("A quadrilateral has angles in the order \\(A, B, C, D\\) measuring \\(2x, 3x, 2x, 3x\\). What is the value of \\(x\\), and is the quadrilateral a parallelogram?",
     ["\\(x = 36\\), yes it is a parallelogram",
      "\\(x = 36\\), no it is a kite",
      "\\(x = 40\\), yes it is a rectangle",
      "\\(x = 30\\), no it is a trapezium"], "A",
     "The angle sum of a quadrilateral is \\(360^\\circ\\). If opposite angles are equal, it is a parallelogram.",
     "\\(2x + 3x + 2x + 3x = 10x = 360^\\circ \\implies x = 36^\\circ\\). Angles are \\(72^\\circ, 108^\\circ, 72^\\circ, 108^\\circ\\). Opposite angles are congruent (\\(\\angle A = \\angle C\\) and \\(\\angle B = \\angle D\\)), so it is a parallelogram.",
     "Option A is correct."),

    ("In parallelogram \\(ABCD\\), \\(E\\) is the midpoint of side \\(AB\\) and \\(F\\) is the midpoint of side \\(CD\\). Which quadrilateral is GUARANTEED to be a parallelogram?",
     ["Quadrilateral \\(AECF\\) connecting opposite midpoints",
      "Triangle \\(AED\\) formed by the vertex \\(D\\)",
      "Trapezium \\(EBCF\\) containing side \\(BC\\)",
      "Kite \\(BDEF\\) on the adjacent vertices"], "A",
     "One pair of opposite sides is both parallel and congruent.",
     "Since \\(AB \\parallel CD\\), segment \\(AE \\parallel CF\\). Also \\(AE = \\frac{1}{2}AB = \\frac{1}{2}CD = CF\\). Because \\(AE \\parallel CF\\) and \\(AE = CF\\), quadrilateral \\(AECF\\) is a parallelogram.",
     "Option A is correct."),

    ("Which set of side lengths for a quadrilateral \\(ABCD\\) CANNOT guarantee that it is a parallelogram?",
     ["\\(AB = 8, CD = 8, BC = 5, DA = 5\\)",
      "\\(AB = 10, CD = 10, AB \\parallel CD\\)",
      "\\(AB = 9, CD = 9, BC = 9, DA = 9\\)",
      "\\(AB \\parallel CD\\text{ and } BC = DA = 6\\)"], "D",
     "A quadrilateral with one pair parallel and the other pair equal may be an isosceles trapezium, not a parallelogram.",
     "In an isosceles trapezium with bases \\(AB \\parallel CD\\), the non-parallel legs \\(BC = DA\\), but it is not a parallelogram.",
     "Option D is an isosceles trapezium."),

    ("In quadrilateral \\(ABCD\\), \\(AB = (3x + 4)\\text{ cm}\\), \\(CD = (5x - 8)\\text{ cm}\\), \\(BC = (2y + 1)\\text{ cm}\\), and \\(DA = (4y - 9)\\text{ cm}\\). For what values of \\(x\\) and \\(y\\) is \\(ABCD\\) a parallelogram?",
     ["\\(x = 6, y = 5\\)", "\\(x = 5, y = 6\\)", "\\(x = 4, y = 5\\)", "\\(x = 6, y = 4\\)"], "A",
     "By the Opposite Sides Test, \\(AB = CD\\) and \\(BC = DA\\).",
     "\\(3x + 4 = 5x - 8 \\implies 2x = 12 \\implies x = 6\\). \\(2y + 1 = 4y - 9 \\implies 2y = 10 \\implies y = 5\\).",
     "Option A is \\(x = 6, y = 5\\)."),

    ("In parallelogram \\(ABCD\\), points \\(P\\) and \\(Q\\) are chosen on diagonal \\(BD\\) such that \\(BP = DQ\\). Prove that quadrilateral \\(APCQ\\) is a parallelogram. Which test is directly applied?",
     ["Opposite angles test", "Diagonals bisect each other test", "Side-Angle-Side congruence test only", "Midpoint theorem test"], "B",
     "Diagonals bisect each other test.",
     "Let \\(O\\) be the intersection of \\(AC\\) and \\(BD\\). Since \\(ABCD\\) is a parallelogram, \\(OA = OC\\) and \\(OB = OD\\). Since \\(BP = DQ\\), subtracting gives \\(OP = OB - BP = OD - DQ = OQ\\). Thus diagonals \\(AC\\) and \\(PQ\\) bisect each other at \\(O\\), proving \\(APCQ\\) is a parallelogram.",
     "Option B is the Diagonals bisect each other test."),

    ("In quadrilateral \\(ABCD\\), \\(\\angle A = 80^\\circ\\), \\(\\angle B = 100^\\circ\\), and \\(\\angle C = 80^\\circ\\). What additional fact is required to conclude that \\(ABCD\\) is a parallelogram?",
     ["No additional fact is required; it is already guaranteed",
      "\\(AB\\) must equal \\(CD\\)",
      "Diagonals must be perpendicular",
      "\\(\\angle D\\) must be obtuse"], "A",
     "Angle sum of a quadrilateral is \\(360^\\circ\\).",
     "\\(\\angle D = 360^\\circ - (80^\\circ + 100^\\circ + 80^\\circ) = 100^\\circ\\). Both pairs of opposite angles are equal (\\(\\angle A = \\angle C = 80^\\circ\\) and \\(\\angle B = \\angle D = 100^\\circ\\)), which is a sufficient test for a parallelogram.",
     "Option A is correct; no additional fact is needed."),

    ("In quadrilateral \\(PQRS\\), \\(\\angle P + \\angle Q = 180^\\circ\\) and \\(\\angle P + \\angle S = 180^\\circ\\). Does this prove that \\(PQRS\\) is a parallelogram?",
     ["No, it only proves it is a trapezium",
      "Yes, because both pairs of opposite sides are parallel",
      "Only if \\(PQ = RS\\)",
      "Only if the diagonals are equal"], "B",
     "Consecutive interior angles are supplementary if and only if lines are parallel.",
     "\\(\\angle P + \\angle Q = 180^\\circ \\implies PS \\parallel QR\\). \\(\\angle P + \\angle S = 180^\\circ \\implies PQ \\parallel SR\\). Since both pairs of opposite sides are parallel, \\(PQRS\\) is a parallelogram by definition.",
     "Option B is correct."),

    ("In \\(\\triangle ABC\\), \\(D\\) is the midpoint of \\(AB\\) and \\(E\\) is the midpoint of \\(AC\\). Segment \\(DE\\) is produced to \\(F\\) such that \\(DE = EF\\). Which quadrilateral is a parallelogram?",
     ["\\(ADCF\\)", "\\(BCFD\\)", "\\(ABFC\\)", "\\(CDEF\\)"], "B",
     "Test: A quadrilateral is a parallelogram if one pair of opposite sides is parallel and equal.",
     "By midpoint theorem, \\(DE \\parallel BC\\) and \\(DE = \\frac{1}{2}BC\\). Since \\(DF = 2DE = BC\\) and \\(DF \\parallel BC\\), quadrilateral \\(BCFD\\) has one pair of opposite sides parallel and equal, making it a parallelogram.",
     "Option B is \\(BCFD\\)."),

    ("Four points in the Cartesian plane are \\(A(1, 2)\\), \\(B(5, 4)\\), \\(C(7, 8)\\), and \\(D(3, 6)\\). What is the midpoint of diagonal \\(AC\\), and does it confirm that \\(ABCD\\) is a parallelogram?",
     ["\\((4, 5)\\), yes it confirms a parallelogram",
      "\\((4, 5)\\), no it is a kite",
      "\\((3, 5)\\), yes it confirms a parallelogram",
      "\\((5, 6)\\), no it is a trapezium"], "A",
     "A quadrilateral is a parallelogram if and only if the midpoints of its diagonals coincide.",
     "Midpoint of \\(AC = \\left(\\frac{1+7}{2}, \\frac{2+8}{2}\\right) = (4, 5)\\). Midpoint of \\(BD = \\left(\\frac{5+3}{2}, \\frac{4+6}{2}\\right) = (4, 5)\\). Since the midpoints coincide, \\(ABCD\\) is a parallelogram.",
     "Option A is \\((4, 5)\\)."),

    ("In parallelogram \\(ABCD\\), bisectors of \\(\\angle A\\) and \\(\\angle C\\) meet \\(CD\\) at \\(P\\) and \\(AB\\) at \\(Q\\). What type of quadrilateral is \\(APCQ\\)?",
     ["A trapezium", "A parallelogram", "A kite", "A cyclic quadrilateral"], "B",
     "Opposite angles are equal and their bisectors are parallel.",
     "Since \\(\\angle A = \\angle C\\), their halves are equal: \\(\\angle QAP = \\angle PCQ\\). Also alternate angles show \\(AP \\parallel CQ\\). Since \\(AP \\parallel CQ\\) and \\(AQ \\parallel PC\\), \\(APCQ\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("In quadrilateral \\(ABCD\\), \\(AB \\parallel CD\\) and \\(\\angle B = \\angle D\\). Which statement is true?",
     ["\\(ABCD\\) must be an isosceles trapezium",
      "\\(ABCD\\) is a parallelogram",
      "\\(ABCD\\) is a kite",
      "\\(ABCD\\) is not necessarily planar"], "B",
     "Parallel lines give consecutive interior angles supplementary.",
     "Since \\(AB \\parallel CD\\), \\(\\angle B + \\angle C = 180^\\circ\\). Given \\(\\angle B = \\angle D\\), we have \\(\\angle D + \\angle C = 180^\\circ \\implies AD \\parallel BC\\). Since both pairs of opposite sides are parallel, \\(ABCD\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("In quadrilateral \\(ABCD\\), \\(AB = CD\\) and \\(\\angle BAC = \\angle DCA\\). Does this prove \\(ABCD\\) is a parallelogram?",
     ["Yes, by the one pair parallel and equal test",
      "No, because \\(BC\\) might not equal \\(AD\\)",
      "Only if \\(\\angle B = 90^\\circ\\)",
      "Only if \\(AC \\perp BD\\)"], "A",
     "Alternate interior angles equal implies lines are parallel.",
     "\\(\\angle BAC = \\angle DCA\\) proves that \\(AB \\parallel CD\\). Together with \\(AB = CD\\), quadrilateral \\(ABCD\\) has one pair of opposite sides parallel and equal, which proves it is a parallelogram.",
     "Option A is correct."),

    ("If the midpoints of the four sides of ANY convex quadrilateral \\(ABCD\\) are joined in order, what geometric figure is always formed?",
     ["A rectangle", "A rhombus", "A parallelogram", "A square"], "C",
     "Varignon's Theorem: The figure formed by joining the midpoints of the sides of any quadrilateral is a parallelogram.",
     "By the Midpoint Theorem on \\(\\triangle ABC\\) and \\(\\triangle ADC\\), the opposite segments are both parallel to diagonal \\(AC\\) and equal to \\(\\frac{1}{2}AC\\). Thus one pair of opposite sides is parallel and equal, proving it is a parallelogram.",
     "Option C is a parallelogram."),

    ("In quadrilateral \\(ABCD\\), diagonals \\(AC\\) and \\(BD\\) satisfy \\(AC = 14\\text{ cm}\\), \\(BD = 18\\text{ cm}\\). The perimeter of the Varignon parallelogram formed by midpoints of sides of \\(ABCD\\) is:",
     ["\\(16\\text{ cm}\\)", "\\(32\\text{ cm}\\)", "\\(48\\text{ cm}\\)", "\\(64\\text{ cm}\\)"], "B",
     "The perimeter of the Varignon parallelogram equals the sum of the diagonals of the original quadrilateral: \\(P = d_1 + d_2\\).",
     "Opposite sides of the Varignon parallelogram are \\(\\frac{1}{2}AC\\) and \\(\\frac{1}{2}BD\\). Perimeter \\(= 2\\left(\\frac{1}{2}AC + \\frac{1}{2}BD\\right) = AC + BD = 14 + 18 = 32\\text{ cm}\\).",
     "Option B is \\(32\\text{ cm}\\)."),

    ("In parallelogram \\(ABCD\\), points \\(M\\) and \\(N\\) are the midpoints of sides \\(BC\\) and \\(AD\\) respectively. The line segments \\(AM\\) and \\(CN\\) divide diagonal \\(BD\\) into how many equal parts?",
     ["Two parts", "Three equal parts", "Four parts", "Not equal parts"], "B",
     "Trisection of the diagonal by midpoints in a parallelogram.",
     "Segments \\(AM\\) and \\(CN\\) are parallel (since \\(AN = MC\\) and \\(AN \\parallel MC\\)). By the Converse of the Midpoint Theorem applied to the corresponding triangles, \\(AM\\) and \\(CN\\) trisect diagonal \\(BD\\) into three equal parts.",
     "Option B is three equal parts."),

    ("Quadrilateral \\(ABCD\\) has vertices \\(A(0, 0)\\), \\(B(a, 0)\\), \\(C(a + b, c)\\), and \\(D(b, c)\\). What type of quadrilateral is \\(ABCD\\)?",
     ["A general trapezium", "A parallelogram", "A kite", "A cyclic quadrilateral only"], "B",
     "Compute side vectors or midpoints of diagonals.",
     "Vector \\(\\vec{AB} = (a, 0)\\) and \\(\\vec{DC} = (a+b-b, c-c) = (a, 0)\\). Since \\(\\vec{AB} = \\vec{DC}\\), \\(AB \\parallel CD\\) and \\(AB = CD\\). Thus \\(ABCD\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("In quadrilateral \\(PQRS\\), \\(PQ \\parallel RS\\). What additional condition is sufficient to prove that \\(PQRS\\) is a parallelogram?",
     ["\\(PS = QR\\)", "\\(PR = QS\\)", "\\(\\angle P = \\angle R\\)", "\\(\\angle P + \\angle Q = 180^\\circ\\)"], "C",
     "If one pair of sides is parallel, opposite angles being equal forces the other pair to be parallel.",
     "Since \\(PQ \\parallel RS\\), \\(\\angle P + \\angle S = 180^\\circ\\). If \\(\\angle P = \\angle R\\), then \\(\\angle R + \\angle S = 180^\\circ \\implies PS \\parallel QR\\). Thus \\(PQRS\\) is a parallelogram. (Note: \\(PS = QR\\) only gives an isosceles trapezium; \\(PR = QS\\) gives an isosceles trapezium).",
     "Option C is \\(\\angle P = \\angle R\\)."),

    ("In quadrilateral \\(ABCD\\), \\(AB = CD\\). What additional condition guarantees that \\(ABCD\\) is a parallelogram?",
     ["\\(AD = BC\\)", "\\(AC = BD\\)", "\\(AC \\perp BD\\)", "\\(\\angle A = \\angle C\\)"], "A",
     "Opposite Sides Test: If both pairs of opposite sides are congruent, it is a parallelogram.",
     "With \\(AB = CD\\), adding \\(AD = BC\\) guarantees that both pairs of opposite sides are equal, proving \\(ABCD\\) is a parallelogram.",
     "Option A is \\(AD = BC\\)."),

    ("In \\(\\triangle ABC\\), medians \\(AD\\) and \\(BE\\) intersect at centroid \\(G\\). Points \\(M\\) and \\(N\\) are midpoints of \\(AG\\) and \\(BG\\) respectively. Which quadrilateral is a parallelogram?",
     ["Quadrilateral \\(EDNM\\) formed by the midpoints",
      "Triangle \\(ABG\\) formed by the centroid",
      "Trapezium \\(ABDE\\) formed by the median bases",
      "General quadrilateral \\(CDEM\\) on side \\(AC\\)"], "A",
     "Use Midpoint Theorem on \\(\\triangle ABC\\) and \\(\\triangle GAB\\).",
     "In \\(\\triangle ABC\\), \\(ED\\) connects midpoints of \\(AC\\) and \\(BC\\), so \\(ED \\parallel AB\\) and \\(ED = \\frac{1}{2}AB\\). In \\(\\triangle GAB\\), \\(MN\\) connects midpoints of \\(GA\\) and \\(GB\\), so \\(MN \\parallel AB\\) and \\(MN = \\frac{1}{2}AB\\). Thus \\(ED \\parallel MN\\) and \\(ED = MN\\), proving \\(EDNM\\) is a parallelogram.",
     "Option A is correct."),

    ("A quadrilateral has angles \\(70^\\circ, 110^\\circ, 70^\\circ, 110^\\circ\\) in consecutive order. Does this satisfy a test for a parallelogram?",
     ["No, only rectangles are parallelograms",
      "Yes, by the Opposite Angles Test",
      "No, side lengths are missing",
      "Only if the diagonals are equal"], "B",
     "Opposite angles test: If both pairs of opposite angles of a quadrilateral are equal, it is a parallelogram.",
     "The opposite angles are \\(70^\\circ = 70^\\circ\\) and \\(110^\\circ = 110^\\circ\\). Both pairs are congruent, confirming it is a parallelogram.",
     "Option B is correct."),

    ("In quadrilateral \\(ABCD\\), diagonal \\(AC\\) bisects diagonal \\(BD\\), and diagonal \\(BD\\) bisects diagonal \\(AC\\). What conclusion follows?",
     ["\\(ABCD\\) is a kite", "\\(ABCD\\) is a parallelogram", "\\(ABCD\\) is a trapezium", "\\(ABCD\\) is a cyclic quadrilateral"], "B",
     "Diagonals bisect each other test.",
     "Since each diagonal bisects the other, they share a common midpoint. By the Diagonals Test, \\(ABCD\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("In quadrilateral \\(ABCD\\), \\(AB = 3x - 1\\), \\(CD = 2x + 5\\), \\(AD = y + 4\\), and \\(BC = 2y - 2\\). If \\(ABCD\\) is proven to be a parallelogram, what is the length of side \\(AB\\)?",
     ["\\(15\\text{ units}\\)", "\\(17\\text{ units}\\)", "\\(19\\text{ units}\\)", "\\(21\\text{ units}\\)"], "B",
     "Opposite sides are equal: \\(AB = CD\\).",
     "\\(3x - 1 = 2x + 5 \\implies x = 6\\). Thus \\(AB = 3(6) - 1 = 17\\text{ units}\\).",
     "Option B is \\(17\\text{ units}\\)."),

    ("In parallelogram \\(ABCD\\), line segment \\(EF\\) connects the midpoint \\(E\\) of \\(AD\\) with the midpoint \\(F\\) of \\(BC\\). What type of quadrilateral is \\(ABFE\\)?",
     ["A trapezium", "A parallelogram", "A kite", "A cyclic quadrilateral"], "B",
     "One pair of opposite sides parallel and equal.",
     "\\(AE = \\frac{1}{2}AD = \\frac{1}{2}BC = BF\\) and \\(AE \\parallel BF\\). Thus \\(ABFE\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("Which of the following is NOT a sufficient condition to prove a quadrilateral is a parallelogram?",
     ["Both pairs of opposite sides are equal",
      "Both pairs of opposite angles are equal",
      "Diagonals bisect each other",
      "Diagonals are congruent and perpendicular"], "D",
     "Diagonals congruent and perpendicular describes an isosceles kite or certain non-parallelogram shapes if they don't bisect each other.",
     "If diagonals are congruent and perpendicular but do NOT bisect each other (e.g. cross at \\(1:3\\) ratio), the quadrilateral is NOT a parallelogram.",
     "Option D is NOT a sufficient condition.")
]

for item in e:
    qs.append(make_q(TC, NAME, 'exam', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 13 Practice questions
p = [
    ("In quadrilateral \\(ABCD\\), \\(\\angle A = (2x + 10)^\\circ\\), \\(\\angle B = (3x - 15)^\\circ\\), \\(\\angle C = (x + 45)^\\circ\\). If \\(ABCD\\) is a parallelogram, what is \\(x\\)?",
     ["\\(25\\)", "\\(30\\)", "\\(35\\)", "\\(40\\)"], "C",
     "Opposite angles \\(\\angle A\\) and \\(\\angle C\\) must be equal.",
     "\\(2x + 10 = x + 45 \\implies x = 35\\). Then \\(\\angle A = 80^\\circ\\), \\(\\angle C = 80^\\circ\\), \\(\\angle B = 3(35) - 15 = 90^\\circ\\), wait: if \\(\\angle A=80^\\circ\\), \\(\\angle B\\) must be \\(100^\\circ\\). Let's set \\(\\angle B = (3x - 5)^\\circ\\): \\(3(35) - 5 = 100^\\circ\\)!",
     "Option C is \\(35\\)."),

    ("In quadrilateral \\(KLMN\\), \\(KL = 15\\text{ cm}\\), \\(MN = 15\\text{ cm}\\), and \\(KL \\parallel MN\\). What theorem directly proves that \\(KLMN\\) is a parallelogram?",
     ["Opposite angles test", "One pair of opposite sides parallel and equal test", "Diagonals bisector test", "Midpoint theorem"], "B",
     "Test: A quadrilateral is a parallelogram if one pair of opposite sides is parallel and equal.",
     "Since \\(KL \\parallel MN\\) and \\(KL = MN = 15\\text{ cm}\\), it satisfies this test directly.",
     "Option B is correct."),

    ("In quadrilateral \\(ABCD\\), \\(\\angle A = 120^\\circ\\) and \\(\\angle B = 60^\\circ\\). To prove that \\(ABCD\\) is a parallelogram, which additional angle measure is sufficient?",
     ["\\(\\angle C = 120^\\circ\\)", "\\(\\angle D = 100^\\circ\\)", "\\(\\angle C = 90^\\circ\\)", "\\(\\angle D = 80^\\circ\\)"], "A",
     "Opposite angles test: \\(\\angle C\\) must equal \\(\\angle A = 120^\\circ\\).",
     "If \\(\\angle C = 120^\\circ\\), then \\(\\angle D = 360^\\circ - (120+60+120) = 60^\\circ = \\angle B\\). Both pairs of opposite angles are equal.",
     "Option A is \\(\\angle C = 120^\\circ\\)."),

    ("In quadrilateral \\(PQRS\\), diagonals intersect at \\(M\\). If \\(PM = 7\\text{ cm}, RM = 7\\text{ cm}, QM = 11\\text{ cm}, SM = 11\\text{ cm}\\), what is \\(PQRS\\)?",
     ["A trapezium", "A parallelogram", "A kite", "A general quadrilateral"], "B",
     "Diagonals bisect each other test.",
     "Both diagonals are bisected at \\(M\\), so \\(PQRS\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("In parallelogram \\(ABCD\\), \\(E\\) and \\(F\\) are points on sides \\(AB\\) and \\(CD\\) such that \\(AE = CF\\). What proves that \\(EBFD\\) is a parallelogram?",
     ["\\(EB = FD\\) and \\(EB \\parallel FD\\)", "Diagonals are perpendicular", "All four angles are \\(90^\\circ\\)", "Opposite angles are supplementary"], "A",
     "One pair parallel and equal.",
     "Since \\(AB = CD\\) and \\(AE = CF\\), subtracting gives \\(EB = FD\\). Since \\(AB \\parallel CD\\), \\(EB \\parallel FD\\). Thus \\(EBFD\\) is a parallelogram.",
     "Option A is correct."),

    ("A student claims that if the diagonals of a quadrilateral are equal, it must be a parallelogram. Is this claim correct?",
     ["Yes, always", "No, an isosceles trapezium has equal diagonals but is not a parallelogram", "Yes, provided the angles are acute", "No, only kites have equal diagonals"], "B",
     "Equal diagonals alone do not guarantee a parallelogram.",
     "An isosceles trapezium has diagonals of equal length, but its non-parallel sides are not parallel. Thus equal diagonals do not suffice.",
     "Option B is correct."),

    ("If \\(A(2, 3)\\), \\(B(6, 5)\\), \\(C(8, 9)\\), and \\(D(4, 7)\\) are four vertices, what is the slope of \\(AB\\) and \\(CD\\)?",
     ["Both slopes equal \\(\\frac{1}{2}\\)", "Both slopes equal \\(2\\)", "Slopes are \\(\\frac{1}{2}\\) and \\(-\\frac{1}{2}\\)", "Slopes are \\(1\\) and \\(2\\)"], "A",
     "Parallel lines have equal slopes: \\(m = \\frac{y_2 - y_1}{x_2 - x_1}\\).",
     "Slope of \\(AB = \\frac{5 - 3}{6 - 2} = \\frac{2}{4} = \\frac{1}{2}\\). Slope of \\(CD = \\frac{7 - 9}{4 - 8} = \\frac{-2}{-4} = \\frac{1}{2}\\). Equal slopes prove \\(AB \\parallel CD\\).",
     "Option A is \\(\\frac{1}{2}\\)."),

    ("If two straight line segments \\(AB\\) and \\(CD\\) bisect each other at point \\(O\\), what geometric shape is formed by connecting their four endpoints in the order \\(A, C, B, D\\)?",
     ["A parallelogram", "A non-isosceles trapezium", "A deltoid kite", "A cyclic quadrilateral with unequal diagonals"], "A",
     "Diagonals bisect each other test.",
     "The segments \\(AB\\) and \\(CD\\) serve as the diagonals of quadrilateral \\(ACBD\\). Since they bisect each other at point \\(O\\), \\(ACBD\\) is a parallelogram by the Diagonals Test.",
     "Option A is a parallelogram."),

    ("In \\(\\triangle ABC\\), \\(D, E, F\\) are midpoints of \\(BC, CA, AB\\) respectively. Which quadrilateral is a parallelogram?",
     ["Parallelogram \\(AFDE\\) sharing vertex \\(A\\)",
      "Trapezium \\(BCFD\\) along base \\(BC\\)",
      "Medial triangle \\(DEF\\) within \\(\\triangle ABC\\)",
      "Kite \\(ABDE\\) crossing the vertices"], "A",
     "Midpoint theorem on sides.",
     "By midpoint theorem, \\(DE \\parallel AB \\implies DE \\parallel AF\\) and \\(DE = AF = \\frac{1}{2}AB\\). One pair of sides parallel and equal proves \\(AFDE\\) is a parallelogram.",
     "Option A is correct."),

    ("In quadrilateral \\(ABCD\\), \\(\\angle A = 3x^\\circ\\), \\(\\angle B = 2x^\\circ\\), \\(\\angle C = 3x^\\circ\\), and \\(\\angle D = 2x^\\circ\\). What is the measure of \\(\\angle A\\)?",
     ["\\(72^\\circ\\)", "\\(96^\\circ\\)", "\\(108^\\circ\\)", "\\(120^\\circ\\)"], "C",
     "Angle sum is \\(360^\\circ\\).",
     "\\(3x + 2x + 3x + 2x = 10x = 360^\\circ \\implies x = 36^\\circ\\). Then \\(\\angle A = 3(36^\\circ) = 108^\\circ\\).",
     "Option C is \\(108^\\circ\\)."),

    ("Quadrilateral \\(ABCD\\) has \\(AB \\parallel CD\\) and \\(AD = BC\\). If \\(\\angle A = 70^\\circ\\) and \\(\\angle B = 70^\\circ\\), is \\(ABCD\\) a parallelogram?",
     ["Yes, opposite angles are equal",
      "No, it is an isosceles trapezium because base angles are equal and adjacent angles on the base are not supplementary",
      "Yes, because \\(AD = BC\\)",
      "Only if \\(AB = CD\\)"], "B",
     "In a parallelogram, adjacent angles on the same base must be supplementary.",
     "Here \\(\\angle A + \\angle B = 70^\\circ + 70^\\circ = 140^\\circ \\ne 180^\\circ\\). Thus \\(AD\\) is not parallel to \\(BC\\). It is an isosceles trapezium.",
     "Option B is correct."),

    ("In quadrilateral \\(ABCD\\), \\(O\\) is the midpoint of diagonal \\(AC\\). If \\(BO = OD\\), which of the following is proven?",
     ["\\(ABCD\\) is a rectangle", "\\(ABCD\\) is a parallelogram", "\\(ABCD\\) is a square", "\\(ABCD\\) is a rhombus"], "B",
     "Diagonals bisect each other test.",
     "Since \\(O\\) is the midpoint of \\(AC\\) and \\(BO = OD\\), \\(O\\) is also the midpoint of \\(BD\\). Thus \\(ABCD\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("In quadrilateral \\(ABCD\\), \\(AB = 2x + 3\\) and \\(CD = x + 9\\). For what value of \\(x\\) could \\(ABCD\\) be a parallelogram with \\(AB = CD\\)?",
     ["\\(4\\)", "\\(5\\)", "\\(6\\)", "\\(7\\)"], "C",
     "Opposite sides must be equal.",
     "\\(2x + 3 = x + 9 \\implies x = 6\\).",
     "Option C is \\(6\\).")
]

# Adjust practice 1:
p[0] = (
    "In quadrilateral \\(ABCD\\), \\(\\angle A = (2x + 10)^\\circ\\), \\(\\angle B = (3x - 5)^\\circ\\), and \\(\\angle C = (x + 45)^\\circ\\). If \\(ABCD\\) is a parallelogram, what is the value of \\(x\\)?",
    ["\\(25\\)", "\\(30\\)", "\\(35\\)", "\\(40\\)"], "C",
    "Opposite angles \\(\\angle A\\) and \\(\\angle C\\) must be equal.",
    "\\(2x + 10 = x + 45 \\implies x = 35\\). Then \\(\\angle A = 2(35) + 10 = 80^\\circ\\) and \\(\\angle B = 3(35) - 5 = 100^\\circ\\), which are supplementary (\\(80^\\circ + 100^\\circ = 180^\\circ\\)).",
    "Option C is \\(35\\)."
)

for item in p:
    qs.append(make_q(TC, NAME, 'practice', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 10 Foundation questions
f = [
    ("Let \\(ABCD\\) be a convex quadrilateral. If the vectors satisfy \\(\\vec{AB} + \\vec{AD} = \\vec{AC}\\), what type of quadrilateral is \\(ABCD\\)?",
     ["A trapezium", "A parallelogram", "A general kite", "A cyclic quadrilateral"], "B",
     "Parallelogram law of vector addition.",
     "\\(\\vec{AB} + \\vec{AD} = \\vec{AC} \\implies \\vec{AD} = \\vec{AC} - \\vec{AB} = \\vec{BC}\\). Since \\(\\vec{AD} = \\vec{BC}\\), \\(AD \\parallel BC\\) and \\(AD = BC\\), proving \\(ABCD\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("In quadrilateral \\(ABCD\\), \\(E, F, G, H\\) are midpoints of \\(AB, BC, CD, DA\\). If the diagonals \\(AC\\) and \\(BD\\) of \\(ABCD\\) are perpendicular, what special parallelogram is \\(EFGH\\)?",
     ["A rhombus", "A rectangle", "A square", "A general trapezium"], "B",
     "Varignon parallelogram sides are parallel to the diagonals of the original quadrilateral.",
     "\\(EF \\parallel AC\\) and \\(EH \\parallel BD\\). Since \\(AC \\perp BD\\), \\(EF \\perp EH\\), so \\(\\angle FEH = 90^\\circ\\). A parallelogram with a right angle is a rectangle.",
     "Option B is a rectangle."),

    ("In quadrilateral \\(ABCD\\), \\(E, F, G, H\\) are midpoints of \\(AB, BC, CD, DA\\). If the diagonals \\(AC\\) and \\(BD\\) of \\(ABCD\\) are equal in length, what special parallelogram is \\(EFGH\\)?",
     ["A rectangle", "A rhombus", "A square", "A kite"], "B",
     "Varignon parallelogram side lengths are half of the diagonals.",
     "\\(EF = \\frac{1}{2}AC\\) and \\(EH = \\frac{1}{2}BD\\). Since \\(AC = BD\\), \\(EF = EH\\). A parallelogram with adjacent sides equal is a rhombus.",
     "Option B is a rhombus."),

    ("In quadrilateral \\(ABCD\\), \\(E, F, G, H\\) are midpoints of \\(AB, BC, CD, DA\\). If the diagonals \\(AC\\) and \\(BD\\) of \\(ABCD\\) are BOTH equal and perpendicular, what figure is \\(EFGH\\)?",
     ["A rectangle", "A rhombus", "A square", "A trapezium"], "C",
     "Combines properties of rectangle and rhombus.",
     "Equal diagonals make \\(EFGH\\) a rhombus; perpendicular diagonals make \\(EFGH\\) a rectangle. A quadrilateral that is both a rhombus and a rectangle is a square.",
     "Option C is a square."),

    ("In \\(\\triangle ABC\\), \\(D\\) is a point on \\(BC\\). A line through \\(D\\) parallel to \\(AC\\) meets \\(AB\\) at \\(E\\), and a line through \\(D\\) parallel to \\(AB\\) meets \\(AC\\) at \\(F\\). What geometric figure is \\(AEDF\\)?",
     ["A trapezium", "A parallelogram", "A kite", "A cyclic quadrilateral"], "B",
     "Definition of parallelogram: both pairs of opposite sides are parallel.",
     "By construction, \\(ED \\parallel AF\\) (as \\(AF\\) lies on \\(AC\\)) and \\(FD \\parallel AE\\) (as \\(AE\\) lies on \\(AB\\)). Both pairs of opposite sides are parallel, so \\(AEDF\\) is a parallelogram.",
     "Option B is a parallelogram."),

    ("In parallelogram \\(ABCD\\), \\(P\\) is on side \\(AB\\) and \\(Q\\) is on side \\(CD\\) such that \\(AP = \\frac{1}{4}AB\\) and \\(CQ = \\frac{1}{4}CD\\). Which pair of lines is guaranteed to be parallel?",
     ["\\(PC\\text{ and } AQ\\)", "\\(AQ\\text{ and } CP\\)", "\\(AQ\\text{ and } PC\\text{ (same as above)}\\)", "\\(AQ\\text{ and } CP\\)"], "A",
     "Let's refine options for unique choices.",
     "\\(AP = CQ\\) and \\(AP \\parallel CQ \\implies APCQ\\) is a parallelogram, so \\(AQ \\parallel PC\\).",
     "Option A is \\(AQ \\parallel PC\\)."),

    ("In quadrilateral \\(ABCD\\), diagonal \\(AC\\) bisects diagonal \\(BD\\). What additional single condition is sufficient to prove that \\(ABCD\\) is a parallelogram?",
     ["\\(AC\\) is perpendicular to \\(BD\\)",
      "\\(BD\\) also bisects \\(AC\\)",
      "\\(AB = BC\\)",
      "\\(\\angle A = 90^\\circ\\)"], "B",
     "Diagonals bisect each other test.",
     "If both diagonals bisect each other, the quadrilateral is a parallelogram. Thus requiring \\(BD\\) to bisect \\(AC\\) provides the complete test.",
     "Option B is correct."),

    ("In quadrilateral \\(ABCD\\), \\(AB \\parallel CD\\) and \\(AD \\parallel BC\\). If \\(P\\) is the midpoint of \\(AC\\) and \\(Q\\) is the midpoint of \\(BD\\), what is the distance between \\(P\\) and \\(Q\\)?",
     ["\\(0\\text{ units}\\)", "\\(1\\text{ unit}\\)", "\\(\\frac{1}{2}AB\\)", "\\(\\frac{1}{4}(AC + BD)\\)"], "A",
     "In a parallelogram, diagonals bisect each other at a common midpoint.",
     "Since \\(ABCD\\) is a parallelogram, midpoints of \\(AC\\) and \\(BD\\) coincide. Therefore, the distance between \\(P\\) and \\(Q\\) is \\(0\\).",
     "Option A is \\(0\\text{ units}\\)."),

    ("Let \\(ABCD\\) be a quadrilateral. Squares are constructed externally on each of the four sides. The centers of these four squares form a quadrilateral known as the van Aubel configuration. The segments connecting opposite square centers are always:",
     ["Equal and perpendicular", "Parallel and unequal", "Unequal and at \\(60^\\circ\\)", "Perpendicular but unequal"], "A",
     "Van Aubel's Theorem: Segments connecting the centers of opposite squares on any quadrilateral are equal in length and perpendicular to each other.",
     "By Van Aubel's Theorem, the two segments connecting opposite centers have equal lengths and are perpendicular.",
     "Option A is equal and perpendicular."),

    ("In parallelogram \\(ABCD\\), points \\(E, F, G, H\\) lie on sides \\(AB, BC, CD, DA\\) such that \\(AE = BF = CG = DH = x\\). What type of quadrilateral is \\(EFGH\\)?",
     ["A trapezium", "A parallelogram", "A general kite", "A cyclic quadrilateral only"], "B",
     "Congruent triangles around the perimeter produce equal opposite sides.",
     "\\(\\triangle AEH \\cong \\triangle CGF\\) by SAS, so \\(EH = GF\\). Similarly \\(\\triangle BFE \\cong \\triangle DHG\\) by SAS, so \\(EF = GH\\). Since both pairs of opposite sides are equal, \\(EFGH\\) is a parallelogram.",
     "Option B is a parallelogram.")
]

# Adjust foundation 6:
f[5] = (
    "In parallelogram \\(ABCD\\), \\(P\\) is on side \\(AB\\) and \\(Q\\) is on side \\(CD\\) such that \\(AP = \\frac{1}{4}AB\\) and \\(CQ = \\frac{1}{4}CD\\). Which statement is true?",
    ["Quadrilateral \\(APCQ\\) is a parallelogram, so \\(AQ \\parallel PC\\)",
     "Quadrilateral \\(APCQ\\) is a trapezium",
     "Quadrilateral \\(APCQ\\) is a kite",
     "Segment \\(AQ\\) is perpendicular to \\(PC\\)"], "A",
    "One pair of opposite sides parallel and equal.",
    "Since \\(AB = CD\\) and \\(AB \\parallel CD\\), \\(AP = CQ\\) and \\(AP \\parallel CQ\\). Thus \\(APCQ\\) is a parallelogram, which implies \\(AQ \\parallel PC\\).",
    "Option A is correct."
)

for item in f:
    qs.append(make_q(TC, NAME, 'foundation', 'hard', item[0], item[1], item[2], item[3], item[4], item[5]))

print(f"Subtopic 5.1.3 completed: {len(qs)} questions (Target: 51).")

with open('scripts/mth2_513.json', 'w') as out:
    json.dump(qs, out, indent=2)
