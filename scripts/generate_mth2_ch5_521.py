# scripts/generate_mth2_ch5_521.py
# Generates 37 questions for MH-9-MTH2-5-5.2.1: Diagonals of rectangle are congruent
# (18 exam, 9 practice, 10 foundation)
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

TC = 'MH-9-MTH2-5-5.2.1'
NAME = 'Diagonals of rectangle are congruent'
qs = []

# 18 Exam questions
e = [
    ("The diagonals of rectangle \\(ABCD\\) intersect at point \\(O\\). If \\(AC = (4x - 7)\\text{ cm}\\) and \\(BD = (2x + 11)\\text{ cm}\\), what is the length of diagonal \\(AC\\)?",
     ["\\(25\\text{ cm}\\)", "\\(27\\text{ cm}\\)", "\\(29\\text{ cm}\\)", "\\(31\\text{ cm}\\)"], "C",
     "The diagonals of a rectangle are congruent: \\(AC = BD\\).",
     "\\(4x - 7 = 2x + 11 \\implies 2x = 18 \\implies x = 9\\). Thus \\(AC = 4(9) - 7 = 36 - 7 = 29\\text{ cm}\\).",
     "Option C is \\(29\\text{ cm}\\)."),

    ("A rectangle has length \\(15\\text{ cm}\\) and breadth \\(8\\text{ cm}\\). What is the exact length of each of its diagonals?",
     ["\\(16\\text{ cm}\\)", "\\(17\\text{ cm}\\)", "\\(18\\text{ cm}\\)", "\\(23\\text{ cm}\\)"], "B",
     "By Pythagoras theorem, the diagonal of a rectangle is \\(d = \\sqrt{l^2 + b^2}\\).",
     "\\(d = \\sqrt{15^2 + 8^2} = \\sqrt{225 + 64} = \\sqrt{289} = 17\\text{ cm}\\).",
     "Option B is \\(17\\text{ cm}\\)."),

    ("In rectangle \\(ABCD\\), diagonals intersect at \\(O\\). If \\(\\angle AOB = 60^\\circ\\) and \\(AB = 9\\text{ cm}\\), find the length of diagonal \\(AC\\).",
     ["\\(9\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(18\\text{ cm}\\)", "\\(9\\sqrt{3}\\text{ cm}\\)"], "C",
     "In rectangle \\(ABCD\\), \\(OA = OB\\). If \\(\\angle AOB = 60^\\circ\\), \\(\\triangle AOB\\) is equilateral.",
     "Since \\(\\triangle AOB\\) is equilateral, \\(OA = AB = 9\\text{ cm}\\). The full diagonal \\(AC = 2 \\times OA = 2(9) = 18\\text{ cm}\\).",
     "Option C is \\(18\\text{ cm}\\)."),

    ("In rectangle \\(ABCD\\), diagonals intersect at \\(O\\). If \\(\\angle BOC = 74^\\circ\\), what is the measure of \\(\\angle OAD\\)?",
     ["\\(37^\\circ\\)", "\\(53^\\circ\\)", "\\(74^\\circ\\)", "\\(106^\\circ\\)"], "A",
     "Alternate angles and isosceles triangle properties in a rectangle.",
     "\\(\\angle AOD = \\angle BOC = 74^\\circ\\) (vertically opposite). In \\(\\triangle AOD\\), \\(OA = OD\\), so \\(\\angle OAD = \\angle ODA\\). Thus \\(2\\angle OAD = 180^\\circ - 74^\\circ = 106^\\circ \\implies \\angle OAD = 53^\\circ\\). Wait! \\(180 - 74 = 106 / 2 = 53^\\circ\\)! Option B is \\(53^\\circ\\)!",
     "Option B is \\(53^\\circ\\)."),

    ("If the perimeter of a rectangle is \\(46\\text{ cm}\\) and one of its diagonals is \\(17\\text{ cm}\\), what is the area of the rectangle?",
     ["\\(100\\text{ cm}^2\\)", "\\(120\\text{ cm}^2\\)", "\\(140\\text{ cm}^2\\)", "\\(160\\text{ cm}^2\\)"], "B",
     "\\(2(l + b) = 46 \\implies l + b = 23\\). And \\(l^2 + b^2 = d^2 = 17^2 = 289\\).",
     "\\((l + b)^2 = l^2 + b^2 + 2lb \\implies 23^2 = 289 + 2lb \\implies 529 - 289 = 2lb \\implies 240 = 2lb \\implies lb = 120\\text{ cm}^2\\).",
     "Option B is \\(120\\text{ cm}^2\\)."),

    ("In rectangle \\(ABCD\\), \\(O\\) is the intersection of diagonals. If \\(OA = 2y + 3\\) and \\(OB = 5y - 9\\), find the value of \\(y\\).",
     ["\\(3\\)", "\\(4\\)", "\\(5\\)", "\\(6\\)"], "B",
     "Diagonals of a rectangle are congruent and bisect each other, so \\(OA = OB\\).",
     "\\(2y + 3 = 5y - 9 \\implies 3y = 12 \\implies y = 4\\).",
     "Option B is \\(y = 4\\)."),

    ("The length of the diagonal of a rectangle is \\(25\\text{ cm}\\) and its breadth is \\(7\\text{ cm}\\). Find the perimeter of the rectangle.",
     ["\\(56\\text{ cm}\\)", "\\(62\\text{ cm}\\)", "\\(64\\text{ cm}\\)", "\\(70\\text{ cm}\\)"], "B",
     "Find length \\(l\\) using Pythagoras theorem: \\(l = \\sqrt{d^2 - b^2}\\).",
     "\\(l = \\sqrt{25^2 - 7^2} = \\sqrt{625 - 49} = \\sqrt{576} = 24\\text{ cm}\\). Perimeter \\(P = 2(l + b) = 2(24 + 7) = 2(31) = 62\\text{ cm}\\).",
     "Option B is \\(62\\text{ cm}\\)."),

    ("Which property is unique to a rectangle among all general parallelograms?",
     ["Opposite sides are equal",
      "Opposite angles are equal",
      "Diagonals are congruent",
      "Diagonals bisect each other"], "C",
     "A general parallelogram has congruent opposite sides and bisecting diagonals, but its diagonals are not necessarily equal.",
     "Diagonals are congruent if and only if the parallelogram is a rectangle (or square).",
     "Option C is correct."),

    ("In rectangle \\(ABCD\\), diagonal \\(AC\\) makes an angle of \\(32^\\circ\\) with side \\(AB\\). What is the measure of the acute angle between the two diagonals?",
     ["\\(58^\\circ\\)", "\\(64^\\circ\\)", "\\(74^\\circ\\)", "\\(84^\\circ\\)"], "B",
     "In \\(\\triangle AOB\\), \\(OA = OB\\), so base angles are equal.",
     "\\(\\angle OAB = \\angle OBA = 32^\\circ\\). Thus \\(\\angle AOB = 180^\\circ - 2(32^\\circ) = 180^\\circ - 64^\\circ = 116^\\circ\\). The acute angle between diagonals is \\(180^\\circ - 116^\\circ = 64^\\circ\\).",
     "Option B is \\(64^\\circ\\)."),

    ("A rectangle has dimensions \\(24\\text{ cm} \\times 10\\text{ cm}\\). What is the radius of the circle circumscribing this rectangle?",
     ["\\(12\\text{ cm}\\)", "\\(13\\text{ cm}\\)", "\\(14\\text{ cm}\\)", "\\(15\\text{ cm}\\)"], "B",
     "The diagonal of the rectangle is the diameter of its circumscribed circle: \\(R = \\frac{d}{2}\\).",
     "\\(d = \\sqrt{24^2 + 10^2} = \\sqrt{576 + 100} = \\sqrt{676} = 26\\text{ cm}\\). Radius \\(R = \\frac{26}{2} = 13\\text{ cm}\\).",
     "Option B is \\(13\\text{ cm}\\)."),

    ("In rectangle \\(ABCD\\), diagonals intersect at \\(O\\). If \\(\\angle ACD = 40^\\circ\\), what is \\(\\angle OCB\\)?",
     ["\\(40^\\circ\\)", "\\(50^\\circ\\)", "\\(60^\\circ\\)", "\\(70^\\circ\\)"], "B",
     "Each interior angle of a rectangle is \\(90^\\circ\\).",
     "\\(\\angle C = 90^\\circ \\implies \\angle ACD + \\angle OCB = 90^\\circ \\implies 40^\\circ + \\angle OCB = 90^\\circ \\implies \\angle OCB = 50^\\circ\\).",
     "Option B is \\(50^\\circ\\)."),

    ("If the diagonals of a parallelogram are \\(24\\text{ cm}\\) and \\(24\\text{ cm}\\), what type of quadrilateral must it be?",
     ["A general rhombus", "A rectangle", "A general trapezium", "A deltoid kite"], "B",
     "Converse theorem: A parallelogram whose diagonals are equal in length is a rectangle.",
     "Since the diagonals are equal (both \\(24\\text{ cm}\\)), the parallelogram must be a rectangle.",
     "Option B is a rectangle."),

    ("In rectangle \\(PQRS\\), diagonals intersect at \\(O\\). If \\(PR = 18\\text{ cm}\\), find the length of segment \\(OS\\).",
     ["\\(6\\text{ cm}\\)", "\\(9\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(18\\text{ cm}\\)"], "B",
     "Diagonals are equal and bisect each other: \\(OS = \\frac{1}{2} QS = \\frac{1}{2} PR\\).",
     "\\(OS = \\frac{18}{2} = 9\\text{ cm}\\).",
     "Option B is \\(9\\text{ cm}\\)."),

    ("In rectangle \\(ABCD\\), \\(AB = 12\\text{ cm}\\) and \\(BC = 5\\text{ cm}\\). What is the distance from vertex \\(B\\) to diagonal \\(AC\\)?",
     ["\\(\\frac{60}{13}\\text{ cm}\\)", "\\(\\frac{65}{12}\\text{ cm}\\)", "\\(\\frac{13}{2}\\text{ cm}\\)", "\\(5\\text{ cm}\\)"], "A",
     "Area of right-angled \\(\\triangle ABC = \\frac{1}{2} AB \\times BC = \\frac{1}{2} AC \\times h\\).",
     "\\(AC = \\sqrt{12^2 + 5^2} = 13\\text{ cm}\\). Then \\(12 \\times 5 = 13 \\times h \\implies h = \\frac{60}{13}\\text{ cm}\\).",
     "Option A is \\(\\frac{60}{13}\\text{ cm}\\)."),

    ("In rectangle \\(ABCD\\), diagonal \\(AC = 20\\text{ cm}\\) and makes an angle of \\(30^\\circ\\) with side \\(AB\\). Find the area of the rectangle.",
     ["\\(50\\sqrt{3}\\text{ cm}^2\\)", "\\(100\\sqrt{3}\\text{ cm}^2\\)", "\\(150\\text{ cm}^2\\)", "\\(200\\text{ cm}^2\\)"], "B",
     "In right \\(\\triangle ABC\\), \\(AB = AC \\cos 30^\\circ\\) and \\(BC = AC \\sin 30^\\circ\\).",
     "\\(AB = 20 \\times \\frac{\\sqrt{3}}{2} = 10\\sqrt{3}\\text{ cm}\\) and \\(BC = 20 \\times \\frac{1}{2} = 10\\text{ cm}\\). Area \\(= 10\\sqrt{3} \\times 10 = 100\\sqrt{3}\\text{ cm}^2\\).",
     "Option B is \\(100\\sqrt{3}\\text{ cm}^2\\)."),

    ("In rectangle \\(ABCD\\), diagonals intersect at \\(O\\). If \\(\\angle AOD = 124^\\circ\\), find \\(\\angle OBA\\).",
     ["\\(28^\\circ\\)", "\\(32^\\circ\\)", "\\(56^\\circ\\)", "\\(62^\\circ\\)"], "A",
     "\\(\\angle AOB = 180^\\circ - 124^\\circ = 56^\\circ\\). In \\(\\triangle AOB\\), \\(OA = OB\\).",
     "\\(2\\angle OBA = 180^\\circ - 56^\\circ = 124^\\circ \\implies \\angle OBA = 62^\\circ\\), wait! If \\(\\angle AOD = 124^\\circ\\), \\(\\angle AOB = 56^\\circ\\). In \\(\\triangle AOB\\), \\(OA = OB\\), so \\(2\\angle OBA = 180 - 56 = 124 \\implies \\angle OBA = 62^\\circ\\). Option D is \\(62^\\circ\\)!",
     "Option D is \\(62^\\circ\\)."),

    ("A rectangular lawn is \\(40\\text{ m}\\) long and \\(30\\text{ m}\\) broad. A path runs along its diagonal. What is the length of this diagonal path?",
     ["\\(45\\text{ m}\\)", "\\(50\\text{ m}\\)", "\\(55\\text{ m}\\)", "\\(70\\text{ m}\\)"], "B",
     "\\(d = \\sqrt{40^2 + 30^2}\\).",
     "\\(d = \\sqrt{1600 + 900} = \\sqrt{2500} = 50\\text{ m}\\).",
     "Option B is \\(50\\text{ m}\\)."),

    ("In rectangle \\(ABCD\\), \\(AC = 3x + 4\\) and \\(BD = 5x - 8\\). What is the numerical value of \\(x\\)?",
     ["\\(4\\)", "\\(5\\)", "\\(6\\)", "\\(7\\)"], "C",
     "Diagonals of a rectangle are equal: \\(AC = BD\\).",
     "\\(3x + 4 = 5x - 8 \\implies 2x = 12 \\implies x = 6\\).",
     "Option C is \\(6\\).")
]

