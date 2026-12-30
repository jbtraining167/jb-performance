import { expect, test } from 'vitest';
import { edad, leerAltura, leerInstagram, leerPeso, leerWhatsapp } from './datos';

test('Instagram: con arroba, con enlace o solo el usuario', () => {
  for (const t of ['juan.perez', '@juan.perez', ' @juan.perez ', 'https://www.instagram.com/juan.perez/', 'instagram.com/juan.perez?igsh=abc']) {
    expect(leerInstagram(t)).toBe('juan.perez');
  }
  expect(leerInstagram('  ')).toBeNull();
  for (const t of ['juan perez', '@', 'javascript:alert(1)']) expect(leerInstagram(t)).toBeUndefined();
});

test('WhatsApp: un celular argentino escrito de cualquier forma', () => {
  for (const t of ['1123456789', '11 2345-6789', '011 15 2345-6789', '11 15 2345 6789', '+54 9 11 2345-6789', '+54 11 2345 6789', '5491123456789', '0054 9 11 2345 6789']) {
    expect(leerWhatsapp(t), t).toBe('5491123456789');
  }
  expect(leerWhatsapp('02954 15 41-2345')).toBe('5492954412345');
  expect(leerWhatsapp('(0221) 15-412-3456')).toBe('5492214123456');
  expect(leerWhatsapp('+598 94 123 456')).toBe('59894123456');
  expect(leerWhatsapp('')).toBeNull();
  for (const t of ['12345', 'no tengo', '+54 11 2345']) expect(leerWhatsapp(t), t).toBeUndefined();
});

test('peso y altura', () => {
  expect(['82,5', '82.5', '', '5', '400', 'x'].map(leerPeso)).toEqual([82.5, 82.5, null, undefined, undefined, undefined]);
  expect(['178', '1,78', '1.78', '', '17', 'x'].map(leerAltura)).toEqual([178, 178, 178, null, undefined, undefined]);
});

test('la edad cambia el día del cumpleaños', () => {
  expect(edad('2000-05-03', '2027-05-02')).toBe(26);
  expect(edad('2000-05-03', '2027-05-03')).toBe(27);
});
