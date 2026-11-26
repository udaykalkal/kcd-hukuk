/** A readable name for a model id, told from the id alone: family, provider and a size class. */
export interface ModelEtiketi {
  /** "Nemotron 3 Ultra" */
  ad: string;
  /** "NVIDIA"; empty when the id names no maker */ // katman: baslik-degil
  saglayici: string;
  /** "çok büyük"; empty when the id says nothing about size */
  boyut: string;
  /** "Nemotron 3 Ultra · NVIDIA · çok büyük" */
  etiket: string;
}

const YAPIMCI: Readonly<Record<string, string>> = {
  nvidia: "NVIDIA", meta: "Meta", "meta-llama": "Meta", mistralai: "Mistral", mistral: "Mistral", openai: "OpenAI", google: "Google", anthropic: "Anthropic", // katman: baslik-degil
  "deepseek-ai": "DeepSeek", deepseek: "DeepSeek", qwen: "Qwen", microsoft: "Microsoft", moonshotai: "Moonshot", "z-ai": "Z.ai", minimaxai: "MiniMax", xai: "xAI", "x-ai": "xAI", cohere: "Cohere", "ibm-granite": "IBM",
};
/** A bare id (no maker in front) is told by its first word. */
const ILK_KELIME: Readonly<Record<string, string>> = { claude: "Anthropic", gpt: "OpenAI", gemini: "Google", gemma: "Google", llama: "Meta", mistral: "Mistral", mixtral: "Mistral", deepseek: "DeepSeek", qwen: "Qwen", nemotron: "NVIDIA", grok: "xAI", o1: "OpenAI", o3: "OpenAI", o4: "OpenAI" }; // katman: baslik-degil
const YAZIM: Readonly<Record<string, string>> = { gpt: "GPT", glm: "GLM", oss: "OSS", vl: "VL", it: "", ai: "AI" };
/** Words that only describe how a model is packaged; they say nothing a lawyer needs. */
const ATLA = new Set(["instruct", "chat", "latest", "preview", "turbo", "versatile", "fp8", "fp16", "awq", "gguf", "hf", "exp", "experimental", "thinking", "reasoning"]);
const BOYUT_KELIME: Readonly<Record<string, string>> = { nano: "küçük", mini: "küçük", small: "küçük", lite: "küçük", flash: "küçük", haiku: "küçük", tiny: "küçük", medium: "orta", sonnet: "orta", large: "büyük", pro: "büyük", opus: "büyük", ultra: "çok büyük", max: "çok büyük" };

// model names are English words: "ising" gives "Ising", never the Turkish dotted "İsing"
const buyukBas = (k: string): string => YAZIM[k] ?? k.charAt(0).toLocaleUpperCase("en") + k.slice(1);

/** The size class of a count of billions of parameters. */
function parametreBoyutu(milyar: number): string {
  if (milyar < 10) return "küçük";
  if (milyar < 40) return "orta";
  if (milyar < 150) return "büyük";
  return "çok büyük";
}

export function modelEtiketi(id: string): ModelEtiketi {
  const ham = id.trim();
  const i = ham.indexOf("/");
  const yapimciKodu = i > 0 ? ham.slice(0, i).toLowerCase() : "";
  const govde = (i > 0 ? ham.slice(i + 1) : ham).toLowerCase();
  const parcalar = govde.split(/[-_:\s]+/).filter(Boolean);
  const saglayici = (yapimciKodu ? (YAPIMCI[yapimciKodu] ?? buyukBas(yapimciKodu)) : (ILK_KELIME[parcalar[0] ?? ""] ?? "")) as string;

  let boyut = "";
  let parametre = 0;
  const sozcukler: string[] = [];
  for (const p of parcalar) {
    const b = /^(\d+(?:\.\d+)?)b$/.exec(p);
    if (b) {
      // "550b a55b": the first count is the whole model, the "a…" one the part active at a time
      parametre = Math.max(parametre, Number(b[1]));
      continue;
    }
    if (/^a\d+(?:\.\d+)?b$/.test(p) || /^\d{4,8}$/.test(p) || /^\d+k$/.test(p) || ATLA.has(p)) continue;
    if (!boyut && BOYUT_KELIME[p]) boyut = BOYUT_KELIME[p] as string;
    sozcukler.push(p);
  }
  // digit words that follow each other are one version: "5-5" is 5.5
  const ad: string[] = [];
  for (const s of sozcukler) {
    const son = ad[ad.length - 1];
    if (/^\d+$/.test(s) && son !== undefined && /^\d+(\.\d+)*$/.test(son) && !/\./.test(son)) ad[ad.length - 1] = `${son}.${s}`;
    else ad.push(/^\d/.test(s) ? s : buyukBas(s));
  }
  const adMetni = ad.filter(Boolean).join(" ") || ham;
  if (!boyut && parametre) boyut = parametreBoyutu(parametre);
  return { ad: adMetni, saglayici, boyut, etiket: [adMetni, saglayici, boyut].filter(Boolean).join(" · ") };
}
