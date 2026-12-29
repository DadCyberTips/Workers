// DadCyberTips forms: receives the website's forms and passes them to Brevo.
// Settings (Worker > Settings > Variables and Secrets):
//   BREVO_API_KEY    secret  Brevo > SMTP & API > API keys
//   BREVO_LIST_ID    text    number of the list new subscribers join
//   DOI_TEMPLATE_ID  text    number of your double opt-in template
//   SENDER_EMAIL     text    an address verified in Brevo, such as info@dadcybertips.com
//   OWNER_EMAIL      text    where contact form messages go
//   ALLOWED_ORIGINS  text    https://dadcybertips.com,https://www.dadcybertips.com

const TOPICS = ['passwords', 'devices', 'scams', 'privacy', 'kids', 'parents', 'class'];
const CATEGORIES = ['General Inquiry', '1-on-1 Coaching', 'Speaking/Workshop', 'Corporate Training', 'Exclusive Community',
  'Partnership', 'Media/Press', 'Customer Support', 'Request Data Removal', 'Other'];
const ADULT_GROUPS = ['young-adults', 'thirties', 'adults', 'seniors'];
const BOOKS = {
  'ai-scam-playbook': ['The AI Scam Playbook', 'https://payhip.com/b/4GiRH', 'How AI is being used in new scams, and how to protect your family.'],
  'taking-back-control': ['Taking Back Control', 'https://payhip.com/b/zjgfh', 'Practical steps you can take today to reclaim your digital privacy.'],
};
const TIPS = {
  urgency: 'You missed some pressure to act fast. Real organizations give you time. A countdown or threat is your cue to slow down.',
  sender: "You missed some senders that didn't check out. Look at the real address or number, not the display name.",
  link: "You missed some web addresses that didn't match. Read the domain just before the first single slash.",
  payment: 'You missed some strange ways to pay. Gift cards, crypto, Zelle and cash couriers are how scammers get paid.',
  data: 'You missed some requests for personal details. Never share codes, passwords, ID or account numbers with someone who contacted you.',
  contact: 'You missed some requests to call or message. Use contact details you find yourself, like the back of your card.',
  toogood: 'You missed some offers that were too good to be true. Huge discounts, easy money and surprise prizes are bait.',
  secrecy: 'You missed some requests for secrecy. Anyone who wants you to keep it quiet is trying to stop someone from checking.',
  none: 'You spotted every type of red flag. Nice work. Teach someone else what you know.',
};

