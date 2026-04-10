import os
from dotenv import load_dotenv

# Path to the .env file
env_path = os.path.join(os.path.dirname(__file__), 'AIKONSUL', '.env')
load_dotenv(env_path)

def test_key_loading():
    combined_keys = os.getenv("GOOGLE_API_KEYS", "")
    individual_keys = [
        os.getenv("GOOGLE_API_KEY", ""),
        os.getenv("GOOGLE_API_KEY_2", ""),
        os.getenv("GOOGLE_API_KEY_3", "")
    ]
    
    all_keys_raw = combined_keys.split(",") + individual_keys
    
    api_keys = []
    seen = set()
    for k in all_keys_raw:
        cleaned = k.strip()
        if cleaned and cleaned.lower() != "none" and cleaned not in seen:
            api_keys.append(cleaned)
            seen.add(cleaned)
    
    print(f"Total Unique Keys Found: {len(api_keys)}")
    for i, key in enumerate(api_keys):
        print(f"Key {i+1}: {key[:10]}...{key[-5:]}")

if __name__ == "__main__":
    test_key_loading()
