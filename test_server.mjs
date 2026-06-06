import('./server/database.js').then(m => {
  console.log('Database module imported successfully');
  return m.initDatabase();
}).then(db => {
  console.log('Database initialized successfully');
  process.exit(0);
}).catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
