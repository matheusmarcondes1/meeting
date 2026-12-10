// Tela privada no computador do organizador: a pessoa confirma que é ela, que ninguém mais
// está olhando, e faz o sorteio (ou revê o amigo) com a animação completa.
import { esc, g, sleep, holdButton, h } from './ui.js';
import { star, divider } from './ornaments.js';
import { createDraw } from './draw.js';
import { admin, signedUrls } from './session.js';
import { ambient, rain } from './fx.js';

/**
 * mode: 'redraw' (tirar novamente) | 'reveal' (rever o amigo / sortear se ainda não sorteou)
 * person: linha de pessoa do painel; photos: mapa id->url (opcional)
 * Resolve com { affected: [...] } ao fechar.
 */
export function openPrivate({ mode, person, peoplePhotos = {} }) {
  return new Promise((resolve) => {
    const name = person.name;
    const el = h(`<div class="private night">
      <canvas class="fx-canvas"></canvas>
      <button class="private-x" aria-label="Fechar">×</button>
      <div class="private-body"></div>
    </div>`);
    document.body.append(el);
    document.body.classList.add('modal-open');
    const stopFx = ambient(el.querySelector('canvas'), { count: 50 });
    const body = el.querySelector('.private-body');
    let result = { affected: [] };
    let locked = false;
    const close = () => {
      if (locked) return;
      stopFx(); el.classList.add('out');
      setTimeout(() => { el.remove(); document.body.classList.remove('modal-open'); }, 300);
      document.removeEventListener('keydown', onKey);
      resolve(result);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    el.querySelector('.private-x').onclick = close;
    try { el.requestFullscreen && el.requestFullscreen().catch(() => { }); } catch { /* */ }

    // 1. passar o computador
    body.innerHTML = `<div class="pv-step reveal-up">
      <span class="caps">Tela privada · Amigo Gratidão</span>
      <h1 class="display gold-text">Chame ${g(person, 'a', 'o')} ${esc(name)}</h1>
      <p>Entregue o computador para ${g(person, 'ela', 'ele')} e não olhe a tela 🙈<br>O resultado não fica visível no painel.</p>
      <button class="btn btn-gold" data-next>${esc(name)} está aqui</button>
    </div>`;
    body.querySelector('[data-next]').onclick = step2;

    // 2. verificação
    function step2() {
      body.innerHTML = `<div class="pv-step reveal-up">
        <span class="caps">${mode === 'redraw' ? 'Novo sorteio' : 'Seu amigo gratidão'}</span>
        <h1 class="script gold-text shine pv-name">Olá, ${esc(name)}!</h1>
        <div class="pv-div">${divider({ seed: 5, palette: 'dark', width: 220 })}</div>
        <label class="pv-check"><input type="checkbox" data-ok><span>Sou ${g(person, 'a', 'o')} <b>${esc(person.full_name)}</b> e ninguém mais está olhando a tela.</span></label>
        <div class="draw-stage pv-stage"></div>
        <div class="draw-cta">
          <button class="hold" data-hold disabled>
            <svg class="hold-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/></svg>
            <span class="hold-in">${star()}<b>Segure</b><small>${mode === 'redraw' ? 'para sortear' : 'para ver'}</small></span>
          </button>
        </div>
      </div>`;
      const ok = body.querySelector('[data-ok]');
      const btn = body.querySelector('[data-hold]');
      ok.onchange = () => { btn.disabled = !ok.checked; btn.classList.toggle('ready', ok.checked); };
      const ctl = createDraw(body.querySelector('.pv-stage'), { names: new Array(10) });
      ctl.idle();
      holdButton(btn, 1300, async () => {
        locked = true;
        body.querySelector('.draw-cta').classList.add('gone');
        body.querySelector('.pv-check').classList.add('gone');
        const fn = mode === 'redraw' ? 'gr_admin_redraw' : 'gr_admin_reveal';
        const req = admin(fn, { p_id: person.id }).then(async (r) => {
          result.affected = r.affected || [];
          return r;
        });
        try {
          const { result: r } = await ctl.spin(req);
          locked = false;
          step3(r);
        } catch (e) {
          locked = false;
          body.insertAdjacentHTML('beforeend', `<p class="pv-err">${esc(e.message)}</p><button class="btn btn-ghost" data-x>Fechar</button>`);
          body.querySelector('[data-x]').onclick = close;
        }
      });
    }

    // 3. resultado
    function step3(r) {
      const info = h(`<div class="reveal-info">
        <p class="reveal-full reveal-up">${esc(r.friend.full_name)}</p>
        <p class="reveal-secret reveal-up d1">🤫 Guarde segredo até a reunião!</p>
        <button class="btn btn-gold reveal-up d2" data-hide>Ocultar e devolver o computador</button>
      </div>`);
      body.querySelector('.pv-step').append(info);
      setTimeout(() => rain({ count: 80, root: el }), 300);
      info.querySelector('[data-hide]').onclick = step4;
    }

    // 4. oculto
    function step4() {
      body.innerHTML = `<div class="pv-step reveal-up">
        <div class="msg-star">${star()}</div>
        <h1 class="display gold-text">Resultado oculto</h1>
        <p>Pode devolver o computador ao organizador. Obrigado, ${esc(name)}! 💚</p>
        <button class="btn btn-ghost" data-done>Voltar ao painel</button>
      </div>`;
      body.querySelector('[data-done]').onclick = () => { try { document.fullscreenElement && document.exitFullscreen(); } catch { /* */ } close(); };
    }
  });
}
