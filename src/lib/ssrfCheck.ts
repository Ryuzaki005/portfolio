// SSRF CHECK: the address guard of Website Health Check, ported to run in the browser.
//
// The real app is a server that downloads any address a visitor types. Without a guard,
// someone could type http://localhost, http://169.254.169.254 (the cloud's secret metadata
// service) or a private 10.x.x.x address, and use the server to reach machines that are not
// on the public internet. That attack is called SSRF (Server-Side Request Forgery).
//
// This file runs the same rules, in the same order, with the same standard URL parser.
// Copied from (read-only) the website-health-check repository:
//   rule 1 from src/app/api/scan/route.ts, rules 2 to 5 from src/lib/url.ts,
//   rules 6 to 8 from src/lib/ssrf.ts.
// The original checks IP ranges with Node's net.BlockList. A browser has no such tool,
// so BLOCK C and BLOCK D do the same range checks by hand.
// One step cannot run in a browser: looking names up in DNS. See DNS_NOTE (BLOCK G).

// BLOCK A — The answer: allowed or not, which rule decided, and why in plain English.
export type UrlRule =
  | 'too-long' // more than 500 characters (the API route refuses it)
  | 'empty' // nothing typed
  | 'parse' // the URL parser cannot read it as an address
  | 'scheme' // not http:// or https://
  | 'credentials' // a username or password inside the address
  | 'port' // a port other than 80 or 443
  | 'hostname' // localhost, *.localhost, *.local, *.internal
  | 'private-ip' // an IP address in a blocked range
  | 'ok'; // passed every rule a browser can check

export type UrlVerdict = {
  allowed: boolean;
  rule: UrlRule;
  reason: string; // one sentence for a person, not for a developer
  host?: string; // the host as the URL parser read it: lowercase, no [ ] around IPv6
};

// BLOCK B — Address ranges that are NOT the public internet. Same lists, same order as the original.
// "10.0.0.0/8" means: every address whose first 8 bits are the same as those of 10.0.0.0.
type BlockedRange = { cidr: string; label: string };

const BLOCKED_V4: BlockedRange[] = [
  { cidr: '0.0.0.0/8', label: '"this network", which can lead back to the server itself' },
  { cidr: '10.0.0.0/8', label: 'a private network' },
  { cidr: '100.64.0.0/10', label: 'addresses shared inside internet providers' },
  { cidr: '127.0.0.0/8', label: 'loopback: the server talking to itself' },
  { cidr: '169.254.0.0/16', label: "link-local, home of the cloud's secret metadata service" },
  { cidr: '172.16.0.0/12', label: 'a private network' },
  { cidr: '192.0.0.0/24', label: 'reserved for internet protocols' },
  { cidr: '192.0.2.0/24', label: 'reserved for documentation' },
  { cidr: '192.168.0.0/16', label: 'a private network, like a home or office router' },
  { cidr: '198.18.0.0/15', label: 'reserved for network tests' },
  { cidr: '198.51.100.0/24', label: 'reserved for documentation' },
  { cidr: '203.0.113.0/24', label: 'reserved for documentation' },
  { cidr: '224.0.0.0/4', label: 'multicast: one message sent to many machines' },
  { cidr: '240.0.0.0/4', label: 'reserved, with the broadcast address 255.255.255.255' },
];

const BLOCKED_V6: BlockedRange[] = [
  { cidr: '::/128', label: 'the "unspecified" address, which can lead back to the server itself' },
  { cidr: '::1/128', label: 'loopback: the server talking to itself' },
  { cidr: '::ffff:0:0/96', label: 'an IPv4 address written in IPv6 form' },
  { cidr: '64:ff9b::/96', label: 'IPv4 addresses translated for IPv6 networks' },
  { cidr: '100::/64', label: 'a discard-only range' },
  { cidr: '2001:db8::/32', label: 'reserved for documentation' },
  { cidr: 'fc00::/7', label: 'a private IPv6 network' },
  { cidr: 'fe80::/10', label: 'link-local: only the local network segment' },
  { cidr: 'ff00::/8', label: 'multicast: one message sent to many machines' },
  // Three old IPv6 forms that can still lead to a private machine.
  { cidr: '::/96', label: 'IPv4-compatible: an old way to write an IPv4 address in IPv6 form' },
  { cidr: 'fec0::/10', label: 'site-local: the old private IPv6 range, replaced by fc00::/7' },
  { cidr: '2002::/16', label: '6to4: an IPv4 address carried inside an IPv6 one' },
];

// BLOCK C — An IP address written as bits (only "0" and "1"), so two addresses are easy to compare.

// "10.1.2.3" → "00001010000000010000001000000011" (32 characters).
// Strict, like Node's net.isIP: 4 numbers from 0 to 255, no leading zero ("01" is refused).
// Returns null when the text is not an IPv4 address.
function ipv4ToBits(ip: string): string | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let bits = '';
  for (const part of parts) {
    if (!/^(0|[1-9][0-9]{0,2})$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    bits += value.toString(2).padStart(8, '0');
  }
  return bits;
}

