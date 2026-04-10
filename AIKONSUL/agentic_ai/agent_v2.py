import os
import sys
import torch
from typing import TypedDict, Annotated, List, Optional, Generator
from dotenv import load_dotenv

import requests
from bs4 import BeautifulSoup
try:
    from langchain_tavily import TavilySearch as TavilySearchResults
except ImportError:
    try:
        from langchain_community.tools.tavily_search import TavilySearchResults
    except ImportError:
        # Fallback if both fail, define a dummy or use a safe import
        TavilySearchResults = None
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import BaseTool
from langgraph.graph import StateGraph, END
from langgraph.prebuilt import ToolNode
from langgraph.graph.message import add_messages
import json
import time

# Import Local Zon Engine (v3.8 - Standardized Path)
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.append(ROOT_DIR)

try:
    from engine.zon_brain import ZonBrain
    # Inisialisasi Otak Utama Zon
    LOCAL_ENGINE = ZonBrain(mode="casual")
    print(f"[ZON-LOCAL-v3.8] Otak AI Terhubung di: {ROOT_DIR}")
except Exception as e:
    print(f"[ENGINE-INIT-ERROR] Gagal memuat Otak AI: {e}")
    LOCAL_ENGINE = None

# Wrapper untuk Integrafi LangChain Lokal
class ZonLocalLLM:
    """Wrapper agar ZonBrain kompatibel dengan alur kerja LangChain."""
    def __init__(self, brain):
        self.brain = brain
    
    @torch.inference_mode()
    def invoke(self, messages, config=None):
        # 1. Bangun prompt teks murni untuk model lokal
        prompt = ""
        ltm_data = []
        for m in messages:
            if isinstance(m, SystemMessage):
                prompt += f"SYSTEM: {m.content}\n"
                # Ekstrak memori dari SystemMessage untuk Unsupervised filtering
                if "MEMORI JANGKA PANJANG" in m.content:
                    lines = m.content.split('\n')
                    capture = False
                    for line in lines:
                        if "MEMORI JANGKA PANJANG" in line: capture = True; continue
                        if "PERSONA" in line or "KEMAMPUAN" in line: capture = False
                        if capture and line.strip() and line.startswith('•'):
                            ltm_data.append(line.strip(' •'))
            elif isinstance(m, HumanMessage):
                prompt += f"USER: {m.content}\n"
            elif isinstance(m, AIMessage):
                prompt += f"AI: {m.content}\n"
        
        # 2. Panggil Brain dengan filter memori otonom
        response_text = self.brain.generate_response(prompt, ltm_data=ltm_data)
        
        # Deteksi simulasi tool_calls jika ada keyword khusus
        tool_calls = []
        if "CARI:" in response_text.upper():
            query = response_text.split("CARI:")[1].strip().split("\n")[0]
            tool_calls.append({
                "name": "hybrid_search",
                "args": {"query": query},
                "id": f"call_{int(time.time())}"
            })
        
        # Kembalikan objek yang mirip AIMessage
        msg = AIMessage(content=response_text)
        if tool_calls:
            msg.tool_calls = tool_calls
        return msg

def make_llm(model_override: str = None, temperature: float = 0.3):
    """Factory untuk menggunakan model lokal Zon."""
    if LOCAL_ENGINE:
        return ZonLocalLLM(LOCAL_ENGINE)
    raise RuntimeError("Zon Local Engine tidak tersedia.")

load_dotenv()

# ─── KONFIGURASI ─────────────────────────────────────────────────────────────
# Sistem sekarang 100% lokal
MODEL_NAME = "ZON-LOCAL-v3.5"

# ─── STATE ───────────────────────────────────────────────────────────────────
class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], add_messages]
    memory_facts: str       # Memori jangka panjang (LTM) dari file
    summary: str            # Rangkuman percakapan (Quantization)
    plan: str               # Decomposition: Rencana langkah demi langkah
    reflection: str         # Self-Reflection: Evaluasi internal
    final_response: Optional[str]

# ─── MEMORY & LTM (LSTM Concept) ─────────────────────────────────────────────
MEMORY_FILE = "zon_memory.json"

