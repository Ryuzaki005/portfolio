// Tests for ssrfCheck.ts. The first cases of each group are ported from the original
// Website Health Check tests (src/lib/url.test.ts and src/lib/ssrf.test.ts); the others
// add the tricks a curious visitor will try first.

import { describe, it, expect } from 'vitest';
import { checkUrl, isPublicIp, DNS_NOTE } from './ssrfCheck';

// BLOCK A — One IP address at a time (ported from ssrf.test.ts, then every range at its edges).
describe('isPublicIp', () => {
  it('accepts public addresses', () => {
    expect(isPublicIp('8.8.8.8')).toBe(true);
    expect(isPublicIp('2606:4700:4700::1111')).toBe(true);
  });

  it('refuses loopback, private and cloud metadata addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.5', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1']) {
      expect(isPublicIp(ip), ip).toBe(false);
    }
  });

  it('refuses IPv4 addresses hidden in IPv6 form', () => {
    expect(isPublicIp('::ffff:127.0.0.1')).toBe(false);
    expect(isPublicIp('::ffff:8.8.8.8')).toBe(true);
  });

  it('says no to text that is not an IP address', () => {
    for (const text of ['example.com', '', '1.2.3', '01.2.3.4', '256.1.1.1', '1.2.3.4.5', '1::2::3', '1:2:3:4:5:6:7:8:9']) {
      expect(isPublicIp(text), text).toBe(false);
    }
  });

  // First and last address of each blocked range, and the public neighbours just outside it.
  // checkUrl must also name the range that matched ("is in 10.0.0.0/8 (", so that 0.0.0.0/8 or
  // ::/96 cannot pass by being the end of 10.0.0.0/8 or 64:ff9b::/96).
  const V4_RANGES = [
    { range: '0.0.0.0/8', inside: ['0.0.0.0', '0.255.255.255'], outside: ['1.0.0.0'] },
    { range: '10.0.0.0/8', inside: ['10.0.0.0', '10.255.255.255'], outside: ['9.255.255.255', '11.0.0.0'] },
    { range: '100.64.0.0/10', inside: ['100.64.0.0', '100.127.255.255'], outside: ['100.63.255.255', '100.128.0.0'] },
    { range: '127.0.0.0/8', inside: ['127.0.0.0', '127.255.255.255'], outside: ['126.255.255.255', '128.0.0.0'] },
    { range: '169.254.0.0/16', inside: ['169.254.0.0', '169.254.255.255'], outside: ['169.253.255.255', '169.255.0.0'] },
    { range: '172.16.0.0/12', inside: ['172.16.0.0', '172.31.255.255'], outside: ['172.15.255.255', '172.32.0.0'] },
    { range: '192.0.0.0/24', inside: ['192.0.0.0', '192.0.0.255'], outside: ['191.255.255.255', '192.0.1.0'] },
    { range: '192.0.2.0/24', inside: ['192.0.2.0', '192.0.2.255'], outside: ['192.0.1.255', '192.0.3.0'] },
    { range: '192.168.0.0/16', inside: ['192.168.0.0', '192.168.255.255'], outside: ['192.167.255.255', '192.169.0.0'] },
    { range: '198.18.0.0/15', inside: ['198.18.0.0', '198.19.255.255'], outside: ['198.17.255.255', '198.20.0.0'] },
    { range: '198.51.100.0/24', inside: ['198.51.100.0', '198.51.100.255'], outside: ['198.51.99.255', '198.51.101.0'] },
    { range: '203.0.113.0/24', inside: ['203.0.113.0', '203.0.113.255'], outside: ['203.0.112.255', '203.0.114.0'] },
    { range: '224.0.0.0/4', inside: ['224.0.0.0', '239.255.255.255'], outside: ['223.255.255.255'] },
    { range: '240.0.0.0/4', inside: ['240.0.0.0', '255.255.255.255'], outside: [] },
  ];

  it('checks every IPv4 range at its edges', () => {
    for (const { range, inside, outside } of V4_RANGES) {
      for (const ip of inside) {
        expect(isPublicIp(ip), ip).toBe(false);
        expect(checkUrl(`http://${ip}/`).reason, ip).toContain(` is in ${range} (`);
      }
      for (const ip of outside) expect(isPublicIp(ip), ip).toBe(true);
    }
  });

  // Some neighbours now sit in the next blocked range, so they are not public: ::2 is in ::/96,
  // and fec0::/10 fills the gap between fe80::/10 and ff00::/8. There, the range that checkUrl
  // names (febf:… in fe80::/10, fec0:: in fec0::/10, ff00:: in ff00::/8) shows where each edge is.
  const V6_RANGES = [
    { range: '::/128', inside: ['::'], outside: [] },
    { range: '::1/128', inside: ['::1'], outside: [] },
    { range: '::ffff:0:0/96', inside: ['::ffff:0:0', '::ffff:ffff:ffff'], outside: ['::fffe:ffff:ffff', '0:0:0:0:1::'] },
    { range: '64:ff9b::/96', inside: ['64:ff9b::', '64:ff9b::ffff:ffff'], outside: ['64:ff9a:ffff:ffff:ffff:ffff:ffff:ffff', '64:ff9b::1:0:0'] },
    { range: '100::/64', inside: ['100::', '100::ffff:ffff:ffff:ffff'], outside: ['ff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', '100:0:0:1::'] },
    { range: '2001:db8::/32', inside: ['2001:db8::', '2001:db8:ffff:ffff:ffff:ffff:ffff:ffff'], outside: ['2001:db7:ffff:ffff:ffff:ffff:ffff:ffff', '2001:db9::'] },
    { range: 'fc00::/7', inside: ['fc00::', 'fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'], outside: ['fbff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', 'fe00::'] },
    { range: 'fe80::/10', inside: ['fe80::', 'febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff'], outside: ['fe7f:ffff:ffff:ffff:ffff:ffff:ffff:ffff'] },
    { range: 'ff00::/8', inside: ['ff00::', 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'], outside: [] },
    // ::/96 also holds :: and ::1, but checkUrl names their own ranges first
    { range: '::/96', inside: ['::2', '::7f00:1', '::ffff:ffff'], outside: ['::1:0:0'] },
    { range: 'fec0::/10', inside: ['fec0::', 'feff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'], outside: [] },
    { range: '2002::/16', inside: ['2002::', '2002:ffff:ffff:ffff:ffff:ffff:ffff:ffff'], outside: ['2001:ffff:ffff:ffff:ffff:ffff:ffff:ffff', '2003::'] },
  ];

  it('checks every IPv6 range at its edges', () => {
    for (const { range, inside, outside } of V6_RANGES) {
      for (const ip of inside) {
        expect(isPublicIp(ip), ip).toBe(false);
        expect(checkUrl(`http://[${ip}]/`).reason, ip).toContain(` is in ${range} (`);
      }
      for (const ip of outside) expect(isPublicIp(ip), ip).toBe(true);
    }
  });
});

