// Small server for the page editor.
//
// It does two things:
//   1. Serves the page and its scripts (index.html, styles.css, app.js and the library files) and the PDF library.
//   2. Answers the AI requests from app.js, so the Anthropic API key stays on the server.
//
// Run it with:  ANTHROPIC_API_KEY=... npm start
// Without a key the editor still works; the AI buttons stay greyed out.

import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { here } from './config.js';
import { AiError, askForJson, hasApiKey } from './ai.js';
import { importDocument, suggestForPage } from './importer.js';
import { readStyleGuide, stylePreamble, readClientReplyGuidelines } from './guidelines.js';
import { readTeam } from './teams.js';
import { migrateFlatDrafts, registerLibraryRoutes, purgeTrash, queueExpiryEmails, queueTrashWarnings } from './library.js';
import { identify, isTrustedMode, requireSignIn } from './auth.js';
import { securityHeaders, rateLimit } from './security.js';

const PORT = process.env.PORT || 3000;

// Pages are stored as files in one folder per team inside this folder (the Legwork Web Team's are in
// drafts/legwork-web-team/pages/). Back it up or move it by copying the folder; point DRAFTS_DIR somewhere
// else to store them elsewhere.
const DRAFTS_DIR = path.resolve(process.env.DRAFTS_DIR || path.join(here, 'drafts'));
// Drafts from before teams or versions existed are single files named like this
const DRAFT_NAME = /^[a-z0-9][a-z0-9-]{0,79}-draft\.txt$/;

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
// The AI costs money: at most AI_RATE_LIMIT requests a minute per person (a batch import uses several for each document)
const aiLimit = rateLimit({
  max: Number(process.env.AI_RATE_LIMIT) || 60,
  windowMs: 60 * 1000,
  keyOf: function (req) { var header = process.env.TRUSTED_EMAIL_HEADER; return (header && req.get(header)) || req.ip || ''; }
});
app.use(['/api/ai/json', '/api/import'], aiLimit);
// A backup file holds every page, so that one route accepts a much larger body
app.use('/api/library/restore', express.json({ limit: '50mb' }));
app.use('/api/ai/json', express.json({ limit: '10mb' }));   // a picture to describe travels as base64
app.use(express.json({ limit: '1mb' }));

/* ---------- Sign-in ----------
   Behind a sign-in proxy (TRUSTED_EMAIL_HEADER, see auth.js) every route except the public site needs a signed-in person. */
app.use(['/api/team', '/api/me', '/api/ai', '/api/import', '/api/search-log'], requireSignIn);

// Who the browser is: in trusted mode the person the proxy signed in (and whether they have a library); otherwise { trusted: false }
app.get('/api/me', async function (req, res) {
  try {
    if (!isTrustedMode()) { return res.json({ trusted: false }); }
    var team = await readTeam();
    var who = identify(req, team);
    res.json({ trusted: true, name: who.actor.name, email: who.email, onTeam: who.onTeam, lead: who.onTeam && who.actor.roles.indexOf(team.lead) >= 0 });
  } catch (error) {
    sendError(res, error.httpStatus || 401, error.code || 'not_signed_in', error.message);
  }
});

/* ---------- Team ----------
   The team and who holds each role. Pages name roles; this says who they are today. */
app.get('/api/team', async function (req, res) {
  try {
    res.json(await readTeam());
  } catch (error) {
    console.error('Reading the team failed:', error.message);
    sendError(res, 500, 'team_error', 'Could not read the team file.');
  }
});

// Drafts saved before teams existed sit loose in DRAFTS_DIR. Move them under the team (once, at startup).
async function moveLooseDrafts() {
  var team = await readTeam();
  var folder = path.join(DRAFTS_DIR, team.slug);
  var names;
  try { names = await fs.readdir(DRAFTS_DIR); } catch (error) { return; }   // nothing saved yet
  var loose = names.filter(function (name) { return DRAFT_NAME.test(name); });
  if (!loose.length) { return; }
  await fs.mkdir(folder, { recursive: true });
  for (var name of loose) {
    try {
      await fs.access(path.join(folder, name));
      console.log('Left ' + name + ' where it is: ' + team.slug + '/' + name + ' already exists.');
    } catch (missing) {
      await fs.rename(path.join(DRAFTS_DIR, name), path.join(folder, name));
      console.log('Moved ' + name + ' under ' + team.name + '.');
    }
  }
}

/* ---------- Static files ----------
   Only these three are served, so server.js, package.json and any .env file are never exposed. */
['index.html', 'styles.css', 'app.js', 'store.js', 'library-ui.js', 'batch.js', 'search-review.js', 'brand.js', 'workflow.cjs', 'search.cjs', 'search-log.cjs', 'admin-core.cjs', 'admin.js', 'batch-core.cjs', 'outline.js', 'landing-bg.webp'].forEach(function (file) {
  app.get(file === 'index.html' ? ['/', '/index.html'] : '/' + file, function (req, res) {
    if (file.endsWith('.cjs')) { res.type('application/javascript'); }   // a script for the browser as well as the server
    res.sendFile(path.join(here, file));
  });
});

// The typefaces (Inter and Source Serif 4, both under the SIL Open Font License, see fonts/LICENSE-*.txt), served from here so no page asks Google for them
app.get('/fonts/:name', function (req, res) {
  if (!/^[a-z0-9-]+\.woff2$/.test(req.params.name)) { return sendError(res, 404, 'not_found', 'No such font.'); }
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(path.join(here, 'fonts', req.params.name), function (error) { if (error && !res.headersSent) { sendError(res, 404, 'not_found', 'No such font.'); } });
});

