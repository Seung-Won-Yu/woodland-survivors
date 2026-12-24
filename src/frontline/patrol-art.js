// Shared shape above the carrier and on the ground. Keep the hole open at phone scale.
export function partBadge(c, x, y) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  const plate = (r, color) => {
    c.fillStyle = color;
    c.fillRect(-r + 5, -r, 2 * r - 10, 2 * r);
    c.fillRect(-r, -r + 5, 2 * r, 2 * r - 10);
    c.fillRect(2 - r, 2 - r, 2 * r - 4, 2 * r - 4);
  };
  plate(16, '#102335');
  plate(13, '#167497');
  plate(11, '#56edff');
  c.fillStyle = '#dcffff';
  c.fillRect(-6, -11, 12, 3);
  c.fillRect(-11, -5, 3, 10);
  c.fillStyle = '#153645';
  c.fillRect(-6, -6, 12, 12);
  c.fillStyle = '#edaa39';
  c.fillRect(-3, -3, 6, 6);
  c.restore();
}

export function patrolBadge(c, e, s) {
  c.save();
  c.translate(Math.round(e.x), Math.round(e.y) - 58);
  if (s.operator === 'daon') {
    partBadge(c, 0, -8);
    c.fillStyle = '#102335';
    c.fillRect(-5, 6, 10, 5);
    c.fillRect(-2, 10, 4, 4);
  } else {
    const ready = e.openUntil > s.t;
    const offset = ready ? 13 : 18 - Math.floor((e.strafe || 0) / 6);
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        c.save();
        c.scale(x, y);
        c.fillStyle = '#281c20';
        c.fillRect(offset - 10, offset - 4, 13, 7);
        c.fillRect(offset - 4, offset - 10, 7, 13);
        c.fillStyle = ready ? '#fff8bb' : '#ffac3f';
        c.fillRect(offset - 8, offset - 2, 9, 3);
        c.fillRect(offset - 2, offset - 8, 3, 9);
        c.restore();
      }
    }
    c.rotate(Math.PI / 4);
    c.fillStyle = '#382122';
    c.fillRect(-8, -8, 16, 16);
    c.fillStyle = ready ? '#fffad2' : '#ff9338';
    c.fillRect(-5, -5, 10, 10);
    if (!ready) {
      c.fillStyle = '#582c20';
      c.fillRect(-2, -2, 4, 4);
    }
  }
  c.restore();
}

export function recoveryPulse(c, f, reduced) {
  const t = 1 - f.life / f.maxLife;
  const r = reduced ? f.radius : f.radius * (1 - t * 0.9);
  c.save();
  c.translate(f.x, f.y);
  c.lineWidth = 3;
  c.strokeStyle = '#76f6fe';
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.beginPath();
    c.arc(0, 0, r, -0.23, 0.23);
    c.stroke();
    c.fillStyle = '#daffff';
    c.fillRect(r - 5, -2, 9, 4);
  }
  c.restore();
}
