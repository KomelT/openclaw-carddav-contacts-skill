# OpenClaw CardDAV Contacts Skill

A companion skill for the OpenClaw CardDAV contacts plugin.

## Purpose

This skill tells the agent how to use CardDAV contacts in conversation.
It defines the user-facing workflow for contact lookup, ambiguity handling, and follow-up actions.

Examples:
- `message X`
- `call X`
- `send a message to X`
- `call contact X`

## What belongs here

This skill contains:
- setup guidance
- plugin-first behavior
- contact lookup flow
- exact-match then fallback matching guidance
- ambiguity resolution rules
- safe user-facing behavior before messaging or calling

## What does not belong here

This skill should not become the raw CardDAV implementation.
That belongs in the plugin.

Plugin path:
- `/home/komelt/.openclaw/workspace/plugins/openclaw-carddav-contacts-plugin`

## Runtime preference

Preferred order:
1. Use installed CardDAV plugin tools if available.
2. Use local helper code only as a fallback.
3. Do not manually duplicate plugin behavior if runtime tools already exist.

## Sync rule

Keep this skill in sync with the real plugin behavior.
If the plugin changes discovery, lookup, fallback behavior, configuration flow, or output shape, update this skill too.

Plugin repository:
- <https://github.com/KomelT/openclaw-carddav-contacts-plugin>

## Packaging

This skill can be packaged as a `.skill` bundle for distribution.
The main instructions live in `SKILL.md`.
