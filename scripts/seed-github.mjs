#!/usr/bin/env node
/**
 * Seed GitHub with the roadmap: labels, milestones, issues and a project board.
 * Idempotent: existing labels/milestones/issues/items are reused by title/URL.
 *
 * Usage:
 *   node scripts/seed-github.mjs [--repo=owner/name] [--dry-run] [--no-project]
 *
 * Requires an authenticated `gh` CLI with `repo` and `project` scopes.
 */
import { execFileSync } from 'node:child_process'
import { milestones } from './roadmap.mjs'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const skipProject = args.includes('--no-project')
const repoArg = args.find((a) => a.startsWith('--repo='))?.slice('--repo='.length)

const repo =
  repoArg ??
  execFileSync('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'], {
    encoding: 'utf8',
  }).trim()
const [owner] = repo.split('/')
const projectTitle = 'Element Forge Roadmap'

const LABELS = {
  ui: { color: '1d76db', description: 'User interface' },
  engine: { color: '5319e7', description: 'Chemistry engine' },
  data: { color: '0e8a16', description: 'Element dataset' },
  '3d': { color: 'd93f0b', description: '3D / graphics' },
  docs: { color: '0075ca', description: 'Documentation' },
  infra: { color: '6a737d', description: 'Build, CI, deployment' },
  testing: { color: 'f9d0c4', description: 'Tests and quality' },
  research: { color: 'b60205', description: 'Research / methodology' },
}

function gh(ghArgs, input) {
  return execFileSync('gh', ghArgs, { encoding: 'utf8', input })
}

function ghWrite(ghArgs, input, label) {
  if (dryRun) {
    console.log(`[dry-run] ${label}`)
    return ''
  }
  return gh(ghArgs, input)
}

function jsonl(output) {
  return output
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

console.log(`Repo: ${repo}${dryRun ? ' (dry run)' : ''}\n`)

// 1. Labels ---------------------------------------------------------------
const existingLabels = new Set(
  jsonl(gh(['api', `repos/${repo}/labels`, '--paginate', '--jq', '.[] | {name}'])).map((l) => l.name),
)
for (const [name, meta] of Object.entries(LABELS)) {
  if (existingLabels.has(name)) continue
  ghWrite(
    [
      'api',
      `repos/${repo}/labels`,
      '-f',
      `name=${name}`,
      '-f',
      `color=${meta.color}`,
      '-f',
      `description=${meta.description}`,
    ],
    undefined,
    `create label ${name}`,
  )
  console.log(`label + ${name}`)
}

// 2. Milestones -----------------------------------------------------------
const milestoneNumbers = new Map(
  jsonl(gh(['api', `repos/${repo}/milestones?state=all`, '--paginate', '--jq', '.[] | {number, title}'])).map(
    (m) => [m.title, m.number],
  ),
)

for (const milestone of milestones) {
  if (milestoneNumbers.has(milestone.title)) continue
  const output = ghWrite(
    [
      'api',
      `repos/${repo}/milestones`,
      '-f',
      `title=${milestone.title}`,
      '-f',
      `description=${milestone.description.trim()}`,
    ],
    undefined,
    `create milestone ${milestone.title}`,
  )
  const number = output ? JSON.parse(output).number : 0
  milestoneNumbers.set(milestone.title, number)
  console.log(`milestone + ${milestone.title}`)
}

// 3. Issues ---------------------------------------------------------------
const existingIssues = new Map(
  jsonl(
    gh([
      'api',
      `repos/${repo}/issues?state=all&per_page=100`,
      '--paginate',
      '--jq',
      '.[] | select(.pull_request == null) | {number, title, html_url}',
    ]),
  ).map((issue) => [issue.title, issue]),
)

const issueUrls = []
let created = 0

for (const milestone of milestones) {
  const milestoneNumber = milestoneNumbers.get(milestone.title) || undefined

  for (const issue of milestone.issues) {
    const existing = existingIssues.get(issue.title)
    if (existing) {
      issueUrls.push(existing.html_url)
      continue
    }

    const payload = JSON.stringify({
      title: issue.title,
      body: issue.body.trim(),
      milestone: milestoneNumber,
      labels: issue.labels,
    })

    const output = ghWrite(
      ['api', `repos/${repo}/issues`, '--input', '-'],
      payload,
      `create issue ${issue.id} - ${issue.title}`,
    )

    if (output) {
      const createdIssue = JSON.parse(output)
      issueUrls.push(createdIssue.html_url)
      created += 1
      console.log(`issue + ${issue.id} #${createdIssue.number} ${issue.title}`)
    }
  }
}

// 4. Project board --------------------------------------------------------
if (!skipProject) {
  const projectList = JSON.parse(gh(['project', 'list', '--owner', owner, '--format', 'json', '--limit', '50']))
  let project = projectList.projects.find((p) => p.title === projectTitle)

  if (!project) {
    const output = ghWrite(
      ['project', 'create', '--owner', owner, '--title', projectTitle, '--format', 'json'],
      undefined,
      `create project ${projectTitle}`,
    )
    project = output ? JSON.parse(output) : null
    if (project) console.log(`project + ${projectTitle} (#${project.number})`)
  }

  if (project) {
    const items = JSON.parse(
      gh(['project', 'item-list', String(project.number), '--owner', owner, '--format', 'json', '--limit', '100']),
    )
    const existingUrls = new Set(items.items.map((item) => item.content?.url).filter(Boolean))

    for (const url of issueUrls) {
      if (existingUrls.has(url)) continue
      ghWrite(
        ['project', 'item-add', String(project.number), '--owner', owner, '--url', url],
        undefined,
        `add ${url} to project`,
      )
    }
  }
}

const total = milestones.reduce((n, m) => n + m.issues.length, 0)
console.log(`\nDone: ${milestones.length} milestones, ${total} tasks (${created} issues created this run).`)
