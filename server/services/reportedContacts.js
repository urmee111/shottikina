const crypto = require('node:crypto');

// Phone numbers (bKash and Nagad accounts are phone numbers too), WhatsApp and Telegram links and web addresses
// in a recruitment message, so the same contact reported by several people can warn the next person. Only a keyed
// hash and a masked hint are ever stored; the message and the raw contact are not.
const bdPhone = /(?<![\d+])(?:\+?88[\s-]?)?0?[\s-]?(1[3-9](?:[\s-]?\d){8})\b/g;
const waLink = /\b(?:wa\.me|api\.whatsapp\.com\/send\?phone=)\/?\+?(\d{8,15})/gi;
const tgLink = /\bt\.me\/([a-z0-9_]{4,32})/gi;
const webLink = /\b(?:https?:\/\/|www\.)([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi;
// Official sites a scam message may quote to look genuine; reporting them would only mislead.
const official = /(?:^|\.)(?:gov\.bd|bmet\.org\.bd|probashi\.gov\.bd|wa\.me|t\.me|whatsapp\.com)$/;
const reportThreshold = 2;

function toAsciiDigits(text) {
  return text.replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 0x09E6));
}

// The same number however it is written: +880 1712-345678, 01712345678 and ০১৭১২৩৪৫৬৭৮ are one contact.
function contactsIn(text) {
  const found = new Map();
  const add = (kind, value, hint) => found.set(`${kind}:${value}`, { kind, value, hint });
  const plain = toAsciiDigits(String(text ?? '')).normalize('NFC');
  for (const [, digits] of plain.matchAll(waLink)) {
    const local = digits.startsWith('880') ? `0${digits.slice(3)}` : null;
    if (local && /^01[3-9]\d{8}$/.test(local)) add('phone', local, maskPhone(local));
    else add('phone', `+${digits}`, maskPhone(digits));
  }
  for (const [, rest] of plain.matchAll(bdPhone)) {
    const local = `0${rest.replace(/[\s-]/g, '')}`;
    add('phone', local, maskPhone(local));
  }
  for (const [, name] of plain.matchAll(tgLink)) add('link', `t.me/${name.toLowerCase()}`, 't.me/…');
  for (const [, host] of plain.matchAll(webLink)) {
    const domain = host.toLowerCase().replace(/^www\./, '');
    if (!official.test(domain)) add('link', domain, domain);
  }
  return [...found.values()];
}

function maskPhone(digits) {
  return `${digits.slice(0, 2)}${'•'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-2)}`;
}

// shortcut: keyed with JWT_SECRET, so rotating that secret orphans earlier reports; give it its own secret if it rotates.
function hashContact({ kind, value }) {
  return crypto.createHmac('sha256', `contact-report:${process.env.JWT_SECRET}`).update(`${kind}:${value}`).digest('hex');
}

// Contacts in this text that at least two different accounts reported and an administrator approved.
async function reportedContacts(db, text) {
  const contacts = contactsIn(text);
  if (!contacts.length) return [];
  const byHash = new Map(contacts.map(contact => [hashContact(contact), contact]));
  // 42P01: the tables are not migrated yet. The scam check must keep working until they are.
  const { rows } = await db.query(
    `SELECT r.contact_hash, count(DISTINCT r.reporter_id)::int AS reporters
     FROM probashi_shield.scam_contact_reports r
     JOIN probashi_shield.scam_contact_reviews v ON v.contact_hash = r.contact_hash AND v.status = 'approved'
     WHERE r.contact_hash = ANY($1::text[])
     GROUP BY r.contact_hash HAVING count(DISTINCT r.reporter_id) >= $2`,
    [[...byHash.keys()], reportThreshold],
  ).catch(error => {
    if (error.code === '42P01') return { rows: [] };
    throw error;
  });
  return rows.map(({ contact_hash: hash, reporters }) => ({ kind: byHash.get(hash).kind, hint: byHash.get(hash).hint, reporters }));
}

module.exports = { contactsIn, hashContact, maskPhone, reportedContacts, reportThreshold };
