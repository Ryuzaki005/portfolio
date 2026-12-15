// CODE SNAPSHOTS: the real source files shown in "Read a file with me".
// They are copies, saved as .txt so nothing here tries to run them.
// To refresh one: copy the file again from its repository and update the commit in projects.ts.
import duebookReminderRules from './duebook-reminderRules.ts.txt?raw';
import whcUrl from './whc-url.ts.txt?raw';

// BLOCK A — One file per project, keyed by the project's slug
export const sources: Record<string, string> = {
  duebook: duebookReminderRules,
  'health-check': whcUrl,
};
