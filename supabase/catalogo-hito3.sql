alter table public.catalog_designs
  add column if not exists price numeric(10, 2) check (price is null or price >= 0),
  add column if not exists price_note text;

insert into public.catalog_designs (id, name, artist, style, image_url, stage, price, price_note)
values
  ('h-4', 'Planeta, estrellas y avión', 'Equipo INK & IRON', 'Ilustrativo de línea fina', '/react/catalog/catalog-01-planet-and-stars.png', 'hecho', 25, 'Precio informado: $25.'),
  ('h-5', 'Corazones pequeños en la mano', 'Equipo INK & IRON', 'Minimalista', '/react/catalog/catalog-02-hearts.png', 'hecho', 8, 'Precio informado: $8.'),
  ('h-6', 'Corazón de línea fina', 'Equipo INK & IRON', 'Minimalista', '/react/catalog/catalog-03-heart-line.png', 'hecho', 5, 'Precio informado: $5.'),
  ('h-7', 'Perrito y flores', 'Equipo INK & IRON', 'Ilustrativo', '/react/catalog/catalog-04-cartoon-dog.png', 'hecho', 10, 'Precio informado: $10.'),
  ('h-8', 'Flor de línea fina en tres partes', 'Equipo INK & IRON', 'Minimalista', '/react/catalog/catalog-05-flower-three-parts.png', 'hecho', 120, '3 partes de $40 cada una; total $120, según lo indicado.'),
  ('h-9', 'Constelación', 'Equipo INK & IRON', 'Minimalista', '/react/catalog/catalog-06-constellation.png', 'hecho', null, null),
  ('h-10', 'Frase familiar en francés', 'Equipo INK & IRON', 'Lettering', '/react/catalog/catalog-07-french-lettering.png', 'hecho', null, null),
  ('h-11', 'Hope ur ok con corazones', 'Equipo INK & IRON', 'Lettering minimalista', '/react/catalog/catalog-08-hope-hearts.png', 'hecho', null, null),
  ('h-12', 'Cruz ornamental', 'Equipo INK & IRON', 'Blackwork', '/react/catalog/catalog-09-ornate-cross.png', 'hecho', null, null),
  ('h-13', 'Rostro de anime', 'Equipo INK & IRON', 'Anime de línea fina', '/react/catalog/catalog-10-anime-face.png', 'hecho', null, null),
  ('h-14', 'Personajes en pareja', 'Equipo INK & IRON', 'Ilustrativo', '/react/catalog/catalog-11-cartoon-pair.png', 'hecho', null, null),
  ('h-15', 'Máscara de terror', 'Equipo INK & IRON', 'Blackwork', '/react/catalog/catalog-12-horror-mask.png', 'hecho', null, null),
  ('h-16', 'Look mom I can fly', 'Equipo INK & IRON', 'Lettering', '/react/catalog/catalog-13-look-mom-fly.png', 'hecho', null, null),
  ('h-17', 'Gengar', 'Equipo INK & IRON', 'Anime de línea fina', '/react/catalog/catalog-14-gengar.png', 'hecho', null, null),
  ('h-18', 'Nombres e iniciales en vertical', 'Equipo INK & IRON', 'Lettering minimalista', '/react/catalog/catalog-15-vertical-lettering.png', 'hecho', null, null),
  ('h-19', 'Ratón minimalista', 'Equipo INK & IRON', 'Minimalista', '/react/catalog/catalog-16-mouse.png', 'hecho', null, null),
  ('h-20', 'Personaje en marco ornamental', 'Equipo INK & IRON', 'Ilustrativo de línea fina', '/react/catalog/catalog-17-illustration.png', 'hecho', null, null),
  ('h-21', 'Dragón y jinete', 'Equipo INK & IRON', 'Ilustrativo de línea fina', '/react/catalog/catalog-18-dragon-and-rider.png', 'hecho', null, null),
  ('h-22', 'Figura alada entre llamas', 'Equipo INK & IRON', 'Ilustrativo dark', '/react/catalog/catalog-19-winged-figure.png', 'hecho', null, null),
  ('h-23', 'Murciélagos minimalistas', 'Equipo INK & IRON', 'Minimalista', '/react/catalog/catalog-20-bats.png', 'hecho', null, null)
on conflict (id) do update set
  name = excluded.name,
  artist = excluded.artist,
  style = excluded.style,
  image_url = excluded.image_url,
  stage = excluded.stage,
  price = excluded.price,
  price_note = excluded.price_note;
