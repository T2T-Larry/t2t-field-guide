/* THE ONE LIST OF SCRIPTS -- every file the Field Guide loads, in load order.
   Larry, Oct 16 2026: "One tree. One code whenever possible." (This list used to live inside engine/page-scripts.js.)

   HOW TO USE
   - Add, remove or reorder a script ONLY here. Order matters: scripts run top to bottom.
   - A third item (['index','dream']) means "only these pages"; no third item means every page.
   - The second item is a note of when the file last changed; the site no longer uses it to load anything.
   - After ANY change to a script file or to this list, run:  node tools/build-bundles.js
     It joins each page's files into one download (bundles/), rewrites engine/page-scripts.js, and bumps the
     version on every page. Commit what it changes. (node tools/build-bundles.js --check says whether anything is stale.) */
module.exports=
[
  ['engine/supabase-library.js','20260913b'],
  ['engine/shared-t2t-access.js','20261215b'],
  ['engine/card-change.js','20261215c'],   // THE ONE WAY a card is changed: saves, updates every copy, announces once
  ['controls/tab-place.js','20261201f'],   // each tab remembers its own screen and board
  ['controls/popup-close.js','20261129t'],   // the ONE code every popup closes by
  ['controls/add-control.js','20261003a'],
  ['controls/on-off-switch.js','20261230a'],   // the ONE ON/OFF switch: green ON, gray OFF
  ['controls/signal-flag-core.js','20261120a'],
  ['controls/align-flags.js','20261129s'],
  ['controls/flag-counts.js','20261213d'],
  ['controls/flag-front-tap.js','20261120b'],
  ['controls/flag-face.js','20261213b'],
  ['controls/info-flag.js','20261215b'],   // the ⓘ flag: opens the card's INFO header in a popup
  ['controls/links.js','20261223a'],
  ['controls/library-ribbons.js','20261129j'],
  ['controls/feature-breakers.js','20261213b'],
  ['controls/board-list.js','20261129n'],   // a Settings list that follows a header on the board
  ['controls/card-options-list.js','20261230b'],
  ['controls/time-choices.js','20261204c'],   // each person's TIME choices, card by card
  ['controls/date-format.js','20261205a'],   // how dates look and how typed ones are read
  ['controls/card-schedule.js','20261205a'],
  ['controls/date-parts.js','20261205a'],   // the date entry field in three boxes
  ['controls/custom-dates.js','20261205c'],   // a card's own named dates
  ['controls/order-numbers.js','20261224a'],   // the PLAN and COUNT numbers on card fronts
  ['controls/order-shortcut.js','20261219c'],   // ALT-O: a card's number off or on; ALT-A: A-Z off or on
  ['controls/order-control.js','20261224a'],
  ['controls/picture-row.js','20261126i'],
  ['controls/library-selector.js','20261204b'],
  ['controls/organization-selector.js','20261206b'],   // the Organization feature: choose from CASTING > ORGANIZATIONS
  ['controls/linked-words.js','20261209b'],
  ['controls/window-drag.js','20261127zd'],
  ['controls/gear-hub.js','20261213zj'],
  ['controls/gear-board-tools.js','20261127zo'],
  ['controls/time-popups.js','20261215b'],   // DATE, CLOCK and CALENDAR: the TIME system
  ['controls/dates-popup.js','20261215b'],   // what the Dates popup holds
  ['controls/feature-view.js','20261219c'],   // VIEW: FRONT · BACK · SETTINGS, the foot of every feature popup
  ['controls/feature-place.js','20261227a'],   // each feature's popup, opened from the Gear's list or the card
  ['controls/systems-list.js','20261213zg'],   // the SYSTEMS tab in Settings
  ['controls/popup-parts.js','20261209a'],
  ['controls/feature-words.js','20261219c'],   // a feature name in CAPITALS in running text opens its popup
  ['controls/popup-about.js','20261215a'],   // each popup's one-line description, hub and lightbulb, read from the board
  ['controls/trash-system.js','20261222b'],   // every trash can: TRASH or ARCHIVE, hold to look
  ['controls/lock-rules.js','20261215b'],   // LOCK RULES: the one place screens ask what is locked
  ['controls/text-selector.js','20261209a'],
  ['controls/board-color-selector.js','20261201h'],
  ['controls/color-selector.js','20261219c'],
  ['controls/paintbrush.js','20261219d'],
  ['people-team/team-button.js','20261112b'],
  ['people-team/personnel-page.js','20261215a'],
  ['people-team/name-hub.js','20261213zi'],   // double-click your name: Personal Card hub and Sign Out
  ['controls/settings-menu.js','20261121b'],
  ['people-team/member-identity.js','20261206c'],
  ['controls/shortcuts-list.js','20261127c'],
  ['people-team/id-band.js','20261226a'],
  ['people-team/screen-history.js','20261230a'],   // the one RETURN history
  ['controls/card-order.js','20261215b'],
  ['controls/one-sentence-cards.js','20261214w'],   // Dec 11 2026: one sentence per card -- loads before the card inputs that use it
  ['controls/card-duplicate.js','20261129p'],
  ['controls/board-type-card.js','20261219b'],
  ['people-team/id-band-controls.js','20261230f'],
  ['people-team/keep-lost-details.js','20261129s'],
  ['controls/card-kind-switch.js','20261205b'],
  ['people-team/id-band-moves.js','20261228a'],
  ['plans-and-tasks/plan-container.js','20261113a'],
  ['controls/linked-homes.js','20270101a'],
  ['controls/subject-look.js','20270101a'],
  ['controls/header-rule.js','20261212h'],
  ['controls/header-subber-toggle.js','20261121a'],
  ['controls/subject-star.js','20261216d'],   // the star after SUBJECT on a task card
  ['engine/header-data.js','20261206d'],
  ['controls/text-fit.js','20261120a'],
  ['controls/auto-grow-field.js','20261106a'],
  ['controls/subject-contents-keys.js','20261129a'],
  ['controls/my-words.js','20261113a'],
  ['controls/glow.js','20261106c'],
  ['drawer/backpack.js','20261206c'],
  ['people-team/board-presence.js','20261218a'],   // who else has this topic open (initials)
  ['people-team/invitations.js','20261129s'],
  ['briefing-board/styles.js','20261208q'],
  ['briefing-board/screens.js','20261213zc'],
  ['briefing-board/card.js','20261211b'],
  ['briefing-board/card-gear.js','20261126p'],
  ['briefing-board/signal-flags.js','20261211c'],
  ['briefing-board/master.js','20261223a'],
  ['maps-and-library/topic-pyramid.js','20261230i'],
  ['briefing-board/master-navigation.js','20261223a'],
  ['people-team/cast-pick-list.js','20261112b'],
  ['people-team/cast-roster.js','20261129s'],
  ['briefing-board/operations.js','20261211x'],
  ['briefing-board/live-refresh.js','20261025a'],
  ['briefing-board/board.js','20261201g'],
  ['briefing-board/public-api.js','20261215b'],
  ['storyboard/sea-of-ideas-cluster-groups.js','20261113a'],
  ['controls/lasso-select.js','20261129s'],
  ['controls/lasso-adapters.js','20261029b'],
  ['maps-and-library/traveler-map.js','20261009a'],
  ['maps-and-library/developer-map-looking-glass.js','20261009a'],
  ['storyboard/idea-capture.js','20261214w'],
  ['maps-and-library/journal-data.js','20261205a'],
  ['maps-and-library/notebook-open.js','20261205a'],
  ['storyboard/idea-media-shared.js','20261214w'],
  ['plans-and-tasks/task-marker.js','20261129s'],
  ['plans-and-tasks/plan-step-marker.js','20261208r'],
  ['storyboard/idea-storyboard-saved-copy.js','20261127zl'],
  ['storyboard/idea-storyboard-screens.js','20261213s'],
  ['storyboard/idea-storyboard-screen-markup.js','20261226a'],
  ['plans-and-tasks/needs-plan-goals.js','20261120n'],
  ['storyboard/card-drag-and-drop.js','20261207g'],
  ['storyboard/idea-storyboard-board-columns.js','20261230a'],
  ['controls/card-line.js','20261208u'],
  ['storyboard/idea-storyboard-shared.js','20261211b'],
  ['storyboard/idea-storyboard-signal-flags.js','20261211x'],
  ['storyboard/idea-storyboard-people.js','20261211x'],
  ['storyboard/idea-storyboard-cluster.js','20261205z'],
  ['storyboard/story-board-template.js','20261228a'],
  ['storyboard/idea-storyboard-navigation.js','20261223a'],
  ['storyboard/idea-storyboard-plan-and-story-boards.js','20261228a'],
  ['storyboard/idea-storyboard-project-hub-and-switcher.js','20261216a'],
  ['briefing-board/board-canvas-camera.js','20261031a'],
  ['storyboard/idea-storyboard-tiles.js','20261230a'],
  ['storyboard/idea-storyboard-header.js','20261212h'],
  ['storyboard/idea-storyboard-drag-with-arrows.js','20261016a'],
  ['storyboard/idea-storyboard-lasso.js','20261109a'],
  ['maps-and-library/document-decomposition.js','20261129t'],
  ['controls/card-keys.js','20261226a'],   // Ctrl+X, C, V, Y on cards; Delete on the Briefing Board
  ['briefing-board/card-back-style.js','20261213a'],
  ['briefing-board/card-back-options.js','20261129s'],
  ['briefing-board/card-back-fixed-rows.js','20261227a'],
  ['briefing-board/card-go-there.js','20261111a'],
  ['briefing-board/creative-process-badge.js','20261129s'],
  ['briefing-board/card-type-checklists.js','20261024b'],
  ['storyboard/note-hub.js','20261129s'],
  ['storyboard/idea-storyboard-notes-back.js','20261215b'],
  ['storyboard/idea-card-schedule.js','20261211a'],
  ['storyboard/idea-storyboard-card-detail.js','20261230e'],
  ['controls/card-back-to-topic.js','20261223a'],   // double click a header's card back = open it as TOPIC, like ALT-T
  ['storyboard/new-card-door.js','20261215b'],
  ['storyboard/idea-storyboard-startup.js','20261127b'],
  ['people-team/sea-of-ideas-id-band.js','20261214w',['index', 'dream']],
  ['engine/sea-catalyst-tray.js','20261217p',['index', 'dream']],
  ['engine/wish-tank.js','20261214w'],   // Dec 14 2026: the Wish Tank (hearted ideas of the Sea)
  ['engine/session.js','20261217p'],
  ['maps-and-library/focus-front-door.js','20261120n',['index']],
  ['maps-and-library/story-reader.js','20260903a',['index']],
  ['drawer/gems.js','20261129s'],
  ['controls/drag-engine.js','20261129s'],
  ['drawer/drawer-style.js','20261113a'],
  ['engine/desktop-style.js','20261127x'],
  ['drawer/drawer-surprise-tray.js','20261113a'],
  ['maps-and-library/library-readonly.js','20261226a'],
  ['maps-and-library/library-catalog.js','20261129t'],
  ['drawer/drawer-system.js','20261212f'],
  ['storyboard/story-layout-core.js','20261213s'],   // STORY screens: drawing, saving, SHOW
  ['storyboard/story-layout-editor.js','20261228a'],   // the LAYOUT board
  ['storyboard/story-board-view.js','20261229a'],   // the STORY board: the story, its headers below
  ['storyboard/story-content.js','20261228b'],   // PRESENTATION built from CONTENT
  ['storyboard/story-hub.js','20261228a'],   // more than one story on a topic
  ['engine/intro-story.js','20261217p'],
  ['engine/t2t-hub-screen.js','20261217p'],
  ['engine/desktop-screen.js','20261205j'],
  ['engine/tv-frame.js','20261129s'],
  ['controls/screen-fit.js','20261107a'],
  ['drawer/bookmarks.js','20261129s'],
  ['engine/update-watcher.js','20261101i'],
  ['engine/dream-page-screens.js','20261215a',['dream']],   // the Dream page's screen setup, moved out of dream.html; keep it LAST
];
