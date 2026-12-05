"use strict";
const fs = require("node:fs");
const path = require("node:path");
const read = (name) =>
  fs.readFileSync(path.join(__dirname, name), "utf8").replaceAll("\r\n", "\n");
const html = read("index.html")
  .replace(
    '<link rel="stylesheet" href="styles.css">',
    () => "<style>" + read("styles.css") + "</style>",
  )
  .replace(
    '<script src="merge.js" defer></script><script src="desk.js" defer></script>',
    "",
  )
  .replace(
    "</body>",
    () =>
      "<script>" +
      read("merge.js") +
      "</script><script>" +
      read("desk.js") +
      "</script></body>",
  );
fs.writeFileSync(path.join(__dirname, "record-merge-desk.html"), html);