// BLOCK B — Cleaning what the visitor typed (ported from url.test.ts).
describe('checkUrl: the address itself', () => {
  it('adds https:// when the visitor types a bare domain', () => {
    expect(checkUrl('example.com')).toMatchObject({ allowed: true, rule: 'ok', host: 'example.com' });
  });

  it('trims spaces and lowercases the host', () => {
    expect(checkUrl('  HTTP://Example.COM  ')).toMatchObject({ allowed: true, host: 'example.com' });
  });

  it('keeps working with a path and a query string', () => {
    expect(checkUrl('https://example.com/shop?page=2').allowed).toBe(true);
  });

  it('refuses other schemes', () => {
    for (const input of ['ftp://example.com', 'javascript:alert(1)', 'file:///etc/passwd', 'gopher://127.0.0.1:6379/_x', 'data:text/html,hi']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule: 'scheme' });
    }
    expect(checkUrl('ftp://example.com').reason).toContain('"ftp:"');
  });

  it('refuses empty input and text that is not a URL', () => {
    expect(checkUrl('   ')).toMatchObject({ allowed: false, rule: 'empty' });
    expect(checkUrl('not a url')).toMatchObject({ allowed: false, rule: 'parse' });
  });

  it('refuses URLs with a username or password', () => {
    // "https://user:pass@example.com" can hide where the request really goes
    expect(checkUrl('https://user:pass@example.com').rule).toBe('credentials');
    // the classic trick: it looks like example.com, but the host is 127.0.0.1
    expect(checkUrl('http://example.com@127.0.0.1/').rule).toBe('credentials');
  });

  it('refuses a space inside the host name, in every browser', () => {
    // Node (the real server) refuses these while parsing. Chrome accepts them and writes the
    // space "%20", so checkUrl refuses that too: every browser gives the server's answer.
    for (const input of ['http://exa mple.com/', 'exa mple.com:8080', 'http://exa%20mple.com/', 'ftp://exa mple.com/', 'https://user:pass@exa mple.com/']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule: 'parse' });
    }
  });

  it('shows a * in the host the same way in every browser', () => {
    // Chrome writes "*" as "%2A" in a host; the URL standard keeps "*".
    expect(checkUrl('http://*.localhost/')).toMatchObject({ rule: 'hostname', host: '*.localhost' });
    expect(checkUrl('http://*.example.com/')).toMatchObject({ rule: 'ok', host: '*.example.com' });
  });

  it('refuses more than 500 characters, like the API route', () => {
    const base = 'https://example.com/';
    expect(checkUrl(base + 'a'.repeat(500 - base.length)).rule).toBe('ok');
    expect(checkUrl(base + 'a'.repeat(501 - base.length))).toMatchObject({ allowed: false, rule: 'too-long' });
  });
});