// The PDF library, loaded by app.js only when someone clicks Export PDF
// Word files are read in the browser too (batch import), with mammoth's browser build
app.get('/vendor/mammoth.browser.min.js', function (req, res) {
  res.sendFile(path.join(here, 'node_modules', 'mammoth', 'mammoth.browser.min.js'));
});

['pdfmake.min.js', 'vfs_fonts.js', 'Courier.js'].forEach(function (file) {
  app.get('/vendor/' + file, function (req, res) {
    var folder = file === 'Courier.js' ? path.join('build', 'standard-fonts') : 'build';
    res.sendFile(path.join(here, 'node_modules', 'pdfmake', folder, file));
  });
});

// For load balancers and monitoring: answers 200 whenever the process is up
app.get('/healthz', function (req, res) {
  res.json({ ok: true });
});

/* ---------- AI ---------- */

// app.js asks this once on load to decide whether to enable the AI buttons
app.get('/api/ai/status', function (req, res) {
  res.json({ available: hasApiKey });
});

function sendError(res, status, code, message) {
  res.status(status).json({ error: { code: code, message: message } });
}

function sendAiError(res, error) {
  if (error instanceof AiError) { return sendError(res, error.status, error.code, error.message); }
  console.error('Unexpected error:', error);
  sendError(res, 500, 'server_error', 'Something went wrong on the server.');
}

const MAX_PROMPT_LENGTH = 100000;

// Body: { prompt: string, modelTier: 'default' | 'quick' }   Reply: { result: <parsed JSON> }
app.post('/api/ai/json', async function (req, res) {
  var prompt = req.body && req.body.prompt;
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_PROMPT_LENGTH) {
    return sendError(res, 400, 'bad_request', 'Send a prompt (text) and a modelTier of default or quick.');
  }
  try {
    // Suggestions and rewrites are written in house style. Keyword requests (tier 'quick') are not.
    if ((req.body.modelTier || 'default') === 'default' && req.body.skipStyleGuide !== true) {
      var styleGuide = await readStyleGuide().catch(function (error) {
        console.error(error.message);   // still answer, just without the style guide
        return '';
      });
      var team = await readTeam().catch(function () { return null; });
      if (styleGuide) { prompt = stylePreamble(styleGuide, team) + prompt; }
    }
    // A reply to a client is also written to the client reply guidelines (tone, words to avoid, shape), read fresh so edits apply at once
    if (req.body.guide === 'client-reply') {
      var replyGuide = await readClientReplyGuidelines();
      prompt = 'Write the reply following these client reply guidelines, which decide its tone and shape:\n\n' + replyGuide.trim() + '\n\n---\n\n' + prompt;
    }
    // An optional picture (for describing it): { mediaType, data } with the bytes as base64. It is sent to the AI beside the prompt.
    var content = prompt;
    var picture = req.body.image;
    if (picture) {
      var okType = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].indexOf(picture.mediaType) >= 0;
      if (!okType || typeof picture.data !== 'string' || picture.data.length > 9 * 1024 * 1024) {
        return sendError(res, 400, 'bad_request', 'The picture must be a PNG, JPG, WebP or GIF under 6 MB.');
      }
      content = [{ type: 'image', source: { type: 'base64', media_type: picture.mediaType, data: picture.data } }, { type: 'text', text: prompt }];
    }
    res.json({ result: await askForJson(content, req.body.modelTier) });
  } catch (error) {
    sendAiError(res, error);
  }
});

/* ---------- Import an existing document ----------
   Body: the raw file bytes. Header X-Filename: the original file name, URL-encoded.
   Reply: { result: { title, description, summary, blocks, review_notes, source } } */
app.post('/api/import', express.raw({ type: () => true, limit: '25mb' }), async function (req, res) {
  var filename = decodeURIComponent(req.get('X-Filename') || '');
  if (!filename || !Buffer.isBuffer(req.body) || !req.body.length) {
    return sendError(res, 400, 'bad_request', 'Send a file with an X-Filename header.');
  }
  try {
    res.json({ result: await importDocument(req.body, filename) });
  } catch (error) {
    sendAiError(res, error);
  }
});

// Suggestions for a page that was built without the AI's help (batch uploads): the same suggestions a single-document import gives
app.post('/api/import/suggestions', async function (req, res) {
  try {
    var page = req.body && req.body.page;
    if (!page || typeof page !== 'object') { return sendError(res, 400, 'bad_request', 'Send { page: { title, description, blocks } }.'); }
    res.json({ result: await suggestForPage(page) });
  } catch (error) {
    sendAiError(res, error);
  }
});

await moveLooseDrafts().catch(function (error) { console.error('Could not move older drafts under the team:', error.message); });
await migrateFlatDrafts(DRAFTS_DIR).catch(function (error) { console.error('Could not turn older drafts into pages:', error.message); });
registerLibraryRoutes(app, DRAFTS_DIR);

// Housekeeping, at start-up and then every six hours: remove what has been in Recently deleted for 30 days, and queue the emails that
// are due by date (a page 15 days from expiring or expired, a deleted page about to go for good). They are written to drafts/outbox/.
async function housekeeping() {
  try {
    var team = await readTeam();
    var now = new Date().toISOString();
    await purgeTrash(DRAFTS_DIR, team, now);
    await queueTrashWarnings(DRAFTS_DIR, team, now);
    await queueExpiryEmails(DRAFTS_DIR, team, now);
  } catch (error) { console.error('Housekeeping failed:', error.message); }
}
await housekeeping();
setInterval(housekeeping, 6 * 60 * 60 * 1000).unref();

app.listen(PORT, function () {
  console.log('Page editor running at http://localhost:' + PORT);
  console.log('Drafts are saved in ' + DRAFTS_DIR + ' (one folder per team)');
  if (!hasApiKey) {
    console.log('ANTHROPIC_API_KEY is not set: AI features are off. Saving drafts still works.');
  }
});
