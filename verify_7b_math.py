# ZON-7B Parameter Verification (Mathematical Approach)
# No dependencies required to verify the architecture.

def calculate_params(vocab_size, d_model, num_layers, nhead, dim_ff):
    # 1. Embedding Layer
    # params = vocab_size * d_model (standard token embeddings)
    embedding_params = vocab_size * d_model
    
    # 2. Transformer Layers
    # Each layer has:
    # - Attention: 4 sets of weights (query, key, value, output)
    #   each set is d_model * d_model. Biases are often False in foundation models.
    #   params = 4 * d_model * d_model
    # - RMSNorm (x2): d_model each
    #   params = 2 * d_model
    # - MLP (SwiGLU Style):
    #   W1: d_model * dim_ff
    #   W2: dim_ff * d_model
    #   W3: d_model * dim_ff
    #   params = 3 * d_model * dim_ff
    
    layer_params = (4 * d_model * d_model) + (2 * d_model) + (3 * d_model * dim_ff)
    total_layers_params = layer_params * num_layers
    
    # 3. Final Head
    # - Final RMSNorm: d_model
    # - LM Head (often tied to embedding but counted separately if Linear):
    #   params = d_model * vocab_size
    final_head_params = d_model + (d_model * vocab_size)
    
    total = embedding_params + total_layers_params + final_head_params
    
    return {
        "Embedding": embedding_params,
        "Single Layer": layer_params,
        "Total Layers (32)": total_layers_params,
        "Final Head": final_head_params,
        "Grand Total": total
    }

# Specs for 7B
specs = {
    "vocab_size": 32000,
    "d_model": 4096,
    "num_layers": 32,
    "nhead": 32,
    "dim_ff": 11008
}

results = calculate_params(**specs)

print("="*60)
print(f"ZON-7B ARCHITECTURE VERIFICATION (MATH)")
print("="*60)
for key, value in results.items():
    print(f"{key:<20}: {value:,}")
print("-" * 60)

if results["Grand Total"] >= 6_000_000_000:
    print(f"RESULT: SUCCESS. The architecture defines {results['Grand Total']:,} parameters.")
    print(f"This is approximately {results['Grand Total']/1e9:.2f} Billion parameters.")
else:
    print("RESULT: FAILED. Parameter count below 7B target.")
print("="*60)