// BLOCK C — The SSRF rules (ported from ssrf.test.ts, then the cases a visitor will try).
describe('checkUrl: the SSRF rules', () => {
  it('lets normal public websites through', () => {
    for (const input of ['https://example.com', 'http://93.184.216.34/', 'http://[2606:4700:4700::1111]/', 'http://example.com:443/', 'https://example.com:80/', 'http://example.com:80/']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: true, rule: 'ok' });
    }
  });

  it('blocks localhost, private IPs and unusual ports', () => {
    const cases = [
      ['http://localhost/', 'hostname'],
      ['http://127.0.0.1/', 'private-ip'],
      ['http://[::1]/', 'private-ip'],
      ['http://192.168.0.1/', 'private-ip'],
      ['http://printer.local/', 'hostname'],
      ['https://example.com:8080/', 'port'],
    ];
    for (const [input, rule] of cases) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule });
    }
  });

  it('explains a refused port in one sentence', () => {
    expect(checkUrl('https://example.com:8080/').reason).toBe('Port 8080 is not allowed: the checker only talks to ports 80 and 443.');
    expect(checkUrl('http://example.com:22/').rule).toBe('port');
    expect(checkUrl('http://example.com:0/').rule).toBe('port');
  });

  it('blocks names that always point inside', () => {
    for (const input of ['http://localhost/', 'http://LOCALHOST/', 'http://app.localhost/', 'http://printer.local/', 'http://metadata.google.internal/', 'http://ｌｏｃａｌｈｏｓｔ/']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule: 'hostname' });
    }
  });

  it('blocks private IPv4 addresses', () => {
    for (const input of ['http://127.0.0.1/', 'http://10.0.0.1/', 'http://172.16.0.1/', 'http://192.168.1.1/', 'http://169.254.169.254/', 'http://0.0.0.0/', 'http://100.64.0.1/']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule: 'private-ip' });
    }
    expect(checkUrl('http://169.254.169.254/latest/meta-data/').reason).toContain('metadata');
  });

  it('blocks private IPv6 addresses', () => {
    for (const input of ['http://[::1]/', 'http://[::]/', 'http://[fd00::1]/', 'http://[fe80::1]/', 'http://[ff02::1]/', 'http://[2001:db8::1]/', 'http://[64:ff9b::7f00:1]/', 'http://[100::1]/']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule: 'private-ip' });
    }
  });

  it('sees through IPv4 written in IPv6 form', () => {
    const verdict = checkUrl('http://[::ffff:127.0.0.1]/');
    expect(verdict).toMatchObject({ allowed: false, rule: 'private-ip', host: '::ffff:7f00:1' });
    expect(verdict.reason).toContain('127.0.0.1');
    // Like the original, an address typed in this form is refused even when the IPv4 inside is public.
    expect(checkUrl('http://[::ffff:8.8.8.8]/').rule).toBe('private-ip');
  });

  it('blocks the three old IPv6 forms of a private address, and names the IPv4 inside', () => {
    for (const input of ['http://[::127.0.0.1]/', 'http://[fec0::1]/', 'http://[2002:7f00:1::]/']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule: 'private-ip' });
    }
    expect(checkUrl('http://[::127.0.0.1]/').reason).toContain(' is in ::/96 (');
    expect(checkUrl('http://[::127.0.0.1]/').reason).toContain('here 127.0.0.1');
    expect(checkUrl('http://[fec0::1]/').reason).toContain('site-local');
    expect(checkUrl('http://[2002:7f00:1::]/').reason).toContain('here 127.0.0.1');
    expect(checkUrl('http://[2002:a9fe:a9fe::]/').reason).toContain('here 169.254.169.254');
  });

  it('sees through tricky spellings of 127.0.0.1, because the URL parser rewrites them', () => {
    for (const input of ['http://2130706433/', 'http://0x7f.1/', 'http://0x7f000001/', 'http://0177.0.0.1/', 'http://127.1/', 'http://127.0.0.1./', 'http://１２７.０.０.１/']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule: 'private-ip', host: '127.0.0.1' });
    }
    expect(checkUrl('http://0/')).toMatchObject({ rule: 'private-ip', host: '0.0.0.0' });
  });

  it('is not fooled by missing or extra slashes', () => {
    for (const input of ['//127.0.0.1', 'http:/127.0.0.1', '\\\\127.0.0.1']) {
      expect(checkUrl(input), input).toMatchObject({ allowed: false, rule: 'private-ip' });
    }
  });

  it('applies the rules in the original order: the first one that fails decides', () => {
    expect(checkUrl('ftp://user:pw@localhost:8080/').rule).toBe('scheme');
    expect(checkUrl('https://user:pw@localhost:8080/').rule).toBe('credentials');
    expect(checkUrl('http://localhost:8080/').rule).toBe('port');
    expect(checkUrl('http://localhost/').rule).toBe('hostname');
  });

  it('reads "localhost:3000" as a scheme, like the original', () => {
    // Without http:// in front, "localhost:" looks like a scheme, so the scheme rule refuses it.
    expect(checkUrl('localhost:3000')).toMatchObject({ allowed: false, rule: 'scheme' });
  });
});

// BLOCK D — What only the real server can check: the IP addresses a name points to.
describe('checkUrl: the DNS step stays on the server', () => {
  it('lets through names that only a DNS lookup can judge, exactly like the original', () => {
    // 127.0.0.1.nip.io is a public name that points to 127.0.0.1; "localhost." ends with a dot.
    // Both pass the address rules. On the real server, the DNS step refuses them.
    expect(checkUrl('http://127.0.0.1.nip.io/')).toMatchObject({ allowed: true, rule: 'ok' });
    expect(checkUrl('http://localhost./')).toMatchObject({ allowed: true, rule: 'ok' });
  });

  it('explains that step in a note shown beside the verdict', () => {
    expect(DNS_NOTE).toContain('DNS');
    expect(DNS_NOTE).toContain('rebinding');
  });
});
