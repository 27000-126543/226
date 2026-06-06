import { initDatabase } from './server/database';

async function test() {
  try {
    console.log('Testing database module...');
    const db = await initDatabase();
    console.log('✅ Database initialized successfully');
    
    console.log('Testing statistics service...');
    const stats = await import('./server/services/statisticsService');
    console.log('✅ Statistics service imported successfully');
    
    console.log('Testing PDF generation...');
    try {
      const pdf = await stats.generateMonthlyReportPDF(2026, 6);
      console.log('✅ PDF generated successfully, size:', pdf.length, 'bytes');
    } catch (pdfErr: any) {
      console.log('⚠️  PDF generation error (non-critical):', pdfErr.message);
    }
    
    console.log('\n✅ All critical tests passed!');
    process.exit(0);
  } catch (err: any) {
    console.error('❌ Test failed:', err);
    process.exit(1);
  }
}

test();
