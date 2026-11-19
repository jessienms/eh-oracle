"""Generate encounter scene illustrations locally with SDXL-Turbo (CPU OK).

Prompts: tools/images/prompts.json  ("<card uid>#<space>" or "<card uid>" -> scene text)
Output:  assets/encounter-art/<sha1(key)[:12]>.webp   (existing files are skipped -> resumable)
Run:     <venv>/bin/python -I tools/images/generate_images.py [--only SUBSTR] [--force] [--out DIR]
pip:     torch diffusers transformers accelerate pillow ; network: huggingface.co
"""
import argparse, hashlib, json, os, sys, time

STYLE = (", 1920s cosmic horror illustration, moody gouache painting, muted teal and ochre palette, "
         "dramatic lighting, detailed, atmospheric, no text")
W, H, STEPS = 640, 448, 2
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def key_file(key):
    return hashlib.sha1(key.encode()).hexdigest()[:12] + ".webp"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--out", default=os.path.join(ROOT, "assets", "encounter-art"))
    a = ap.parse_args()
    prompts = json.load(open(os.path.join(ROOT, "tools", "images", "prompts.json")))
    todo = [(k, p) for k, p in prompts.items() if a.only in k
            and (a.force or not os.path.exists(os.path.join(a.out, key_file(k))))]
    print(f"{len(todo)} to generate", flush=True)
    if not todo: return
    import torch
    from diffusers import AutoPipelineForText2Image
    torch.set_num_threads(os.cpu_count() or 4)
    pipe = AutoPipelineForText2Image.from_pretrained("stabilityai/sdxl-turbo", torch_dtype=torch.float32)
    pipe.set_progress_bar_config(disable=True)
    os.makedirs(a.out, exist_ok=True)
    for i, (k, p) in enumerate(todo, 1):
        t = time.time()
        seed = int(hashlib.sha1(k.encode()).hexdigest()[:8], 16)
        img = pipe(prompt=p + STYLE, num_inference_steps=STEPS, guidance_scale=0.0, width=W, height=H,
                   generator=torch.Generator().manual_seed(seed)).images[0]
        tmp = os.path.join(a.out, key_file(k) + ".tmp")
        img.save(tmp, format="WEBP", quality=78)
        os.replace(tmp, os.path.join(a.out, key_file(k)))
        print(f"[{i}/{len(todo)}] {k} {time.time()-t:.1f}s", flush=True)

if __name__ == "__main__":
    main()
