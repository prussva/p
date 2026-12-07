import { Papicons } from "@getpapillon/papicons";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "expo-router/react-navigation";
import * as WebBrowser from "expo-web-browser";
import { t } from "i18next";
import React, { useMemo, useState } from "react";
import { Alert, Modal, Platform, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AiHelpSheet from "@/components/manuals/AiHelpSheet";
import ManualCover from "@/components/manuals/ManualCover";
import { getWeekNumberFromDate, useHomeworkForWeeks } from "@/database/useHomework";
import { ManualAnswer, useManualsStore } from "@/stores/manuals";
import ChipButton from "@/ui/components/ChipButton";
import Icon from "@/ui/components/Icon";
import MainTabErrorBoundary from "@/ui/components/MainTabErrorBoundary";
import TabHeader from "@/ui/components/TabHeader";
import TabHeaderTitle from "@/ui/components/TabHeaderTitle";
import Typography from "@/ui/components/Typography";
import List from "@/ui/new/List";
import { findManualRefs, formatRef, ManualRef, subjectMatches } from "@/utils/manuals/refs";

// Stable fallback: a new [] in the selector would re-render forever.
const NO_ANSWERS: ManualAnswer[] = [];

type Draft = { id?: string; page: string; exercise: string; text: string; homework?: string };

const AnswerSheet = ({ draft, manual, onChange, onClose, onSave, onDelete }: {
  draft: Draft | null;
  manual: { title: string; subject: string; level: string };
  onChange: (d: Draft) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => void;
}) => {
  const { colors } = useTheme();
  const [helpOpen, setHelpOpen] = useState(false);
  if (!draft) { return null; }
  const input = { color: colors.text, fontSize: 17, fontFamily: "medium", paddingVertical: 4 } as const;
  return (
    <Modal visible presentationStyle="pageSheet" animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.overground }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 }}>
          <ChipButton single icon="cross" onPress={onClose} />
          <Typography variant="title">{draft.id ? t("Manuals_Answer_Edit") : t("Manuals_Answer_New")}</Typography>
          <ChipButton single icon="check" onPress={onSave} />
        </View>
        <List style={{ flex: 1 }} safeHorizontalPadding={16}>
          <List.Section>
            <List.Item>
              <List.Leading><Icon><Papicons name="Paper" /></Icon></List.Leading>
              <TextInput style={input} value={draft.page} onChangeText={page => onChange({ ...draft, page })} keyboardType="number-pad" placeholder={t("Manuals_Field_Page")} placeholderTextColor={colors.text + "60"} />
            </List.Item>
            <List.Item>
              <List.Leading><Icon><Papicons name="Tag" /></Icon></List.Leading>
              <TextInput style={input} value={draft.exercise} onChangeText={exercise => onChange({ ...draft, exercise })} placeholder={t("Manuals_Field_Exercise")} placeholderTextColor={colors.text + "60"} />
            </List.Item>
          </List.Section>
          <List.Section>
            <List.Item onPress={() => setHelpOpen(true)}>
              <List.Leading><Papicons name="Sparkles" size={24} color={colors.primary} /></List.Leading>
              <Typography variant="title" color={colors.primary}>{t("Manuals_Ai_Button")}</Typography>
              <Typography variant="body2" color="secondary">{t("Manuals_Ai_Button_Description")}</Typography>
            </List.Item>
          </List.Section>
          <List.Section>
            <List.Item>
              <TextInput
                style={[input, { minHeight: 220, textAlignVertical: "top" }]}
                value={draft.text}
                onChangeText={text => onChange({ ...draft, text })}
                multiline
                autoFocus={!draft.id}
                placeholder={t("Manuals_Field_Answer")}
                placeholderTextColor={colors.text + "60"}
              />
            </List.Item>
          </List.Section>
          {onDelete ? (
            <List.Section>
              <List.Item onPress={onDelete}>
                <List.Leading><Papicons name="Trash" size={24} color="#D93A3A" /></List.Leading>
                <Typography variant="title" color="#D93A3A">{t("Manuals_Answer_Delete")}</Typography>
              </List.Item>
            </List.Section>
          ) : null}
        </List>
        <AiHelpSheet
          visible={helpOpen}
          request={{
            subject: manual.subject,
            level: manual.level,
            manual: manual.title,
            page: Number(draft.page) || undefined,
            exercise: draft.exercise.trim() || undefined,
            statement: draft.homework,
            attempt: draft.text,
          }}
          onClose={() => setHelpOpen(false)}
          onUse={text => onChange({ ...draft, text: draft.text.trim() ? `${draft.text.trim()}\n\n${text}` : text })}
        />
      </View>
    </Modal>
  );
};

