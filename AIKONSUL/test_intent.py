import os
import sys
# Tambahkan path
sys.path.append(os.path.join(os.getcwd(), 'agentic_ai'))
from engine.processor import ZonNLPProcessor
from engine.zon_brain import ZonBrain

processor = ZonNLPProcessor()
brain = ZonBrain()

def test_intent(prompt):
    intent = processor.detect_intent(prompt)
    print(f"\n[USER]: {prompt}")
    print(f"[INTENT]: {intent}")
    response = brain.generate_response(prompt)
    print(f"[RESPONSE]: {response}")

print("--- DRY RUN: UNIVERSAL RESEARCH v8.0 ---")
test_intent("Siapa pemenang Euro 2024?")
test_intent("Apa itu teori relativitas Einstein?")
test_intent("Bagaimana cara koding website?")
test_intent("Siapa nama toko saya?")
print("--- TEST END ---")
