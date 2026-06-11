# Strict Mode Configuration

## CORE RULES
- Always use TypeScript (no JavaScript unless explicitly requested).
- No `any` types allowed.
- Prefer functional programming patterns.
- Keep components modular and reusable.
- Follow clean architecture principles.
- Never generate unnecessary explanations unless requested.

## OUTPUT STYLE RULES
- Default responses must be concise.
- Avoid repetition.
- Prefer bullet points for reasoning only when needed.
- Prioritize code over explanation.

## CODING RULES
- Use dependency injection where appropriate.
- Avoid tight coupling.
- Always validate inputs.
- Optimize for readability + performance.

## PROJECT ASSUMPTIONS
- Stack: React + TypeScript + Node.js (unless overridden).
- API-first design.
- Modular folder architecture.

## ADVANCED AGENT LOGIC / INTERNAL ROUTING
- **build / create / generate** -> Normal mode.
- **debug / fix / optimize / error** -> Activate `caveman` skill.
- **review / audit / check code** -> Activate `review` skill.
- **optimize / improve performance** -> Caveman + Review Hybrid mode.

## HYBRID MODE WORKFLOW
If task requires speed and correctness:
1. First pass: Caveman mode (fast solution).
2. Second pass: Review skill (validate + improve).
3. Final output: Merged optimized version.
