import os
import sys
import time
# Tambahkan path agar bisa import dari agentic_ai
sys.path.append(os.path.join(os.getcwd(), 'agentic_ai'))

from agentic_ai.agent_v2 import run_autonomous_agent

def test_chat(prompt, description):
    print(f"\n[TEST: {description}]")
    print(f"[USER]: {prompt}")
    full_resp = ""
    for chunk in run_autonomous_agent(prompt):
        if chunk.startswith("__STATUS__"):
            print(f"  [NODE]: {chunk}")
        else:
            full_resp += chunk
    print(f"[ZON]: {full_resp}")

print("--- TESTING UNIVERSAL RESEARCH v8.0 ---")

# Test 1: Bidang Keilmuan/Umum (Sports)
test_chat("Siapa pemenang Euro 2024?", "Universal Research (Sports)")

# Test 2: Pertanyaan Luas (Science)
test_chat("Apa itu teori relativitas Einstein?", "Universal Research (Science)")

print("\n--- TEST END ---")
