# Matter Bridge page

The page of the `wb-mqtt-matter-bridge` service: it shows what the bridge reports at `GET /matter-bridge/status`
and sends it a few requests (`stores/matter-bridge/api.ts`). The page shows; the bridge works everything out.

## The contract with the bridge

- The names and the meaning of every field of `/status` are the bridge's: see the header comments of
  `src/page/parts.js` (parts), `src/matter/fabric-facts.js` (fabrics), `src/matter/link.js` (a check of the
  link) and `statusOf` in `src/page/status.js` in `wb-mqtt-matter-bridge`. `stores/matter-bridge/types.ts` mirrors
  them; do not rename a field here.
- `parts.list` holds the parts of every device, switched on or not: `device.exposure` is the bridge's word, which
  of them to draw is the page's (`isExposureOn` in `utils.ts`). The devices whose exposure is not on are only counted under the list.
- `'ok' | 'error' | 'off'` mean the same everywhere: sent, something to fix, nothing to fix. One sign only: the
  triangle of `StatusLine`.
- `/status.status_version` is the version of its shape, `STATUS_VERSION` of `src/page/status.js` in the bridge and of
  `stores/matter-bridge/status-version.ts` here: it grows when a field is removed, renamed or changes its meaning.
  Of a bridge with another one - or none - the store reads no field: no card is drawn, only which package to update
  (`version-mismatch`). The bridge keeps the number by a snapshot of the fields, `tests/status-shape-live.test.js`.
- `/status.service_status` is the word of the bridge's MQTT status at the same moment, `network_error` - what is
  wrong. How bad a problem of `network_error` is, the bridge says by the family of the word, and the page colours it
  so, whatever the code: `waiting_for_` and `warning_` are calm, `error_` is red, and so is a word of no family - the
  bridge itself says `error_` for a code it has no word for. One thing is the page's own judgement:
  `warning_` over paired fabrics is a warning, since their apps lose the bridge; the bridge says the same word
  without them. A wait for the network has its own words (`waiting_for_network`), said in red only once the bridge
  says the wait is over (`error_network_unreachable`).
- `/status.fabrics` is `null` until the bridge has built its node (a wait for the network, the first start): its
  fabrics and parts are not known, not empty, so the fabrics and devices cards are not drawn, whatever the code of
  `network_error`. The reset stays, without the number of fabrics: the bridge refuses it in its own words.
- `parts.config_error` says why a device config that is there cannot be used; that there is none, `network_error.code`
  says.
- While the bridge waits for the network (`no_network`, `ipv6_disabled`), `network_error.cards` names the cards it
  looks at and the state of each, the bridge's codes, in the bridge's order (connected first, no cards of software
  or the debug USB link); the page lists them one line a card under "Network cards:" (`networkCardItems`,
  `ProblemLines` with `list`), in place of sending people to the journal, and sends them there only when the list is
  empty (`card-none-do`: the bridge found no card for a cable or Wi-Fi). What to check is the bridge's word too,
  `network_error.advice` (`check_cable`, `check_network_settings`): the page says it in its own words
  (`card-advice-<code>`, `ProblemLines` with `advice`, under the list) once the wait is over - while
  the bridge says it waits, nobody has to check anything yet - and says nothing for an advice it has no words for.
  A refusal with a network code is said in the words of the problem over the page (`networkErrorKey`): the words of
  the wait while the bridge waits.
- A code or an advice action the page has no words for comes from a newer bridge: say the bridge's own English
  sentence, show the action as words without a button. A code with no sentence of the bridge is "unknown (<code>)"
  (`bridgeWord`); a lock of a setting, the plain "unavailable for now"; a type the configurator does not know, its key.
- Every answer of a request that is not 2xx is `{ error, code }`. The store keeps the refusal of each request
  (`refused`) until the request is tried again; a refusal with a code of `network_error` goes once the bridge says
  another code or none, and the refusals of the dialogs go when a dialog opens (`DialogRefusal`). The page says it as "Could not <action>: <reason>" (`refusalText`), the reason by its code
  `refusal-*`; for a code of `network_error` or a lock of a setting it says "Could not <action>. <sentence>." with
  the words the page already has (`network-*`, `setting-locked-*`). A fault of the bridge or no answer at all is
  `failed`, which sends the reader to the system journal of `wb-mqtt-matter-bridge`.
- A value of a part and a write of a command come as `reading { word, value, unit }`, in the units of Matter, and
  are said by one function, `readingText`: a word by its key `reading-*`, a unit by the shared `units.*` of homeui
  and the few they lack in `matter-bridge.units`. No rule names a role. The raw value a command wrote to its control
  goes only into the text of "Copy".
- `/status` is the truth, not the answer of a request: after every request the store reads `/status` again, and the
  answers are numbered so that a poll sent earlier cannot bring an older state back.

## Time

Every time from the bridge is on the controller's clock, which can be hours off the browser's: `/status.now`, the
store's `clockOffset`, `useTimes(now)` for "ago", `timeLeft` for the countdown.

## The pairing code is a credential

- It comes only from `/status`: no answer of a request carries it.
- It never goes into a URL: the QR picture is asked for by `qr_version`, a tag, not the payload.
- The page does not show it while the bridge is silent, and drops it when the page is left and once its time is
  over - a tab that comes back included.

## A silent bridge

For `STARTING_MS` a bridge that does not answer is shown as starting (a restart or an update), not as broken.
The store is one for the whole app, so every visit starts clean: a loader until the first answer, nothing of the
last visit on screen, the two minutes counted from this visit.

## Words of the page

- A message over the page is a short bold head - what happened or what is unavailable - and under it what to do
  (`ProblemLines`, `problem` in `use-page-problems.tsx`): the cause if it is known, then the action; a command or a
  package name last. No "error" in the text.
- A control that cannot be used says why, starting with the condition: "Unavailable while …".

## Not on the page

The choice of how devices are exposed to Matter (`matter_device_structure`) is set in the settings file of the bridge
only; the component that chose it was removed on 15.12.2026 and is in the git history.

## Tests

- Page tests mock the stores, the api and the layout with `src/test/mocks/matter-bridge-*`; `page-helpers.tsx`
  draws the page on them, `fixtures.ts` here and in `stores/matter-bridge` make the data.
- `t` is mocked there, so the words themselves are checked only by `matter-bridge.locales.test.ts` and, with the
  real words, `utils.bridge-words.test.ts`, `matter-bridge.newer-codes.test.tsx` and
  `matter-bridge.network-cards.test.tsx`; the first and
  `matter-bridge.locales.codes.test.ts` keep by hand the lists of the codes of the bridge the page has words for.
- Free text goes into a translation as `{{- name}}`: i18next escapes it, and React escapes it again.
- After `stopWatching` the store takes no answer until `startWatching`, and `resetMatterBridgeStore` does not undo
  that: a test that calls `fetch()` without the page must call `startWatching()` first.
