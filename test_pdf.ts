import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

console.log('jsPDF type:', typeof jsPDF);
console.log('jsPDF:', jsPDF);
console.log('jsPDF.default:', (jsPDF as any).default);
console.log('jsPDF.jsPDF:', (jsPDF as any).jsPDF);

console.log('\nautoTable type:', typeof autoTable);
console.log('autoTable:', autoTable);
console.log('autoTable.default:', (autoTable as any).default);

// Try different approaches
try {
  const doc1 = new (jsPDF as any)();
  console.log('\n✅ new jsPDF() works');
} catch (e: any) {
  console.log('\n❌ new jsPDF() fails:', e.message);
}

try {
  const doc2 = new (jsPDF as any).default();
  console.log('✅ new jsPDF.default() works');
} catch (e: any) {
  console.log('❌ new jsPDF.default() fails:', e.message);
}

try {
  const doc3 = new (jsPDF as any).jsPDF();
  console.log('✅ new jsPDF.jsPDF() works');
  
  try {
    const at = (autoTable as any).default || autoTable;
    at(doc3, {
      head: [['Test', 'Table']],
      body: [['Hello', 'World']]
    });
    console.log('✅ autoTable works');
  } catch (e: any) {
    console.log('❌ autoTable fails:', e.message);
  }
  
} catch (e: any) {
  console.log('❌ new jsPDF.jsPDF() fails:', e.message);
}
