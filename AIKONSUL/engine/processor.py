import re
from typing import List, Dict

class ZonNLPProcessor:
    """
    ZON NLP PIPELINE - Handling Tokenization, Morphology, and Semantic Analysis.
    """
    def __init__(self):
        # Kamus sederhana untuk morfologi (simulasi Sastrawi)
        self.prefixes = ['me', 'pe', 'di', 'ter', 'ke', 'ber', 'se']
        self.suffixes = ['kan', 'an', 'i', 'nya', 'lah', 'kah', 'pun']
        
    def tokenize(self, text: str) -> List[str]:
        """Tokenisasi dasar: memecah kalimat menjadi unit terkecil (percakapan 2 token logic)."""
        # Menghapus simbol dan memecah per kata
        tokens = re.findall(r'\b\w+\b', text.lower())
        return tokens

    def analyze_morphology(self, word: str) -> Dict:
        """Analisis Morfologi: mengidentifikasi akar kata dan imbuhan."""
        root = word
        found_prefix = None
        found_suffix = None
        
        for p in self.prefixes:
            if word.startswith(p) and len(word) > len(p) + 2:
                found_prefix = p
                root = root[len(p):]
                break
        
        for s in self.suffixes:
            if root.endswith(s) and len(root) > len(s) + 2:
                found_suffix = s
                root = root[:-len(s)]
                break
                
        return {
            "word": word,
            "root": root,
            "prefix": found_prefix,
            "suffix": found_suffix
        }

    def semantic_association(self, query: str, database: List[str]) -> List[str]:
        """Analisis Semantik: Menghubungkan kata dengan data terkait (Unsupervised Association)."""
        tokens = self.tokenize(query)
        matches = []
        for entry in database:
            score = 0
            for token in tokens:
                if token in entry.lower():
                    score += 1
            if score > 0:
                matches.append((entry, score))
        
        # Urutkan berdasarkan kekuatan asosiasi
        matches.sort(key=lambda x: x[1], reverse=True)
        return [m[0] for m in matches]

    def calculate_similarity(self, text1: str, text2: str) -> float:
        """Menghitung skor kesamaan semantik sederhana (Jaccard Similarity)."""
        tokens1 = set(self.tokenize(text1))
        tokens2 = set(self.tokenize(text2))
        
        if not tokens1 or not tokens2: return 0.0
        
        intersection = tokens1.intersection(tokens2)
        union = tokens1.union(tokens2)
        
        return len(intersection) / len(union)

    def detect_intent(self, text: str) -> str:
        """Mendeteksi intensi utama user dengan word-boundary untuk akurasi tinggi (v8.0)."""
        text = text.lower()
        
        def match(keywords):
            return any(re.search(rf'\b{w}\b', text) for w in keywords)

        # --- PRIORITAS: RESEARCH (Spesifik) ---
        if match(["bola", "olahraga", "pemenang", "skor", "pertandingan", "piala", "euro", "world cup"]):
            return "RESEARCH_SPORTS"
        if match(["sains", "ilmiah", "teori", "fisika", "kimia", "biologi", "einstein", "relativitas"]):
            return "RESEARCH_SCIENCE"
        if match(["tech", "koding", "program", "software", "gadget", "ai", "artificial intelligence"]):
            return "RESEARCH_TECH"

        # --- BISNIS LOKAL / IDENTITY ---
        if match(["strategi", "cara", "rencana", "omset", "bisnis"]):
            return "STRATEGY"
        if match(["dimana", "lokasi", "alamat", "stok", "barang"]):
            return "LOGISTICS"
        if match(["nama", "identitas", "profil", "siapa anda", "siapa saya"]):
            return "IDENTITY"
            
        if match(["halo", "hai", "apa kabar"]):
            return "GREETING"
            
        return "UNIVERSAL_RESEARCH"

    def remove_unrelated_data(self, user_input: str, data_list: List[str]) -> List[str]:
        """Unsupervised: Menghapus data yang tidak berkaitan dengan prompt user (Dimensionality Reduction logic)."""
        relevant_data = self.semantic_association(user_input, data_list)
        return relevant_data

# Unit Test
if __name__ == "__main__":
    nlp = ZonNLPProcessor()
    sample = "Bagaimana perkembangan UMKM saya di Jakarta?"
    print(f"Tokens: {nlp.tokenize(sample)}")
    print(f"Morphology: {nlp.analyze_morphology('perkembangan')}")
