class ZonEvaluator:
    """
    ZON EVALUATION ENGINE - Implements Ragas-style metrics for RAG and Generative AI.
    """
    def evaluate_rag(self, prompt: str, context: str, response: str) -> Dict[str, float]:
        """
        Simulasi Metrik Ragas:
        - Faithfulness: Seberapa setia jawaban pada konteks.
        - Relevancy: Seberapa relevan jawaban pada pertanyaan.
        """
        # Hitung overlap kata (Simulasi sederhana)
        prompt_words = set(prompt.lower().split())
        context_words = set(context.lower().split())
        response_words = set(response.lower().split())
        
        # Faithfulness: Berapa banyak kata di respon yang ada di konteks?
        faithfulness = len(response_words.intersection(context_words)) / len(response_words) if response_words else 0
        
        # Relevancy: Berapa banyak kata di respon yang menjawab prompt?
        relevancy = len(response_words.intersection(prompt_words)) / len(prompt_words) if prompt_words else 0
        
        return {
            "faithfulness": round(faithfulness, 2),
            "relevancy": round(relevancy, 2),
            "overall_score": round((faithfulness + relevancy) / 2, 2)
        }

    def benchmark_model(self, test_cases: List[Dict]):
        """Benchmark akurasi model pada sekumpulan data uji."""
        results = []
        for case in test_cases:
            score = self.evaluate_rag(case['prompt'], case['context'], case['response'])
            results.append(score)
            
        avg_score = sum(r['overall_score'] for r in results) / len(results) if results else 0
        return {"average_accuracy": avg_score, "detailed_results": results}

# Unit Test
if __name__ == "__main__":
    evaluator = ZonEvaluator()
    res = evaluator.evaluate_rag(
        "Kapan toko buka?", 
        "Toko buka setiap hari jam 8 pagi.", 
        "Toko buka jam 8 pagi setiap hari."
    )
    print(f"Ragas Evaluation: {res}")
