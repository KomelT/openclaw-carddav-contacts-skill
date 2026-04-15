import { XMLParser } from 'fast-xml-parser';
import { getConfig } from './config.js';

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' });

function authHeader(username, password) {
  return `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
}

function ensureUrl(url) {
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('CARDDAV_URL must start with http:// or https://');
  }
  return url.replace(/\/$/, '');
}

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function firstDefined(...values) {
  return values.find((value) => value !== undefined && value !== null);
}

function parseXmlText(text) {
  return text ? parser.parse(text) : null;
}

function getMultistatus(xml) {
  return xml?.['d:multistatus'] || xml?.multistatus || null;
}

function getResponses(xml) {
  const multistatus = getMultistatus(xml);
  return asArray(multistatus?.['d:response'] || multistatus?.response);
}

function getProp(entry) {
  const propstats = asArray(entry?.['d:propstat'] || entry?.propstat);
  for (const propstat of propstats) {
    const status = String(firstDefined(propstat?.['d:status'], propstat?.status, '')).toLowerCase();
    if (!status || status.includes(' 200 ')) {
      return firstDefined(propstat?.['d:prop'], propstat?.prop, {});
    }
  }
  return firstDefined(propstats[0]?.['d:prop'], propstats[0]?.prop, {});
}

function absoluteUrl(base, href) {
  try {
    return new URL(href, `${base}/`).toString();
  } catch {
    return href;
  }
}

function extractHref(entry) {
  return firstDefined(entry?.['d:href'], entry?.href, null);
}

function resourceTypeLooksLikeAddressbook(resourceType) {
  return JSON.stringify(resourceType || {}).toLowerCase().includes('addressbook');
}

function unfoldVcardLines(vcard) {
  return String(vcard)
    .replace(/\r\n[ \t]/g, '')
    .replace(/\n[ \t]/g, '')
    .split(/\r?\n/)
    .filter(Boolean);
}

function parseVcard(vcard) {
  const lines = unfoldVcardLines(vcard);
  const contact = {
    fullName: null,
    givenName: null,
    familyName: null,
    emails: [],
    phones: [],
    organization: null,
    uid: null,
    raw: vcard
  };

  for (const line of lines) {
    const separatorIndex = line.indexOf(':');
    if (separatorIndex === -1) continue;

    const left = line.slice(0, separatorIndex);
    const value = line.slice(separatorIndex + 1).trim();
    const [fieldRaw] = left.split(';');
    const field = fieldRaw.toUpperCase();

    if (field === 'FN') contact.fullName = value;
    else if (field === 'N') {
      const [familyName = '', givenName = ''] = value.split(';');
      contact.familyName = familyName || null;
      contact.givenName = givenName || null;
    } else if (field === 'EMAIL') {
      if (value) contact.emails.push(value);
    } else if (field === 'TEL') {
      if (value) contact.phones.push(value);
    } else if (field === 'ORG') {
      contact.organization = value || null;
    } else if (field === 'UID') {
      contact.uid = value || null;
    }
  }

  if (!contact.fullName) {
    contact.fullName = [contact.givenName, contact.familyName].filter(Boolean).join(' ') || null;
  }

  return contact;
}

function makeSearchableText(contact) {
  return [
    contact.fullName,
    contact.givenName,
    contact.familyName,
    contact.organization,
    ...(contact.emails || []),
    ...(contact.phones || [])
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export async function davRequest(url, { method = 'PROPFIND', body, depth = '0', contentType = 'application/xml; charset=utf-8' } = {}) {
  const { username, password } = getConfig();
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: authHeader(username, password),
      Depth: depth,
      'Content-Type': contentType
    },
    body,
    redirect: 'follow'
  });

  const text = await response.text();
  if (!response.ok && response.status !== 207) {
    throw new Error(`DAV request failed (${response.status}) for ${url}: ${text.slice(0, 400)}`);
  }

  return {
    status: response.status,
    text,
    xml: parseXmlText(text),
    headers: response.headers,
    finalUrl: response.url
  };
}

export async function autodetectProvider() {
  const { url, provider } = getConfig();
  if (provider) return provider;

  const normalized = ensureUrl(url);
  if (normalized.includes('/remote.php/dav')) return 'nextcloud';

  const probe = await davRequest(normalized, {
    method: 'PROPFIND',
    depth: '0',
    body: `<?xml version="1.0"?>
      <d:propfind xmlns:d="DAV:">
        <d:prop>
          <d:current-user-principal />
          <d:displayname />
        </d:prop>
      </d:propfind>`
  });

  const body = probe.text.toLowerCase();
  const finalUrl = String(probe.finalUrl || '').toLowerCase();
  if (body.includes('nextcloud') || body.includes('/remote.php/dav') || finalUrl.includes('/remote.php/dav')) {
    return 'nextcloud';
  }

  return 'generic-carddav';
}

async function discoverAddressbookCandidates() {
  const { url, username } = getConfig();
  const normalized = ensureUrl(url);
  const provider = await autodetectProvider();

  const candidates = [normalized];
  if (provider === 'nextcloud' && !normalized.includes('/remote.php/dav')) {
    candidates.unshift(`${normalized}/remote.php/dav`);
  }
  if (provider === 'nextcloud') {
    candidates.push(`${normalized}/remote.php/dav/addressbooks/users/${encodeURIComponent(username)}/`);
  }

  return [...new Set(candidates)];
}

export async function listAddressbooks() {
  const candidates = await discoverAddressbookCandidates();
  const found = [];

  for (const candidate of candidates) {
    try {
      const response = await davRequest(candidate, {
        method: 'PROPFIND',
        depth: '1',
        body: `<?xml version="1.0"?>
          <d:propfind xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav">
            <d:prop>
              <d:displayname />
              <d:resourcetype />
            </d:prop>
          </d:propfind>`
      });

      for (const entry of getResponses(response.xml)) {
        const href = extractHref(entry);
        const prop = getProp(entry);
        const displayName = firstDefined(prop?.['d:displayname'], prop?.displayname, href);
        const resourceType = firstDefined(prop?.['d:resourcetype'], prop?.resourcetype, {});
        if (!resourceTypeLooksLikeAddressbook(resourceType)) continue;

        found.push({
          href: absoluteUrl(response.finalUrl || candidate, href),
          displayName
        });
      }
    } catch {
      // Try next candidate silently during discovery.
    }
  }

  const deduped = new Map();
  for (const item of found) {
    if (item?.href && !deduped.has(item.href)) {
      deduped.set(item.href, item);
    }
  }

  return [...deduped.values()];
}

export async function testConnection() {
  const provider = await autodetectProvider();
  const addressbooks = await listAddressbooks();
  return {
    provider,
    addressbooksFound: addressbooks.length,
    addressbooks
  };
}

export async function searchContacts(query) {
  if (!query) throw new Error('Missing search query');

  const { addressbook } = getConfig();
  if (!addressbook) {
    throw new Error('Set CARDDAV_ADDRESSBOOK in scripts/plugin/.env before searching contacts');
  }

  const response = await davRequest(addressbook, {
    method: 'REPORT',
    depth: '1',
    body: `<?xml version="1.0" encoding="UTF-8"?>
      <card:addressbook-query xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav">
        <d:prop>
          <d:getetag />
          <card:address-data />
        </d:prop>
      </card:addressbook-query>`
  });

  const q = query.toLowerCase();
  const matches = [];

  for (const entry of getResponses(response.xml)) {
    const href = extractHref(entry);
    const prop = getProp(entry);
    const vcard = firstDefined(prop?.['card:address-data'], prop?.['address-data'], prop?.addressData, '');
    if (!vcard) continue;

    const contact = parseVcard(vcard);
    if (!makeSearchableText(contact).includes(q)) continue;

    matches.push({
      href: absoluteUrl(response.finalUrl || addressbook, href),
      ...contact
    });
  }

  return matches;
}
