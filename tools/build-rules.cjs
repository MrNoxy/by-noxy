// Regenerate the account subtree without changing the existing leaderboard.
const fs = require('node:fs'),
  path = require('node:path');
const root = path.join(__dirname, '..');
const { start, end, thresholds, prices } = require(
  fs.existsSync(path.join(root, 'dist/economy.js')) ? '../dist/economy.js' : '../economy.js',
);
const file = path.join(root, 'database.rules.json'),
  config = JSON.parse(fs.readFileSync(file, 'utf8'));
const keys = prices.map((_, i) => 'b' + (10 + i));
const val = (k) => "newData.child('" + k + "').val()";
const integer = (max) =>
  'newData.isNumber() && newData.val() % 1 == 0 && newData.val() >= 0 && newData.val() <= ' + max;
const diff = (k) => '(' + val(k) + " - (data.exists() ? data.child('" + k + "').val() : 0))";
const delta = diff('lines'),
  winter = diff('winter'),
  device = val('device');
const totals = keys.map((k, i) => val(k) + ' * ' + prices[i]).join(' + ');
const choices = [
  'newData.val() <= 5',
  ...thresholds.map(
    (n, i) =>
      '(newData.val() == ' + (i + 6) + " && newData.parent().child('winter').val() >= " + n + ')',
  ),
  ...keys.map(
    (k, i) =>
      '(newData.val() == ' + (i + 10) + " && newData.parent().child('" + k + "').val() == 1)",
  ),
];
const receipt = "child('paid').child(" + device + ')';
const rules = {
  '.read': 'auth != null && auth.uid == $uid',
  '.write': 'auth != null && auth.uid == $uid && newData.exists()',
  '.validate': [
    'newData.hasChildren(' +
      JSON.stringify(['lines', 'winter', 'wear', ...keys]).replaceAll('"', "'") +
      ')',
    delta + ' >= 0',
    delta + ' <= 6',
    '(' +
      winter +
      ' == 0 || (now >= ' +
      start +
      ' && now < ' +
      end +
      ' && ' +
      winter +
      ' == ' +
      delta +
      '))',
    '20 + 5 * ' + val('lines') + ' >= ' + totals,
    '(' +
      delta +
      " == 0 || (newData.child('device').isString() && newData." +
      receipt +
      '.val() == ' +
      delta +
      ' + (data.' +
      receipt +
      '.exists() ? data.' +
      receipt +
      '.val() : 0)))',
    "(!data.child('paid').exists() || newData.child('paid').exists())",
    "(!newData.child('mix').exists() || newData.child('wear').val() == -1)",
  ].join(' && '),
  lines: { '.validate': integer(100000000) },
  winter: { '.validate': integer(100000000) },
  wear: {
    '.validate':
      'newData.isNumber() && newData.val() % 1 == 0 && newData.val() >= -1 && (' +
      choices.join(' || ') +
      ')',
  },
  mix: {
    '.validate': [
      "newData.parent().child('wear').val() == -1",
      "newData.isString() && newData.val().matches(/^[01]{16}$/) && newData.val().contains('1')",
      ...[...thresholds, ...prices].map((n, i) => {
        const unlocked =
          i < 4
            ? "newData.parent().child('winter').val() >= " + n
            : "newData.parent().child('b" + (6 + i) + "').val() == 1";
        return '(!newData.val().matches(/^[01]{' + (6 + i) + '}1[01]*$/) || ' + unlocked + ')';
      }),
    ].join(' && '),
  },
  device: { '.validate': 'newData.isString() && newData.val().matches(/^[a-f0-9]{24}$/)' },
  paid: {
    '.validate': 'newData.hasChildren()',
    $device: {
      '.validate':
        integer(100000000) +
        " && (newData.val() == data.val() || ($device == newData.parent().parent().child('device').val() && newData.parent().parent().child('lines').val() > (data.parent().parent().exists() ? data.parent().parent().child('lines').val() : 0)))",
    },
  },
  ...Object.fromEntries(
    keys.map((k) => [
      k,
      { '.validate': integer(1) + ' && (!data.exists() || newData.val() >= data.val())' },
    ]),
  ),
  $other: { '.validate': false },
};
config.rules.purrfectV2.bakeries = { $uid: rules };
fs.writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
