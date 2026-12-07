import { Papicons } from "@getpapillon/papicons";
import TextRecognition, { TextRecognitionScript } from "@react-native-ml-kit/text-recognition";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "expo-router/react-navigation";
import { t } from "i18next";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, TextInput, TouchableOpacity, View } from "react-native";

import ChipButton from "@/ui/components/ChipButton";
import Typography from "@/ui/components/Typography";
import List from "@/ui/new/List";
import { askHomeworkHelp, getAiKey, getAiModel, HelpMode, HelpRequest, setAiKey, setAiModel } from "@/utils/ai/assistant";

/** Reads the text of a photographed page on the device (ML Kit), nothing is uploaded. */
const scanPage = async (source: "camera" | "library"): Promise<string | null> => {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) { return null; }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, allowsEditing: true };
  const result = source === "camera"
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) { return null; }
  const { text } = await TextRecognition.recognize(result.assets[0].uri, TextRecognitionScript.LATIN);
  // ML Kit breaks lines at the page width: rejoin sentences, keep paragraphs.
  return text.replace(/-\n(?=\p{Ll})/gu, "").replace(/([^\n.!?:»])\n(?=\p{Ll})/gu, "$1 ").trim();
};

const MODE_LABELS: Record<HelpMode, string> = {
  answer: "Manuals_Ai_Mode_Answer",
  check: "Manuals_Ai_Mode_Check",
  explain: "Manuals_Ai_Mode_Explain",
};
const ASK_LABELS: Record<HelpMode, string> = {
  answer: "Manuals_Ai_Ask_Answer",
  check: "Manuals_Ai_Ask_Check",
  explain: "Manuals_Ai_Ask",
};
const RESULT_LABELS: Record<HelpMode, string> = {
  answer: "Manuals_Ai_Answers",
  check: "Manuals_Ai_Correction",
  explain: "Manuals_Ai_Answer",
};

