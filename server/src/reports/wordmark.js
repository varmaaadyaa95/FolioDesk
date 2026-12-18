// Vector outlines from client/public/lotbind/lotbind.svg for standalone server deployments.
function drawWordmark(doc, x, y, width) {
  doc.save().translate(x, y).scale(width / 286);
  doc.path('M1 5h9v37c0 6 2.7 9 9 9h31v9H18C6.8 60 1 54 1 43Z').fill('#db451c', 'even-odd');
  doc.path('M15 0h9v15.8c3.2-2.5 6.6-3.8 11-3.8a17 17 0 0 1 0 34H15Zm9 37h11a8 8 0 1 0 0-16c-6.1 0-11 4.9-11 11Z').fill('#db451c', 'even-odd');
  doc.translate(68, 6).scale(0.81);
  doc.save().translate(0, 0).path('M0 3h12v45h25v10H0Z').fill('#181b1b', 'even-odd').restore();
  doc.save().translate(37, 0).path('M22 15C35 15 44 24 44 37S35 59 22 59S0 50 0 37S9 15 22 15ZM22 24.3C15.7 24.3 11.5 29 11.5 37S15.7 49.7 22 49.7S32.5 45 32.5 37S28.3 24.3 22 24.3Z').fill('#181b1b', 'even-odd').restore();
  doc.save().translate(82, 0).path('M6 5H17.3V16H28v9H17.3v18.5c0 4.3 1.7 5.5 5.7 5.5h5v9h-8C10 58 6 53.8 6 44.5V25H0v-9h6Z').fill('#181b1b', 'even-odd').restore();
  doc.save().translate(115, 0).path('M0 0H11.5V21.4C14 17.6 18.6 15 24.2 15C36.1 15 43.3 24.8 43.3 37S36.1 59 24.2 59C18.4 59 14.1 56.5 11.2 52.5L10.8 58H0ZM21.5 24.5C15 24.5 11 29.6 11 37S15 49.5 21.5 49.5S31.8 44.5 31.8 37S28 24.5 21.5 24.5Z').fill('#181b1b', 'even-odd').restore();
  doc.save().translate(163, 0).path('M0 16h11.5v42H0ZM0 0h11.5v10.5H0Z').fill('#181b1b', 'even-odd').restore();
  doc.save().translate(181, 0).path('M0 16H11v5.6c3.1-4.4 7.8-6.6 13.7-6.6C34 15 40 21.4 40 32.1V58H28.5V34c0-6.4-2.8-9.3-7.9-9.3-5.7 0-9.1 3.9-9.1 10.8V58H0Z').fill('#181b1b', 'even-odd').restore();
  doc.save().translate(225, 0).path('M43.3 0H31.8V21.4C29.3 17.6 24.7 15 19.1 15C7.2 15 0 24.8 0 37S7.2 59 19.1 59C24.9 59 29.2 56.5 32.1 52.5L32.5 58H43.3ZM21.8 24.5C28.3 24.5 32.3 29.6 32.3 37S28.3 49.5 21.8 49.5S11.5 44.5 11.5 37S15.3 24.5 21.8 24.5Z').fill('#181b1b', 'even-odd').restore();
  doc.restore();
}

module.exports = drawWordmark;