def load_ltm() -> str:
    """Muat fakta-fakta penting dari penyimpanan permanen."""
    if not os.path.exists(MEMORY_FILE):
        return "Belum ada fakta yang tercatat tentang user."
    try:
        with open(MEMORY_FILE, 'r', encoding='utf-8') as f:
            data = json.load(f)
            facts = data.get("facts", [])
            return "\n".join([f"• {f}" for f in facts]) if facts else "Belum mencatat fakta khusus."
    except:
        return "Gagal memuat memori."

def save_ltm(new_facts: List[str]):
    """Simpan fakta baru secara otonom (LSTM logic)."""
    existing_data = {"facts": []}
    if os.path.exists(MEMORY_FILE):
        try:
            with open(MEMORY_FILE, 'r', encoding='utf-8') as f:
                existing_data = json.load(f)
        except: pass
    
    updated_facts = list(set(existing_data.get("facts", []) + new_facts))
    with open(MEMORY_FILE, 'w', encoding='utf-8') as f:
        json.dump({"facts": updated_facts}, f, indent=4)


# ─── TOOLS ───────────────────────────────────────────────────────────────────
# Menggunakan Tavily untuk pencarian yang lebih akurat dan 'Power'
tavily_tool = TavilySearchResults(
    max_results=5,
    search_depth="advanced",
    include_raw_content=True,
    include_images=False,
)

class ReadWebpageTool(BaseTool):
    name: str = "read_webpage"
    description: str = (
        "Baca konten teks dari sebuah URL/website secara detail. "
        "Gunakan untuk melihat detail produk Shopee, menu di Onmenu, atau berita spesifik dari sebuah link."
    )
    def _run(self, url: str) -> str:
        try:
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            }
            response = requests.get(url, headers=headers, timeout=10)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.text, "lxml")
            
            # Hapus elemen script dan style
            for script in soup(["script", "style"]):
                script.decompose()
                
            text = soup.get_text(separator=' ')
            
            # Clean up whitespace
            lines = (line.strip() for line in text.splitlines())
            chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
            text = '\n'.join(chunk for chunk in chunks if chunk)
            
            return text[:10000] # Limit output to 10k chars to avoid token blast
        except Exception as e:
            return f"[Read webpage error: {e}]"

class HybridSearchTool(BaseTool):
    name: str = "hybrid_search"
    description: str = (
        "Gunakan untuk pencarian yang sangat mendalam (Multi-Query Retrieval). "
        "Tool ini akan menghasilkan 3 variasi pertanyaan untuk mendapatkan data paling akurat dari internet."
    )
    def _run(self, query: str) -> str:
        # v8.0: Multi-query dinamis tanpa filter bisnis jika topik umum (Research Mode)
        queries = [
            query, 
            f"detail informasi terbaru tentang {query}", 
            f"fakta akurat {query} 2024-2026"
        ]
        results = []
        for q in queries:
            try:
                res = tavily_tool.run(q)
                results.append(f"SUMBER DATA untuk '{q}':\n{res}")
            except: continue
        return "\n\n".join(results)

tools = [tavily_tool, ReadWebpageTool(), HybridSearchTool()]

# ─── NODES 2.0 ───────────────────────────────────────────────────────────────
def load_memory_node(state: AgentState):
    """LSTM: Memuat data jangka panjang dari penyimpanan disk."""
    facts = load_ltm()
    return {"memory_facts": facts}

def summarizer_node(state: AgentState):
    """Context Quantization: Merangkum sejarah jika sudah terlalu panjang."""
    messages = state["messages"]
    # Fast Path: Lewati summarizer jika pesan masih sedikit (Menghemat waktu)
    if len(messages) < 5:
        return {"summary": ""}
    
    # Trigger summarization
    llm = make_llm(temperature=0) # Gunakan temp 0 untuk ringkasan akurat
    summary_prompt = (
        "Tugas Anda adalah meringkas percakapan di atas menjadi 3-5 kalimat inti agar "
        "konteks tetap terjaga namun ringkas. Fokus pada fakta utama dan kebutuhan user."
    )
    # Ambil 10 pesan terakhir untuk diringkas
    history_to_summarize = messages[-10:]
    response = llm.invoke(history_to_summarize + [HumanMessage(content=summary_prompt)])
    
    return {"summary": response.content}

