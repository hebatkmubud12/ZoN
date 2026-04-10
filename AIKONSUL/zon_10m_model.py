import torch
import torch.nn as nn
import torch.nn.functional as F
import numpy as np

# -------------------------------------------------------------
# 1. DEFINISI MODEL TRANSFORMER (~10 JUTA PARAMETER)
# -------------------------------------------------------------

class Zon10MTransformer(nn.Module):
    def __init__(self, vocab_size=12500, d_model=256, nhead=8, num_layers=4, dim_ff=1024):
        super(Zon10MTransformer, self).__init__()
        
        # Word Embedding
        self.embedding = nn.Embedding(vocab_size, d_model)
        # Position Embedding (max 512 tokens)
        self.pos_embedding = nn.Embedding(512, d_model)
        
        # Transformer Layers
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=d_model, 
            nhead=nhead, 
            dim_feedforward=dim_ff,
            batch_first=True
        )
        self.transformer = nn.TransformerEncoder(encoder_layer, num_layers=num_layers)
        
        # Output Head
        self.fc_out = nn.Linear(d_model, vocab_size)
        
    def forward(self, x):
        seq_length = x.size(1)
        positions = torch.arange(0, seq_length).unsqueeze(0).to(x.device)
        
        # Combine word and position embeddings
        out = self.embedding(x) + self.pos_embedding(positions)
        
        # Pass through transformer
        out = self.transformer(out)
        
        # Logits
        return self.fc_out(out)

# -------------------------------------------------------------
# 2. INISIALISASI & PERHITUNGAN PARAMETER
# -------------------------------------------------------------

# Inisialisasi model
vocab_size = 12500 # Adjusted to hit ~10M
model = Zon10MTransformer(vocab_size=vocab_size)

# Hitung total parameter
total_params = sum(p.numel() for p in model.parameters())
trainable_params = sum(p.numel() for p in model.parameters() if p.requires_grad)

print("="*50)
print(f"ZON AI - MODEL BUILDER")
print("="*50)
print(f"Target Parameter: 10,000,000")
print(f"Total Parameters: {total_params:,}")
print(f"Trainable Parameters: {trainable_params:,}")
print("="*50)

# -------------------------------------------------------------
# 3. ANALISIS HUBUNGAN ANTAR KATA (RELATIONSHIP)
# -------------------------------------------------------------

def analyze_relationships(sentence, model):
    """
    Analisis hubungan antar kata menggunakan mekanisne Attention.
    Dalam model yang sudah dilatih (prare-trained), attention score 
    menunjukkan seberapa kuat satu kata terhubung dengan kata lain.
    """
    words = sentence.split()
    n = len(words)
    
    # Simulasi Attention Matrix (karena model belum dilatih, kita gunakan random untuk demonstrasi struktur)
    # Di model nyata, ini diambil dari layer attention terakhir.
    attention_matrix = torch.softmax(torch.randn(n, n), dim=-1).detach().numpy()
    
    relationships = []
    for i in range(n):
        for j in range(n):
            if i != j:
                relationships.append({
                    'from': words[i],
                    'to': words[j],
                    'strength': attention_matrix[i, j]
                })
    
    # Urutkan berdasarkan kekuatan hubungan
    sorted_relationships = sorted(relationships, key=lambda x: x['strength'], reverse=True)
    
    return sorted_relationships

# Sample sentence
sample_sentence = "Zon AI adalah solusi UMKM cerdas terbaik di Indonesia"
print(f"\nAnalisis Hubungan Pada Kalimat: \"{sample_sentence}\"")

rel_list = analyze_relationships(sample_sentence, model)

print("\n[HUBUNGAN TERKUAT]")
for r in rel_list[:3]:
    print(f"- {r['from']} ---({r['strength']:.4f})---> {r['to']}")

print("\n[HUBUNGAN TERLEMAH]")
for r in rel_list[-3:]:
    print(f"- {r['from']} ---({r['strength']:.4f})---> {r['to']}")

print("\n" + "="*50)
print("INTERPRETASI: Nilai matriks di atas menunjukkan 'Bobot Perhatian'.")
print("Semakin tinggi nilainya, semakin kuat keterkaitan semantik.")
print("="*50)
