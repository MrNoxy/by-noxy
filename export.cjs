// Run with Node.js. Writes a standalone HTML game and editable, individual SVGs.
const fs = require('node:fs'),
  vm = require('node:vm');
const dest = __dirname + '/export/';
fs.mkdirSync(dest, { recursive: true });
const base = fs.existsSync(__dirname + '/dist/index.html') ? __dirname + '/dist/' : __dirname + '/';
const load = (p) => fs.readFileSync(base + p);
const asUri = (f, t) => 'data:' + t + ';base64,' + load(f).toString('base64');
const code = ['logic.js', 'art.js', 'game.js'].map((f) => load(f).toString());
const css = load('style.css')
  .toString()
  .replaceAll('bakery.png', asUri('bakery.png', 'image/png'))
  .replace(/(600|700)\.ttf/g, (f) => asUri(f, 'font/ttf'));
const html = load('index.html')
  .toString()
  .replace(/<link[^>]+(?:icon|manifest)[^>]*>/g, '')
  .replace('<link rel="stylesheet" href="style.css?v=31">', () => '<style>' + css + '</style>')
  .replaceAll('chef.png', () => asUri('chef.png', 'image/png'))
  .replace(/<script src="(?:cloud|config)\.js(?:\?v=31)?"><\/script>/g, '')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, name) => {
    const file = name.split('?')[0];
    let js = load(file).toString();
    if (file === 'gifts.js') {
      js = js
        .replace("'santa.png'", 'winterImage')
        .replace('src="santa.png"', 'src="${winterImage}"');
      js = "const winterImage='" + asUri('santa.png', 'image/png') + "';\n" + js;
    }
    return '<script>' + js + '</script>';
  })
  .replace(
    '</body>',
    () => '<template id="font-license">' + load('OFL.txt') + '</template></body>',
  );
fs.writeFileSync(dest + 'Purrfect-Blocks.html', html);
const ctx = {};
vm.runInNewContext(
  code.slice(0, 2).join('\n') +
    '\nthis.art=skins.flatMap((name,k)=>SHAPES.map(s=>[name,s.id,sprite(at(s.id,0,0),k,0)]));',
  ctx,
);
for (const [name, id, svg] of ctx.art) {
  const dir = dest + 'art/' + name;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dir + '/' + id + '.svg', svg);
}
console.log('Wrote standalone HTML and ' + ctx.art.length + ' SVGs.');
