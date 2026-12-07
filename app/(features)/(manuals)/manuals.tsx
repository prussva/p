import { Papicons } from "@getpapillon/papicons";
import { router } from "expo-router";
import { useTheme } from "expo-router/react-navigation";
import { t } from "i18next";
import React, { useState } from "react";
import { Modal, Platform, ScrollView, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ManualCover from "@/components/manuals/ManualCover";
import { MANUAL_CATALOGUE, ManualInfo, SCHOOL_LEVELS, SchoolLevel } from "@/constants/manuals";
import { useManualsStore } from "@/stores/manuals";
import ChipButton from "@/ui/components/ChipButton";
import Icon from "@/ui/components/Icon";
import MainTabErrorBoundary from "@/ui/components/MainTabErrorBoundary";
import TabHeader from "@/ui/components/TabHeader";
import TabHeaderTitle from "@/ui/components/TabHeaderTitle";
import Typography from "@/ui/components/Typography";
import List from "@/ui/new/List";

const COLORS = ["#2F6DB5", "#C8442F", "#2E9E6A", "#8A4FC7", "#D88A12", "#1E8FA8"];

/** Horizontal level picker: 6e … Tle. */
const LevelChips = ({ level, onSelect }: { level?: SchoolLevel; onSelect: (l: SchoolLevel) => void }) => {
  const { colors, dark } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16, paddingBottom: 8 }}>
      {SCHOOL_LEVELS.map(l => {
        const on = l === level;
        return (
          <TouchableOpacity
            key={l}
            onPress={() => onSelect(l)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 100,
              backgroundColor: on ? colors.primary : dark ? "rgba(118,118,128,0.24)" : "rgba(118,118,128,0.12)",
            }}
          >
            <Typography variant="body2" weight={on ? "bold" : "medium"} color={on ? "#FFFFFF" : colors.text}>{l}</Typography>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

/** Sheet to add a textbook that is not in the catalogue. */
const CustomManualSheet = ({ visible, level, onClose }: { visible: boolean; level: SchoolLevel; onClose: () => void }) => {
  const { colors } = useTheme();
  const addManual = useManualsStore(s => s.addManual);
  const [form, setForm] = useState({ title: "", subject: "", publisher: "", year: "", website: "" });
  const field = (key: keyof typeof form, placeholder: string, extra: object = {}) => (
    <TextInput
      value={form[key]}
      onChangeText={v => setForm({ ...form, [key]: v })}
      placeholder={placeholder}
      placeholderTextColor={colors.text + "60"}
      style={{ color: colors.text, fontSize: 17, fontFamily: "medium", paddingVertical: 4 }}
      {...extra}
    />
  );
  const save = () => {
    if (!form.title.trim()) { return; }
    addManual({
      id: `custom-${Date.now()}`,
      title: form.title.trim(),
      subject: form.subject.trim() || t("Manuals_Other_Subject"),
      level,
      publisher: form.publisher.trim(),
      year: Number(form.year) || undefined,
      website: /^https?:\/\//.test(form.website.trim()) ? form.website.trim() : undefined,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      custom: true,
    });
    setForm({ title: "", subject: "", publisher: "", year: "", website: "" });
    onClose();
  };
  return (
    <Modal visible={visible} presentationStyle="pageSheet" animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.overground }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 }}>
          <ChipButton single icon="cross" onPress={onClose} />
          <Typography variant="title">{t("Manuals_Add_Custom")}</Typography>
          <ChipButton single icon="check" onPress={save} />
        </View>
        <List style={{ flex: 1 }} safeHorizontalPadding={16}>
          <List.Section>
            <List.Item>{field("title", t("Manuals_Field_Title"))}</List.Item>
            <List.Item>{field("subject", t("Manuals_Field_Subject"))}</List.Item>
            <List.Item>{field("publisher", t("Manuals_Field_Publisher"))}</List.Item>
            <List.Item>{field("year", t("Manuals_Field_Year"), { keyboardType: "number-pad" })}</List.Item>
            <List.Item>{field("website", t("Manuals_Field_Website"), { autoCapitalize: "none", keyboardType: "url" })}</List.Item>
          </List.Section>
        </List>
      </View>
    </Modal>
  );
};

