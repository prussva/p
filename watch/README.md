# Apple Watch app

SwiftUI watchOS companion for Papillon. Same tabs as the phone app (Accueil, Calendrier, Tâches, Notes, Menu, Cartes) and the
same card style (tinted gradient, 6 pt bar, SN Pro). Data comes from the iPhone: `utils/watch/syncWatch.ts` builds a JSON
snapshot and `modules/papillon-watch` hands it to WatchConnectivity as an application context. The watch keeps the last
snapshot, so it works offline.

> Written without a compiler/Xcode in reach: **expect to fix small compile errors on the first build.**

## Add the target (one time, in Xcode)

1. `npm install`, then `npx expo prebuild --platform ios` if `ios/Pods` is missing; open `ios/Papillon.xcworkspace`.
2. **File ▸ New ▸ Target ▸ watchOS ▸ App** — name `PapillonWatch`, *Watch App for Existing iOS App*, interface SwiftUI,
   bundle id `xyz.getpapillon.ios.watchkitapp` (your own id when you rename the app).
3. Delete the template `ContentView.swift` / `…App.swift` Xcode generated, then drag everything in `watch/PapillonWatch`
   (`*.swift`, `Views/`, `Fonts/`) into the new target (tick *Copy items if needed* and the watch target membership).
4. Fonts: for each `Fonts/*.ttf` make sure *Target Membership* = PapillonWatch (they are registered at launch in `Theme.swift`).
5. Deployment target watchOS 10+. Run the iOS scheme on the phone first (it has to open once), then the watch scheme.

## Data flow

```
Home screen / pull-to-refresh ──► syncWatch()  ──► PapillonWatch.send(json)  ──► WCSession.updateApplicationContext
                                                                                    │
                                              WatchStore (UserDefaults cache) ◄─────┘ ──► SwiftUI views
```

Snapshot schema: `WatchSnapshot` in `utils/watch/syncWatch.ts` ⇄ `Models.swift`.

## Départ (transports)

The phone sends the next home ↔ school trip in `snapshot.transit` (see `utils/watch/syncWatch.ts`).
The watch shows it on Accueil and in its own "Départ" tab (`Views/TransitView.swift`). Add that file to the watch target.

## Complications (WidgetKit)

`PapillonWatchWidgets/` is a watchOS Widget Extension: Départ, Prochain cours, Moyenne,
for the rectangular, circular, inline and corner slots of the watch faces.

1. File › New › Target › watchOS › Widget Extension, name it `PapillonWatchWidgets`, embed it in the watch app.
2. Replace its generated Swift file with `PapillonWatchWidgets/PapillonWatchWidgets.swift`.
3. Add `PapillonWatch/Models.swift`, `Theme.swift` and `SharedSnapshot.swift` to the extension target too.
4. Give both targets the App Group `group.xyz.getpapillon.ios.watch` (Signing & Capabilities).