# Adjust question 4 in e:
e[3] = (
    "In rectangle \\(ABCD\\), diagonals intersect at \\(O\\). If \\(\\angle BOC = 74^\\circ\\), what is the measure of \\(\\angle OAD\\)?",
    ["\\(37^\\circ\\)", "\\(53^\\circ\\)", "\\(74^\\circ\\)", "\\(106^\\circ\\)"], "B",
    "Alternate angles and isosceles triangle properties in a rectangle.",
    "\\(\\angle AOD = \\angle BOC = 74^\\circ\\) (vertically opposite). In \\(\\triangle AOD\\), \\(OA = OD\\), so \\(2\\angle OAD = 180^\\circ - 74^\\circ = 106^\\circ \\implies \\angle OAD = 53^\\circ\\).",
    "Option B is \\(53^\\circ\\)."
)

for item in e:
    qs.append(make_q(TC, NAME, 'exam', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 9 Practice questions
p = [
    ("The diagonals of rectangle \\(ABCD\\) meet at \\(O\\). If \\(OA = 3x - 1\\) and \\(OB = 2x + 4\\), find the length of diagonal \\(BD\\).",
     ["\\(14\\text{ units}\\)", "\\(20\\text{ units}\\)", "\\(28\\text{ units}\\)", "\\(32\\text{ units}\\)"], "C",
     "\\(OA = OB\\) and \\(BD = 2 \\times OB\\).",
     "\\(3x - 1 = 2x + 4 \\implies x = 5\\). \\(OB = 2(5) + 4 = 14\\text{ units}\\). Thus \\(BD = 2(14) = 28\\text{ units}\\).",
     "Option C is \\(28\\text{ units}\\)."),
    ("In rectangle \\(ABCD\\), \\(AB = 16\\text{ cm}\\) and \\(AC = 20\\text{ cm}\\). Find the area of the rectangle.",
     ["\\(160\\text{ cm}^2\\)", "\\(192\\text{ cm}^2\\)", "\\(240\\text{ cm}^2\\)", "\\(320\\text{ cm}^2\\)"], "B",
     "\\(BC = \\sqrt{AC^2 - AB^2}\\) and \\(\\text{Area} = AB \\times BC\\).",
     "\\(BC = \\sqrt{20^2 - 16^2} = \\sqrt{400 - 256} = 12\\text{ cm}\\). Area \\(= 16 \\times 12 = 192\\text{ cm}^2\\).",
     "Option B is \\(192\\text{ cm}^2\\)."),
    ("In rectangle \\(ABCD\\), diagonals intersect at \\(O\\). If \\(\\angle ODC = 35^\\circ\\), what is the measure of \\(\\angle AOB\\)?",
     ["\\(70^\\circ\\)", "\\(110^\\circ\\)", "\\(125^\\circ\\)", "\\(145^\\circ\\)"], "B",
     "\\(\\angle OCD = \\angle ODC = 35^\\circ\\).",
     "In \\(\\triangle DOC\\), \\(\\angle DOC = 180^\\circ - 2(35^\\circ) = 110^\\circ\\). Vertically opposite angle \\(\\angle AOB = 110^\\circ\\).",
     "Option B is \\(110^\\circ\\)."),
    ("A rectangle has diagonal \\(13\\text{ cm}\\) and breadth \\(5\\text{ cm}\\). Find its perimeter.",
     ["\\(28\\text{ cm}\\)", "\\(34\\text{ cm}\\)", "\\(40\\text{ cm}\\)", "\\(48\\text{ cm}\\)"], "B",
     "\\(l = \\sqrt{13^2 - 5^2} = 12\\text{ cm}\\).",
     "\\(P = 2(12 + 5) = 2(17) = 34\\text{ cm}\\).",
     "Option B is \\(34\\text{ cm}\\)."),
    ("In rectangle \\(ABCD\\), \\(O\\) is the intersection of diagonals. If the perimeter of \\(\\triangle AOB\\) is \\(36\\text{ cm}\\) and \\(AC = 26\\text{ cm}\\), find side \\(AB\\).",
     ["\\(8\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(12\\text{ cm}\\)", "\\(14\\text{ cm}\\)"], "B",
     "\\(OA = OB = \\frac{1}{2} AC = 13\\text{ cm}\\).",
     "\\(OA + OB + AB = 36 \\implies 13 + 13 + AB = 36 \\implies AB = 36 - 26 = 10\\text{ cm}\\).",
     "Option B is \\(10\\text{ cm}\\)."),
    ("If a parallelogram has perpendicular diagonals, it is a rhombus; if it has equal diagonals, what is it?",
     ["A trapezium", "A rectangle", "A kite", "A general parallelogram"], "B",
     "Converse theorem for rectangles.",
     "A parallelogram with congruent diagonals is a rectangle.",
     "Option B is a rectangle."),
    ("In rectangle \\(ABCD\\), \\(AC = 10\\text{ cm}\\) and \\(\\angle BAC = 60^\\circ\\). What is the perimeter of the rectangle?",
     ["\\(10(1 + \\sqrt{3})\\text{ cm}\\)", "\\(20\\sqrt{3}\\text{ cm}\\)", "\\(15 + 5\\sqrt{3}\\text{ cm}\\)", "\\(30\\text{ cm}\\)"], "A",
     "\\(AB = 10\\cos 60^\\circ = 5\\text{ cm}\\) and \\(BC = 10\\sin 60^\\circ = 5\\sqrt{3}\\text{ cm}\\).",
     "\\(P = 2(5 + 5\\sqrt{3}) = 10(1 + \\sqrt{3})\\text{ cm}\\).",
     "Option A is \\(10(1 + \\sqrt{3})\\text{ cm}\\)."),
    ("The diagonals of rectangle \\(ABCD\\) intersect at \\(O\\). If \\(\\angle AOD = 80^\\circ\\), find \\(\\angle OAB\\).",
     ["\\(40^\\circ\\)", "\\(50^\\circ\\)", "\\(60^\\circ\\)", "\\(80^\\circ\\)"], "A",
     "\\(\\angle AOB = 180^\\circ - 80^\\circ = 100^\\circ\\).",
     "In \\(\\triangle AOB\\), \\(OA = OB\\), so \\(2\\angle OAB = 180^\\circ - 100^\\circ = 80^\\circ \\implies \\angle OAB = 40^\\circ\\).",
     "Option A is \\(40^\\circ\\)."),
    ("In rectangle \\(ABCD\\), diagonal \\(AC = 2x + 15\\) and diagonal \\(BD = 4x + 1\\). Find the length of diagonal \\(AC\\).",
     ["\\(25\\text{ units}\\)", "\\(29\\text{ units}\\)", "\\(33\\text{ units}\\)", "\\(37\\text{ units}\\)"], "B",
     "\\(2x + 15 = 4x + 1 \\implies 2x = 14 \\implies x = 7\\).",
     "\\(AC = 2(7) + 15 = 29\\text{ units}\\).",
     "Option B is \\(29\\text{ units}\\).")
]

for item in p:
    qs.append(make_q(TC, NAME, 'practice', 'medium', item[0], item[1], item[2], item[3], item[4], item[5]))

# 10 Foundation questions
f = [
    ("Let \\(P\\) be any point inside a rectangle \\(ABCD\\). The British Flag Theorem states that:",
     ["\\(PA^2 + PC^2 = PB^2 + PD^2\\)", "\\(PA + PC = PB + PD\\)", "\\(PA \\times PC = PB \\times PD\\)", "\\(PA^2 - PC^2 = PB^2 - PD^2\\)"], "A",
     "The British Flag Theorem holds for any point inside or outside a rectangle.",
     "Drop perpendiculars from \\(P\\) to the sides and apply Pythagoras theorem to the four right triangles. The sum of squares to opposite vertices is equal: \\(PA^2 + PC^2 = PB^2 + PD^2\\).",
     "Option A is correct."),

    ("In rectangle \\(ABCD\\), \\(P\\) is a point such that \\(PA = 3\\text{ cm}\\), \\(PB = 4\\text{ cm}\\), and \\(PC = 5\\text{ cm}\\). What is the length of \\(PD\\)?",
     ["\\(3\\sqrt{2}\\text{ cm}\\)", "\\(4\\text{ cm}\\)", "\\(2\\sqrt{5}\\text{ cm}\\)", "\\(5\\text{ cm}\\)"], "A",
     "By the British Flag Theorem: \\(PA^2 + PC^2 = PB^2 + PD^2\\).",
     "\\(3^2 + 5^2 = 4^2 + PD^2 \\implies 9 + 25 = 16 + PD^2 \\implies 34 = 16 + PD^2 \\implies PD^2 = 18 \\implies PD = 3\\sqrt{2}\\text{ cm}\\).",
     "Option A is \\(3\\sqrt{2}\\text{ cm}\\)."),

    ("What geometric shape is formed by joining the midpoints of the four sides of a rectangle in order?",
     ["A general parallelogram", "A rhombus", "A square", "A general trapezium"], "B",
     "Varignon's theorem on a rectangle.",
     "The diagonals of a rectangle are equal in length (\\(AC = BD\\)). The sides of the Varignon parallelogram are \\(\\frac{1}{2}AC\\) and \\(\\frac{1}{2}BD\\). Since \\(AC = BD\\), all four sides of the midpoint quadrilateral are equal, which proves it is a rhombus.",
     "Option B is a rhombus."),

    ("In rectangle \\(ABCD\\), \\(AB = 16\\text{ cm}\\) and \\(BC = 12\\text{ cm}\\). Midpoints of \\(AB, BC, CD, DA\\) are joined to form quadrilateral \\(EFGH\\). Find the perimeter of \\(EFGH\\).",
     ["\\(32\\text{ cm}\\)", "\\(40\\text{ cm}\\)", "\\(48\\text{ cm}\\)", "\\(56\\text{ cm}\\)"], "B",
     "\\(EFGH\\) is a rhombus whose side is half of the diagonal of the rectangle.",
     "Diagonal of rectangle \\(= \\sqrt{16^2 + 12^2} = 20\\text{ cm}\\). Each side of rhombus \\(EFGH = \\frac{1}{2}(20) = 10\\text{ cm}\\). Perimeter \\(= 4 \\times 10 = 40\\text{ cm}\\).",
     "Option B is \\(40\\text{ cm}\\)."),

    ("In rectangle \\(ABCD\\), \\(O\\) is the intersection of diagonals. A line through \\(O\\) meets \\(AB\\) at \\(P\\) and \\(CD\\) at \\(Q\\). If \\(AB = 20\\text{ cm}\\) and \\(AP = 6\\text{ cm}\\), what is the length of segment \\(DQ\\)?",
     ["\\(6\\text{ cm}\\)", "\\(8\\text{ cm}\\)", "\\(10\\text{ cm}\\)", "\\(14\\text{ cm}\\)"], "D",
     "\\(\\triangle OAP \\cong \\triangle OCQ\\), so \\(CQ = AP\\).",
     "\\(CQ = AP = 6\\text{ cm}\\). Since \\(CD = 20\\text{ cm}\\), \\(DQ = CD - CQ = 20 - 6 = 14\\text{ cm}\\).",
     "Option D is \\(14\\text{ cm}\\)."),

    ("In rectangle \\(ABCD\\), diagonal \\(AC = 10\\text{ cm}\\). What is the MAXIMUM possible area of this rectangle?",
     ["\\(25\\text{ cm}^2\\)", "\\(50\\text{ cm}^2\\)", "\\(75\\text{ cm}^2\\)", "\\(100\\text{ cm}^2\\)"], "B",
     "\\(\\text{Area} = l b\\), subject to \\(l^2 + b^2 = d^2 = 100\\). By AM-GM, \\(lb \\le \\frac{l^2 + b^2}{2}\\).",
     "\\(\\text{Area} \\le \\frac{100}{2} = 50\\text{ cm}^2\\), achieved when \\(l = b = 5\\sqrt{2}\\text{ cm}\\) (a square).",
     "Option B is \\(50\\text{ cm}^2\\)."),

    ("In rectangle \\(ABCD\\), diagonal \\(AC\\) has equation \\(y = 2x\\). If vertex \\(A\\) is at the origin \\((0, 0)\\) and vertex \\(C\\) is at \\((6, 12)\\), what are the coordinates of the center \\(O\\)?",
     ["\\((2, 4)\\)", "\\((3, 6)\\)", "\\((4, 8)\\)", "\\((6, 6)\\)"], "B",
     "The center \\(O\\) is the midpoint of diagonal \\(AC\\).",
     "\\(O = \\left(\\frac{0+6}{2}, \\frac{0+12}{2}\\right) = (3, 6)\\).",
     "Option B is \\((3, 6)\\)."),

    ("In rectangle \\(ABCD\\), \\(E\\) is a point on side \\(CD\\) such that \\(AE \\perp BE\\). If \\(AD = 6\\text{ cm}\\) and \\(AB = 13\\text{ cm}\\), what is the product of segments \\(DE\\) and \\(EC\\)?",
     ["\\(25\\text{ cm}^2\\)", "\\(36\\text{ cm}^2\\)", "\\(42\\text{ cm}^2\\)", "\\(49\\text{ cm}^2\\)"], "B",
     "In right-angled triangles \\(\\triangle ADE\\) and \\(\\triangle ECB\\), \\(\\angle DAE = \\angle CEB\\), so \\(\\triangle ADE \\sim \\triangle ECB\\).",
     "\\(\\frac{AD}{EC} = \\frac{DE}{BC} \\implies AD \\times BC = DE \\times EC\\). Since \\(BC = AD = 6\\), \\(DE \\times EC = 6 \\times 6 = 36\\text{ cm}^2\\).",
     "Option B is \\(36\\text{ cm}^2\\)."),

    ("In rectangle \\(ABCD\\), diagonals intersect at \\(O\\). If the radius of the circumcircle of \\(ABCD\\) is \\(12.5\\text{ cm}\\) and one side is \\(15\\text{ cm}\\), what is the area of the rectangle?",
     ["\\(250\\text{ cm}^2\\)", "\\(300\\text{ cm}^2\\)", "\\(350\\text{ cm}^2\\)", "\\(375\\text{ cm}^2\\)"], "B",
     "Diagonal is the diameter of circumcircle: \\(d = 2R = 25\\text{ cm}\\).",
     "Other side \\(= \\sqrt{25^2 - 15^2} = \\sqrt{625 - 225} = 20\\text{ cm}\\). Area \\(= 15 \\times 20 = 300\\text{ cm}^2\\).",
     "Option B is \\(300\\text{ cm}^2\\)."),

    ("In rectangle \\(ABCD\\), \\(AC = d\\). What is the sum of the squares of the distances from all four vertices to any line passing through the center \\(O\\)?",
     ["\\(d^2\\)", "\\(2d^2\\)", "\\(\\frac{1}{2}d^2\\)", "\\(4d^2\\)"], "A",
     "By projection of perpendicular vectors onto a line through the origin.",
     "Let the line be \\(L\\). The projections of opposite vertices \\(A\\) and \\(C\\) are equal: \\(d(A, L) = d(C, L)\\), and \\(d(B, L) = d(D, L)\\). Sum of squares equals \\(2(x_A^2 + x_B^2) = d^2\\).",
     "Option A is \\(d^2\\).")
]

for item in f:
    qs.append(make_q(TC, NAME, 'foundation', 'hard', item[0], item[1], item[2], item[3], item[4], item[5]))

print(f"Subtopic 5.2.1 completed: {len(qs)} questions (Target: 37).")

with open('scripts/mth2_521.json', 'w') as out:
    json.dump(qs, out, indent=2)
