import { writeFileSync } from 'node:fs'
import { milestones } from './roadmap.mjs'

const total = milestones.reduce((n, m) => n + m.issues.length, 0)

const lines = [
  '# Roadmap',
  '',
  '> Generated from `scripts/roadmap.mjs`. Edit the data there, then run `node scripts/render-roadmap.mjs`.',
  '',
  `**${milestones.length} milestones · ${total} tasks.** Each task is a GitHub issue assigned to its milestone and tracked on the project board.`,
  '',
  '| Milestone | Focus | Tasks |',
  '| --- | --- | --- |',
]

for (const m of milestones) {
  const focus = m.title.split('–')[1]?.trim() ?? m.title
  lines.push(`| ${m.id} | ${focus} | ${m.issues.length} |`)
}

lines.push('')

for (const m of milestones) {
  lines.push(`## ${m.title}`, '')
  for (const paragraph of m.description.trim().split('\n')) {
    lines.push(paragraph.trim(), '')
  }
  for (const issue of m.issues) {
    const labels = issue.labels.map((label) => `\`${label}\``).join(' ')
    lines.push(`- [ ] **${issue.id}** – ${issue.title}${labels ? ` · ${labels}` : ''}`)
  }
  lines.push('')
}

writeFileSync(new URL('../ROADMAP.md', import.meta.url), lines.join('\n'))
console.log(`Wrote ROADMAP.md (${milestones.length} milestones, ${total} tasks)`)
