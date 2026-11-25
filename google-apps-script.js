/**
 * ==============================================================================
 * Google Apps Script for Free Wedding RSVP Storage (Zero Database Required)
 * ==============================================================================
 * 
 * HOW TO SET THIS UP (Takes 2 minutes, 100% Free):
 * 
 * 1. Open Google Sheets (https://sheets.new) and create a new blank spreadsheet.
 * 2. Name it "Qusai & Zainab Wedding RSVPs".
 * 3. In Row 1, add these headers:
 *    A1: Timestamp
 *    B1: Guest / Family Name
 *    C1: Attending (Yes/No)
 *    D1: Gents (مرد)
 *    E1: Ladies (زنان)
 *    F1: Total Members
 *    G1: Wishes / Message
 * 
 * 4. In Google Sheets menu, click: Extensions -> Apps Script.
 * 5. Delete any code in the editor, and paste THIS ENTIRE FILE.
 * 6. Click "Deploy" (top right) -> "New deployment".
 * 7. Click the gear icon next to "Select type" -> choose "Web app".
 * 8. Set:
 *    - Description: "Wedding RSVP Webhook"
 *    - Execute as: "Me"
 *    - Who has access: "Anyone" (IMPORTANT!)
 * 9. Click "Deploy" and authorize permissions.
 * 10. Copy the "Web app URL" (it looks like: https://script.google.com/macros/s/.../exec).
 * 11. Paste that URL into `js/app.js` at `const GOOGLE_SCRIPT_WEBHOOK_URL = '...';`!
 * 
 * That's it! Every RSVP will now instantly appear in your Google Sheet in real time!
 */

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);

  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = {};

    // Parse JSON or form data
    if (e.postData && e.postData.contents) {
      try {
        data = JSON.parse(e.postData.contents);
      } catch (err) {
        data = e.parameter;
      }
    } else {
      data = e.parameter;
    }

    var timestamp = new Date();
    var name = data.name || 'Anonymous Guest';
    var attending = data.attending || 'Yes';
    var gents = parseInt(data.gents || '0', 10);
    var ladies = parseInt(data.ladies || '0', 10);
    var total = attending === 'No' ? 0 : (gents + ladies);
    var message = data.message || '';

    // Append to Google Sheet
    sheet.appendRow([
      timestamp,
      name,
      attending,
      attending === 'No' ? 0 : gents,
      attending === 'No' ? 0 : ladies,
      total,
      message
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ result: 'success', row: sheet.getLastRow() }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({ result: 'error', error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);

  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({ status: 'active', message: 'Wedding RSVP Webhook is ready.' }))
    .setMimeType(ContentService.MimeType.JSON);
}