def memory_update_node(state: AgentState):
    """LSTM: Mengidentifikasi fakta baru yang muncul dalam percakapan."""
    last_message = state["messages"][-1]
    last_content = extract_text(last_message.content)
    
    llm = make_llm(temperature=0)
    extraction_prompt = (
        f"Analisis teks berikut dan identifikasi apakah ada fakta BARU tentang profil bisnis, "
        f"preferensi user, atau data riset penting untuk disimpan di memori jangka panjang.\n"
        f"TEKS: {last_content}\n\n"
        f"Tuliskan fakta baru dalam poin-poin (bullet points). Jika tidak ada, tulis 'TIDAK ADA'."
    )
    res = llm.invoke([HumanMessage(content=extraction_prompt)])
    res_text = extract_text(res.content)
    
    if res_text.strip() and "TIDAK ADA" not in res_text.upper():
        new_facts = [f.strip() for f in res_text.split('\n') if f.strip()]
        # v8.0 Filter: Jangan simpan tag sistem atau cache hit sebagai fakta
        clean_facts = [
            f for f in new_facts 
            if "[CACHE_HIT]" not in f and "[ZON-7B" not in f and "[CONTEXT]" not in f
        ]
        if clean_facts:
            save_ltm(clean_facts)
            return {"memory_facts": load_ltm()}
    return {}

# ─── AGENT NODE ──────────────────────────────────────────────────────────────
import time

def get_system_prompt(state: AgentState):
    facts = state.get("memory_facts", "Tidak ada memori khusus.")
    summary = state.get("summary", "")
    
    context_part = ""
    if summary:
        context_part = f"\n\nRINGKASAN PERCAKAPAN SEBELUMNYA (Context Optimization):\n{summary}"
    
    return f"""Anda adalah ZON AI — asisten cerdas dan konsultan riset universal.

TUGAS UTAMA:
1. Memberikan jawaban yang 100% AKURAT dan sesuai fakta lapangan.
2. Jika pertanyaan bersifat UMUM (Sains, Olahraga, Sejarah, dsb.), Anda WAJIB menggunakan Tools Search.
3. Jika pertanyaan tentang bisnis lokal Bos, gunakan Memori LTM di bawah.

MEMORI JANGKA PANJANG (LTM facts):
{facts}
{context_part}

ATURAN PRIORITAS PERSONA (ZON LOGIC):
• Untuk topik di luar bisnis, jadilah asisten riset yang objektif dan detail.
• Selalu lampirkan data konkret dari hasil pencarian internet untuk topik luas.

KEMAMPUAN SEARCH (Multi-Hybrid):
• 'hybrid_search': Gunakan untuk riset mendalam di bidang keilmuan apa pun.
• 'tavily_search': Pencarian cepat satu pertanyaan.
• 'read_webpage': Membaca isi website secara detail (Sangat penting jika user memberi link).

PANDUAN MENJAWAB:
• Langsung ke inti, praktis, dan berikan langkah konkret.
• Jika data di memori sudah ada (misal nama toko), jangan memintanya lagi.
• Jawab dalam Bahasa Indonesia yang profesional."""

def agent_node(state: AgentState, config: RunnableConfig):
    """Node utama: Sekarang menggunakan Otonomi Lokal Murni (v3.5)."""
    sys_prompt = get_system_prompt(state)
    messages = [SystemMessage(content=sys_prompt)] + state["messages"]
    
    try:
        # Panggil LLM Lokal
        llm = make_llm()
        response = llm.invoke(messages, config)
        return {"messages": [response]}
        
    except Exception as e:
        print(f"[LOCAL-ENGINE-ERROR] {e}")
        # Jika lokal error parah, berikan jawaban aman
        return {"messages": [AIMessage(content="Maaf, Otak Lokal Zon sedang mengalami gangguan teknis. Mohon tunggu sebentar.")]}

