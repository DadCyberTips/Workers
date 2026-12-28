// Shared by every page: menu, dad jokes, contact form and mailing list signup.

// Paste your Cloudflare Worker address between the quotes to turn the forms on.
// While this is empty, forms open the visitor's own email app instead.
const FORMS_URL = 'https://workers.cyberdadcf-jam815.workers.dev/';
const MY_EMAIL = 'info@dadcybertips.com';

const TOPICS = {
  passwords: 'Passwords and logins',
  devices: 'Devices, WiFi and backups',
  scams: 'Scams and fake messages',
  privacy: 'Social media and privacy',
  kids: 'Kids and first phones',
  parents: 'Helping aging parents',
  class: 'The 6-week live class'
};

const JOKES = [
  ['Why did the hacker go to the beach?', 'Because they wanted to catch some WAVES (Wireless Access Vector Exploits)!'],
  ['I told my password to my therapist...', 'But they said, "That\'s not your secret anymore—it\'s compromised!"'],
  ['What did the firewall say to the malware?', '"You shall not PASS!"'],
  ['Did you hear about the claustrophobic server?', 'It had a serious compression problem!'],
  ['Why do programmers prefer dark mode?', 'Because light attracts bugs!'],
  ['How many programmers does it take to change a lightbulb?', 'None, that\'s a hardware problem!'],
  ['Why did the cybersecurity expert break up with their girlfriend?', 'She didn\'t meet his security requirements!'],
  ['What is a password manager favorite music?', 'Heavy metal encryption!'],
  ['Why do hackers never get tired?', 'Because they\'re always running scripts!'],
  ['What do you call a cybersecurity expert who bakes?', 'Someone who knows how to protect their cookies!']
];

const isEmail = text => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

// type is 'signup', 'contact' or 'results'. Tries twice before giving up.
async function send(type, data) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(FORMS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, ...data })
      });
      if (response.ok) return true;
      if (response.status < 500) return false;
    } catch (err) { console.error('Send failed:', err); }
    if (attempt === 1) await new Promise(done => setTimeout(done, 2000));
  }
  return false;
}

function openEmail(subject, body) {
  location.href = `mailto:${MY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
const EMAIL_NOTE = `Your email app should open with a message ready to send. If it doesn't, write to ${MY_EMAIL}.`;

function say(el, text, ok) {
  el.textContent = text;
  el.classList.toggle('ok', Boolean(ok));
}

// Mailing list form. Used on the home page, the class page and the quiz results.
function renderSignup(box, { title = 'Get tips by email', checked = [], source = 'Signup', extra = {} } = {}) {
  box.innerHTML = `
    <form novalidate>
      <h2>${title}</h2>
      <p>Pick your topics and I'll email you practical tips, plus the occasional book or class. Unsubscribe any time.</p>
      <fieldset><legend>Topics</legend><div class="topics">
        ${Object.entries(TOPICS).map(([key, label]) => `<label><input type="checkbox" name="topic" value="${key}"${checked.includes(key) ? ' checked' : ''}>${label}</label>`).join('')}
      </div></fieldset>
      <label for="signup-email">Your email</label>
      <input type="email" id="signup-email" autocomplete="email" aria-describedby="signup-msg">
      <input type="text" name="website" class="trap" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p id="signup-msg" class="msg" aria-live="polite"></p>
      <button class="btn btn-primary" type="submit">Send me the tips</button>
      <p class="meta"><a href="${document.documentElement.dataset.root}privacy.html">How I handle your email</a></p>
    </form>`;
  const form = box.querySelector('form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const msg = form.querySelector('.msg');
    const button = form.querySelector('button');
    const email = form.querySelector('[type=email]').value.trim();
    const topics = [...form.querySelectorAll('[name=topic]:checked')].map(el => el.value);
    if (!isEmail(email)) return say(msg, 'Please enter a valid email address.');
    if (!topics.length) return say(msg, 'Please pick at least one topic.');
    if (!FORMS_URL) {
      openEmail('Add me to your tips list', `Please add ${email} to your tips list.\n\nTopics: ${topics.map(t => TOPICS[t]).join(', ')}`);
      return say(msg, EMAIL_NOTE, true);
    }
    button.disabled = true;
    say(msg, 'Sending...', true);
    const bot = form.elements.website.value; // people never see this field
    const sent = bot || await send('signup', { email, topics, source, ...extra });
    if (sent) {
      box.innerHTML = '<h2 tabindex="-1">One more step</h2><p>Check your inbox and click the link to confirm. If you don\'t see it, look in your spam folder. Thanks for looking out for your family. Gavin</p>';
      box.querySelector('h2').focus();
    } else {
      button.disabled = false;
      say(msg, 'That didn\'t go through. Please try again in a minute.');
    }
  });
}

document.querySelectorAll('[data-signup]').forEach(box => {
  const topic = box.dataset.signup;
  renderSignup(box, topic === 'class'
    ? { title: 'Hear when it opens', checked: ['class'], source: 'Class' }
    : {});
});

const contact = document.getElementById('contact-form');
if (contact) {
  const category = contact.elements.category;
  document.querySelectorAll('[data-category]').forEach(link =>
    link.addEventListener('click', () => { category.value = link.dataset.category; }));
  contact.addEventListener('submit', async event => {
    event.preventDefault();
    const msg = contact.querySelector('.msg');
    const button = contact.querySelector('button');
    const data = Object.fromEntries([...new FormData(contact)].map(([key, value]) => [key, value.trim()]));
    if (!data.name || !data.category) return say(msg, 'Please add your name and choose what this is about.');
    if (!isEmail(data.email)) return say(msg, 'Please enter a valid email address.');
    if (!FORMS_URL) {
      openEmail(data.category, [data.comments, '', data.name, data.organization, data.phone].filter((line, i) => line || i === 1).join('\n'));
      return say(msg, EMAIL_NOTE, true);
    }
    button.disabled = true;
    say(msg, 'Sending...', true);
    const sent = await send('contact', data);
    button.disabled = false;
    if (sent) contact.reset();
    say(msg, sent ? `Thanks, ${data.name.split(' ')[0]}! Your message was sent.` : 'That didn\'t go through. Please try again in a minute.', sent);
  });
}

// Drop-down menus: click to open, Escape or a click elsewhere to close
const groups = [...document.querySelectorAll('nav .group > button')];
const closeGroups = except => groups.forEach(b => { if (b !== except) b.setAttribute('aria-expanded', 'false'); });
groups.forEach(b => b.addEventListener('click', () => {
  closeGroups(b);
  b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true');
}));
document.addEventListener('click', event => { if (!event.target.closest('nav .group')) closeGroups(); });
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = groups.find(b => b.getAttribute('aria-expanded') === 'true');
  if (open) { closeGroups(); open.focus(); }
});

const menu = document.querySelector('.menu');
menu.addEventListener('click', () => {
  const open = document.getElementById('nav').classList.toggle('open');
  menu.setAttribute('aria-expanded', open);
});

// Dad jokes. Everyone sees the same first joke each day.
document.querySelectorAll('[data-joke]').forEach(box => {
  let n = Math.floor(Date.now() / 864e5) % JOKES.length;
  const [question, answer] = box.querySelectorAll('p');
  const button = box.querySelector('button');
  const ask = () => { question.textContent = JOKES[n][0]; answer.textContent = ''; button.textContent = 'Go on, tell me'; };
  button.addEventListener('click', () => {
    if (answer.textContent) { n = (n + 1) % JOKES.length; ask(); }
    else { answer.textContent = JOKES[n][1]; button.textContent = 'Another one, Dad'; }
  });
  ask();
});
