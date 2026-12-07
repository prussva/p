import * as SecureStore from "expo-secure-store";

/**
 * Homework help from an OpenAI-compatible chat API. Cerebras by default: the
 * student brings their own key, kept in the device keychain, never in the app.
 */
const KEY_ITEM = "papillon.ai.key";
const MODEL_ITEM = "papillon.ai.model";

export const AI_BASE_URL = "https://api.cerebras.ai/v1";
export const AI_DEFAULT_MODEL = "gpt-oss-120b";

export const getAiKey = async () => (await SecureStore.getItemAsync(KEY_ITEM)) ?? "";
export const setAiKey = async (key: string) =>
  key.trim() ? SecureStore.setItemAsync(KEY_ITEM, key.trim()) : SecureStore.deleteItemAsync(KEY_ITEM);
export const getAiModel = async () => (await SecureStore.getItemAsync(MODEL_ITEM)) || AI_DEFAULT_MODEL;
export const setAiModel = async (model: string) =>
  model.trim() ? SecureStore.setItemAsync(MODEL_ITEM, model.trim()) : SecureStore.deleteItemAsync(MODEL_ITEM);

export interface HelpRequest {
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

const SYSTEM = `Tu es un professeur particulier bienveillant pour un élève de collège en France.
On te donne un exercice de manuel scolaire. Réponds en français, simplement, avec des phrases courtes.
1. Explique en une ou deux phrases ce que l'exercice demande.
2. Donne la méthode, étape par étape, en t'appuyant sur le texte ou la leçon.
3. Propose une réponse rédigée modèle, au niveau de l'élève, qu'il pourra adapter avec ses propres mots.
Si l'élève a déjà écrit une réponse, dis ce qui est juste et ce qu'il faut améliorer.
Si l'énoncé fait référence à un texte que tu n'as pas, dis-le et demande à l'élève de le recopier plutôt que d'inventer.`;

export const askHomeworkHelp = async (req: HelpRequest, signal?: AbortSignal): Promise<string> => {
  const key = await getAiKey();
  if (!key) { throw new Error("Manuals_Ai_Error_No_Key"); }
  const model = await getAiModel();

  const where = [req.page ? `page ${req.page}` : "", req.exercise ? `exercice ${req.exercise}` : ""].filter(Boolean).join(", ");
  const user = [
    `Matière : ${req.subject} — classe de ${req.level} — manuel « ${req.manual} »${where ? ` (${where})` : ""}.`,
    `Énoncé :\n${req.statement.trim()}`,
    req.attempt?.trim() ? `Ma réponse pour l'instant :\n${req.attempt.trim()}` : "",
  ].filter(Boolean).join("\n\n");

  const response = await fetch(`${AI_BASE_URL}/chat/completions`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      max_tokens: 1200,
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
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
