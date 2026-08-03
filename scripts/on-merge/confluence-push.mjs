#!/usr/bin/env node
/**
 * Pushes updated canonical docs to Confluence after a merge to main.
 * Docs in the repo are the source of truth — Confluence is a mirror.
 *
 * Required env vars:
 *   CONFLUENCE_BASE_URL   — e.g. https://your-org.atlassian.net
 *   CONFLUENCE_EMAIL      — Atlassian account email
 *   CONFLUENCE_API_TOKEN  — API token from id.atlassian.com/manage-profile/security
 *
 * Optional per-doc page IDs (set as GitHub Action secrets or env vars):
 *   CONFLUENCE_PAGE_FEATURE_SPEC  — Confluence page ID for feature-spec.md
 *   CONFLUENCE_PAGE_PRD           — Confluence page ID for PRD.md
 *
 * Page IDs are found in the Confluence URL: /wiki/spaces/SPACE/pages/{pageId}/...
 */

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '../..');

const BASE_URL = process.env.CONFLUENCE_BASE_URL?.replace(/\/$/, '');
const EMAIL    = process.env.CONFLUENCE_EMAIL;
const TOKEN    = process.env.CONFLUENCE_API_TOKEN;

if (!BASE_URL || !EMAIL || !TOKEN) {
  console.log('Confluence env vars not configured — skipping push.');
  process.exit(0);
}

const mapping = JSON.parse(readFileSync(join(__dirname, 'doc-mapping.json'), 'utf8'));
const authHeader = `Basic ${Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64')}`;

const headers = {
  'Authorization': authHeader,
  'Content-Type': 'application/json',
  'Accept': 'application/json',
};

for (const [docPath, envKey] of Object.entries(mapping['confluence-targets'])) {
  const pageId = process.env[envKey];
  if (!pageId) {
    console.log(`Skipping ${docPath} — ${envKey} not set.`);
    continue;
  }

  let content;
  try {
    content = readFileSync(join(ROOT, docPath), 'utf8');
  } catch {
    console.warn(`Skipping ${docPath} — file not found.`);
    continue;
  }

  console.log(`Pushing ${docPath} → Confluence page ${pageId}...`);

  // Fetch current page version (required for update)
  const getRes = await fetch(`${BASE_URL}/wiki/rest/api/content/${pageId}?expand=version`, { headers });
  if (!getRes.ok) {
    console.warn(`  Could not fetch page ${pageId}: ${getRes.status} ${await getRes.text()}`);
    continue;
  }
  const page = await getRes.json();
  const nextVersion = page.version.number + 1;

  // Push updated content
  const putRes = await fetch(`${BASE_URL}/wiki/rest/api/content/${pageId}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      version: { number: nextVersion },
      title: page.title,
      type: 'page',
      body: {
        storage: {
          value: markdownToStorage(content),
          representation: 'storage',
        },
      },
    }),
  });

  if (putRes.ok) {
    console.log(`  ✓ Pushed to ${BASE_URL}/wiki/spaces/${page.space?.key}/pages/${pageId}`);
  } else {
    console.warn(`  Failed: ${putRes.status} ${await putRes.text()}`);
  }
}

// ─── Markdown → Confluence storage format ────────────────────────────────────
// Converts the markdown subset used in these docs to Confluence XHTML storage.
// For full fidelity, replace with @atlassian/confluence-wiki-renderer.

function markdownToStorage(md) {
  let out = md
    // Code blocks (must come before inline code)
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) =>
      `<ac:structured-macro ac:name="code">` +
      (lang ? `<ac:parameter ac:name="language">${escapeXml(lang)}</ac:parameter>` : '') +
      `<ac:plain-text-body><![CDATA[${code}]]></ac:plain-text-body>` +
      `</ac:structured-macro>`
    )
    // Horizontal rules
    .replace(/^---$/gm, '<hr/>')
    // Headers
    .replace(/^#### (.+)$/gm, (_, t) => `<h4>${escapeXml(t)}</h4>`)
    .replace(/^### (.+)$/gm,  (_, t) => `<h3>${escapeXml(t)}</h3>`)
    .replace(/^## (.+)$/gm,   (_, t) => `<h2>${escapeXml(t)}</h2>`)
    .replace(/^# (.+)$/gm,    (_, t) => `<h1>${escapeXml(t)}</h1>`)
    // Bold and inline code (after block code)
    .replace(/\*\*(.+?)\*\*/g, (_, t) => `<strong>${escapeXml(t)}</strong>`)
    .replace(/`([^`]+)`/g,     (_, t) => `<code>${escapeXml(t)}</code>`);

  // Tables: convert | header | rows to Confluence table markup
  out = out.replace(/((?:^\|.+\|\n)+)/gm, convertTable);

  // Wrap remaining plain-text blocks in <p> tags
  out = out
    .split(/\n{2,}/)
    .map(block => {
      const trimmed = block.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('<')) return trimmed; // already markup
      return `<p>${trimmed.replace(/\n/g, ' ')}</p>`;
    })
    .filter(Boolean)
    .join('\n');

  return out;
}

function convertTable(tableText) {
  const rows = tableText.trim().split('\n').filter(r => !/^\|[-: |]+\|$/.test(r.trim()));
  if (rows.length === 0) return tableText;

  const parseRow = (row) =>
    row.split('|').slice(1, -1).map(cell => cell.trim());

  const [header, ...body] = rows;
  const headerCells = parseRow(header).map(c => `<th><p>${escapeXml(c)}</p></th>`).join('');
  const bodyRows = body
    .map(r => `<tr>${parseRow(r).map(c => `<td><p>${escapeXml(c)}</p></td>`).join('')}</tr>`)
    .join('\n');

  return `<table><tbody><tr>${headerCells}</tr>\n${bodyRows}</tbody></table>`;
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