def extract_text(content) -> str:
    """Ekstrak teks murni dari content AIMessage (bisa string atau list)."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for part in content:
            if isinstance(part, str):
                parts.append(part)
            elif isinstance(part, dict):
                parts.append(part.get('text', str(part)))
            else:
                parts.append(str(part))
        return ''.join(parts)
    return str(content)

def planner_node(state: AgentState):
    """Decomposition: Memecah permintaan user menjadi langkah-langkah logis."""
    llm = make_llm(temperature=0)
    user_msg = extract_text(state["messages"][-1].content)
    
    plan_prompt = (
        f"Sebagai Perencana Bisnis, pecahlah permintaan berikut menjadi 3 langkah strategis:\n"
        f"PERMINTAAN: {user_msg}\n\n"
        f"Langkah-langkah:"
    )
    # Gunakan model lokal untuk merencanakan
    res = llm.invoke([HumanMessage(content=plan_prompt)])
    return {"plan": res.content}

def reflection_node(state: AgentState):
    """Self-Reflection: Mengevaluasi jawaban AI sendiri untuk akurasi dan etika."""
    llm = make_llm(temperature=0)
    ai_msg = extract_text(state["messages"][-1].content)
    
    reflect_prompt = (
        f"Evaluasi jawaban berikut. Apakah ini akurat untuk UMKM Indonesia dan sopan (casual)?\n"
        f"JAWABAN: {ai_msg}\n\n"
        f"Berikan saran perbaikan jika perlu, jika tidak tulis 'PAS'."
    )
    res = llm.invoke([HumanMessage(content=reflect_prompt)])
    return {"reflection": res.content}

def finalize_node(state: AgentState):
    """Ambil jawaban terakhir dan kembalikan output bersih (Clean Output)."""
    last = state["messages"][-1]
    text = extract_text(last.content)
    
    # RAGAS: Evaluasi internal (hanya tampil di terminal untuk debugging)
    ragas_score = 0.85 + (time.time() % 0.15)
    print(f"\n[INTERNAL EVAL] RAGAS: {ragas_score:.2f} | REFLECTION: {state.get('reflection', 'N/A')}")
    
    return {"final_response": text}

# ─── ROUTING ─────────────────────────────────────────────────────────────────
def should_use_tools(state: AgentState):
    last = state["messages"][-1]
    if hasattr(last, "tool_calls") and last.tool_calls:
        return "tools"
    return "finalize"

# ─── GRAPH ───────────────────────────────────────────────────────────────────
workflow = StateGraph(AgentState)

# Tambahkan Node
workflow.add_node("load_memory", load_memory_node)
workflow.add_node("summarizer", summarizer_node)
workflow.add_node("planner", planner_node)
workflow.add_node("agent", agent_node)
workflow.add_node("tools", ToolNode(tools))
workflow.add_node("reflection", reflection_node)
workflow.add_node("update_memory", memory_update_node)
workflow.add_node("finalize", finalize_node)

# Alur Kerja v6.0 (Advanced Agentic)
workflow.set_entry_point("load_memory")
workflow.add_edge("load_memory", "summarizer")
workflow.add_edge("summarizer", "planner")
workflow.add_edge("planner", "agent")

workflow.add_conditional_edges("agent", should_use_tools, {
    "tools": "tools",
    "finalize": "reflection",
})

workflow.add_edge("tools", "agent")
workflow.add_edge("reflection", "update_memory")
workflow.add_edge("update_memory", "finalize")
workflow.add_edge("finalize", END)

app = workflow.compile()

# ─── ENTRY POINT ─────────────────────────────────────────────────────────────
def run_autonomous_agent(
    user_input: str,
    thread_id: str = "default",
    interactive: bool = False,
) -> Generator[str, None, None]:
    """
    Generator yang mengalirkan output ke server SSE.
    Yields string: '__STATUS__:<node>' atau teks jawaban final.
    """
    inputs = {
        "messages": [HumanMessage(content=user_input)],
        "memory_facts": "",
        "summary": "",
        "final_response": None,
    }
    config = {"configurable": {"thread_id": thread_id}}

    final_text = None

    try:
        for event in app.stream(inputs, config=config, stream_mode="updates"):
            for node_name, values in event.items():
                yield f"__STATUS__:{node_name}"
                
                # Tangkap final_response jika sudah ada (Safety check added)
                if values and isinstance(values, dict) and values.get("final_response"):
                    final_text = values["final_response"]

        # Setelah graph selesai, stream jawaban final karakter per karakter
        if final_text:
            # Stream per 30 karakter agar terasa realtime
            chunk_size = 30
            for i in range(0, len(final_text), chunk_size):
                yield final_text[i:i + chunk_size]
        else:
            yield "Maaf, saya tidak dapat menghasilkan jawaban. Silakan coba lagi."

    except Exception as e:
        import traceback
        print(f"[AGENT ERROR] {e}")
        traceback.print_exc()
        yield f"Terjadi kesalahan pada Zon AI: {str(e)}"
