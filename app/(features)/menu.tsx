import { Papicons } from '@getpapillon/papicons'
import { router } from 'expo-router'
import { useTheme } from 'expo-router/react-navigation'
import { t } from 'i18next'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Platform, RefreshControl, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { getWeekRangeForDate } from '@/database/useCanteen'
import { allowAllAuthRetries } from '@/services/auth/coordinator'
import { getManager, subscribeManagerUpdate } from '@/services/shared'
import type { CanteenMenu, Food, Meal } from '@/services/shared/canteen'
import ChipButton from '@/ui/components/ChipButton'
import { Dynamic } from '@/ui/components/Dynamic'
import Icon from '@/ui/components/Icon'
import MainTabErrorBoundary from '@/ui/components/MainTabErrorBoundary'
import SafeHorizontalView from '@/ui/components/SafeHorizontalView'
import Stack from '@/ui/components/Stack'
import TabHeader from '@/ui/components/TabHeader'
import TabHeaderTitle from '@/ui/components/TabHeaderTitle'
import Typography from '@/ui/components/Typography'
import List, { ListTouchable } from '@/ui/new/List'
import { PapillonAppearIn, PapillonAppearOut } from '@/ui/utils/Transition'
import adjust from '@/utils/adjustColor'
import { warn } from '@/utils/logger/logger'

type MealKind = 'lunch' | 'dinner'
type CourseKey = 'entry' | 'main' | 'side' | 'cheese' | 'dessert' | 'drink'

const ALLERGEN_COLOR = '#E8901C'

const COURSES: { key: CourseKey; label: string; icon: string }[] = [
  { key: 'entry', label: 'Menu_Course_Entry', icon: 'Apple' },
  { key: 'main', label: 'Menu_Course_Main', icon: 'Cutlery' },
  { key: 'side', label: 'Menu_Course_Side', icon: 'Cutlery' },
  { key: 'cheese', label: 'Menu_Course_Cheese', icon: 'Sparkles' },
  { key: 'dessert', label: 'Menu_Course_Dessert', icon: 'Sparkles' },
  { key: 'drink', label: 'Menu_Course_Drink', icon: 'Sun' },
]

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** Pastille de jour / de service, même style que les sélecteurs de Papillon. */
const Pill = ({ selected, onPress, children, dot }: { selected: boolean; onPress: () => void; children: React.ReactNode; dot?: boolean }) => {
  const { colors } = useTheme()
  return (
    <ListTouchable onPress={onPress}>
      <Stack
        hAlign='center'
        vAlign='center'
        padding={[14, 8]}
        radius={300}
        backgroundColor={selected ? colors.primary : colors.card}
        style={{ borderWidth: selected ? 0 : 1, borderColor: colors.text + '18' }}
      >
        {children}
        {dot && (
          <View
            style={{
              width: 5,
              height: 5,
              borderRadius: 3,
              marginTop: 2,
              backgroundColor: selected ? '#fff' : ALLERGEN_COLOR,
            }}
          />
        )}
      </Stack>
    </ListTouchable>
  )
}

const AllergenChips = ({ allergens }: { allergens?: string[] }) => {
  const { dark } = useTheme()
  if (!allergens?.length) { return null }
  const color = adjust(ALLERGEN_COLOR, dark ? 0.3 : -0.3)
  return (
    <Stack direction='horizontal' gap={6} style={{ flexWrap: 'wrap', marginTop: 4 }}>
      {allergens.map(a => (
        <Stack key={a} padding={[10, 3]} radius={10} backgroundColor={ALLERGEN_COLOR + '22'}>
          <Typography variant='caption' weight='semibold' color={color}>{a}</Typography>
        </Stack>
      ))}
    </Stack>
  )
}

