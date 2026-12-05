"""Small (4-bit GGUF) Noxy server, TGI streaming format like app.py. CPU friendly (~3 GB RAM).
Env: GGUF_PATH (local file) or GGUF_REPO + GGUF_FILE (downloaded from Hugging Face), HF_TOKEN, API_KEY (optional), N_CTX."""
import json, os, threading
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse
from llama_cpp import Llama

path = os.environ.get("GGUF_PATH")
if not path:
    from huggingface_hub import hf_hub_download
    path = hf_hub_download(os.environ["GGUF_REPO"], os.environ.get("GGUF_FILE", "noxy-q5_k_m.gguf"), token=os.environ.get("HF_TOKEN"))
llm = Llama(model_path=path, n_ctx=int(os.environ.get("N_CTX", 4096)), n_threads=os.cpu_count(), n_gpu_layers=-1 if os.environ.get("USE_GPU") else 0, verbose=False)
API_KEY = os.environ.get("API_KEY")
lock = threading.Lock()
app = FastAPI()

@app.get("/")
def health():
    return {"ok": True}

@app.post("/")
async def generate(req: Request, authorization: str | None = Header(None)):
    if API_KEY and authorization != f"Bearer {API_KEY}":
        raise HTTPException(401, "Invalid API key")
    b = await req.json(); p = b.get("parameters") or {}
    kw = dict(prompt=b["inputs"], max_tokens=int(p.get("max_new_tokens") or 512), temperature=float(p.get("temperature") or 0.7),
              top_p=float(p.get("top_p") or 0.95), stop=["<|end|>", "<|endoftext|>", "<|user|>"])
    if not b.get("stream"):
        with lock:
            return JSONResponse([{"generated_text": llm.create_completion(**kw)["choices"][0]["text"]}])
    def events():
        with lock:
            for i, c in enumerate(llm.create_completion(stream=True, **kw)):
                t = c["choices"][0]["text"]
                if t:
                    yield "data:" + json.dumps({"index": i, "token": {"id": i, "text": t, "special": False}}) + "\n\n"
        yield "data:" + json.dumps({"token": {"id": 0, "text": "<|end|>", "special": True}}) + "\n\n"
    return StreamingResponse(events(), media_type="text/event-stream")
