// Adicionar à agenda: arquivo .ics (iPhone, Outlook, Android) e links do Google e do Outlook.
import { eventTimes } from './ui.js';

const z = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

function info(ev, url) {
  const title = `${ev.title || 'Reunião de Fechamento'} ${ev.year || ''} · ${ev.theme || 'Gratidão'}`.replace(/\s+/g, ' ').trim();
  const sched = (ev.schedule || []).map((s) => `${s.time} · ${s.title}${s.place ? ` (${s.place})` : ''}`).join('\n');
  const lines = [sched, ev.dress_code ? `Traje: ${ev.dress_code}` : '', url ? `Convite: ${url}` : ''].filter(Boolean);
  return { title, details: lines.join('\n'), location: ev.location || '' };
}

export function icsBlob(ev, url) {
  const { start, end } = eventTimes(ev);
  const i = info(ev, url);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gratidao//Reuniao de Fechamento//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:reuniao-fechamento-${ev.year || '2026'}@marcondes.dev`,
    `DTSTAMP:${z(new Date())}`, `DTSTART:${z(start)}`, `DTEND:${z(end)}`,
    `SUMMARY:${icsEsc(i.title)}`, `DESCRIPTION:${icsEsc(i.details)}`, `LOCATION:${icsEsc(i.location)}`,
    url ? `URL:${url}` : '',
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc('Amanhã: ' + i.title + ' — venha de verde!')}`, 'END:VALARM',
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(i.title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  return new Blob([ics], { type: 'text/calendar;charset=utf-8' });
}

export function downloadIcs(ev, url) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(icsBlob(ev, url));
  a.download = 'reuniao-de-fechamento.ics';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function googleUrl(ev, url) {
  const { start, end } = eventTimes(ev);
  const i = info(ev, url);
  const p = new URLSearchParams({ action: 'TEMPLATE', text: i.title, dates: `${z(start)}/${z(end)}`, details: i.details, location: i.location, ctz: 'America/Sao_Paulo' });
  return `https://calendar.google.com/calendar/render?${p}`;
}

export function outlookUrl(ev, url, office = true) {
  const { start, end } = eventTimes(ev);
  const i = info(ev, url);
  const p = new URLSearchParams({ path: '/calendar/action/compose', rru: 'addevent', subject: i.title, body: i.details, location: i.location, startdt: start.toISOString(), enddt: end.toISOString() });
  return `https://${office ? 'outlook.office.com' : 'outlook.live.com'}/calendar/0/deeplink/compose?${p}`;
}
