// Tum test paketlerini sirayla calistirir ve ozetler
const { execFileSync } = require('child_process');
const path = require('path');
const all = ['01-arayuz', '02-islem', '03-fiyat', '04-gelistirme', '05-worker', '06-tasarim', '07-uygulama', '08-push', '09-sinyal', '10-ek', '11-tum', '12-mtf', '13-v4', '14-kod', '15-vadeli', '16-kripto', '17-gercek', '18-cizim', '19-pro', '20-mobil', '21-nova', '22-ai', '23-widget', '24-dokunma', '25-borsa', '26-ozet', '27-portfoy', '28-tarayici', '29-bildirim', '30-karsilastirma', '31-veri', '32-isi', '33-sanal', '34-duzen', '35-tanitim', '36-ogrenme', '37-tahmin', '38-arama'];
const files = process.argv.slice(2).length ? process.argv.slice(2) : all;
let fail = 0;
for (const f of files) {
  console.log(`\n===== ${f} =====`);
  try {
    execFileSync('node', [path.join(__dirname, f + '.js')], { stdio: 'inherit', timeout: 300000 });
  } catch (e) { fail++; console.log(`!!! ${f} BASARISIZ`); }
}
console.log(fail ? `\nTOPLAM: ${fail} paket basarisiz` : '\nTOPLAM: tum paketler gecti');
process.exit(fail ? 1 : 0);