const ModeChips = ({ mode, onSelect }: { mode: HelpMode; onSelect: (m: HelpMode) => void }) => {
  const { colors, dark } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 6, justifyContent: "center", paddingBottom: 12 }}>
      {(["answer", "check", "explain"] as const).map(m => {
        const on = m === mode;
        return (
          <TouchableOpacity
            key={m}
            onPress={() => onSelect(m)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 100,
              backgroundColor: on ? colors.primary : dark ? "rgba(118,118,128,0.24)" : "rgba(118,118,128,0.12)",
            }}
          >
            <Typography variant="body2" weight={on ? "bold" : "medium"} color={on ? "#FFFFFF" : colors.text}>
              {t(MODE_LABELS[m])}
            </Typography>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

interface Props {
  visible: boolean;
  request: Omit<HelpRequest, "statement"> & { statement?: string };
  onClose: () => void;
  /** Puts the explanation into the student's answer. */
  onUse: (text: string) => void;
}

/** "Aide": the exercise goes to the student's own AI key, the explanation comes back. */
export const AiHelpSheet = ({ visible, request, onClose, onUse }: Props) => {
  const { colors } = useTheme();
  const [statement, setStatement] = useState(request.statement ?? "");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [hasKey, setHasKey] = useState(true);
  const [keyDraft, setKeyDraft] = useState("");
  const [model, setModel] = useState("");
  const [mode, setMode] = useState<HelpMode>("answer");
  const [scanning, setScanning] = useState(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!visible) { abort.current?.abort(); return; }
    setStatement(request.statement ?? "");
    setAnswer("");
    setError(undefined);
    void getAiKey().then(k => setHasKey(!!k));
    void getAiModel().then(setModel);
  }, [visible]);

  const ask = async () => {
    if (!statement.trim()) { return; }
    abort.current?.abort();
    abort.current = new AbortController();
    setLoading(true);
    setError(undefined);
    try {
      setAnswer(await askHomeworkHelp({ ...request, statement, mode }, abort.current.signal));
    } catch (e) {
      if ((e as Error).name === "AbortError") { return; }
      const m = (e as Error).message;
      setError(m.startsWith("Manuals_Ai_") ? m : "Manuals_Ai_Error_Network");
      if (["Manuals_Ai_Error_No_Key", "Manuals_Ai_Error_Bad_Key", "Manuals_Ai_Error_Model"].includes(m)) { setHasKey(false); }
    } finally {
      setLoading(false);
    }
  };

  const scan = async (source: "camera" | "library") => {
    setScanning(true);
    setError(undefined);
    try {
      const text = await scanPage(source);
      if (text) { setStatement(s => (s.trim() ? `${s.trim()}\n\n${text}` : text)); }
    } catch {
      setError("Manuals_Ai_Error_Scan");
    } finally {
      setScanning(false);
    }
  };

  const saveKey = async () => {
    // An empty field keeps the key already saved (e.g. when only the model changes).
    if (keyDraft.trim()) { await setAiKey(keyDraft); }
    await setAiModel(model);
    setKeyDraft("");
    setHasKey(!!(await getAiKey()));
    setError(undefined);
  };

  const input = { color: colors.text, fontSize: 17, fontFamily: "medium", paddingVertical: 4 } as const;

  return (
    <Modal visible={visible} presentationStyle="pageSheet" animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.overground }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 }}>
          <ChipButton single icon="cross" onPress={onClose} />
          <Typography variant="title">{t("Manuals_Ai_Title")}</Typography>
          <View style={{ width: 44 }} />
        </View>
        <ModeChips mode={mode} onSelect={m => { setMode(m); setAnswer(""); }} />

        <List style={{ flex: 1 }} safeHorizontalPadding={16} contentContainerStyle={{ paddingBottom: 40 }}>
          {!hasKey ? (
            <List.Section id="ai-key">
              <List.SectionTitle>
                <Typography variant="body1" weight="semibold" color="textSecondary">{t("Manuals_Ai_Key_Title")}</Typography>
              </List.SectionTitle>
              <List.Item>
                <TextInput style={input} value={keyDraft} onChangeText={setKeyDraft} placeholder="csk-…" placeholderTextColor={colors.text + "60"} autoCapitalize="none" autoCorrect={false} secureTextEntry />
              </List.Item>
              <List.Item>
                <TextInput style={input} value={model} onChangeText={setModel} placeholder={t("Manuals_Ai_Model")} placeholderTextColor={colors.text + "60"} autoCapitalize="none" autoCorrect={false} />
              </List.Item>
              <List.Item onPress={() => void saveKey()}>
                <Typography variant="title" color={colors.primary}>{t("Manuals_Ai_Key_Save")}</Typography>
              </List.Item>
            </List.Section>
          ) : null}
          {!hasKey ? (
            <List.View id="ai-key-note" style={{ marginBottom: 12 }}>
              <Typography variant="caption" color="secondary">{t("Manuals_Ai_Key_Description")}</Typography>
            </List.View>
          ) : null}

          <List.Section id="ai-statement">
            <List.SectionTitle>
              <Typography variant="body1" weight="semibold" color="textSecondary">{t("Manuals_Ai_Statement")}</Typography>
            </List.SectionTitle>
            <List.Item>
              <TextInput
                style={[input, { minHeight: 120, textAlignVertical: "top" }]}
                value={statement}
                onChangeText={setStatement}
                multiline
                placeholder={t("Manuals_Ai_Statement_Placeholder")}
                placeholderTextColor={colors.text + "60"}
              />
            </List.Item>
            <List.Item onPress={scanning ? undefined : () => void scan("camera")}>
              <List.Leading>
                {scanning ? <ActivityIndicator /> : <Papicons name="Camera" size={24} color={colors.text + "80"} />}
              </List.Leading>
              <Typography variant="title">{t("Manuals_Ai_Scan")}</Typography>
              <Typography variant="body2" color="secondary">{t("Manuals_Ai_Scan_Description")}</Typography>
            </List.Item>
            <List.Item onPress={scanning ? undefined : () => void scan("library")}>
              <List.Leading><Papicons name="Gallery" size={24} color={colors.text + "80"} /></List.Leading>
              <Typography variant="title">{t("Manuals_Ai_Scan_Library")}</Typography>
            </List.Item>
            {mode === "check" ? (
              <List.Item>
                <Typography variant="body2" color="secondary">{t("Manuals_Ai_Check_Attempt")}</Typography>
                <Typography variant="body1" numberOfLines={4}>{request.attempt?.trim() || t("Manuals_Ai_Check_Empty")}</Typography>
              </List.Item>
            ) : null}
            <List.Item onPress={hasKey && !loading ? () => void ask() : undefined}>
              <List.Leading>
                {loading ? <ActivityIndicator /> : <Papicons name="Sparkles" size={24} color={hasKey ? colors.primary : colors.text + "40"} />}
              </List.Leading>
              <Typography variant="title" color={hasKey ? colors.primary : colors.text + "60"}>
                {loading ? t("Manuals_Ai_Thinking") : t(ASK_LABELS[mode])}
              </Typography>
            </List.Item>
          </List.Section>

          {error ? (
            <List.View id="ai-error" style={{ marginVertical: 8 }}>
              <Typography variant="title" color="#D93A3A">{t(`${error}_Title`)}</Typography>
              <Typography variant="body2" color="secondary">{t(`${error}_Description`)}</Typography>
            </List.View>
          ) : null}

          {answer ? (
            <List.Section id="ai-answer">
              <List.SectionTitle>
                <Papicons name="Sparkles" size={20} color={colors.text + "80"} />
                <Typography variant="body1" weight="semibold" color="textSecondary">{t(RESULT_LABELS[mode])}</Typography>
              </List.SectionTitle>
              <List.Item>
                <Typography variant="body1" style={{ lineHeight: 22 }} selectable>{answer}</Typography>
              </List.Item>
              {mode !== "check" ? (
                <List.Item onPress={() => { onUse(answer); onClose(); }}>
                  <List.Leading><Papicons name="Copy" size={24} color={colors.primary} /></List.Leading>
                  <Typography variant="title" color={colors.primary}>{t("Manuals_Ai_Use")}</Typography>
                </List.Item>
              ) : null}
            </List.Section>
          ) : null}

          {hasKey ? (
            <List.Section id="ai-settings">
              <List.Item onPress={() => setHasKey(false)}>
                <List.Leading><Papicons name="Gears" size={24} color={colors.text + "80"} /></List.Leading>
                <Typography variant="title" color="secondary">{t("Manuals_Ai_Settings")}</Typography>
              </List.Item>
            </List.Section>
          ) : null}

          <List.View id="ai-note" style={{ marginTop: 10 }}>
            <Typography variant="caption" color="secondary">{t("Manuals_Ai_Note")}</Typography>
          </List.View>
        </List>
      </View>
    </Modal>
  );
};

export default AiHelpSheet;
