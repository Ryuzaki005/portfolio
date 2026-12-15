// RULE NAMES: a short title for each rule of the address guard, shown in the demo.
// The full sentence comes from checkUrl itself (verdict.reason).
import type { UrlRule } from './ssrfCheck';

// BLOCK A — One title per rule, in the order the guard checks them
export const ruleNames: Record<UrlRule, string> = {
  'too-long': 'Too long to be an address',
  empty: 'Nothing typed yet',
  parse: 'Not a web address',
  scheme: 'Web addresses only',
  credentials: 'No hidden login',
  port: 'Ports 80 and 443 only',
  hostname: 'No local names',
  'private-ip': 'No private addresses',
  ok: 'Passes every rule a browser can check',
};
