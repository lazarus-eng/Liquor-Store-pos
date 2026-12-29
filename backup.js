const fs = require("fs");
const db = require("./database");

function backup() {
  try {
    fs.mkdirSync("backups", { recursive: true });
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
    const file = "backups/store-" + today + ".db";
    const temp = file + ".tmp";
    fs.rmSync(temp, { force: true });
    db.exec("VACUUM INTO '" + temp + "'"); // makes a clean copy
    fs.renameSync(temp, file);
    console.log("Backup saved: " + file);
  } catch (error) {
    console.log("BACKUP FAILED: " + error.message);
  }
}

backup();                             // when the server starts
setInterval(backup, 60 * 60 * 1000);  // then every hour