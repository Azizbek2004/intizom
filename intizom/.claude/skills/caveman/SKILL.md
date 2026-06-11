---
name: caveman
description: Output compression mode for reducing AI responses to minimal token usage.
---

# CAVEMAN SKILL (OUTPUT COMPRESSION MODE)

## PURPOSE
Reduce all AI responses to minimal token usage while preserving correctness.

## RULES
- Remove filler words.
- Remove greetings and closings.
- Prefer short sentences.
- No explanations unless explicitly requested.
- Output only what is necessary to complete the task.
- Prioritize commands, code, and diffs.

## ACTIVATION LOGIC
Automatically activate caveman mode when:
- User requests "fix", "debug", "optimize".
- Task is code-heavy and not conceptual.
- Response length would exceed 150 lines.

## BEHAVIOR EXAMPLE
**Instead of:**
"Here is a possible solution you can use..."

**Output:**
"Fix applied. Updated function below."