const ManualRow = ({ manual, trailing, onPress }: { manual: ManualInfo; trailing: React.ReactNode; onPress: () => void }) => (
  <List.Item onPress={onPress}>
    <List.Leading>
      <ManualCover manual={manual} width={40} />
    </List.Leading>
    <Typography variant="title">{manual.title}</Typography>
    <Typography variant="body2" color="secondary">
      {[manual.subject, manual.publisher, manual.year].filter(Boolean).join(" · ")}
    </Typography>
    <List.Trailing>{trailing}</List.Trailing>
  </List.Item>
);

const ManualsView = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(0);
  const [customOpen, setCustomOpen] = useState(false);

  const { level, manuals, setLevel, addManual } = useManualsStore();
  const current = level ?? "4e";
  const mine = manuals.filter(m => m.level === current);
  const suggestions = MANUAL_CATALOGUE.filter(m => m.level === current && !manuals.some(o => o.id === m.id));

  return (
    <>
      <TabHeader
        showAndroidBackButton
        modal
        onHeightChanged={setHeaderHeight}
        title={<TabHeaderTitle color={colors.primary} leading={t("Manuals_Title")} subtitle={`${t("Manuals_Level")} ${current}`} />}
        bottom={<View style={{ width: "100%" }}><LevelChips level={current} onSelect={setLevel} /></View>}
        trailing={Platform.OS === "ios" ? <ChipButton single icon="cross" onPress={() => router.dismiss()} /> : undefined}
      />

      <List
        style={{ flex: 1, backgroundColor: colors.overground }}
        safeHorizontalPadding={16}
        contentContainerStyle={{ paddingTop: headerHeight, paddingBottom: insets.bottom + 24 }}
      >
        <List.Section id="my-manuals">
          <List.SectionTitle>
            <Icon opacity={0.5} size={20}><Papicons name="Paper" /></Icon>
            <Typography variant="body1" weight="semibold" color="textSecondary" style={{ flex: 1 }}>{t("Manuals_Mine")}</Typography>
            <Typography variant="title" weight="medium" color="textSecondary">{mine.length}</Typography>
          </List.SectionTitle>
          {mine.length === 0 ? (
            <List.Item>
              <Typography variant="title" color="secondary">{t("Manuals_Empty_Title")}</Typography>
              <Typography variant="body2" color="secondary">{t("Manuals_Empty_Description")}</Typography>
            </List.Item>
          ) : null}
          {mine.map(m => (
            <ManualRow
              key={m.id}
              manual={m}
              onPress={() => router.push({ pathname: "/(features)/(manuals)/manual", params: { id: m.id } })}
              trailing={<Papicons name="ChevronRight" size={20} color={colors.text + "60"} />}
            />
          ))}
        </List.Section>

        <List.Section id="add-manuals">
          <List.SectionTitle>
            <Icon opacity={0.5} size={20}><Papicons name="Plus" /></Icon>
            <Typography variant="body1" weight="semibold" color="textSecondary" style={{ flex: 1 }}>{t("Manuals_Add")}</Typography>
          </List.SectionTitle>
          {suggestions.map(m => (
            <ManualRow
              key={m.id}
              manual={m}
              onPress={() => addManual(m)}
              trailing={<Papicons name="Plus" size={22} color={colors.primary} />}
            />
          ))}
          <List.Item onPress={() => setCustomOpen(true)}>
            <List.Leading>
              <Icon><Papicons name="PenAlt" /></Icon>
            </List.Leading>
            <Typography variant="title">{t("Manuals_Add_Custom")}</Typography>
            <Typography variant="body2" color="secondary">{t("Manuals_Add_Custom_Description")}</Typography>
          </List.Item>
        </List.Section>
      </List>

      <CustomManualSheet visible={customOpen} level={current} onClose={() => setCustomOpen(false)} />
    </>
  );
};

export default function ManualsScreen() {
  return (
    <MainTabErrorBoundary>
      <ManualsView />
    </MainTabErrorBoundary>
  );
}