// "fe80::1" → 128 characters. An IPv6 address is 8 groups of up to 4 hex digits.
// "::" stands for "as many zero groups as needed" (once at most), and the last two groups
// may be written as an IPv4 address ("::ffff:127.0.0.1").
// Returns null when the text is not an IPv6 address.
function ipv6ToBits(ip: string): string | null {
  if (!ip.includes(':')) return null;
  let text = ip.toLowerCase();

  // 1. An IPv4 address at the end becomes two hex groups: "::ffff:127.0.0.1" → "::ffff:7f00:1".
  const lastColon = text.lastIndexOf(':');
  const tail = text.slice(lastColon + 1);
  if (tail.includes('.')) {
    const v4 = ipv4ToBits(tail);
    if (v4 === null) return null;
    const high = parseInt(v4.slice(0, 16), 2).toString(16);
    const low = parseInt(v4.slice(16), 2).toString(16);
    text = text.slice(0, lastColon + 1) + high + ':' + low;
  }

  // 2. Write out the zero groups that "::" stands for.
  const halves = text.split('::');
  if (halves.length > 2) return null; // "::" may appear only once
  const left = halves[0] === '' ? [] : halves[0].split(':');
  const right = halves.length === 2 && halves[1] !== '' ? halves[1].split(':') : [];
  let groups = left;
  if (halves.length === 2) {
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null; // "::" must stand for at least one group
    const zeros: string[] = [];
    for (let i = 0; i < missing; i++) zeros.push('0');
    groups = [...left, ...zeros, ...right];
  }
  if (groups.length !== 8) return null;

  // 3. Each group of 1 to 4 hex digits becomes 16 bits.
  let bits = '';
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    bits += parseInt(group, 16).toString(2).padStart(16, '0');
  }
  return bits;
}

// 4 for IPv4, 6 for IPv6, 0 when the text is not an IP address (same answers as Node's net.isIP).
function ipVersion(ip: string): number {
  if (ipv4ToBits(ip) !== null) return 4;
  if (ipv6ToBits(ip) !== null) return 6;
  return 0;
}

// Is an IP (already written as bits) inside a range such as "172.16.0.0/12"?
// Yes when its first 12 bits are the same as the first 12 bits of 172.16.0.0.
function isInRange(ipBits: string, cidr: string): boolean {
  const [base, prefixText] = cidr.split('/');
  const baseBits = ipv4ToBits(base) ?? ipv6ToBits(base);
  if (baseBits === null) return false;
  const prefix = Number(prefixText);
  return ipBits.slice(0, prefix) === baseBits.slice(0, prefix);
}

// The first range of the list that holds this IP, or null if none does.
function firstRangeHolding(ipBits: string, list: BlockedRange[]): BlockedRange | null {
  for (const range of list) {
    if (isInRange(ipBits, range.cidr)) return range;
  }
  return null;
}

// BLOCK D — Which blocked range holds this IP? null = none (or not an IP at all).
// Same steps as the original isPublicIp:
//   "::ffff:127.0.0.1" is an IPv4 address in IPv6 form, written with dots: check its IPv4 part.
//   Otherwise, IPv4 addresses are checked against the IPv4 list, IPv6 against the IPv6 list.
const MAPPED_WITH_DOTS = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

function blockedRangeOf(ip: string): BlockedRange | null {
  const v4 = ipv4ToBits(ip);
  if (v4 !== null) return firstRangeHolding(v4, BLOCKED_V4);

  const v6 = ipv6ToBits(ip);
  if (v6 === null) return null; // not an IP at all

  const mapped = MAPPED_WITH_DOTS.exec(ip);
  if (mapped) return blockedRangeOf(mapped[1]);
  return firstRangeHolding(v6, BLOCKED_V6);
}

// Is this one IP address on the public internet? Same answers as the original isPublicIp.
export function isPublicIp(ip: string): boolean {
  if (ipVersion(ip) === 0) return false; // not an IP at all
  return blockedRangeOf(ip) === null;
}

// The IPv4 address hidden in 32 bits of an IPv6 address, starting at bit `from`.
// The last 32 bits by default: "::ffff:7f00:1" and "::7f00:1" → "127.0.0.1".
// 6to4 keeps it in bits 16 to 47: "2002:7f00:1::" → "127.0.0.1".
function hiddenIpv4(ipv6: string, from = 96): string {
  const bits = ipv6ToBits(ipv6) ?? '';
  const numbers: number[] = [];
  for (let start = from; start < from + 32; start += 8) {
    numbers.push(parseInt(bits.slice(start, start + 8), 2));
  }
  return numbers.join('.');
}

