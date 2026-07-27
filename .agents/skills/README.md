# Shared Agent Skills

Each subdirectory contains one repository-owned skill in `SKILL.md`.

The portable invocation contract is:

```txt
/skill-name (when the agent interface supports slash commands)
  -> .agents/skills/skill-name/SKILL.md
```

When slash commands are unavailable, an agent must load the same file when the
user names the skill or when the task matches its description. Do not create
per-platform copies of skills; adapter-specific setup belongs outside this
repository-owned skill library.
