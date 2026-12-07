import { Papicons } from '@getpapillon/papicons'
import { router } from 'expo-router'
import { useTheme } from 'expo-router/react-navigation'
import { t } from 'i18next'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Platform, RefreshControl, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { getWeekRangeForDate } from '@/database/useCanteen'
import { allowAllAuthRetries } from '@/services/auth/coordinator'
import { getManager, subscribeManagerUpdate } from '@/services/shared'
import type { CanteenMenu, Food, Meal } from '@/services/shared/canteen'
import Calendar, { CalendarRef } from '@/ui/components/Calendar'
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

const COURSES: { key: CourseKey; label: string; icon: string; emoji: string }[] = [
  { key: 'entry', label: 'Menu_Course_Entry', icon: 'Apple', emoji: '🥗' },
  { key: 'main', label: 'Menu_Course_Main', icon: 'Cutlery', emoji: '🍽️' },
  { key: 'side', label: 'Menu_Course_Side', icon: 'Cutlery', emoji: '🍚' },
  { key: 'cheese', label: 'Menu_Course_Cheese', icon: 'Star', emoji: '🧀' },
  { key: 'dessert', label: 'Menu_Course_Dessert', icon: 'Heart', emoji: '🍰' },
  { key: 'drink', label: 'Menu_Course_Drink', icon: 'Sun', emoji: '🥤' },
]

// Dish name → emoji, the way subjects get one. First match wins; the course's emoji otherwise.
const DISH_EMOJIS: [RegExp, string][] = [
  [/poulet|volaille|dinde|nugget/i, '🍗'], [/poisson|colin|cabillaud|saumon|thon|merlu|lieu/i, '🐟'],
  [/b(oe|œ)uf|steak|bourguignon|viande|porc|r[oô]ti|saucisse|jambon/i, '🥩'], [/p[aâ]tes|spaghetti|lasagne|macaroni|tortellini|penne/i, '🍝'],
  [/pizza/i, '🍕'], [/burger/i, '🍔'], [/frites/i, '🍟'], [/riz|pilaf/i, '🍚'], [/pur[ée]e|pomme(s)? de terre|gratin/i, '🥔'],
  [/haricot|petits? pois|flageolet|lentille/i, '🫛'], [/carotte/i, '🥕'], [/tomate/i, '🍅'], [/salade|crudit|concombre|betterave/i, '🥗'],
  [/soupe|potage|velout/i, '🍲'], [/(oe|œ)uf|omelette/i, '🥚'], [/yaourt|fromage blanc|petit suisse/i, '🥛'],
  [/fromage|camembert|emmental|comt[ée]|brie|chèvre|chevre/i, '🧀'], [/tarte/i, '🥧'], [/g[aâ]teau|cake|brownie|muffin/i, '🍰'],
  [/compote|pomme/i, '🍎'], [/banane/i, '🍌'], [/orange|cl[ée]mentine|mandarine/i, '🍊'], [/fruit|poire|kiwi|raisin/i, '🍐'],
  [/glace|sorbet/i, '🍨'], [/cr[eè]me|flan|mousse|liégeois/i, '🍮'], [/pain|baguette/i, '🥖'], [/eau|jus|lait/i, '🥤'],
]
const dishEmoji = (name: string, fallback: string) => DISH_EMOJIS.find(([re]) => re.test(name))?.[1] ?? fallback

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** Two-way segmented control, in the look of the native iOS one. */
const Segmented = ({ options, selected, onSelect }: { options: string[]; selected: number; onSelect: (i: number) => void }) => {
  const { colors, dark } = useTheme()
  return (
    <Stack direction='horizontal' radius={100} padding={3} backgroundColor={dark ? 'rgba(118,118,128,0.24)' : 'rgba(118,118,128,0.12)'}>
      {options.map((label, i) => (
        <View key={label} style={{ flex: 1 }}>
          <ListTouchable onPress={() => onSelect(i)}>
            <Stack
              hAlign='center'
              vAlign='center'
              radius={100}
              padding={[0, 7]}
              backgroundColor={i === selected ? (dark ? '#636366' : '#FFFFFF') : undefined}
              noShadow={i !== selected}
            >
              <Typography variant='body2' weight={i === selected ? 'semibold' : 'medium'} color={colors.text}>{label}</Typography>
            </Stack>
          </ListTouchable>
        </View>
      ))}
    </Stack>
  )
}

const Allergens = ({ allergens }: { allergens?: string[] }) => {
  const { dark } = useTheme()
  if (!allergens?.length) { return null }
  const color = adjust(ALLERGEN_COLOR, dark ? 0.35 : -0.25)
  return (
    <Stack direction='horizontal' gap={5} hAlign='center' style={{ marginTop: 2 }}>
      <Icon papicon size={15} fill={color}>
        <Papicons name='AlertTriangle' />
      </Icon>
      <Typography variant='body2' weight='semibold' color={color} style={{ flex: 1 }} numberOfLines={2}>
        {allergens.join(' · ')}
      </Typography>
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

  const calendarRef = useRef<CalendarRef>(null)
  const week = useMemo(() => getWeekRangeForDate(date), [date])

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
      <Calendar
        ref={calendarRef}
        date={date}
        onDateChange={setDate}
        color={colors.primary}
      />

      <TabHeader
        showAndroidBackButton
        modal
        onHeightChanged={setHeaderHeight}
        title={
          <TabHeaderTitle
            color={colors.primary}
            leading={t('Home_Menu_Button_Title')}
            subtitle={date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            chevron
            loading={loading}
            onPress={() => calendarRef.current?.toggle()}
          />
        }
        bottom={
          <View style={{ paddingHorizontal: 16, paddingBottom: 8, width: '100%' }}>
            <Segmented
              options={[t('Menu_Lunch'), t('Menu_Dinner')]}
              selected={meal === 'lunch' ? 0 : 1}
              onSelect={i => setMeal(i === 0 ? 'lunch' : 'dinner')}
            />
          </View>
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
              <Icon opacity={0.5} size={20}>
                <Papicons name={section.icon} />
              </Icon>
              <Typography variant='body1' weight='semibold' color='textSecondary' style={{ flex: 1 }}>
                {t(section.label)}
              </Typography>
              <Typography variant='title' weight='medium' color='textSecondary'>
                {section.foods.length}
              </Typography>
            </List.SectionTitle>
            {section.foods.map((food, i) => (
              <List.Item key={`${section.key}-${i}-${food.name}`}>
                <List.Leading>
                  <Text style={{ fontSize: 26 }}>{dishEmoji(food.name, section.emoji)}</Text>
                </List.Leading>
                <Typography variant='title'>{food.name}</Typography>
                <Allergens allergens={food.allergens} />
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