const relativeDue = (date: Date) => {
  const days = Math.round((new Date(date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (days <= 0) { return t("Manuals_Due_Today"); }
  if (days === 1) { return t("Manuals_Due_Tomorrow"); }
  return new Date(date).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
};

const ManualView = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);

  const manual = useManualsStore(s => s.manuals.find(m => m.id === id));
  const answers = useManualsStore(s => s.answers[id ?? ""] ?? NO_ANSWERS);
  const { saveAnswer, removeAnswer, removeManual } = useManualsStore.getState();

  const week = getWeekNumberFromDate(new Date());
  const homeworks = useHomeworkForWeeks([week, week + 1, week + 2]);

  // Homework of this subject that points at pages of a textbook, soonest first.
  const todo = useMemo(() => {
    if (!manual) { return []; }
    const startToday = new Date().setHours(0, 0, 0, 0);
    return Object.values(homeworks)
      .flat()
      .filter(h => !h.isDone && new Date(h.dueDate).getTime() >= startToday && subjectMatches(h.subject, manual.subject))
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .flatMap(h => findManualRefs(h.content).map(ref => ({ ref, homework: h })));
  }, [homeworks, manual]);

  if (!manual) { return null; }

  const answered = (ref: ManualRef) => answers.some(a => a.page === ref.page && (!ref.exercises || a.exercise === ref.exercises));
  const open = (a?: ManualAnswer, ref?: ManualRef, homework?: string) => {
    const hint = homework?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    setDraft(a
      ? { id: a.id, page: String(a.page), exercise: a.exercise ?? "", text: a.text, homework: hint }
      : { page: ref ? String(ref.page) : "", exercise: ref?.exercises ?? "", text: "", homework: hint });
  };

  const save = () => {
    if (!draft || !id) { return; }
    const page = Number(draft.page);
    if (!page || !draft.text.trim()) { setDraft(null); return; }
    saveAnswer(id, { id: draft.id, page, exercise: draft.exercise.trim() || undefined, text: draft.text.trim() });
    setDraft(null);
  };

  return (
    <>
      <TabHeader
        showAndroidBackButton
        modal
        onHeightChanged={setHeaderHeight}
        title={<TabHeaderTitle color={colors.primary} leading={manual.title} subtitle={`${manual.subject} · ${manual.level}`} />}
        trailing={Platform.OS === "ios" ? <ChipButton single icon="cross" onPress={() => router.back()} /> : undefined}
      />

      <List
        style={{ flex: 1, backgroundColor: colors.overground }}
        safeHorizontalPadding={16}
        contentContainerStyle={{ paddingTop: headerHeight + 8, paddingBottom: insets.bottom + 24 }}
      >
        <List.View id="manual-hero" style={{ flexDirection: "row", gap: 16, alignItems: "center", marginBottom: 8 }}>
          <ManualCover manual={manual} width={84} />
          <View style={{ flex: 1, gap: 2 }}>
            <Typography variant="h4">{manual.title}</Typography>
            <Typography variant="body1" color="secondary">
              {[manual.subject, manual.level, manual.publisher, manual.year].filter(Boolean).join(" · ")}
            </Typography>
            {manual.website ? (
              <View style={{ alignSelf: "flex-start", marginTop: 6 }}>
                <ChipButton icon="ExternalLink" onPress={() => void WebBrowser.openBrowserAsync(manual.website!)}>
                  {t("Manuals_Publisher_Site")}
                </ChipButton>
              </View>
            ) : null}
          </View>
        </List.View>

        <List.Section id="manual-todo">
          <List.SectionTitle>
            <Icon opacity={0.5} size={20}><Papicons name="Tasks" /></Icon>
            <Typography variant="body1" weight="semibold" color="textSecondary" style={{ flex: 1 }}>{t("Manuals_Todo")}</Typography>
            <Typography variant="title" weight="medium" color="textSecondary">{todo.length}</Typography>
          </List.SectionTitle>
          {todo.length === 0 ? (
            <List.Item>
              <Typography variant="title" color="secondary">{t("Manuals_Todo_Empty")}</Typography>
            </List.Item>
          ) : null}
          {todo.map(({ ref, homework }, i) => (
            <List.Item key={`${homework.id}-${i}`} onPress={() => open(answers.find(a => a.page === ref.page && a.exercise === ref.exercises), ref, homework.content)}>
              <List.Leading>
                <Papicons name={answered(ref) ? "CheckCircle" : "PenAlt"} size={24} color={answered(ref) ? colors.primary : colors.text + "80"} />
              </List.Leading>
              <Typography variant="title">{formatRef(ref)}</Typography>
              <Typography variant="body2" color="secondary" numberOfLines={2}>
                {`${relativeDue(homework.dueDate)} · ${homework.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`}
              </Typography>
            </List.Item>
          ))}
        </List.Section>

        <List.Section id="manual-answers">
          <List.SectionTitle>
            <Icon opacity={0.5} size={20}><Papicons name="Pen" /></Icon>
            <Typography variant="body1" weight="semibold" color="textSecondary" style={{ flex: 1 }}>{t("Manuals_Answers")}</Typography>
            <Typography variant="title" weight="medium" color="textSecondary">{answers.length}</Typography>
          </List.SectionTitle>
          {answers.map(a => (
            <List.Item key={a.id} onPress={() => open(a)}>
              <Typography variant="title">{formatRef({ page: a.page, exercises: a.exercise })}</Typography>
              <Typography variant="body2" color="secondary" numberOfLines={3}>{a.text}</Typography>
            </List.Item>
          ))}
          <List.Item onPress={() => open()}>
            <List.Leading><Papicons name="Plus" size={24} color={colors.primary} /></List.Leading>
            <Typography variant="title" color={colors.primary}>{t("Manuals_Answer_New")}</Typography>
          </List.Item>
        </List.Section>

        <List.View id="manual-note" style={{ marginVertical: 10 }}>
          <Typography variant="caption" color="secondary">{t("Manuals_Answers_Note")}</Typography>
        </List.View>

        <List.Section id="manual-remove">
          <List.Item
            onPress={() =>
              Alert.alert(t("Manuals_Remove_Title"), t("Manuals_Remove_Description"), [
                { text: t("Manuals_Cancel"), style: "cancel" },
                { text: t("Manuals_Remove"), style: "destructive", onPress: () => { removeManual(manual.id); router.back(); } },
              ])
            }
          >
            <List.Leading><Papicons name="Trash" size={24} color="#D93A3A" /></List.Leading>
            <Typography variant="title" color="#D93A3A">{t("Manuals_Remove")}</Typography>
          </List.Item>
        </List.Section>
      </List>

      <AnswerSheet
        draft={draft}
        manual={manual}
        onChange={setDraft}
        onClose={() => setDraft(null)}
        onSave={save}
        onDelete={draft?.id ? () => { removeAnswer(manual.id, draft.id!); setDraft(null); } : undefined}
      />
    </>
  );
};

export default function ManualScreen() {
  return (
    <MainTabErrorBoundary>
      <ManualView />
    </MainTabErrorBoundary>
  );
}
