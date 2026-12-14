/* One shared script list for every phase page (index, dream, believe, dare, journey).
   Larry, Oct 16 2026: "One tree. One code whenever possible." Each page used to keep its own
   hand-copied list of script tags, so a new feature could be added to some pages and forgotten
   on others (screen-fit.js once missing from believe/dare/journey; six files were stale on
   dream/believe/dare/journey on Oct 16).

   HOW TO USE
   - Add or remove a script, or bump a version, ONLY in the list below. Order matters: scripts
     load top to bottom, exactly as the old tags did.
   - A third item (['index','dream']) means "only these pages"; no third item means every page.
   - Each page loads this file with: <script src="engine/page-scripts.js" data-page="dream"></script>
     (it must sit in the <head>, where the old script tags were). */
(function(){
  var page=(document.currentScript&&document.currentScript.getAttribute('data-page'))||'';
  var LIST=[
  ['engine/supabase-library.js','20260913b'],
  ['engine/shared-t2t-access.js','20261010a'],
  ['controls/tab-place.js','20261201f'],   // each tab remembers its own screen and board
  ['controls/popup-close.js','20261129t'],   // the ONE code every popup closes by
  ['controls/add-control.js','20261003a'],
  ['controls/signal-flag-core.js','20261120a'],
  ['controls/align-flags.js','20261129s'],
  ['controls/flag-counts.js','20261213d'],
  ['controls/flag-front-tap.js','20261120b'],
  ['controls/flag-face.js','20261213b'],
  ['controls/info-flag.js','20261213zo'],   // the ⓘ flag: opens the card's INFO header in a popup
  ['controls/links.js','20261208j'],
  ['controls/library-ribbons.js','20261129j'],
  ['controls/feature-breakers.js','20261213b'],
  ['controls/board-list.js','20261129n'],   // a Settings list that follows a header on the board
  ['controls/card-options-list.js','20261213m'],
  ['controls/time-choices.js','20261204c'],   // each person's TIME choices, card by card
  ['controls/date-format.js','20261205a'],   // how dates look and how typed ones are read
  ['controls/card-schedule.js','20261205a'],
  ['controls/date-parts.js','20261205a'],   // the date entry field in three boxes
  ['controls/custom-dates.js','20261205c'],   // a card's own named dates
  ['controls/order-numbers.js','20261208t'],   // the PLAN and COUNT numbers on card fronts
  ['controls/order-shortcut.js','20261208y'],   // ALT-O: a card's number off or on; ALT-A: A-Z off or on
  ['controls/order-control.js','20261209a'],
  ['controls/picture-row.js','20261126i'],
  ['controls/library-selector.js','20261204b'],
  ['controls/organization-selector.js','20261206b'],   // the Organization feature: choose from CASTING > ORGANIZATIONS
  ['controls/linked-words.js','20261209b'],
  ['controls/window-drag.js','20261127zd'],
  ['controls/gear-hub.js','20261213zj'],
  ['controls/gear-board-tools.js','20261127zo'],
  ['controls/time-popups.js','20261205f'],   // DATE, CLOCK and CALENDAR: the TIME system
  ['controls/dates-popup.js','20261205c'],   // what the Dates popup holds
  ['controls/feature-view.js','20261213m'],   // VIEW: FRONT · BACK · SETTINGS, the foot of every feature popup
  ['controls/feature-place.js','20261213zg'],   // each feature's popup, opened from the Gear's list or the card
  ['controls/systems-list.js','20261213zg'],   // the SYSTEMS tab in Settings
  ['controls/popup-parts.js','20261209a'],
  ['controls/popup-about.js','20261209d'],   // each popup's one-line description, hub and lightbulb, read from the board
  ['controls/lock-rules.js','20261205p'],   // LOCK RULES: the one place screens ask what is locked
  ['controls/text-selector.js','20261209a'],
  ['controls/board-color-selector.js','20261201h'],
  ['controls/color-selector.js','20261210e'],
  ['controls/paintbrush.js','20261211b'],
  ['people-team/team-button.js','20261112b'],
  ['people-team/personnel-page.js','20261213zg'],
  ['people-team/name-hub.js','20261213zi'],   // double-click your name: Personal Card hub and Sign Out
  ['controls/settings-menu.js','20261121b'],
  ['people-team/member-identity.js','20261206c'],
  ['controls/shortcuts-list.js','20261127c'],
  ['people-team/id-band.js','20261214w'],
  ['controls/card-order.js','20261209a'],
  ['controls/one-sentence-cards.js','20261214w'],   // Dec 11 2026: one sentence per card -- loads before the card inputs that use it
  ['controls/card-duplicate.js','20261129p'],
  ['controls/board-type-card.js','20261214w'],
  ['people-team/id-band-controls.js','20261214a'],
  ['people-team/keep-lost-details.js','20261129s'],
  ['controls/card-kind-switch.js','20261205b'],
  ['people-team/id-band-moves.js','20261214w'],
  ['plans-and-tasks/plan-container.js','20261113a'],
  ['controls/subject-look.js','20261207h'],
  ['controls/header-rule.js','20261212h'],
  ['controls/header-subber-toggle.js','20261121a'],
  ['engine/header-data.js','20261206d'],
  ['controls/text-fit.js','20261120a'],
  ['controls/auto-grow-field.js','20261106a'],
  ['controls/subject-contents-keys.js','20261129a'],
  ['controls/my-words.js','20261113a'],
  ['controls/glow.js','20261106c'],
  ['drawer/backpack.js','20261206c'],
  ['people-team/invitations.js','20261129s'],
  ['briefing-board/styles.js','20261208q'],
  ['briefing-board/screens.js','20261213zc'],
  ['briefing-board/card.js','20261211b'],
  ['briefing-board/card-gear.js','20261126p'],
  ['briefing-board/signal-flags.js','20261211c'],
  ['briefing-board/master.js','20261208q'],
  ['maps-and-library/topic-pyramid.js','20261206e'],
  ['briefing-board/master-navigation.js','20261206c'],
  ['people-team/cast-pick-list.js','20261112b'],
  ['people-team/cast-roster.js','20261129s'],
  ['briefing-board/operations.js','20261211x'],
  ['briefing-board/live-refresh.js','20261025a'],
  ['briefing-board/board.js','20261201g'],
  ['briefing-board/public-api.js','20261201g'],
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
  ['storyboard/idea-storyboard-screen-markup.js','20261211b'],
  ['plans-and-tasks/needs-plan-goals.js','20261120n'],
  ['storyboard/card-drag-and-drop.js','20261207g'],
  ['storyboard/idea-storyboard-board-columns.js','20261213q'],
  ['controls/card-line.js','20261208u'],
  ['storyboard/idea-storyboard-shared.js','20261211b'],
  ['storyboard/idea-storyboard-signal-flags.js','20261211x'],
  ['storyboard/idea-storyboard-people.js','20261211x'],
  ['storyboard/idea-storyboard-cluster.js','20261205z'],
  ['storyboard/story-board-template.js','20261213r'],
  ['storyboard/idea-storyboard-navigation.js','20261213q'],
  ['briefing-board/board-canvas-camera.js','20261031a'],
  ['storyboard/idea-storyboard-tiles.js','20261209a'],
  ['storyboard/idea-storyboard-header.js','20261212h'],
  ['storyboard/idea-storyboard-drag-with-arrows.js','20261016a'],
  ['storyboard/idea-storyboard-lasso.js','20261109a'],
  ['maps-and-library/document-decomposition.js','20261129t'],
  ['briefing-board/card-back-style.js','20261213a'],
  ['briefing-board/card-back-options.js','20261129s'],
  ['briefing-board/card-back-fixed-rows.js','20261213i'],
  ['briefing-board/card-go-there.js','20261111a'],
  ['briefing-board/creative-process-badge.js','20261129s'],
  ['briefing-board/card-type-checklists.js','20261024b'],
  ['storyboard/note-hub.js','20261129s'],
  ['storyboard/idea-storyboard-notes-back.js','20261213a'],
  ['storyboard/idea-card-schedule.js','20261211a'],
  ['storyboard/idea-storyboard-card-detail.js','20261213zc'],
  ['storyboard/new-card-door.js','20261214w'],
  ['storyboard/idea-storyboard-startup.js','20261127b'],
  ['people-team/sea-of-ideas-id-band.js','20261214w',['index', 'dream']],
  ['engine/sea-catalyst-tray.js','20261214w',['index', 'dream']],
  ['engine/wish-tank.js','20261214w'],   // Dec 14 2026: the Wish Tank (hearted ideas of the Sea)
  ['engine/session.js','20261214w'],
  ['maps-and-library/focus-front-door.js','20261120n',['index']],
  ['maps-and-library/story-reader.js','20260903a',['index']],
  ['drawer/gems.js','20261129s'],
  ['controls/drag-engine.js','20261129s'],
  ['drawer/drawer-style.js','20261113a'],
  ['engine/desktop-style.js','20261127x'],
  ['drawer/drawer-surprise-tray.js','20261113a'],
  ['maps-and-library/library-readonly.js','20261129s'],
  ['maps-and-library/library-catalog.js','20261129t'],
  ['drawer/drawer-system.js','20261212f'],
  ['storyboard/story-layout-core.js','20261213s'],   // STORY screens: drawing, saving, SHOW
  ['storyboard/story-layout-editor.js','20261213v'],   // the LAYOUT board
  ['storyboard/story-board-view.js','20261213r'],   // the STORY board: the story, its headers below
  ['engine/intro-story.js','20261213p'],
  ['engine/t2t-hub-screen.js','20261212m'],
  ['engine/desktop-screen.js','20261205j'],
  ['engine/tv-frame.js','20261129s'],
  ['controls/screen-fit.js','20261107a'],
  ['drawer/bookmarks.js','20261129s'],
  ['engine/update-watcher.js','20261101i']
  ];
  var out='';
  for(var i=0;i<LIST.length;i++){
    var e=LIST[i];
    if(e[2]&&e[2].indexOf(page)<0)continue;
    out+='<script src="'+e[0]+'?v='+e[1]+'"><\/script>';
  }
  document.write(out);
})();
