// Fenêtre de discussion SAVA : appelle /api/chat et affiche la réponse en flux.
const PHONE = '05 65 74 90 88';
const HELLO = "Bonjour. Je peux vous renseigner sur les transports, les horaires et le recrutement, ou vous indiquer comment demander un devis.";
const IDEAS = ['Vous faites du frigo ?', 'Je cherche un poste de chauffeur', 'Un devis Rodez → Toulouse'];

const root = document.createElement('div');
root.className = 'chat';
root.innerHTML = `
  <section class="chat__panel" id="chat-panel" role="dialog" aria-label="Discuter avec SAVA" hidden>
    <header class="chat__head">
      <img src="img/sava.svg" alt="" width="64" height="9">
      <span>Assistant SAVA</span>
      <button class="chat__close" type="button" aria-label="Fermer la discussion">×</button>
    </header>
    <div class="chat__log" aria-live="polite"></div>
    <div class="chat__ideas"></div>
    <form class="chat__form">
      <label class="sr-only" for="chat-input">Votre message</label>
      <input id="chat-input" type="text" autocomplete="off" maxlength="800" placeholder="Écrivez votre question">
      <button class="chat__send" type="submit" aria-label="Envoyer">→</button>
    </form>
  </section>`;
document.body.appendChild(root);

const open = document.querySelector('[data-chat-open]');
const panel = root.querySelector('.chat__panel');
const log = root.querySelector('.chat__log');
const ideas = root.querySelector('.chat__ideas');
const form = root.querySelector('.chat__form');
const input = root.querySelector('#chat-input');
const history = [];

function bubble(role, text) {
  const p = document.createElement('p');
  p.className = `chat__msg chat__msg--${role}`;
  p.textContent = text;
  log.appendChild(p);
  log.scrollTop = log.scrollHeight;
  return p;
}

function toggle(show) {
  panel.hidden = !show;
  open.setAttribute('aria-expanded', String(show));
  if (show) {
    if (!log.childElementCount) bubble('bot', HELLO);
    input.focus();
  } else open.focus();
}

open.setAttribute('aria-expanded', 'false');
open.setAttribute('aria-controls', panel.id);
open.hidden = false;
open.addEventListener('click', () => toggle(panel.hidden));
root.querySelector('.chat__close').addEventListener('click', () => toggle(false));
panel.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });

for (const q of IDEAS) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = q;
  b.addEventListener('click', () => send(q));
  ideas.appendChild(b);
}

form.addEventListener('submit', e => { e.preventDefault(); send(input.value); });

async function send(text) {
  text = text.trim();
  if (!text) return;
  input.value = '';
  ideas.hidden = true;
  bubble('me', text);
  history.push({ role: 'user', content: text });
  const out = bubble('bot', '…');
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: history }),
    });
    if (!res.ok || !res.body) throw new Error(res.status);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let answer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      answer += dec.decode(value, { stream: true });
      out.textContent = answer;
      log.scrollTop = log.scrollHeight;
    }
    // Un flux vide veut dire que le modèle a échoué côté serveur : on bascule sur le repli.
    if (!answer.trim()) throw new Error('empty');
    history.push({ role: 'assistant', content: answer });
  } catch {
    out.textContent = `Je ne peux pas répondre pour le moment. Appelez l'exploitation au ${PHONE}, du lundi au vendredi.`;
    history.pop();
  }
}
