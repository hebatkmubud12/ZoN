import math
import numpy as np

class ZonTrainer:
    """
    ZON TRAINING SUITE - Supervised & Unsupervised Learning Engine.
    """
    
    # ─── SUPERVISED: REGRESI ──────────────────────────────────────────────────
    def linear_regression(self, x: List[float], y: List[float]):
        """Memprediksi tren (misal: pertumbuhan omzet)."""
        n = len(x)
        if n == 0: return 0, 0
        
        sum_x = sum(x)
        sum_y = sum(y)
        sum_xy = sum(val_x * val_y for val_x, val_y in zip(x, y))
        sum_x2 = sum(val_x**2 for val_x in x)
        
        # M = (n*sum_xy - sum_x*sum_y) / (n*sum_x2 - (sum_x)^2)
        denominator = (n * sum_x2 - sum_x**2)
        m = (n * sum_xy - sum_x * sum_y) / denominator if denominator != 0 else 0
        b = (sum_y - m * sum_x) / n
        
        return m, b

    # ─── SUPERVISED: CLASSIFICATION ───────────────────────────────────────────
    def naive_bayes_classify(self, text: str, categories: Dict[str, List[str]]) -> str:
        """Klasifikasi Intent (misal: Keuangan, Pemasaran, Operasional)."""
        words = text.lower().split()
        scores = {}
        
        for cat, keywords in categories.items():
            score = 0
            for word in words:
                if word in keywords:
                    score += 1
            scores[cat] = score
            
        return max(scores, key=scores.get)

    # ─── UNSUPERVISED: DIMENSIONALITY REDUCTION & DATA PRUNING ───────────────
    def reduce_features(self, data_matrix: List[List[float]], target_dim: int = 2):
        """
        Simulasi PCA (Dimensionality Reduction) untuk menghapus data yang tidak relevan.
        Menghitung varians dan membuang fitur dengan varians rendah.
        """
        if not data_matrix: return []
        
        # Hitung varians per kolom
        columns = list(zip(*data_matrix))
        variances = []
        for col in columns:
            mean = sum(col) / len(col)
            var = sum((x - mean)**2 for x in col) / len(col)
            variances.append(var)
        
        # Ambil indeks kolom dengan varians tertinggi (paling informatif)
        indexed_variances = sorted(enumerate(variances), key=lambda x: x[1], reverse=True)
        top_indices = [idx for idx, var in indexed_variances[:target_dim]]
        
        # Filter matrix
        reduced_matrix = []
        for row in data_matrix:
            reduced_matrix.append([row[i] for i in top_indices])
            
        return reduced_matrix

# Example usage
if __name__ == "__main__":
    trainer = ZonTrainer()
    # Test Regression
    m, b = trainer.linear_regression([1, 2, 3], [10, 20, 30])
    print(f"Regression Result: y = {m}x + {b}")
