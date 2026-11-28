// Vercel Serverless Function: Download Spreadsheet (.xlsx)
module.exports = function handler(req, res) {
  res.writeHead(302, {
    'Location': 'https://docs.google.com/spreadsheets/d/1YYw743wlpqMC51LZeq349Gia0wmdMmLfJLasjW9QPI8/export?format=xlsx'
  });
  res.end();
};