// BLOCK E — Names that always point inside: the server itself or a private network.
// Returns the reason the name is refused, or null when it is not one of them.
function blockedNameReason(host: string): string | null {
  if (host === 'localhost' || host.endsWith('.localhost')) {
    return `"${host}" always means the server itself, so the checker refuses it.`;
  }
  if (host.endsWith('.local')) {
    return `"${host}" is a name on the local network (printers, routers), so the checker refuses it.`;
  }
  if (host.endsWith('.internal')) {
    return `"${host}" is a private internal name (clouds use .internal for their own machines), so the checker refuses it.`;
  }
  return null;
}

// BLOCK F — The check itself: the rules in the original's order. The first rule that fails decides.
const MAX_LENGTH = 500;
// Does the text start with a scheme ("https:", "ftp:", "javascript:")?
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
// The schemes whose hosts follow the strict rules of the URL standard ("special" schemes).
const WEB_SCHEMES = ['http:', 'https:', 'ws:', 'wss:', 'ftp:', 'file:'];
const PARSE_REASON = 'The URL standard does not accept this as a web address, so the checker stops here.';

function refuse(rule: UrlRule, reason: string, host: string): UrlVerdict {
  const verdict: UrlVerdict = { allowed: false, rule, reason };
  if (host !== '') verdict.host = host;
  return verdict;
}

export function checkUrl(input: string): UrlVerdict {
  // Rule 1 (API route): very long text is refused before anything else.
  if (input.length > MAX_LENGTH) {
    return refuse('too-long', `This address is ${input.length} characters long: the checker refuses anything over ${MAX_LENGTH}.`, '');
  }

  // Rule 2: spaces around are removed. Nothing left means nothing was typed.
  const text = input.trim();
  if (text === '') {
    return refuse('empty', 'Nothing was typed: the checker needs a website address.', '');
  }

  // No scheme in front? Add https://, like a browser's address bar does.
  // Careful: "localhost:3000" looks like it starts with a scheme ("localhost:"), so rule 4 refuses it.
  const withScheme = HAS_SCHEME.test(text) ? text : `https://${text}`;

  // Rule 3: the browser's own URL parser decides if this is an address at all.
  // It also rewrites tricky spellings: http://2130706433/ and http://0x7f.1/ both become 127.0.0.1.
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return refuse('parse', PARSE_REASON, '');
  }

  // The host as the rules see it: lowercase, without the [ ] around an IPv6 address.
  let host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();

  // Chrome-based browsers (checked on Chrome 156) read web addresses a little differently from
  // the URL standard, which Node follows on the real server. They accept a space inside the host
  // and write it "%20" ("not a url" becomes the host "not%20a%20url"), and they write "*" as "%2A".
  // The standard never leaves a "%" in a web host, so this changes nothing in other browsers.
  if (WEB_SCHEMES.includes(url.protocol)) {
    if (host.includes('%20')) {
      return refuse('parse', PARSE_REASON, '');
    }
    host = host.replaceAll('%2a', '*');
  }

  // Rule 4: web pages only.
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return refuse('scheme', `Only http:// and https:// addresses can be checked, and this one starts with "${url.protocol}".`, host);
  }

  // Rule 5: no hidden login. In "http://example.com@10.0.0.1/" the real host is 10.0.0.1.
  if (url.username !== '' || url.password !== '') {
    return refuse('credentials', 'Addresses with a username or password are refused: text before an @ can hide where the request really goes.', host);
  }

  // Rule 6: only the normal web ports, so nobody can probe a database or an admin panel.
  // (The parser empties the port when it is the default one: http://example.com:80/ has port "".)
  if (url.port !== '' && url.port !== '80' && url.port !== '443') {
    return refuse('port', `Port ${url.port} is not allowed: the checker only talks to ports 80 and 443.`, host);
  }

  // Rule 7: names that always point inside.
  const nameReason = blockedNameReason(host);
  if (nameReason !== null) {
    return refuse('hostname', nameReason, host);
  }

  // Rule 8: an IP address typed directly must be on the public internet.
  if (ipVersion(host) !== 0) {
    const range = blockedRangeOf(host);
    if (range !== null) {
      let label = range.label;
      if (range.cidr === '::ffff:0:0/96' || range.cidr === '::/96') label += `, here ${hiddenIpv4(host)}`;
      if (range.cidr === '2002::/16') label += `, here ${hiddenIpv4(host, 16)}`;
      return refuse('private-ip', `${host} is in ${range.cidr} (${label}), so the checker refuses it.`, host);
    }
  }

  return {
    allowed: true,
    rule: 'ok',
    reason: `${host} passed every rule a browser can check: http or https, port 80 or 443, and not a private name or IP address.`,
    host,
  };
}

// BLOCK G — The step only the real server can do. Shown next to the verdict, kept out of checkUrl.
export const DNS_NOTE =
  'A browser cannot look up domain names, so this demo checks the address only. ' +
  'The real server goes one step further: at the moment it connects, it looks the name up in DNS ' +
  'and refuses the request if any IP address it gets back is private, so a name cannot pass these rules ' +
  'and then switch to a private machine (DNS rebinding). ' +
  'Every redirect, up to 5, goes through the scheme, port, name, IP and DNS checks again.';