const MenuView = () => {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const bottomTabBarHeight = insets.bottom + 16

  const [headerHeight, setHeaderHeight] = useState(0)
  const [date, setDate] = useState(() => new Date())
  const [meal, setMeal] = useState<MealKind>('lunch')
  const [menus, setMenus] = useState<CanteenMenu[]>([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const week = useMemo(() => getWeekRangeForDate(date), [date])
  const weekDays = useMemo(
    () => Array.from({ length: 5 }, (_, i) => {
      const d = new Date(week.start)
      d.setDate(d.getDate() + i)
      return d
    }),
    [week.start]
  )

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const manager = getManager()
      if (!manager) { return }
      setMenus(await manager.getWeeklyCanteenMenu(week.start))
    } catch (e) {
      warn(`Error fetching canteen menu: ${String(e)}`)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [week.start])

  useEffect(() => {
    void load()
    const unsubscribe = subscribeManagerUpdate(() => { void load() })
    return () => unsubscribe()
  }, [load])

  const current = menus.find(m => sameDay(new Date(m.date), date))
  const currentMeal: Meal | undefined = current?.[meal]

  const sections = COURSES
    .map(c => ({ ...c, foods: (currentMeal?.[c.key] ?? []) as Food[] }))
    .filter(c => c.foods.length > 0)

  return (
    <>
      <TabHeader
        showAndroidBackButton
        modal
        onHeightChanged={setHeaderHeight}
        title={
          <TabHeaderTitle
            color={colors.primary}
            leading={t('Home_Menu_Button_Title')}
            subtitle={date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            chevron={false}
            loading={loading}
          />
        }
        bottom={
          <Stack gap={8} style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
            <Stack direction='horizontal' gap={6}>
              {weekDays.map(d => (
                <View key={d.toISOString()} style={{ flex: 1 }}>
                  <Pill
                    selected={sameDay(d, date)}
                    onPress={() => setDate(d)}
                    dot={menus.some(m => sameDay(new Date(m.date), d))}
                  >
                    <Typography variant='caption' weight='semibold' color={sameDay(d, date) ? '#FFFFFF' : 'textSecondary'}>
                      {d.toLocaleDateString(undefined, { weekday: 'short' })}
                    </Typography>
                    <Typography variant='h5' color={sameDay(d, date) ? '#FFFFFF' : 'textPrimary'}>
                      {d.getDate()}
                    </Typography>
                  </Pill>
                </View>
              ))}
            </Stack>
            <Stack direction='horizontal' gap={6}>
              <View style={{ flex: 1 }}>
                <Pill selected={meal === 'lunch'} onPress={() => setMeal('lunch')}>
                  <Typography variant='body1' weight='semibold' color={meal === 'lunch' ? '#FFFFFF' : 'textPrimary'}>{t('Menu_Lunch')}</Typography>
                </Pill>
              </View>
              <View style={{ flex: 1 }}>
                <Pill selected={meal === 'dinner'} onPress={() => setMeal('dinner')}>
                  <Typography variant='body1' weight='semibold' color={meal === 'dinner' ? '#FFFFFF' : 'textPrimary'}>{t('Menu_Dinner')}</Typography>
                </Pill>
              </View>
            </Stack>
          </Stack>
        }
        trailing={
          Platform.OS === 'ios' ? (
            <ChipButton single icon='cross' onPress={() => router.dismiss()} />
          ) : undefined
        }
      />

      <List
        style={{ flex: 1, backgroundColor: colors.overground }}
        safeHorizontalPadding={16}
        contentContainerStyle={{
          paddingTop: headerHeight,
          paddingBottom: Platform.OS === 'android' ? 16 : bottomTabBarHeight + 16,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true)
              allowAllAuthRetries()
              void load()
            }}
            progressViewOffset={headerHeight}
          />
        }
        scrollIndicatorInsets={{ top: headerHeight - insets.top }}
        ListEmptyComponent={
          <Dynamic animated key='empty-menu' entering={PapillonAppearIn} exiting={PapillonAppearOut}>
            <SafeHorizontalView base={16} style={{ width: '100%' }}>
              <Stack hAlign='center' vAlign='center' flex style={{ width: '100%', marginTop: 32 }}>
                <Icon opacity={0.5} size={32} style={{ marginBottom: 3 }}>
                  <Papicons name='Cutlery' />
                </Icon>
                <Typography variant='h4' color='textPrimary' align='center'>{t('Menu_Empty_Title')}</Typography>
                <Typography variant='body2' color='textSecondary' align='center'>{t('Menu_Empty_Description')}</Typography>
              </Stack>
            </SafeHorizontalView>
          </Dynamic>
        }
      >
        {sections.map(section => (
          <List.Section key={section.key}>
            <List.SectionTitle>
              <List.Label>{t(section.label)}</List.Label>
            </List.SectionTitle>
            {section.foods.map((food, i) => (
              <List.Item key={`${section.key}-${i}-${food.name}`}>
                <List.Leading>
                  <Icon>
                    <Papicons name={section.icon} />
                  </Icon>
                </List.Leading>
                <Typography variant='title'>{food.name}</Typography>
                <AllergenChips allergens={food.allergens} />
              </List.Item>
            ))}
          </List.Section>
        ))}
      </List>
    </>
  )
}

export default function MenuScreen() {
  return (
    <MainTabErrorBoundary>
      <MenuView />
    </MainTabErrorBoundary>
  )
}
