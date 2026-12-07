# Передача проекта другому ИИ-ассистенту

Прочитай этот файл целиком, прежде чем что-то менять. Если чего-то нет в этом
документе, смотри код: он здесь главный источник правды.

## 0. Где остановились (7 декабря 2026, вечер) — начни отсюда

- Проект лежит у пользователя на Mac в `~/Downloads/p`. Это распакованный архив, **не git-клон**.
  Свежий код: GitHub `prussva/p`, ветка `claude/papillon-ios-watchos-app-2oowzs`.
- Ключ Cerebras уже сохранён в `~/Downloads/p/.env.local` через `npm run set-ai-key`. Не трогай и не показывай его.
- **Сейчас всё блокирует заполненный диск**: `npm install` падает с `ENOSPC: no space left on device`.
  1. Сначала освободи место:
     - покажи, что занимает больше всего: `df -h /`, затем `du -sh ~/* ~/Library/* 2>/dev/null | sort -h | tail -20`;
     - удали кэши (`~/.npm/_cacache`, `~/Library/Caches/*`, `brew cleanup -s`);
     - пользователь хочет удалить игру **War Thunder** (Steam или `/Applications`, плюс `~/Library/Application Support/WarThunder`, `~/Library/Application Support/Gaijin`);
     - важно: в zsh шаблон без совпадений останавливает всю команду, поэтому сначала `setopt nullglob`;
     - перед удалением чего-то кроме кэшей и игры спроси пользователя.
  2. Для Xcode нужно примерно 30–40 ГБ свободно. Проверь, установлен ли он (`xcode-select -p`, `ls /Applications | grep -i xcode`).
  3. Потом выполни сборку (раздел 5), читай ошибки сам и чини.
- Пользователю неудобно копировать вывод терминала: запускай команды и смотри вывод сам.

## 1. Что это

Форк **Papillon** (школьное приложение для Pronote, EcoleDirecte и др., лицензия GPL-3.0).
К нему добавлены:
- приложение для **Apple Watch** с компликациями;
- меню столовой;
- маршрут до школы на общественном транспорте;
- раздел **Manuels**: учебники, ответы ученика и ИИ-помощь.

- Репозиторий: `prussva/p`, ветка `claude/papillon-ios-watchos-app-2oowzs`.
- Стек: Expo SDK 58, React Native 0.88, expo-router, zustand + MMKV, i18next.
- Watch: SwiftUI, watchOS 10+, WidgetKit.
- Пользователь пишет по-русски, а интерфейс приложения на французском (основной) и английском.
- У пользователя MacBook Air, Homebrew, Node/npm, iPhone на iOS 27.

## 2. Правила, которые нельзя нарушать

1. **Дизайн 1:1 как в Papillon.** Пользователь резко против «ИИ-шного» дизайна.
   - Новые экраны собирай только из компонентов Papillon: `ui/new/List`
     (`List.Section`, `.SectionTitle`, `.Item`, `.Leading`, `.Trailing`, `.View`),
     `Typography`, `TabHeader`/`TabHeaderTitle`, `ChipButton`, `Icon`,
     иконки `@getpapillon/papicons`, `adjust(color, p)`.
   - Токены: primary `#29947A`; карточка курса radius 25 с полосой 6px; карточка задания radius 20;
     виджеты главной radius 25; кнопки в шапке главной — PNG из `assets/shaded_icons`.
   - Перед новым экраном найди похожий экран Papillon и повтори его структуру.
2. **Никаких ключей в коде и в git.**
   - Ключ Cerebras берётся из защищённого хранилища (expo-secure-store) или из `.env.local`
     (переменная `EXPO_PUBLIC_CEREBRAS_KEY`, файл в .gitignore).
   - Не проси пользователя вставлять ключ в чат.
3. **Не добавлять книгу учителя или готовые ответы издательства** (Nathan, «Terre des lettres»).
   Это защищённый материал. Не собирать учебник «по кускам» из интернета и не создавать учительские аккаунты.
   Ответы делает ИИ по тексту, который ученик сам сфотографировал (см. раздел 4).
4. Это GPL-форк: сохраняй `LICENSE` и авторство Papillon.

## 3. Карта кода (что добавлено поверх Papillon)

| Что | Где |
|---|---|
| Меню столовой | `app/(features)/menu.tsx` |
| Транспорт: типы, Navitia, план поездки | `services/transit/types.ts`, `services/transit/navitia.ts`, `utils/transit/plan.ts`, `utils/transit/openMaps.ts` |
| Транспорт: UI | `components/Transit.tsx` (строка «Partez à HH:MM» в расписании), `components/transit/LineBadge.tsx`, `components/transit/JourneyTimeline.tsx`, `app/(modals)/transit.tsx` (карта + маршрут), настройки в `app/(settings)/transport.tsx` |
| Транспорт: хранилище | `stores/account/types.ts` (`TransportStorage.apiKey`, `arrivalMargin`), токен Navitia: настройки или `EXPO_PUBLIC_NAVITIA_TOKEN` |
| Manuels: каталог | `constants/manuals.ts` (`SCHOOL_LEVELS`, `MANUAL_CATALOGUE`) |
| Manuels: хранилище | `stores/manuals/index.ts` (`useManualsStore`: level, manuals, answers) |
| Manuels: разбор «p. 143 ex 3» из домашки | `utils/manuals/refs.ts` (`findManualRefs`, `formatRef`, `subjectMatches`) |
| Manuels: экраны | `app/(features)/(manuals)/manuals.tsx` (список, выбор класса), `app/(features)/(manuals)/manual.tsx` (учебник, «Pages à faire», «Mes réponses», окно ответа) |
| Manuels: обложка | `components/manuals/ManualCover.tsx` (нарисованная, без картинок издательства) |
| ИИ «Aide» | `utils/ai/assistant.ts` (запрос к Cerebras, 3 режима), `components/manuals/AiHelpSheet.tsx` (окно: скан страницы, режимы, ключ) |
| Кнопка Manuels на главной | `app/(tabs)/index/atoms/HomeHeader.tsx` (`manualsCount`), иконка `assets/shaded_icons/manuals@3x.png` |
| Регистрация экранов | `components/RootNavigator.tsx` |
| Тексты | `locales/fr.json`, `locales/en.json` (ключи `Manuals_*`, `Manuals_Ai_*`, `Settings_Transport_*`) |
| Мост телефон → часы | `modules/papillon-watch` (Expo-модуль, WatchConnectivity), `utils/watch/syncWatch.ts` (собирает JSON-снимок: расписание, домашка, оценки, меню, карты столовой, транспорт) |
| Приложение для часов | `watch/PapillonWatch/` (`Models.swift`, `WatchStore.swift`, `SharedSnapshot.swift`, `Theme.swift`, `Views/*`) |
| Компликации | `watch/PapillonWatchWidgets/PapillonWatchWidgets.swift` |
| Инструкция по часам | `watch/README.md` |
| Скрипт ключа | `scripts/set-ai-key.sh` → `npm run set-ai-key` |
| Старый прототип (не используется) | `Morpho/` — пользователь отверг этот дизайн, не опирайся на него |

