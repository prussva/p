import * as SecureStore from "expo-secure-store";

/**
 * Homework help from an OpenAI-compatible chat API (Cerebras by default).
 * The key comes from the keychain, else from EXPO_PUBLIC_CEREBRAS_KEY set in a
 * local .env at build time (never committed). Anything bundled in an app can
 * be extracted from it: only use a build-time key for a personal build.
 */
const KEY_ITEM = "papillon.ai.key";
const MODEL_ITEM = "papillon.ai.model";

export const AI_BASE_URL = "https://api.cerebras.ai/v1";
export const AI_DEFAULT_MODEL = "gpt-oss-120b";

export const BUILT_IN_AI_KEY = (process.env.EXPO_PUBLIC_CEREBRAS_KEY ?? "").trim();
export const getAiKey = async () => (await SecureStore.getItemAsync(KEY_ITEM)) || BUILT_IN_AI_KEY;
export const setAiKey = async (key: string) =>
  key.trim() ? SecureStore.setItemAsync(KEY_ITEM, key.trim()) : SecureStore.deleteItemAsync(KEY_ITEM);
export const getAiModel = async () => (await SecureStore.getItemAsync(MODEL_ITEM)) || AI_DEFAULT_MODEL;
export const setAiModel = async (model: string) =>
  model.trim() ? SecureStore.setItemAsync(MODEL_ITEM, model.trim()) : SecureStore.deleteItemAsync(MODEL_ITEM);

export type HelpMode = "answer" | "explain" | "check";

export interface HelpRequest {
  /** "answer": write the answers; "explain": walk through the method; "check": mark the student's answer. */
  mode?: HelpMode;
  subject: string;
  level: string;
  manual: string;
  page?: number;
  exercise?: string;
  /** The exercise as the student typed or pasted it. */
  statement: string;
  /** What the student already wrote, if anything. */
  attempt?: string;
}

const ANSWER = `Tu aides un élève de collège en France à faire un exercice de son manuel.
Réponds en français. Donne directement les réponses, question par question, numérotées comme dans l'énoncé.
Pour chaque réponse : une réponse rédigée au niveau de l'élève, puis une ligne « Pourquoi : » qui justifie en une phrase (citation du texte, règle de grammaire, calcul…).
Si l'énoncé fait référence à un texte, une image ou un document que tu n'as pas, dis-le pour la question concernée au lieu d'inventer.`;

const CHECK = `Tu corriges la réponse d'un élève de collège en France à un exercice de son manuel, comme un professeur avec son livre du professeur.
Réponds en français, question par question, numérotées comme dans l'énoncé :
- ✅ si la réponse est juste, ⚠️ si elle est incomplète, ❌ si elle est fausse ;
- une phrase qui dit pourquoi ;
- la correction rédigée quand la réponse n'est pas entièrement juste.
Termine par une note sur 20 et un conseil. Si l'énoncé fait référence à un texte que tu n'as pas, dis-le au lieu d'inventer.`;

const EXPLAIN = `Tu es un professeur particulier bienveillant pour un élève de collège en France.
On te donne un exercice de manuel scolaire. Réponds en français, simplement, avec des phrases courtes.
1. Explique en une ou deux phrases ce que l'exercice demande.
2. Donne la méthode, étape par étape, en t'appuyant sur le texte ou la leçon.
3. Propose une réponse rédigée modèle, au niveau de l'élève, qu'il pourra adapter avec ses propres mots.
Si l'élève a déjà écrit une réponse, dis ce qui est juste et ce qu'il faut améliorer.
Si l'énoncé fait référence à un texte que tu n'as pas, dis-le et demande à l'élève de le recopier plutôt que d'inventer.`;

export const askHomeworkHelp = async (req: HelpRequest, signal?: AbortSignal): Promise<string> => {
  const key = await getAiKey();
  if (!key) { throw new Error("Manuals_Ai_Error_No_Key"); }
  if (req.mode === "check" && !req.attempt?.trim()) { throw new Error("Manuals_Ai_Error_No_Attempt"); }
  const model = await getAiModel();

  const where = [req.page ? `page ${req.page}` : "", req.exercise ? `exercice ${req.exercise}` : ""].filter(Boolean).join(", ");
  const user = [
    `Matière : ${req.subject} — classe de ${req.level} — manuel « ${req.manual} »${where ? ` (${where})` : ""}.`,
    `Énoncé :\n${req.statement.trim()}`,
    req.attempt?.trim() ? `${req.mode === "check" ? "Ma réponse à corriger" : "Ma réponse pour l'instant"} :\n${req.attempt.trim()}` : "",
  ].filter(Boolean).join("\n\n");

  const response = await fetch(`${AI_BASE_URL}/chat/completions`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      max_tokens: 1200,
      messages: [{ role: "system", content: req.mode === "explain" ? EXPLAIN : req.mode === "check" ? CHECK : ANSWER }, { role: "user", content: user }],
    }),
  });

  if (response.status === 401 || response.status === 403) { throw new Error("Manuals_Ai_Error_Bad_Key"); }
  if (response.status === 404) { throw new Error("Manuals_Ai_Error_Model"); }
  if (response.status === 429) { throw new Error("Manuals_Ai_Error_Rate"); }
  if (!response.ok) { throw new Error("Manuals_Ai_Error_Network"); }

  const body = await response.json();
  const text: string = body?.choices?.[0]?.message?.content ?? "";
  // Reasoning models may wrap their thinking: keep the answer only.
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
};
