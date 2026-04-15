import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env') });

export function getConfig() {
  const url = process.env.CARDDAV_URL?.trim();
  const username = process.env.CARDDAV_USERNAME?.trim();
  const password = process.env.CARDDAV_PASSWORD;
  const addressbook = process.env.CARDDAV_ADDRESSBOOK?.trim() || null;
  const provider = process.env.CARDDAV_PROVIDER?.trim() || null;

  if (!url || !username || !password) {
    throw new Error('Missing CARDDAV_URL, CARDDAV_USERNAME, or CARDDAV_PASSWORD in skills/carddav-contacts/scripts/plugin/.env');
  }

  return { url, username, password, addressbook, provider };
}
