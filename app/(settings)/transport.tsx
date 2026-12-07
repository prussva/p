import { Papicons } from "@getpapillon/papicons";
import { useTheme } from "expo-router/react-navigation";
import * as React from "react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Image, Modal, TextInput } from "react-native";

import SettingsHeader from "@/components/SettingsHeader";
import { AvailableTransportServices } from "@/constants/AvailableTransportServices";
import { useAccountStore } from "@/stores/account";
import List from "@/ui/new/List";
import Typography from "@/ui/new/Typography";
import { AddressModal } from "@/app/(modals)/address";
import { TransportAddress } from "@/stores/account/types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { runsIOS26 } from "@/ui/utils/IsLiquidGlass";
import { DEFAULT_ARRIVAL_MARGIN } from "@/utils/transit/plan";

const MARGINS = [0, 5, 10, 15, 20];

export default function TransportView() {
  const accountStore = useAccountStore();
  const accounts = useAccountStore(state => state.accounts);
  const lastUsedAccount = useAccountStore(state => state.lastUsedAccount);
  const { transport } = accounts.find(a => a.id === lastUsedAccount)!;

  const theme = useTheme();
  const { t } = useTranslation();

  const [transportEnabled, setTransportEnabled] = React.useState(
    transport?.enabled ?? false
  );

  const [showAddressSelect, setShowAddressSelect] = React.useState(false);
  const [
    addressSelectCanBeCurrentLocation,
    setAddressSelectCanBeCurrentLocation,
  ] = React.useState(false);

  const openAddressSelect = (currentLocationEnabled: boolean) => {
    setAddressSelectCanBeCurrentLocation(currentLocationEnabled);
    setShowAddressSelect(true);
  };

  const formatAddress = (address: TransportAddress | undefined): string => {
    if (address === undefined) {
      return t("Settings_Transport_Address_Not_Set");
    }
    if (address.firstTitle === "current_location") {
      return t("Settings_Transport_Current_Position");
    }
    return `${address.firstTitle}, ${address.secondTitle}`;
  };

  useEffect(
    () => accountStore.setTransportEnabled(transportEnabled),
    [transportEnabled]
  );

  const insets = useSafeAreaInsets();

  return (
    <List
      style={{ flex: 1, backgroundColor: theme.colors.overground }}
      safeHorizontalPadding={20}
      contentContainerStyle={{
        paddingTop: 16,
        paddingBottom: 20,
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <List.View style={{ marginBottom: 15 }}>
        <SettingsHeader
          color={theme.dark ? "#231A0B" : "#FCF3E4"}
          title={t("Settings_Transport_Banner_Title")}
          description={t("Settings_Transport_Banner_Description")}
          iconName="Bus"
          imageSource={require("@/assets/images/transport.png")}
          showSwitch={true}
          switchColor={"#E8901C"}
          switchValue={transportEnabled}
          onSwitchChange={setTransportEnabled}
        />
      </List.View>

      <List.SectionTitle>
        <List.Label>{t("Settings_Transport_Address_Title")}</List.Label>
      </List.SectionTitle>
      <List.Section id="transport-addresses">
        <List.Item
          onPress={() => {
            if (transportEnabled) {
              openAddressSelect(true);
            }
          }}
          style={{ opacity: transportEnabled ? 1 : 0.5 }}
        >
          <List.Leading>
            <Papicons name={"Home"} fill={theme.colors.text} opacity={0.7} />
          </List.Leading>
          <Typography numberOfLines={1}>
            {t("Settings_Transport_Address_Home_Title")}
          </Typography>
          <Typography color={"textSecondary"} numberOfLines={1}>
            {formatAddress(transport?.homeAddress)}
          </Typography>
          <List.Trailing>
            <Papicons
              name={"ChevronRight"}
              fill={theme.colors.text}
              opacity={0.5}
            />
          </List.Trailing>
        </List.Item>
        <List.Item
          onPress={() => {
            if (transportEnabled) {
              openAddressSelect(false);
            }
          }}
          style={{ opacity: transportEnabled ? 1 : 0.5 }}
        >
          <List.Leading>
            <Papicons name={"Grades"} fill={theme.colors.text} opacity={0.7} />
          </List.Leading>
          <Typography numberOfLines={1}>
            {t("Settings_Transport_Address_School_Title")}
          </Typography>
          <Typography color={"textSecondary"} numberOfLines={1}>
            {formatAddress(transport?.schoolAddress)}
          </Typography>
          <List.Trailing>
            <Papicons
              name={"ChevronRight"}
              fill={theme.colors.text}
              opacity={0.5}
            />
          </List.Trailing>
        </List.Item>
      </List.Section>
      <List.View style={{ marginVertical: 10 }}>
        <Typography variant={"caption"} color={"textSecondary"}>
          {t("Settings_Transport_Address_Description")}
        </Typography>
      </List.View>

      <List.SectionTitle>
        <List.Label>{t("Settings_Transport_Itinerary_Title")}</List.Label>
      </List.SectionTitle>
      <List.Section id="transport-itinerary">
        <List.Item
          onPress={() => {
            if (!transportEnabled) { return; }
            const current = transport?.arrivalMargin ?? DEFAULT_ARRIVAL_MARGIN;
            const next = MARGINS[(MARGINS.indexOf(current) + 1) % MARGINS.length];
            accountStore.setTransportOptions({ arrivalMargin: next });
          }}
          style={{ opacity: transportEnabled ? 1 : 0.5 }}
        >
          <List.Leading>
            <Papicons name={"Clock"} fill={theme.colors.text} opacity={0.7} />
          </List.Leading>
          <Typography numberOfLines={1}>
            {t("Settings_Transport_Margin_Title")}
          </Typography>
          <Typography color={"textSecondary"} numberOfLines={2}>
            {t("Settings_Transport_Margin_Description")}
          </Typography>
          <List.Trailing>
            <Typography variant={"title"} color={"#E8901C"}>
              {`${transport?.arrivalMargin ?? DEFAULT_ARRIVAL_MARGIN} min`}
            </Typography>
          </List.Trailing>
        </List.Item>
        <List.Item style={{ opacity: transportEnabled ? 1 : 0.5 }}>
          <List.Leading>
            <Papicons name={"Password"} fill={theme.colors.text} opacity={0.7} />
          </List.Leading>
          <Typography numberOfLines={1}>
            {t("Settings_Transport_Key_Title")}
          </Typography>
          <TextInput
            editable={transportEnabled}
            defaultValue={transport?.apiKey ?? ""}
            placeholder={process.env.EXPO_PUBLIC_NAVITIA_TOKEN ? t("Settings_Transport_Key_Default") : t("Settings_Transport_Key_Placeholder")}
            placeholderTextColor={theme.colors.text + "60"}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            onEndEditing={e => accountStore.setTransportOptions({ apiKey: e.nativeEvent.text.trim() || undefined })}
            style={{ color: theme.colors.text, fontSize: 15, fontFamily: "medium", paddingVertical: 2 }}
          />
        </List.Item>
      </List.Section>
      <List.View style={{ marginVertical: 10 }}>
        <Typography variant={"caption"} color={"textSecondary"}>
          {t("Settings_Transport_Key_Description")}
        </Typography>
      </List.View>

      <List.SectionTitle>
        <List.Label>
          {t("Settings_Transport_Default_Application_Title")}
        </List.Label>
      </List.SectionTitle>
      <List.Section>
        {AvailableTransportServices.map(service => (
          <List.Item
            onPress={() => {
              if (transportEnabled) {
                accountStore.setTransportService(service.id);
              }
            }}
            key={service.id}
            style={{ opacity: transportEnabled ? 1 : 0.5 }}
          >
            <List.Leading>
              <Image
                source={service.icon}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 16,
                }}
              />
            </List.Leading>
            {(transport?.defaultApp ?? "google_maps") === service.id && (
              <List.Trailing>
                <Papicons name={"Check"} fill={"#E8901C"} />
              </List.Trailing>
            )}
            <Typography numberOfLines={1} variant={"title"}>
              {service.name}
            </Typography>
          </List.Item>
        ))}
      </List.Section>
      <List.View>
        <Modal
          presentationStyle={"pageSheet"}
          visible={showAddressSelect}
          allowSwipeDismissal={true}
          onRequestClose={() => setShowAddressSelect(false)}
          animationType={"slide"}
        >
          <AddressModal
            canUseCurrentLocation={addressSelectCanBeCurrentLocation}
            onCancel={() => setShowAddressSelect(false)}
            onConfirm={(item: TransportAddress) => {
              if (addressSelectCanBeCurrentLocation) {
                // Home
                accountStore.setTransportHomeAddress(item);
              } else {
                // School
                accountStore.setTransportSchoolAddress(item);
              }
              setShowAddressSelect(false);
            }}
          />
        </Modal>
      </List.View>
    </List>
  );
}