## 4. Как работает «Aide» (ИИ в Manuels)

- Путь в приложении: Manuels → учебник → упражнение → кнопка **Aide**.
- **Scanner la page / Choisir une photo**: фото → `@react-native-ml-kit/text-recognition` (распознавание на устройстве) → текст в поле «Énoncé».
- Режимы (`HelpMode` в `utils/ai/assistant.ts`):
  - `answer` — готовые ответы по пунктам + «Pourquoi :»;
  - `check` (Corriger) — проверка ответа ученика ✅/⚠️/❌, исправление, оценка /20;
  - `explain` — объяснение метода.
- API: `POST https://api.cerebras.ai/v1/chat/completions` (формат OpenAI), модель по умолчанию `gpt-oss-120b`. Модель меняется в приложении («Clé et modèle»).
- Ключ: сначала SecureStore (`papillon.ai.key`), потом `process.env.EXPO_PUBLIC_CEREBRAS_KEY`.
- «Ajouter à ma réponse» дописывает результат в черновик ответа (хранится в `useManualsStore.answers`).

## 5. Сборка на Mac (здесь пользователь сейчас застрял)

```bash
cd ~/Downloads/p           # или где лежит проект
npm run set-ai-key         # один раз: сохраняет ключ в .env.local
npm install                # .npmrc уже содержит legacy-peer-deps=true
npx expo prebuild --platform ios
npx expo run:ios --device  # выбрать iPhone
```

Известные проблемы и решения:
- `ERESOLVE ... @expo/ui` при `npm install` → нужен `--legacy-peer-deps`. Он уже прописан в `.npmrc`; в старом архиве `.npmrc` нет, тогда добавь флаг вручную.
- `Cannot determine the project's Expo SDK version` → значит, `npm install` не прошёл; смотри его ошибку.
- `xcrun` / `xcodebuild` / `CommandLineTools` → установить Xcode из App Store, открыть один раз, затем `sudo xcode-select -s /Applications/Xcode.app`.
- Ошибки CocoaPods / `pod` → `brew install cocoapods`, потом снова `npx expo prebuild --platform ios`.
- Ошибки подписи (Signing / Team / provisioning) → открыть `ios/Papillon.xcworkspace`, в Signing & Capabilities выбрать свой Apple ID (Personal Team), при необходимости сменить Bundle Identifier на уникальный.
- iPhone: включить «Режим разработчика» (Настройки → Конфиденциальность и безопасность), после первой установки доверить разработчику (Настройки → Основные → VPN и управление устройством).
- react-native-maps на iOS использует Apple Maps, ключ не нужен.
- ML Kit нужна нативная сборка (`prebuild`), в Expo Go не работает.
- Часы и компликации добавляются в Xcode вручную по `watch/README.md`: таргет watchOS App, Widget Extension, App Group `group.xyz.getpapillon.ios.watch` у обоих таргетов.

Ничего из этого ещё ни разу не собиралось: в облачной сессии не было Xcode.
- Проверено только: синтаксис TypeScript, парсеры (`findManualRefs`, Navitia `parseJourneys`), сборка запроса к ИИ на поддельном `fetch`.
- Скорее всего, будут ошибки компиляции TypeScript или Swift: исправляй их по сообщениям.
- Полную проверку типов можно запустить после `npm install`: `npx tsc --noEmit`.

## 6. Что не сделано / идеи (по приоритету пользователя)

1. Довести сборку на iPhone до рабочего состояния (сейчас главное).
2. Собрать и проверить часы и компликации в Xcode.
3. Отложено пользователем:
   - 3D-маскот-шар;
   - Messagerie;
   - виджеты iOS, Live Activity для «Départ»;
   - симулятор оценок, отсчёт до каникул;
   - бронирование Turboself, напоминания, Siri.
4. Возможно: кнопка, чтобы прикреплять корригé, которые учитель сам раздал (фото → текст → сохранить к странице).

## 7. Как работать с пользователем

- Отвечай по-русски, коротко, с готовыми командами для копирования.
- Пользователь не программист: давай команды целиком, без заглушек вроде `путь/к/папке` (он вставит их буквально).
- Просит скрин или текст ошибки, если что-то «не работает», и называет точные строки, на которые смотреть.
- В другой раскладке («ybrfr» = «никак») — это просто русский на английской раскладке.
