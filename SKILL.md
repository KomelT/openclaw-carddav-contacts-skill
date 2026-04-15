---
name: carddav-contacts
description: Read and search CardDAV contacts from providers like Nextcloud and other CardDAV servers. Use when creating or improving a read-only CardDAV integration, diagnosing CardDAV connection issues, generating helper code for contact discovery and search, or designing a setup flow that asks only for server URL, username, and app password, stores local credentials in a .env file, and auto-detects the provider before asking follow-up questions.
---

# CardDAV Contacts

## Overview

Use this skill when the user wants a read-only contacts integration based on CardDAV rather than a provider-specific address book API.

Keep the implementation read-only. Do not design create, update, delete, or sync-back flows unless the user later asks for them explicitly.

Prefer a real CardDAV plugin or registered tool over the bundled helper code whenever one is available. Treat the helper under `scripts/plugin/` as a fallback for local development, debugging, or bootstrapping before a proper plugin is installed.

## Prefer plugin-backed execution

Before using the helper code in this skill, check whether a CardDAV plugin or CardDAV tools are already available in the runtime.

Preferred order:

1. Use an installed CardDAV plugin or registered CardDAV tools if they exist.
2. Use the helper inside this skill only as a fallback.
3. Avoid duplicating plugin behavior manually if the runtime already exposes the needed tools.

If the user wants this capability to be durable and reusable, recommend installing the plugin instead of relying on the helper scripts alone.

If the plugin is not installed but the skill detects that one exists in a known publish location, it is appropriate to suggest installing it. Keep the suggestion short and practical.

## Default setup model

Use this setup flow by default:

1. Ask for the server URL.
2. Ask for the username.
3. Ask for the app password or login password.
4. Store credentials locally in a `.env` file for the plugin or script.
5. Auto-detect the provider from the URL and DAV discovery responses.
6. Ask a follow-up question only if discovery is ambiguous or fails.
7. Discover address books.
8. Read and search contacts.

Do not ask for provider type up front unless the user explicitly wants to choose it manually.

## Local credential storage

For local development or a local plugin, it is acceptable to use a `.env` file.

Use these variables by default:

- `CARDDAV_URL`
- `CARDDAV_USERNAME`
- `CARDDAV_PASSWORD`
- `CARDDAV_ADDRESSBOOK` as optional
- `CARDDAV_PROVIDER` as optional cached autodetect result

Rules:

- Prefer app passwords over primary account passwords when available.
- Treat `.env` as sensitive and do not commit it.
- Use `scripts/plugin/.env.example` as the starter template for local credentials when implementing the helper inside this skill.
- Do not copy credentials into chat summaries, memory files, or example code.

## Auto-detect provider

Try provider detection automatically after collecting URL and credentials.

Detection sources can include:

- URL shape
- Redirect targets
- DAV discovery responses
- Common path conventions
- Returned headers or XML properties when useful

Expected behavior:

- If the result clearly looks like Nextcloud, continue with Nextcloud-aware assumptions.
- If the result is unclear, continue with generic CardDAV assumptions.
- If discovery is ambiguous, ask a short follow-up question instead of guessing too much.

## Minimum user inputs

Ask only for:

- Server URL
- Username
- App password or password

Ask later only if needed for:

- Selecting one address book from several discovered options
- Confirming provider if autodetect is inconclusive
- Fixing a malformed or incomplete URL

Do not ask for profile fields like first name, last name, or display name.

## Core capabilities

### Level 1, connection test and discovery

Support these first:

- Validate credentials
- Discover principal URL
- List available address books
- Show address book display names and URLs

This is the safest first milestone and avoids reading from the wrong collection.

### Level 2, read and search operations

Add:

- List contacts from an address book
- Search by first name, last name, full name, email, phone number
- Return normalized contact fields, full name, given name, family name, emails, phones, organization, uid

## Agent behavior for user requests

When the user asks for an action like:

- `piši X`
- `pokliči X`
- `send a message to X`
- `call X`

use CardDAV as the contact lookup layer before acting.

Default lookup behavior:

1. Try an exact or full-name search first.
2. If that returns no good match, split the request into likely first name and last name parts.
3. Search by first name only.
4. Search by last name only.
5. Merge and deduplicate the candidate contacts.
6. Present the likely matches to the user in chat before taking action, unless there is only one clearly correct match.

When there is exactly one strong match:

- It is acceptable to continue directly with the requested action.
- Briefly state which contact was matched.
- If the action is sensitive or could affect the wrong person, prefer one short confirmation anyway.

When there are multiple plausible matches:

- Show the candidates clearly.
- Ask the user which one they mean.
- Do not guess when a wrong match could message or call the wrong person.

When no exact match exists but a likely fallback appears:

- Say that no exact match was found.
- Offer the closest fallback matches.
- Let the user confirm before sending or calling.

When a contact is found and the user asked to send a message:

- Prefer showing the resolved contact and destination first in chat.
- Then perform the send action.
- Preserve any user-requested signing or formatting conventions.

When the user asked to call someone:

- Resolve the contact first.
- Show the found number if helpful.
- Only continue if the call path or tool is available and the match is clear.

Keep this behavior in the agent workflow layer, not in the raw plugin implementation. The plugin should stay focused on discovery, lookup, and normalized results.

### Explicit non-goals

Do not include:

- Create contact
- Update contact
- Delete contact
- Bulk sync writes

If the user later asks for write support, treat that as a separate expansion.

## Protocol guidance

Use CardDAV and WebDAV conventions rather than provider-specific private APIs.

Common request patterns:

- `PROPFIND` for discovery and metadata
- `REPORT` for addressbook-query searches and reads
- Read `.vcf` resources without modifying them

Important details:

- Use Basic auth only over HTTPS
- Preserve server-returned URLs exactly
- Expect XML for discovery and vCard data for contacts
- Support common vCard fields first before handling edge cases
- Normalize names, email addresses, and phone numbers consistently

## Nextcloud-specific notes

When autodetect or the user indicates Nextcloud:

- Expect CardDAV under `/remote.php/dav`
- Address books commonly live under `addressbooks/users/<username>/`
- Discovery is more reliable than hardcoding a single path
- Recommend app passwords instead of the main password
- Watch for reverse proxy behavior, trailing slashes, and redirects

## Output expectations

When building code or a helper inside this skill, include:

- A minimal setup flow based on URL, username, and password
- `.env` support for local credentials via `scripts/plugin/.env`
- Connection test step
- Provider autodetect step
- Address book discovery step
- Clear error messages for auth failure, bad URL, TLS problems, and empty address book lists
- A small example flow for listing address books and finding a contact by name
- A clear statement that the integration is read-only
- Clear preference for installed plugin tools over the local helper when both exist

## Failure handling

If connection fails, check in this order:

1. URL correctness
2. HTTPS and certificate issues
3. Username and app password
4. Whether the endpoint is the DAV root versus a single address book URL
5. Reverse proxy or path prefix issues

If autodetect is unclear, ask a focused follow-up question instead of requiring a full reconfiguration.

If discovery works but reads fail, check:

- Whether the chosen address book is correct
- Whether the REPORT body matches the expected CardDAV query
- Whether the returned vCard fields are being parsed correctly

## Keep the setup human-friendly

The default first-run prompt should feel small and practical:

1. Server URL
2. Username
3. App password
4. Test connection
5. Autodetect provider
6. Choose address book only if multiple are found

Ask extra questions only when autodetect or discovery cannot proceed cleanly.
