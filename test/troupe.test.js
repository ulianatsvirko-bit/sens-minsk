import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TROUPE, artistHref, findMember, instagramUrl, memberGallery, memberNeighbours } from '../lib/troupe.js';

test('every troupe member has a unique id and an existing portrait', () => {
  const ids = TROUPE.map((member) => member.id);
  assert.equal(new Set(ids).size, ids.length);
  TROUPE.forEach((member) => assert.ok(existsSync(member.photo), member.photo));
});

test('gallery photos exist on disk', () => {
  TROUPE.flatMap((member) => member.gallery || []).forEach((shot) => assert.ok(existsSync(shot.src), shot.src));
});

test('member without a gallery falls back to the portrait', () => {
  const member = { id: 'x', name: 'Имя', photo: 'assets/troupe/x.jpg' };
  assert.deepEqual(memberGallery(member), [{ src: 'assets/troupe/x.jpg', alt: 'Имя', width: 853, height: 1280 }]);
});

test('Liza Esipova has her six-photo gallery', () => {
  assert.equal(memberGallery(findMember('elizaveta-esipova')).length, 6);
  assert.equal(findMember('nobody'), undefined);
});

test('instagram handles become safe profile links', () => {
  assert.equal(instagramUrl('@liza.esipova'), 'https://www.instagram.com/liza.esipova/');
  assert.equal(instagramUrl('https://www.instagram.com/liza_e/'), 'https://www.instagram.com/liza_e/');
  assert.equal(instagramUrl('instagram.com/liza_e?igsh=abc'), 'https://www.instagram.com/liza_e/');
  assert.equal(instagramUrl(''), '');
  assert.equal(instagramUrl('javascript:alert(1)'), '');
});

test('Liza Esipova has a bio and the same artist role as the troupe', () => {
  const liza = findMember('elizaveta-esipova');
  assert.equal(liza.role, 'Артистка');
  assert.match(liza.bio, /университет культуры и искусств/);
});

test('Konstantin Matsukevich has a nine-photo gallery', () => {
  assert.equal(memberGallery(findMember('konstantin-matsukevich')).length, 9);
});

test('Maria Mikhaliuk has a nine-photo gallery', () => {
  assert.equal(memberGallery(findMember('maria-mikhaliuk')).length, 9);
});

test('Anna Arkhipova has four photos, two of them landscape', () => {
  const gallery = memberGallery(findMember('anna-arkhipova'));
  assert.deepEqual(gallery.map((shot) => shot.width > shot.height), [false, true, false, true]);
});

test('every member has a personal page link', () => {
  assert.equal(artistHref('anna-arkhipova'), 'artist?id=anna-arkhipova');
});

test('members who left the troupe are gone from the list', () => {
  for (const id of ['tatiana-lebedeva', 'alexey-valkovich', 'alexandra-kinevich', 'nikita-skurat']) assert.equal(findMember(id), undefined, id);
  assert.equal(TROUPE.length, 6);
});

test('neighbours wrap around the troupe list', () => {
  const first = TROUPE[0];
  const last = TROUPE.at(-1);
  assert.deepEqual(memberNeighbours(first.id), { prev: last, next: TROUPE[1] });
  assert.deepEqual(memberNeighbours(last.id), { prev: TROUPE.at(-2), next: first });
  assert.equal(memberNeighbours('nobody'), null);
});

test('Евгения Петухова is in the troupe with a bio and her portrait', () => {
  const member = findMember('evgenia-petukhova');
  assert.equal(member.name, 'Евгения Петухова');
  assert.equal(member.role, 'Артистка');
  assert.match(member.bio, /DanceEmotion Academy/);
  assert.deepEqual(memberGallery(member).map(({ src, width, height }) => ({ src, width, height })), [{ src: 'assets/troupe/evgenia-petukhova/01.jpg', width: 1280, height: 1600 }]);
});
