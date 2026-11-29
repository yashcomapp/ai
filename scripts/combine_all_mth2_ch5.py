# scripts/combine_all_mth2_ch5.py
import json

files = [
    'scripts/mth2_511.json',
    'scripts/mth2_512.json',
    'scripts/mth2_513.json',
    'scripts/mth2_521.json',
    'scripts/mth2_522.json',
    'scripts/mth2_523.json',
    'scripts/mth2_531.json',
    'scripts/mth2_532.json',
]

all_questions = []
for fpath in files:
    with open(fpath, 'r', encoding='utf-8') as f:
        data = json.load(f)
        all_questions.extend(data)
        print(f"Loaded {len(data)} from {fpath}")

print(f"Total merged questions: {len(all_questions)}")

with open('scripts/mth2_ch5_all_396.json', 'w', encoding='utf-8') as out:
    json.dump(all_questions, out, indent=2)

print("Saved to scripts/mth2_ch5_all_396.json")
