// Writes the accounts of the test app to accounts.json in the app's folder:
// scrypt hashes of ACCOUNT_PASSWORD, never the password itself.
//
//   node accounts.cjs add '[{"username":"administrator","name":"Administrator"}]'
//   node accounts.cjs remove administrator editor
//   node accounts.cjs list
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, scryptSync } = require('node:crypto');

const file = path.join(process.cwd(), 'accounts.json');
const read = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []);
const write = (list) => fs.writeFileSync(file, JSON.stringify(list, null, 2) + '\n', { mode: 0o600 });

const [command, ...args] = process.argv.slice(2);
if (command === 'add') {
  const password = process.env.ACCOUNT_PASSWORD;
  if (!password) {
    console.error('ACCOUNT_PASSWORD is not set.');
    process.exit(1);
  }
  const list = read();
  for (const { username, name } of JSON.parse(args[0] || '[]')) {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');
    const kept = list.filter((a) => a.username !== username);
    kept.push({ username, name: name || username, salt, hash });
    list.splice(0, list.length, ...kept);
    console.log(`Account ${username} written.`);
  }
  write(list);
} else if (command === 'remove') {
  write(read().filter((a) => !args.includes(a.username)));
  console.log(`Accounts removed: ${args.join(', ')}`);
} else if (command === 'list') {
  for (const a of read()) console.log(`${a.username}\t${a.name}`);
} else {
  console.error('Usage: node accounts.cjs add <json> | remove <username...> | list');
  process.exit(1);
}
