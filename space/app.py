"""TGI-compatible streaming server: POST / {inputs, parameters, stream} -> SSE {token:{text,special}}.
Env: MODEL_ID (default MrBlox/Noxy-luna), HF_TOKEN (secret, for gated models), API_KEY (optional; if set,
requests must send 'Authorization: Bearer <API_KEY>')."""
import json, os, threading
import torch
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse
from transformers import AutoModelForCausalLM, AutoTokenizer, TextIteratorStreamer

MODEL_ID = os.environ.get("MODEL_ID", "MrBlox/Noxy-luna")
TOKEN = os.environ.get("HF_TOKEN")
API_KEY = os.environ.get("API_KEY")
tok = AutoTokenizer.from_pretrained(MODEL_ID, token=TOKEN)
DEV = "cuda" if torch.cuda.is_available() else "cpu"
model = AutoModelForCausalLM.from_pretrained(MODEL_ID, token=TOKEN, torch_dtype=torch.float16 if DEV == "cuda" else torch.bfloat16, low_cpu_mem_usage=True).to(DEV).eval()
lock = threading.Lock()  # one generation at a time on CPU
app = FastAPI()

def check(auth):
    if API_KEY and auth != f"Bearer {API_KEY}":
        raise HTTPException(401, "Invalid API key")

@app.get("/")
def health():
    return {"ok": True, "model": MODEL_ID}

@app.post("/")
async def generate(req: Request, authorization: str | None = Header(None)):
    check(authorization)
    b = await req.json()
    p = b.get("parameters") or {}
    ids = tok(b["inputs"], return_tensors="pt", add_special_tokens=False).to(DEV)
    if tok.bos_token_id is not None:
        ids["input_ids"] = torch.cat([torch.tensor([[tok.bos_token_id]], device=DEV), ids["input_ids"]], 1)
        ids["attention_mask"] = torch.ones_like(ids["input_ids"])
    temp = float(p.get("temperature") or 0.7)
    kw = dict(**ids, max_new_tokens=int(p.get("max_new_tokens") or 512), do_sample=temp > 0,
              top_p=float(p.get("top_p") or 0.95), pad_token_id=tok.eos_token_id,
              eos_token_id=[i for i in {tok.eos_token_id, tok.convert_tokens_to_ids("<|end|>")} if isinstance(i, int) and i != tok.unk_token_id])
    if temp > 0: kw["temperature"] = temp

    if not b.get("stream"):
        with lock:
            out = model.generate(**kw)
        text = tok.decode(out[0][ids["input_ids"].shape[1]:], skip_special_tokens=True)
        return JSONResponse([{"generated_text": text}])

    streamer = TextIteratorStreamer(tok, skip_prompt=True, skip_special_tokens=True)
    def run():
        with lock:
            model.generate(**kw, streamer=streamer)
    threading.Thread(target=run, daemon=True).start()
    def events():
        for i, t in enumerate(streamer):
            if t:
                yield "data:" + json.dumps({"index": i, "token": {"id": i, "text": t, "special": False}}) + "\n\n"
        yield "data:" + json.dumps({"token": {"id": 0, "text": "<|end|>", "special": True}}) + "\n\n"
    return StreamingResponse(events(), media_type="text/event-stream")
