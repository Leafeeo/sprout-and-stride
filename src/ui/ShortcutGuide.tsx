import { DEFAULT_SHORTCUT_NAME } from '../healthSync';

/**
 * Step-by-step instructions for building the sync Shortcut. Shortcut files must be signed on a Mac
 * before an iPhone will import them, so the user builds it once by hand.
 * Action names are from the Shortcuts app; they can differ slightly between iOS versions.
 */
export function ShortcutGuide({ appUrl }: { appUrl: string }) {
  const link = `${appUrl}#hs=`;
  return (
    <div class="stack">
      <p class="small muted">About 10 minutes, once. Menu names can differ slightly between iOS versions. Each Find Health Samples action asks for Health permission the first time it runs.</p>
      <h3>1. Create the Shortcut</h3>
      <ol class="steps">
        <li>
          Open the <strong>Shortcuts</strong> app, tap <strong>+</strong>, and name it <code>{DEFAULT_SHORTCUT_NAME}</code>.
        </li>
        <li>
          Add <strong>Date</strong> (Current Date), then <strong>Format Date</strong>: Date Format <em>Custom</em>, format <code>yyyy-MM-dd</code>.
        </li>
        <li>
          Add <strong>Find Health Samples</strong>: Type <em>Steps</em>, Start Date <em>is today</em>. Then <strong>Calculate Statistics</strong>: <em>Sum</em> of Health Samples.
        </li>
        <li>
          Repeat step 3 for <em>Exercise Minutes</em> (Sum), <em>Mindful Minutes</em> (Sum) and <em>Water</em> (Sum, set the unit to mL if asked).
        </li>
        <li>
          Add <strong>Find Health Samples</strong>: Type <em>Resting Heart Rate</em>, Start Date <em>is in the last 1 days</em>, Sort by <em>Start Date</em>, <em>Latest First</em>, Limit <em>1</em>. Repeat for <em>Heart Rate Variability</em>.
        </li>
        <li>
          For sleep, add <strong>Find Health Samples</strong>: Type <em>Sleep</em>, Start Date <em>is in the last 1 days</em>, Value <em>is Asleep</em> (or each asleep stage your iOS lists). Add <strong>Repeat with Each</strong>; inside it, <strong>Get Time Between Dates</strong> from the sample's Start Date to its End Date in <em>Minutes</em>, then <strong>Calculate</strong> to add it to a running total in a variable named <code>sleepMin</code>.
        </li>
        <li>
          Add a <strong>Dictionary</strong> with these keys (type Number, except <code>day</code> which is Text), each set to the matching result above: <code>v</code> = 1, <code>day</code>, <code>steps</code>, <code>exerciseMin</code>, <code>mindfulMin</code>, <code>waterMl</code>, <code>restingHr</code>, <code>hrv</code>, <code>sleepMin</code>. Leave out any you don't track.
        </li>
        <li>
          Add <strong>URL Encode</strong> with the Dictionary as input.
        </li>
        <li>
          Add <strong>Text</strong>: <code>{link}</code> followed by the <em>URL Encoded Text</em> variable. Then add <strong>Open URLs</strong> with that Text.
        </li>
      </ol>
      <h3>If it stops with "No Samples Found"</h3>
      <ul class="steps">
        <li>Shortcuts stops the whole run when one Health type has nothing to find, and says which type.</li>
        <li>Check access: Health app, your picture, Privacy, Apps, Shortcuts, then turn on every type the Shortcut reads.</li>
        <li>If you never record that type (for example Exercise Minutes or Heart Rate Variability without an Apple Watch), delete its steps and leave its key out of the Dictionary.</li>
        <li>Types counted "today" can be empty just after midnight. Try again later in the day.</li>
      </ul>
      <h3>2. Put it on your home screen</h3>
      <ol class="steps">
        <li>
          In the Shortcut, tap the name at the top, then <strong>Add to Home Screen</strong>. Name it <code>Sprout</code>. This is now how you open the app: every tap brings in fresh Health data.
        </li>
        <li>Don't add this web page itself to the home screen: iOS would give it separate storage that the Shortcut can't reach.</li>
      </ol>
      <h3>3. Refresh it every day automatically</h3>
      <ol class="steps">
        <li>
          In Shortcuts, open <strong>Automation</strong>, tap <strong>+</strong>, choose <strong>Time of Day</strong>, pick a time such as 9:00 pm, and choose <strong>Run Immediately</strong>.
        </li>
        <li>
          Pick the <code>{DEFAULT_SHORTCUT_NAME}</code> Shortcut. iPhone keeps Health data locked while the phone is locked, so a run at that moment may not get through. Tapping the Sprout icon any time brings the app up to date.
        </li>
      </ol>
      <p class="small muted">The data goes after a # in the link. That part of a link is never sent to any server; this app reads it on your phone and then removes it from the address bar.</p>
    </div>
  );
}
