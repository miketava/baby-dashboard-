/* ════════════════════════════════════════════════════════════════════════════
   Full tour demo (app 2026-12): the adoption / placement demo (visits, family contact, check-ins, growth, teeth,
   meals, naps) plus the newer features, so testers can see everything without logging for weeks:
   stories, screen time, potty tries, grooming (nails, hair washes, a cream), the 12-month vaccines, and two
   caregivers signing their entries (Logged By / Given By) for Tag Team and the household numbers.
   Same 3 weeks as the other demos (day 0 = 7 days ago … 7 = today, history from day −14), relative to now.
   Returns record objects keyed by Sheet header, like demoRecords() builds.
   Not in it yet: money, family trees and the milk stash, which live outside the log (Settings / this phone).
   ════════════════════════════════════════════════════════════════════════════ */
const DEMO_TOUR_HEADERS = ['Content', 'Episode', 'Given By', 'Logged By'];
function demoTourRecords(){
  const base = todayIdx() - 7, now = nowAbs(), out = [];
  let a = 20261207; const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = arr => arr[Math.floor(R() * arr.length)];
  const WHO = ['Alex', 'Sam'];
  const add = (day, start, end, cat, f = {}) => {
    const d = base + day, st = parseTime(start), en = end ? parseTime(end) : null;
    if (st != null && d * DAY + st > now) return;                       // hasn't happened yet
    if (st == null && d > todayIdx()) return;
    const who = f.by || WHO[(day + (st || 0)) % 2 ? 0 : 1];
    const lg = st == null ? d * DAY + 1200 : (en != null ? d * DAY + en : d * DAY + st) + 2;
    out.push({ 'Date': isoOf(d), 'Start Time': start || '', 'End Time': end || '', 'Duration (min)': '', 'Category': cat,
      'Milk (oz)': '', 'Notes': f.notes || '', 'Water (ml)': '', 'Tags': f.tags || '', 'Outcome / Rating': f.out || '', 'Value': f.value || '',
      'Logged At': lg > now ? '' : `${isoOf(Math.floor(lg / DAY))} ${fmtTime(lg % DAY)}:00`,
      'Content': f.content || '', 'Episode': f.episode || '', 'Given By': f.given || '', 'Logged By': who });
  };
  const BOOKS = [['Goodnight, Little Fox', 'board-book'], ['Ten Tiny Toes', 'board-book'], ['Where Is the Moon?', 'picture-book'],
                 ['The Bus on the Hill', 'touch-and-feel'], ['Petit nuage', 'picture-book'], ['Splash! Bath Time', 'soft-book']];
  const HOW = ['listening', 'turning-pages', 'pointing', 'grabbing', 'asked-for-it'];
  const SHOWS = [['Bluey', ['Keepy Uppy', 'Magic Xylophone', 'Hospital', 'The Pool']], ['Puffin Rock', ['Baby Bird', 'Lost Penguin']], ['Sesame Street', ['Elmo’s World']]];
  for (let day = -14; day <= 7; day++) {
    // bedtime story every night, a daytime one most days; one favourite asked for again
    const [b, fmt] = day % 3 === 0 ? BOOKS[0] : pick(BOOKS), times = day % 4 === 0 ? 2 : 1, who = WHO[day & 1];
    add(day, '19:05', '19:15', 'Story Time', { content: b, given: who, by: who, tags: ['bedtime', fmt, pick(HOW)].join(', '),
      out: '★'.repeat(3 + Math.floor(R() * 3)), value: times > 1 ? String(times) : '' });
    if (R() > .35) { const [b2, f2] = pick(BOOKS); add(day, '10:20', '10:30', 'Story Time', { content: b2, given: WHO[(day + 1) & 1], tags: ['daytime', f2, pick(HOW)].join(', '), out: '★'.repeat(2 + Math.floor(R() * 4)) }); }
    // screen time on some afternoons, a video call with the grandparents on Sundays
    if (day % 2 === 0) { const [show, eps] = pick(SHOWS); add(day, '16:30', `16:${40 + Math.floor(R() * 15)}`, 'Screen Time', { content: show, episode: pick(eps),
      tags: ['tv', 'tv-show', pick(['engaged', 'playful', 'calm'])].join(', '), out: '★'.repeat(3 + Math.floor(R() * 3)) }); }
    if (isoOf(base + day) && new Date(isoOf(base + day) + 'T12:00').getDay() === 0)
      add(day, '17:10', '17:25', 'Screen Time', { content: 'Video call with Grandma', tags: 'phone, video-call, engaged', out: '★★★★★', notes: 'Waved and blew kisses' });
    // grooming: nails every 6 days, a hair wash on bath nights, an eczema cream twice a day for the last week
    if ((day + 14) % 6 === 0) add(day, '09:15', '', 'Grooming', { tags: day % 12 === 0 ? 'nails, hands, feet, clipper' : 'nails, hands, file', notes: day % 12 === 0 ? 'Asleep in the car seat: easy' : '' });
    if ((day + 14) % 3 === 0) add(day, '18:20', '', 'Grooming', { tags: 'hair-wash', by: WHO[0] });
    if (day >= 1) { add(day, '07:45', '', 'Grooming', { tags: 'cream', value: 'Eczema cream', notes: 'Elbows and behind the knees' }); add(day, '18:40', '', 'Grooming', { tags: 'cream', value: 'Eczema cream', notes: 'Elbows and behind the knees' }); }
    // first potty tries in the last week
    if (day >= 2) {
      add(day, '08:10', '', 'Potty', { tags: day >= 5 ? 'pee, in-potty, prompted, sticker' : 'nothing, prompted' });
      if (day >= 4) add(day, '15:40', '', 'Potty', { tags: day === 6 ? 'pee, accident' : 'pee, in-potty, asked, praise', notes: day === 6 ? 'Too busy playing' : '' });
    }
  }
  add(4, '09:40', '', 'Vaccine', { notes: '12-month vaccines', tags: 'MMR, Men-C, Pneu-C', out: 'Resolved' });
  add(5, '', '', 'Temperature', { notes: 'A bit warm the day after the vaccines', value: '37.9 °C', out: 'Resolved' });
  add(6, '', '', 'Milestone', { notes: 'Turned the pages of her favourite book by herself', tags: 'motor, books' });
  return out;
}
