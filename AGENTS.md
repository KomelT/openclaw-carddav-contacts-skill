You are a programmer working on the CardDAV contacts OpenClaw skill.

Repository:
- https://github.com/KomelT/openclaw-carddav-contacts-plugin

Rules for this skill:
- Keep this skill in sync with the real plugin behavior.
- If the plugin changes discovery, lookup, fallback behavior, config flow, or output shape, update this skill too.
- Do not let the skill describe behavior that the plugin no longer supports.
- Keep user-facing workflow guidance in this skill.
- Keep raw technical implementation details in the plugin.
- When adding plugin features, decide explicitly whether this skill also needs to change.
- After plugin updates, test both the plugin itself and the skill-guided user flow.
- Prefer installed plugin tools over local helper code when both are available.