const isEmail = v => typeof v === 'string' && v.length < 255 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(v);
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);
const whole = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function brevo(env, path, body) {
  const response = await fetch('https://api.brevo.com/v3/' + path, {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    console.error('Brevo', path, response.status, await response.text());
    throw new Error('Brevo refused the request');
  }
}

// Sends Brevo's confirmation email. The person joins the list only after clicking it.
async function signup(d, env) {
  const topics = Array.isArray(d.topics) ? d.topics.filter(t => TOPICS.includes(t)) : [];
  if (!isEmail(d.email) || !topics.length) return false;
  const attributes = { TOPICS: topics.join(', '), SOURCE: ['Quiz', 'Class', 'Phish game'].includes(d.source) ? d.source : 'Signup' };
  if (whole(d.score, 10)) attributes.QUIZ_SCORE = d.score;
  await brevo(env, 'contacts/doubleOptinConfirmation', {
    email: d.email, attributes, includeListIds: [Number(env.BREVO_LIST_ID)],
    templateId: Number(env.DOI_TEMPLATE_ID), redirectionUrl: 'https://dadcybertips.com/',
  });
  return true;
}

async function contact(d, env) {
  const name = text(d.name, 100).replace(/\s+/g, ' ');
  if (!isEmail(d.email) || !name || !CATEGORIES.includes(d.category)) return false;
  const lines = [['From', name], ['Email', d.email], ['Company', text(d.organization, 150)], ['Phone', text(d.phone, 40)], ['About', d.category]].filter(l => l[1]);
  await brevo(env, 'smtp/email', {
    sender: { name: 'DadCyberTips website', email: env.SENDER_EMAIL }, to: [{ email: env.OWNER_EMAIL }],
    replyTo: { email: d.email, name: name.slice(0, 70) }, subject: `${d.category}: ${name.replace(/\s+/g, ' ')}`,
    textContent: lines.map(l => l.join(': ')).join('\n') + '\n\n' + (text(d.comments, 5000) || '(No message)'),
  });
  return true;
}

// The site only sends numbers and keywords. All wording and links are here,
// so nobody can use this address to send their own message.
async function results(d, env) {
  const n = { score: whole(d.score, 400), max: whole(d.max, 400), right: whole(d.right_calls, 12), scams: whole(d.scams_caught, 6),
    real: whole(d.real_trusted, 6), found: whole(d.flags_found, 60), total: whole(d.flags_total, 60) };
  if (!isEmail(d.email) || !ADULT_GROUPS.includes(d.group) || Object.values(n).includes(null) || !Object.hasOwn(TIPS, d.blind_spot) || !Object.hasOwn(BOOKS, d.book)) return false;
  await brevo(env, 'smtp/email', {
    sender: { name: 'Gavin at DadCyberTips', email: env.SENDER_EMAIL }, to: [{ email: d.email }],
    subject: 'Your scam game results', htmlContent: resultsEmail(n, TIPS[d.blind_spot], BOOKS[d.book], d.book),
  });
  return true;
}

// cover is the file name in the website's images/email folder
function resultsEmail(n, tip, [title, link, about], cover) {
  const row = (label, value) => `<tr><td style="border-bottom:1px solid #3A2F6B">${label}</td><td align="right" style="border-bottom:1px solid #3A2F6B"><b>${value}</b></td></tr>`;
  const h2 = t => `<h2 style="color:#F4F5FF;font-size:20px;margin:28px 0 8px">${t}</h2>`;
  return `<div style="background:#07060F;padding:28px 16px;font-family:Arial,sans-serif;color:#D3D5E8;font-size:17px;line-height:1.55"><div style="max-width:560px;margin:0 auto">
<p style="color:#2BE4FF;font-size:22px;margin:0 0 20px"><b>DadCyberTips</b></p>
<h1 style="color:#F4F5FF;font-size:28px;line-height:1.2;margin:0 0 12px">You scored ${n.score} out of ${n.max}</h1>
<p style="margin:0 0 20px">Thanks for playing. Here's how your day went.</p>
<table role="presentation" width="100%" cellpadding="10" style="border-collapse:collapse;color:#D3D5E8;font-size:17px">
${row('Right calls', `${n.right} of 12`)}${row('Scams caught', `${n.scams} of 6`)}${row('Real messages trusted', `${n.real} of 6`)}${row('Red flags spotted', `${n.found} of ${n.total}`)}</table>
${h2('What to watch for')}<p style="margin:0 0 20px">${esc(tip)}</p>
${h2('A good next read')}<p style="margin:0 0 16px"><a href="${link}"><img src="https://dadcybertips.com/images/email/${cover}.jpg" width="200" alt="Cover of ${esc(title)}" style="border:0;display:block;height:auto;max-width:100%"></a></p>
<p style="margin:0 0 16px"><b style="color:#F4F5FF">${esc(title)}</b><br>${esc(about)}</p>
<p style="margin:0 0 28px"><a href="${link}" style="background:#FF3FD2;color:#07060F;display:inline-block;font-weight:bold;padding:12px 20px;text-decoration:none">See the book</a></p>
<p style="margin:0 0 20px">Know someone who should try it? Send them to <a href="https://dadcybertips.com/phish.html" style="color:#2BE4FF">dadcybertips.com/phish.html</a>.</p>
<p style="margin:0 0 20px">Gavin</p>
<p style="color:#A3A4C2;font-size:14px;margin:0">You got this one email because someone entered this address in the scam game at dadcybertips.com. You have not been added to a mailing list.</p>
</div></div>`;
}

// Open the Worker's address in a browser to see this. It names missing settings, never their values.
function status(env) {
  const missing = ['BREVO_API_KEY', 'BREVO_LIST_ID', 'DOI_TEMPLATE_ID', 'SENDER_EMAIL', 'OWNER_EMAIL', 'ALLOWED_ORIGINS']
    .filter(k => !env[k] || env[k] === '0');
  return new Response('DadCyberTips forms: running.\n' + (missing.length ? 'Still to set up: ' + missing.join(', ') : 'All settings are filled in.'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
}

const HANDLERS = { signup, contact, results };

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).includes(origin);
    const headers = allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' } : {};
    const reply = (status, message) => new Response(message, { status, headers });

    if (request.method === 'GET' && !origin) return status(env);
    if (!allowed) return reply(403, 'Not allowed');
    if (request.method === 'OPTIONS') return reply(204, null);
    if (request.method !== 'POST') return reply(405, 'POST only');

    // Slows down abuse: a few messages a minute per visitor and per address
    const limited = async key => env.LIMITER && !(await env.LIMITER.limit({ key })).success;
    if (await limited('ip:' + request.headers.get('CF-Connecting-IP'))) return reply(429, 'Too many tries');

    let data;
    try {
      const raw = await request.text();
      if (raw.length > 10000) return reply(413, 'Too long');
      data = JSON.parse(raw);
    } catch { return reply(400, 'Bad request'); }
    if (!data || !Object.hasOwn(HANDLERS, data.type)) return reply(400, 'Bad request');
    if (isEmail(data.email) && await limited('to:' + data.email.toLowerCase())) return reply(429, 'Too many tries');

    try {
      return (await HANDLERS[data.type](data, env)) ? reply(200, 'OK') : reply(400, 'Bad request');
    } catch (err) {
      console.error(err);
      return reply(502, 'Could not send');
    }
  },
};
