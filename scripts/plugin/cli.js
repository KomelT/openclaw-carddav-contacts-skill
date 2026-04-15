import { listAddressbooks, searchContacts, testConnection } from './carddav.js';

async function main() {
  const [, , command, ...args] = process.argv;

  if (command === 'test-connection') {
    console.log(JSON.stringify(await testConnection(), null, 2));
    return;
  }

  if (command === 'list-addressbooks') {
    console.log(JSON.stringify(await listAddressbooks(), null, 2));
    return;
  }

  if (command === 'search') {
    const query = args.join(' ').trim();
    if (!query) {
      throw new Error('Usage: npm run search -- "Name or phone or email"');
    }
    console.log(JSON.stringify(await searchContacts(query), null, 2));
    return;
  }

  console.error('Usage: node cli.js <test-connection|list-addressbooks|search> [query]');
  process.exit(1);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
