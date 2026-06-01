import { db, pool } from './index.js';
import { owners, clients, properties } from './schema.js';

async function seed() {
  console.log('Seeding database with mock data...');

  // 1. Clean existing records (optional, but good for idempotent seed)
  // Disable constraints temporarily or delete in order
  console.log('Cleaning existing records...');
  // We can just try to delete them in dependency order
  try {
    // History, then proposals, then properties, then owners/clients
    await db.execute('TRUNCATE TABLE proposal_status_history, proposals, properties, owners, clients CASCADE;');
  } catch (error) {
    console.log('Cascade truncate not supported or table structure empty, doing simple deletes...');
  }

  // 2. Insert Owners
  console.log('Inserting owners...');
  const insertedOwners = await db
    .insert(owners)
    .values([
      { name: 'Maria Silva', email: 'maria.silva@owner.com' },
      { name: 'João Santos', email: 'joao.santos@owner.com' },
      { name: 'Carlos Oliveira', email: 'carlos.oliveira@owner.com' },
    ])
    .returning();

  // 3. Insert Clients/Tenants
  console.log('Inserting clients...');
  await db
    .insert(clients)
    .values([
      { name: 'Ana Oliveira', email: 'ana.oliveira@tenant.com' },
      { name: 'Pedro Souza', email: 'pedro.souza@tenant.com' },
      { name: 'Lucas Costa', email: 'lucas.costa@tenant.com' },
    ])
    .returning();

  // 4. Insert Properties
  console.log('Inserting properties...');
  await db
    .insert(properties)
    .values([
      {
        ownerId: insertedOwners[0].id,
        code: 'AP1001',
        address: 'Av. Paulista, 1000 - Bela Vista, São Paulo - SP',
        status: 'AVAILABLE',
        version: 1,
      },
      {
        ownerId: insertedOwners[0].id,
        code: 'AP1002',
        address: 'Rua Augusta, 500 - Consolação, São Paulo - SP',
        status: 'AVAILABLE',
        version: 1,
      },
      {
        ownerId: insertedOwners[1].id,
        code: 'AP2001',
        address: 'Rua dos Pinheiros, 1200 - Pinheiros, São Paulo - SP',
        status: 'AVAILABLE',
        version: 1,
      },
      {
        ownerId: insertedOwners[2].id,
        code: 'AP3001',
        address: 'Av. Brigadeiro Faria Lima, 3500 - Itaim Bibi, São Paulo - SP',
        status: 'RENTED',
        version: 1,
      },
    ]);

  console.log('Database seeding complete!');
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
