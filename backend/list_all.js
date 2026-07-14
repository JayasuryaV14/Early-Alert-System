const fs = require("fs");
const path = require("path");

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    if (file === "node_modules" || file === ".git" || file === ".vscode" || file === ".gemini") return;
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(fullPath));
    } else {
      results.push(path.relative("d:\\Early-Alert-System-main", fullPath));
    }
  });
  return results;
}

console.log("All files in workspace:", walk("d:\\Early-Alert-System-main"));
