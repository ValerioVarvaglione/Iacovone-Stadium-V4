(async () => {
  const I = window.__iacovone, res = [];
  const seatE = I.seats().seats.find(s => s.sector === 'east'), seatN = I.seats().seats.find(s => s.sector === 'north' && s.tier === 'U');
  const probe = (label, next, opts) => res.push({ label, ...I.checkPath(next, opts) });
  I.go('explore', { instant: true });
  probe('explore→sector(east)', 'sector', { sector: 'east' });
  probe('explore→sector(north)', 'sector', { sector: 'north' });
  I.go('sector', { sector: 'east', instant: true });
  probe('focus→preview', 'seat', { sector: 'east', seat: seatE });
  probe('focus→explore', 'explore');
  I.go('seats', { sector: 'east', view: 'map', instant: true });
  probe('drawer→preview(east)', 'seat', { sector: 'east', seat: seatE });
  I.go('seat', { sector: 'east', seat: seatE, instant: true });
  probe('preview→drawer', 'seats', { sector: 'east', view: 'map' });
  probe('preview→explore', 'explore');
  probe('preview→overview', 'sector', { sector: null });
  I.go('seat', { sector: 'north', seat: seatN, instant: true });
  probe('north preview→explore', 'explore');
  probe('north preview→drawer', 'seats', { sector: 'north', view: 'map' });
  return res;
})()
