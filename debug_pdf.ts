import { createRequire } from 'module';
const require = createRequire(import.meta.url);

console.log('Testing require imports...');

try {
  const jsPDFModule = require('jspdf');
  console.log('jsPDF module keys:', Object.keys(jsPDFModule));
  console.log('jsPDF type:', typeof jsPDFModule);
  console.log('jsPDF.jsPDF type:', typeof jsPDFModule.jsPDF);
  console.log('jsPDF.default type:', typeof jsPDFModule.default);
  
  const jsPDF = jsPDFModule.jsPDF || jsPDFModule.default || jsPDFModule;
  console.log('Final jsPDF type:', typeof jsPDF);
  
  const doc = new jsPDF();
  console.log('✅ jsPDF instance created');
  
  try {
    const autoTableModule = require('jspdf-autotable');
    console.log('\nautoTable module keys:', Object.keys(autoTableModule));
    console.log('autoTable type:', typeof autoTableModule);
    console.log('autoTable.default type:', typeof autoTableModule.default);
    
    const autoTable = autoTableModule.default || autoTableModule;
    console.log('Final autoTable type:', typeof autoTable);
    
    autoTable(doc, {
      head: [['Test', 'Data']],
      body: [['Hello', 'World']]
    });
    console.log('✅ autoTable worked');
    
    const pdf = doc.output('arraybuffer');
    console.log('✅ PDF generated, size:', pdf.byteLength, 'bytes');
  } catch (atErr: any) {
    console.log('❌ autoTable error:', atErr.message);
    console.log('Stack:', atErr.stack);
  }
  
} catch (err: any) {
  console.log('❌ jsPDF error:', err.message);
  console.log('Stack:', err.stack);
}
